const path = require("node:path");
const express = require("express");
const { calculateAHP } = require("./ahp");
const { port } = require("./config");
const {
  createCriterion,
  deleteAlternative,
  deleteCriterion,
  getState,
  replaceComparisons,
  saveAlternative,
  updateCriterion,
} = require("./repository");

const app = express();

app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(process.cwd(), "public")));

function cleanText(value, field, maxLength, required = false) {
  const text = String(value ?? "").trim();

  if (required && !text) {
    const error = new Error(`${field} wajib diisi.`);
    error.status = 400;
    throw error;
  }
  if (text.length > maxLength) {
    const error = new Error(`${field} maksimal ${maxLength} karakter.`);
    error.status = 400;
    throw error;
  }

  return text;
}

function cleanUrl(value, field) {
  const text = cleanText(value, field, 500);
  if (!text) return "";

  try {
    const url = new URL(text);
    if (!["http:", "https:"].includes(url.protocol)) {
      throw new Error();
    }
  } catch {
    const error = new Error(
      `${field} harus berupa URL HTTP atau HTTPS yang valid.`,
    );
    error.status = 400;
    throw error;
  }
  return text;
}

function validateCriterion(body = {}) {
  const type = body.type === "cost" ? "cost" : "benefit";
  const normalization = body.normalization === "direct" ? "direct" : "standard";

  return {
    code: cleanText(body.code, "Kode", 20, true).toUpperCase(),
    name: cleanText(body.name, "Nama kriteria", 100, true),
    type,
    normalization,
    unit: cleanText(body.unit, "Satuan", 30),
    description: cleanText(body.description, "Deskripsi", 255),
  };
}

async function validateAlternative(body = {}) {
  const state = await getState();
  const values = {};

  for (const criterion of state.criteria) {
    const numericValue = Number(body.values?.[criterion.id]);
    if (!Number.isFinite(numericValue) || numericValue <= 0) {
      const error = new Error(
        `Nilai ${criterion.name} harus berupa angka lebih dari nol.`,
      );
      error.status = 400;
      throw error;
    }
    if (criterion.normalization === "direct" && numericValue > 1) {
      const error = new Error(
        `Skor langsung ${criterion.name} harus berada pada rentang 0 sampai 1.`,
      );
      error.status = 400;
      throw error;
    }
    values[criterion.id] = numericValue;
  }

  return {
    code: cleanText(body.code, "Kode", 20, true).toUpperCase(),
    name: cleanText(body.name, "Nama alternatif", 150, true),
    processor_name: cleanText(body.processor_name, "Nama prosesor", 100),
    marketplace_url: cleanUrl(body.marketplace_url, "URL marketplace"),
    specification_url: cleanUrl(body.specification_url, "URL spesifikasi"),
    notes: cleanText(body.notes, "Catatan", 255),
    values,
  };
}

function validateComparisons(criteria, rawComparisons = []) {
  const validIds = new Set(criteria.map((criterion) => criterion.id));
  const expectedPairCount = (criteria.length * (criteria.length - 1)) / 2;
  const comparisons = [];
  const uniquePairs = new Set();

  for (const comparison of rawComparisons) {
    let left = Number(comparison.criterion_a_id);
    let right = Number(comparison.criterion_b_id);
    let value = Number(comparison.value);

    if (
      !validIds.has(left) ||
      !validIds.has(right) ||
      left === right ||
      !Number.isFinite(value) ||
      value <= 0
    ) {
      const error = new Error(
        "Matriks perbandingan mengandung nilai yang tidak valid.",
      );
      error.status = 400;
      throw error;
    }
    if (left > right) {
      [left, right] = [right, left];
      value = 1 / value;
    }

    const key = `${left}:${right}`;
    if (uniquePairs.has(key)) {
      const error = new Error("Pasangan kriteria tidak boleh duplikat.");
      error.status = 400;
      throw error;
    }
    uniquePairs.add(key);
    comparisons.push({ criterion_a_id: left, criterion_b_id: right, value });
  }

  if (comparisons.length !== expectedPairCount) {
    const error = new Error("Semua pasangan kriteria wajib diisi.");
    error.status = 400;
    throw error;
  }

  return comparisons;
}

async function buildState() {
  const state = await getState();
  return {
    ...state,
    calculation: calculateAHP(
      state.criteria,
      state.comparisons,
      state.alternatives,
    ),
  };
}

app.get("/api/health", async (request, response, next) => {
  try {
    const state = await getState();
    response.json({
      status: "ok",
      database: "connected",
      criteria: state.criteria.length,
      alternatives: state.alternatives.length,
    });
  } catch (error) {
    next(error);
  }
});

app.get("/api/state", async (request, response, next) => {
  try {
    response.json(await buildState());
  } catch (error) {
    next(error);
  }
});

app.post("/api/criteria", async (request, response, next) => {
  try {
    const id = await createCriterion(validateCriterion(request.body));
    response.status(201).json({ id, state: await buildState() });
  } catch (error) {
    next(error);
  }
});

app.put("/api/criteria/:id", async (request, response, next) => {
  try {
    const affectedRows = await updateCriterion(
      Number(request.params.id),
      validateCriterion(request.body),
    );
    if (!affectedRows) {
      return response
        .status(404)
        .json({ message: "Kriteria tidak ditemukan." });
    }
    response.json({ state: await buildState() });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/criteria/:id", async (request, response, next) => {
  try {
    const affectedRows = await deleteCriterion(Number(request.params.id));
    if (!affectedRows) {
      return response
        .status(404)
        .json({ message: "Kriteria tidak ditemukan." });
    }
    response.json({ state: await buildState() });
  } catch (error) {
    next(error);
  }
});

app.post("/api/calculate", async (request, response, next) => {
  try {
    const state = await getState();
    const comparisons = validateComparisons(
      state.criteria,
      request.body?.comparisons,
    );
    response.json({
      calculation: calculateAHP(
        state.criteria,
        comparisons,
        state.alternatives,
      ),
    });
  } catch (error) {
    next(error);
  }
});

app.put("/api/comparisons", async (request, response, next) => {
  try {
    const state = await getState();
    const comparisons = validateComparisons(
      state.criteria,
      request.body?.comparisons,
    );
    await replaceComparisons(comparisons);
    response.json({ state: await buildState() });
  } catch (error) {
    next(error);
  }
});

app.post("/api/alternatives", async (request, response, next) => {
  try {
    const id = await saveAlternative(
      null,
      await validateAlternative(request.body),
    );
    response.status(201).json({ id, state: await buildState() });
  } catch (error) {
    next(error);
  }
});

app.put("/api/alternatives/:id", async (request, response, next) => {
  try {
    await saveAlternative(
      Number(request.params.id),
      await validateAlternative(request.body),
    );
    response.json({ state: await buildState() });
  } catch (error) {
    next(error);
  }
});

app.delete("/api/alternatives/:id", async (request, response, next) => {
  try {
    const affectedRows = await deleteAlternative(Number(request.params.id));
    if (!affectedRows) {
      return response
        .status(404)
        .json({ message: "Alternatif tidak ditemukan." });
    }
    response.json({ state: await buildState() });
  } catch (error) {
    next(error);
  }
});

app.get("*path", (request, response) => {
  response.sendFile(path.join(process.cwd(), "public", "index.html"));
});

app.use((error, request, response, next) => {
  const duplicate = error.code === "ER_DUP_ENTRY";
  const status = error.status || (duplicate ? 409 : 500);
  const message = duplicate
    ? "Kode sudah digunakan. Gunakan kode yang berbeda."
    : error.message || "Terjadi kesalahan pada server.";

  if (status >= 500) {
    console.error(error);
  }
  response.status(status).json({ message });
});

if (process.env.VERCEL !== "1") {
  app.listen(port, () => {
    console.log(`SPK AHP berjalan di http://localhost:${port}`);
  });
}

module.exports = app;

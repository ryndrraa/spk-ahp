const PAGE_TITLES = {
  overview: "Ringkasan Keputusan",
  criteria: "Data Kriteria",
  matrix: "Matriks Perbandingan AHP",
  alternatives: "Data Alternatif Handphone",
  ranking: "Hasil Ranking Akhir"
};

const SAATY_SCALE = [
  { value: 1 / 9, label: "1/9 - Mutlak kurang penting" },
  { value: 1 / 8, label: "1/8 - Antara 1/9 dan 1/7" },
  { value: 1 / 7, label: "1/7 - Sangat kurang penting" },
  { value: 1 / 6, label: "1/6 - Antara 1/7 dan 1/5" },
  { value: 1 / 5, label: "1/5 - Jauh kurang penting" },
  { value: 1 / 4, label: "1/4 - Antara 1/5 dan 1/3" },
  { value: 1 / 3, label: "1/3 - Kurang penting" },
  { value: 1 / 2, label: "1/2 - Sedikit kurang penting" },
  { value: 1, label: "1 - Sama penting" },
  { value: 2, label: "2 - Sedikit lebih penting" },
  { value: 3, label: "3 - Cukup lebih penting" },
  { value: 4, label: "4 - Antara 3 dan 5" },
  { value: 5, label: "5 - Jauh lebih penting" },
  { value: 6, label: "6 - Antara 5 dan 7" },
  { value: 7, label: "7 - Sangat lebih penting" },
  { value: 8, label: "8 - Antara 7 dan 9" },
  { value: 9, label: "9 - Mutlak lebih penting" }
];

let state = null;
let modalSubmitHandler = null;
let confirmHandler = null;
let toastTimer = null;
let matrixPreviewTimer = null;
let matrixPreviewRequest = 0;

const elements = {
  appContent: document.querySelector("#app-content"),
  loading: document.querySelector("#loading-state"),
  error: document.querySelector("#error-state"),
  errorMessage: document.querySelector("#error-message"),
  pageTitle: document.querySelector("#page-title"),
  criteriaBody: document.querySelector("#criteria-table-body"),
  alternativesHead: document.querySelector("#alternatives-table-head"),
  alternativesBody: document.querySelector("#alternatives-table-body"),
  matrixTable: document.querySelector("#matrix-table"),
  matrixResult: document.querySelector("#matrix-result"),
  matrixAlert: document.querySelector("#matrix-alert"),
  overview: document.querySelector("#overview-content"),
  ranking: document.querySelector("#ranking-content"),
  modal: document.querySelector("#modal-backdrop"),
  modalTitle: document.querySelector("#modal-title"),
  modalEyebrow: document.querySelector("#modal-eyebrow"),
  modalFields: document.querySelector("#modal-fields"),
  modalForm: document.querySelector("#modal-form"),
  modalSubmit: document.querySelector("#modal-submit"),
  confirm: document.querySelector("#confirm-backdrop"),
  confirmTitle: document.querySelector("#confirm-title"),
  confirmMessage: document.querySelector("#confirm-message"),
  confirmAction: document.querySelector("#confirm-action"),
  toast: document.querySelector("#toast")
};

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function formatDecimal(value, digits = 3) {
  return Number(value || 0).toLocaleString("id-ID", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits
  });
}

function formatPercent(value) {
  return `${(Number(value || 0) * 100).toLocaleString("id-ID", {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1
  })}%`;
}

function formatCriterionValue(criterion, value) {
  const numericValue = Number(value || 0);
  if (criterion.unit.toLowerCase() === "rp") {
    return new Intl.NumberFormat("id-ID", {
      style: "currency",
      currency: "IDR",
      maximumFractionDigits: 0
    }).format(numericValue);
  }
  return `${numericValue.toLocaleString("id-ID", { maximumFractionDigits: 3 })}${
    criterion.unit ? ` ${escapeHtml(criterion.unit)}` : ""
  }`;
}

function showToast(message, type = "success") {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.className = `toast ${type === "error" ? "error" : ""}`;
  toastTimer = setTimeout(() => elements.toast.classList.add("hidden"), 3200);
}

async function api(url, options = {}) {
  const response = await fetch(url, {
    headers: { "Content-Type": "application/json", ...(options.headers || {}) },
    ...options
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.message || "Permintaan gagal diproses.");
  }
  return payload;
}

async function loadState(showLoader = true) {
  if (showLoader) {
    elements.loading.classList.remove("hidden");
    elements.appContent.classList.add("hidden");
    elements.error.classList.add("hidden");
  }

  try {
    state = await api("/api/state");
    renderAll();
    elements.loading.classList.add("hidden");
    elements.error.classList.add("hidden");
    elements.appContent.classList.remove("hidden");
  } catch (error) {
    elements.loading.classList.add("hidden");
    elements.appContent.classList.add("hidden");
    elements.errorMessage.textContent = `${error.message} Jalankan "npm run db:setup" dan pastikan MySQL aktif.`;
    elements.error.classList.remove("hidden");
  }
}

function setState(nextState, successMessage) {
  state = nextState;
  renderAll();
  closeModal();
  closeConfirm();
  if (successMessage) showToast(successMessage);
}

function consistencyAlert(calculation) {
  const good = calculation.isConsistent;
  return `
    <div class="consistency-alert ${good ? "good" : "bad"}">
      <span class="alert-mark">${good ? "OK" : "!"}</span>
      <div>
        <strong>${good ? "Matriks dinyatakan konsisten" : "Matriks belum konsisten"}</strong>
        <p>Consistency Ratio (CR) = ${formatDecimal(calculation.cr, 4)}. ${
          good
            ? "Nilai berada di bawah batas 0,1 sehingga bobot layak digunakan."
            : "Ubah perbandingan hingga nilai CR kurang dari atau sama dengan 0,1."
        }</p>
      </div>
    </div>
  `;
}

function renderOverview() {
  const { calculation, criteria, alternatives } = state;
  const winner = calculation.ranking[0];
  const topCriterion = [...calculation.criteriaWeights].sort((a, b) => b.weight - a.weight)[0];

  elements.overview.innerHTML = `
    <div class="dashboard-grid">
      <article class="metric-card">
        <span class="metric-label">Jumlah Kriteria</span>
        <strong class="metric-value">${criteria.length}</strong>
        <span class="metric-note">Faktor penilaian aktif</span>
      </article>
      <article class="metric-card">
        <span class="metric-label">Jumlah Alternatif</span>
        <strong class="metric-value">${alternatives.length}</strong>
        <span class="metric-note">Handphone yang dibandingkan</span>
      </article>
      <article class="metric-card">
        <span class="metric-label">Consistency Ratio</span>
        <strong class="metric-value">${formatDecimal(calculation.cr, 3)}</strong>
        <span class="metric-note">${calculation.isConsistent ? "Konsisten, CR <= 0,1" : "Perlu perbaikan matriks"}</span>
      </article>
      <article class="metric-card">
        <span class="metric-label">Kriteria Dominan</span>
        <strong class="metric-value">${escapeHtml(topCriterion?.code || "-")}</strong>
        <span class="metric-note">${escapeHtml(topCriterion?.name || "Belum tersedia")} ${
          topCriterion ? formatPercent(topCriterion.weight) : ""
        }</span>
      </article>
    </div>

    ${consistencyAlert(calculation)}

    <div class="overview-grid">
      ${
        winner
          ? `
            <article class="winner-card">
              <p class="eyebrow">Rekomendasi Utama</p>
              <h2>${escapeHtml(winner.name)}</h2>
              <span class="winner-processor">${escapeHtml(winner.processor_name || "Informasi prosesor belum diisi")}</span>
              <div class="winner-footer">
                <div class="winner-score">
                  ${formatDecimal(winner.score, 3)}
                  <span>Nilai akhir AHP</span>
                </div>
                ${
                  winner.marketplace_url
                    ? `<a class="winner-link" href="${escapeHtml(winner.marketplace_url)}" target="_blank" rel="noreferrer">Lihat Marketplace</a>`
                    : ""
                }
              </div>
            </article>
          `
          : `<article class="winner-card"><p>Tambahkan alternatif untuk memperoleh rekomendasi.</p></article>`
      }

      <article class="panel weights-panel">
        <p class="eyebrow">Prioritas Kriteria</p>
        <h3>Komposisi Bobot AHP</h3>
        <div class="weight-list">
          ${calculation.criteriaWeights
            .map(
              (item) => `
                <div class="weight-row">
                  <span class="weight-name">${escapeHtml(item.name)}</span>
                  <div class="weight-bar"><span style="width:${Math.min(item.weight * 100, 100)}%"></span></div>
                  <span class="weight-value">${formatPercent(item.weight)}</span>
                </div>
              `
            )
            .join("")}
        </div>
      </article>
    </div>

    <article class="panel table-panel">
      <div class="panel-header">
        <div>
          <p class="eyebrow">Peringkat Terkini</p>
          <h3>Ringkasan Hasil Keputusan</h3>
        </div>
        <button class="button secondary small" data-go-section="ranking">Lihat Detail Ranking</button>
      </div>
      ${rankingTable(calculation.ranking.slice(0, 5), false)}
    </article>
  `;
}

function renderCriteria() {
  const weightById = new Map(
    state.calculation.criteriaWeights.map((item) => [item.criterionId, item.weight])
  );

  elements.criteriaBody.innerHTML =
    state.criteria
      .map((criterion) => {
        const weight = weightById.get(criterion.id) || 0;
        return `
          <tr>
            <td><span class="code-badge">${escapeHtml(criterion.code)}</span></td>
            <td>
              <span class="cell-title">${escapeHtml(criterion.name)}</span>
              <span class="cell-subtitle">${escapeHtml(criterion.description || "Tanpa deskripsi")}</span>
            </td>
            <td><span class="type-badge ${criterion.type}">${criterion.type}</span></td>
            <td>${criterion.normalization === "direct" ? "Skor langsung" : "Standar min/max"}</td>
            <td>${escapeHtml(criterion.unit || "-")}</td>
            <td>
              <div class="weight-cell">
                <div class="mini-bar"><span style="width:${Math.min(weight * 100, 100)}%"></span></div>
                <strong>${formatPercent(weight)}</strong>
              </div>
            </td>
            <td class="align-right">
              <button class="button text" data-action="edit-criterion" data-id="${criterion.id}">Ubah</button>
              <button class="button text danger-text" data-action="delete-criterion" data-id="${criterion.id}">Hapus</button>
            </td>
          </tr>
        `;
      })
      .join("") ||
    `<tr><td colspan="7"><div class="empty-state">Belum ada kriteria.</div></td></tr>`;
}

function comparisonValue(leftId, rightId) {
  if (leftId === rightId) return 1;
  const first = Math.min(leftId, rightId);
  const second = Math.max(leftId, rightId);
  const comparison = state.comparisons.find(
    (item) => item.criterion_a_id === first && item.criterion_b_id === second
  );
  const value = Number(comparison?.value || 1);
  return leftId < rightId ? value : 1 / value;
}

function closestSaatyValue(value) {
  return SAATY_SCALE.reduce((closest, option) =>
    Math.abs(option.value - value) < Math.abs(closest.value - value) ? option : closest
  ).value;
}

function renderMatrix() {
  const criteria = state.criteria;
  elements.matrixAlert.innerHTML = consistencyAlert(state.calculation);

  if (!criteria.length) {
    elements.matrixTable.innerHTML = `<div class="empty-state">Tambahkan kriteria sebelum mengisi matriks.</div>`;
    elements.matrixResult.innerHTML = "";
    return;
  }

  elements.matrixTable.innerHTML = `
    <table>
      <thead>
        <tr>
          <th>Kriteria</th>
          ${criteria.map((criterion) => `<th>${escapeHtml(criterion.code)} - ${escapeHtml(criterion.name)}</th>`).join("")}
        </tr>
      </thead>
      <tbody>
        ${criteria
          .map(
            (rowCriterion, rowIndex) => `
              <tr>
                <td><span class="cell-title">${escapeHtml(rowCriterion.name)}</span></td>
                ${criteria
                  .map((columnCriterion, columnIndex) => {
                    const value = comparisonValue(rowCriterion.id, columnCriterion.id);
                    if (rowIndex === columnIndex) {
                      return `<td class="matrix-diagonal align-center">1,000</td>`;
                    }
                    if (rowIndex > columnIndex) {
                      return `<td class="matrix-reciprocal align-center" data-reciprocal="${columnCriterion.id}:${rowCriterion.id}">${formatDecimal(value, 3)}</td>`;
                    }
                    const selected = closestSaatyValue(value);
                    return `
                      <td>
                        <select class="matrix-select" data-left="${rowCriterion.id}" data-right="${columnCriterion.id}">
                          ${SAATY_SCALE.map(
                            (option) =>
                              `<option value="${option.value}" ${Math.abs(option.value - selected) < 0.00001 ? "selected" : ""}>${option.label}</option>`
                          ).join("")}
                        </select>
                      </td>
                    `;
                  })
                  .join("")}
              </tr>
            `
          )
          .join("")}
      </tbody>
    </table>
  `;

  renderMatrixResult();
}

function renderMatrixResult() {
  const { calculation, criteria } = state;
  elements.matrixResult.innerHTML = `
    <div class="matrix-result-grid">
      <article class="panel table-panel">
        <div class="panel-header">
          <div>
            <h3>Matriks Normalisasi</h3>
            <p>Setiap nilai dibagi jumlah kolom, kemudian rata-rata baris menjadi bobot.</p>
          </div>
        </div>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Kriteria</th>
                ${criteria.map((criterion) => `<th>${escapeHtml(criterion.code)}</th>`).join("")}
                <th>Bobot</th>
              </tr>
            </thead>
            <tbody>
              ${criteria
                .map(
                  (criterion, row) => `
                    <tr>
                      <td><span class="cell-title">${escapeHtml(criterion.name)}</span></td>
                      ${calculation.normalizedMatrix[row]
                        .map((value) => `<td>${formatDecimal(value, 3)}</td>`)
                        .join("")}
                      <td><strong>${formatDecimal(calculation.weights[row], 3)}</strong></td>
                    </tr>
                  `
                )
                .join("")}
            </tbody>
          </table>
        </div>
      </article>
      <div>
        <div class="result-grid">
          <article class="result-card">
            <span>Lambda Maks</span>
            <strong>${formatDecimal(calculation.lambdaMax, 3)}</strong>
          </article>
          <article class="result-card">
            <span>Consistency Index</span>
            <strong>${formatDecimal(calculation.ci, 3)}</strong>
          </article>
          <article class="result-card">
            <span>Random Index</span>
            <strong>${formatDecimal(calculation.ri, 2)}</strong>
          </article>
          <article class="result-card">
            <span>Consistency Ratio</span>
            <strong>${formatDecimal(calculation.cr, 3)}</strong>
          </article>
        </div>
      </div>
    </div>
  `;
}

function renderAlternatives() {
  elements.alternativesHead.innerHTML = `
    <tr>
      <th>Kode</th>
      <th>Alternatif Handphone</th>
      ${state.criteria.map((criterion) => `<th>${escapeHtml(criterion.name)}</th>`).join("")}
      <th>Referensi</th>
      <th class="align-right">Aksi</th>
    </tr>
  `;

  elements.alternativesBody.innerHTML =
    state.alternatives
      .map(
        (alternative) => `
          <tr>
            <td><span class="code-badge">${escapeHtml(alternative.code)}</span></td>
            <td>
              <span class="cell-title">${escapeHtml(alternative.name)}</span>
              <span class="cell-subtitle">${escapeHtml(alternative.processor_name || "Nama prosesor belum diisi")}</span>
            </td>
            ${state.criteria
              .map(
                (criterion) =>
                  `<td>${formatCriterionValue(criterion, alternative.values[criterion.id])}</td>`
              )
              .join("")}
            <td>
              ${
                alternative.specification_url
                  ? `<a href="${escapeHtml(alternative.specification_url)}" target="_blank" rel="noreferrer">Spesifikasi</a>`
                  : "-"
              }
            </td>
            <td class="align-right">
              <button class="button text" data-action="edit-alternative" data-id="${alternative.id}">Ubah</button>
              <button class="button text danger-text" data-action="delete-alternative" data-id="${alternative.id}">Hapus</button>
            </td>
          </tr>
        `
      )
      .join("") ||
    `<tr><td colspan="${state.criteria.length + 4}"><div class="empty-state">Belum ada alternatif handphone.</div></td></tr>`;
}

function rankingTable(ranking, showNormalized = true) {
  return `
    <div class="table-scroll">
      <table>
        <thead>
          <tr>
            <th>Rank</th>
            <th>Kode</th>
            <th>Alternatif Handphone</th>
            ${
              showNormalized
                ? state.criteria
                    .map((criterion) => `<th title="Nilai normalisasi">${escapeHtml(criterion.code)}</th>`)
                    .join("")
                : ""
            }
            <th>Nilai Akhir</th>
          </tr>
        </thead>
        <tbody>
          ${
            ranking.length
              ? ranking
                  .map(
                    (alternative) => `
                      <tr>
                        <td><span class="rank-badge ${alternative.rank === 1 ? "top" : ""}">${alternative.rank}</span></td>
                        <td><span class="code-badge">${escapeHtml(alternative.code)}</span></td>
                        <td>
                          <span class="cell-title">${escapeHtml(alternative.name)}</span>
                          <span class="cell-subtitle">${escapeHtml(alternative.processor_name || "")}</span>
                        </td>
                        ${
                          showNormalized
                            ? state.criteria
                                .map(
                                  (criterion) =>
                                    `<td title="Kontribusi: ${formatDecimal(alternative.contributions[criterion.id], 4)}">${formatDecimal(alternative.normalized[criterion.id], 3)}</td>`
                                )
                                .join("")
                            : ""
                        }
                        <td><strong>${formatDecimal(alternative.score, 3)}</strong></td>
                      </tr>
                    `
                  )
                  .join("")
              : `<tr><td colspan="${showNormalized ? state.criteria.length + 4 : 4}"><div class="empty-state">Belum ada hasil ranking.</div></td></tr>`
          }
        </tbody>
      </table>
    </div>
  `;
}

function renderRanking() {
  const ranking = state.calculation.ranking;
  const winner = ranking[0];
  elements.ranking.innerHTML = `
    ${consistencyAlert(state.calculation)}
    ${
      winner
        ? `
          <article class="ranking-hero">
            <div>
              <p class="eyebrow">Alternatif Terbaik</p>
              <h3>${escapeHtml(winner.name)}</h3>
              <p>${escapeHtml(winner.processor_name || "")} &middot; Ranking pertama dari ${ranking.length} alternatif.</p>
            </div>
            <div class="hero-score">
              <strong>${formatDecimal(winner.score, 3)}</strong>
              <span>Nilai akhir</span>
            </div>
          </article>
        `
        : ""
    }
    <article class="panel table-panel">
      <div class="panel-header">
        <div>
          <h3>Tabel Normalisasi dan Ranking</h3>
          <p>Arahkan kursor pada nilai normalisasi untuk melihat kontribusi terhadap nilai akhir.</p>
        </div>
      </div>
      ${rankingTable(ranking)}
    </article>
  `;
}

function renderAll() {
  renderOverview();
  renderCriteria();
  renderMatrix();
  renderAlternatives();
  renderRanking();
}

function showSection(sectionName) {
  document.querySelectorAll(".nav-item").forEach((item) => {
    item.classList.toggle("active", item.dataset.section === sectionName);
  });
  document.querySelectorAll(".page-section").forEach((section) => {
    section.classList.toggle("active", section.id === `section-${sectionName}`);
  });
  elements.pageTitle.textContent = PAGE_TITLES[sectionName];
  window.scrollTo({ top: 0, behavior: "smooth" });
}

function field({ label, name, value = "", type = "text", full = false, hint = "", required = false }) {
  return `
    <div class="field ${full ? "full" : ""}">
      <label for="field-${name}">${escapeHtml(label)}</label>
      <input id="field-${name}" name="${escapeHtml(name)}" type="${type}" value="${escapeHtml(value)}" ${
        type === "number" ? 'min="0.000001" step="any"' : ""
      } ${required ? "required" : ""} />
      ${hint ? `<small>${escapeHtml(hint)}</small>` : ""}
    </div>
  `;
}

function selectField({ label, name, value, options, full = false, hint = "" }) {
  return `
    <div class="field ${full ? "full" : ""}">
      <label for="field-${name}">${escapeHtml(label)}</label>
      <select id="field-${name}" name="${escapeHtml(name)}">
        ${options
          .map(
            (option) =>
              `<option value="${escapeHtml(option.value)}" ${option.value === value ? "selected" : ""}>${escapeHtml(option.label)}</option>`
          )
          .join("")}
      </select>
      ${hint ? `<small>${escapeHtml(hint)}</small>` : ""}
    </div>
  `;
}

function openModal({ title, eyebrow, submitLabel, fields, onSubmit }) {
  elements.modalTitle.textContent = title;
  elements.modalEyebrow.textContent = eyebrow;
  elements.modalSubmit.textContent = submitLabel;
  elements.modalFields.innerHTML = fields;
  elements.modal.classList.remove("hidden");
  elements.modal.setAttribute("aria-hidden", "false");
  modalSubmitHandler = onSubmit;
  setTimeout(() => elements.modalFields.querySelector("input, select, textarea")?.focus(), 50);
}

function closeModal() {
  elements.modal.classList.add("hidden");
  elements.modal.setAttribute("aria-hidden", "true");
  elements.modalForm.reset();
  modalSubmitHandler = null;
  elements.modalSubmit.disabled = false;
}

function openConfirm(title, message, onConfirm) {
  elements.confirmTitle.textContent = title;
  elements.confirmMessage.textContent = message;
  elements.confirm.classList.remove("hidden");
  elements.confirm.setAttribute("aria-hidden", "false");
  confirmHandler = onConfirm;
}

function closeConfirm() {
  elements.confirm.classList.add("hidden");
  elements.confirm.setAttribute("aria-hidden", "true");
  elements.confirmAction.disabled = false;
  confirmHandler = null;
}

function openCriterionForm(criterion = null) {
  openModal({
    title: criterion ? "Ubah Kriteria" : "Tambah Kriteria",
    eyebrow: "Data Kriteria",
    submitLabel: criterion ? "Simpan Perubahan" : "Tambah Kriteria",
    fields: `
      <div class="form-grid">
        ${field({ label: "Kode Kriteria", name: "code", value: criterion?.code, required: true, hint: "Contoh: C1 atau C7" })}
        ${field({ label: "Nama Kriteria", name: "name", value: criterion?.name, required: true, hint: "Contoh: Harga atau Kapasitas Baterai" })}
        ${selectField({
          label: "Jenis Kriteria",
          name: "type",
          value: criterion?.type || "benefit",
          options: [
            { value: "benefit", label: "Benefit - semakin besar semakin baik" },
            { value: "cost", label: "Cost - semakin kecil semakin baik" }
          ]
        })}
        ${selectField({
          label: "Metode Normalisasi",
          name: "normalization",
          value: criterion?.normalization || "standard",
          options: [
            { value: "standard", label: "Standar min/max" },
            { value: "direct", label: "Skor langsung 0 sampai 1" }
          ],
          hint: "Skor langsung cocok untuk indeks yang sudah dinormalisasi."
        })}
        ${field({ label: "Satuan", name: "unit", value: criterion?.unit, hint: "Contoh: Rp, GB, MP, atau bintang" })}
        <div class="field full">
          <label for="field-description">Deskripsi</label>
          <textarea id="field-description" name="description">${escapeHtml(criterion?.description || "")}</textarea>
        </div>
      </div>
    `,
    onSubmit: async (formData) => {
      const body = Object.fromEntries(formData);
      const payload = await api(criterion ? `/api/criteria/${criterion.id}` : "/api/criteria", {
        method: criterion ? "PUT" : "POST",
        body: JSON.stringify(body)
      });
      setState(payload.state, criterion ? "Kriteria berhasil diperbarui." : "Kriteria berhasil ditambahkan.");
    }
  });
}

function openAlternativeForm(alternative = null) {
  const criterionFields = state.criteria
    .map((criterion) =>
      field({
        label: `${criterion.code} - ${criterion.name} (${criterion.unit || "nilai"})`,
        name: `criterion_${criterion.id}`,
        value: alternative?.values[criterion.id] ?? "",
        type: "number",
        required: true,
        hint:
          criterion.normalization === "direct"
            ? "Masukkan skor langsung yang telah dinormalisasi, umumnya 0 sampai 1."
            : criterion.type === "cost"
              ? "Kriteria cost: nilai lebih rendah lebih baik."
              : "Kriteria benefit: nilai lebih tinggi lebih baik."
      })
    )
    .join("");

  openModal({
    title: alternative ? "Ubah Alternatif" : "Tambah Alternatif",
    eyebrow: "Data Handphone",
    submitLabel: alternative ? "Simpan Perubahan" : "Tambah Alternatif",
    fields: `
      <div class="form-grid">
        ${field({ label: "Kode Alternatif", name: "code", value: alternative?.code, required: true, hint: "Contoh: A1 atau A9" })}
        ${field({ label: "Nama Handphone", name: "name", value: alternative?.name, required: true })}
        ${field({ label: "Nama Prosesor", name: "processor_name", value: alternative?.processor_name, full: true })}
        ${field({ label: "URL Marketplace", name: "marketplace_url", value: alternative?.marketplace_url, type: "url", full: true })}
        ${field({ label: "URL Sumber Spesifikasi", name: "specification_url", value: alternative?.specification_url, type: "url", full: true })}
        <div class="form-divider">
          <h3>Nilai Kriteria</h3>
          <p>Nilai berikut digunakan dalam proses normalisasi dan ranking.</p>
        </div>
        ${criterionFields}
        <div class="field full">
          <label for="field-notes">Catatan</label>
          <textarea id="field-notes" name="notes">${escapeHtml(alternative?.notes || "")}</textarea>
        </div>
      </div>
    `,
    onSubmit: async (formData) => {
      const entries = Object.fromEntries(formData);
      const values = {};
      state.criteria.forEach((criterion) => {
        values[criterion.id] = Number(entries[`criterion_${criterion.id}`]);
        delete entries[`criterion_${criterion.id}`];
      });
      const payload = await api(
        alternative ? `/api/alternatives/${alternative.id}` : "/api/alternatives",
        {
          method: alternative ? "PUT" : "POST",
          body: JSON.stringify({ ...entries, values })
        }
      );
      setState(
        payload.state,
        alternative ? "Alternatif berhasil diperbarui." : "Alternatif berhasil ditambahkan."
      );
    }
  });
}

async function saveMatrix() {
  clearTimeout(matrixPreviewTimer);
  matrixPreviewRequest += 1;
  const comparisons = collectMatrixComparisons();
  const button = document.querySelector("#save-matrix-button");
  button.disabled = true;

  try {
    const payload = await api("/api/comparisons", {
      method: "PUT",
      body: JSON.stringify({ comparisons })
    });
    setState(payload.state, "Matriks disimpan dan bobot AHP dihitung ulang.");
  } catch (error) {
    showToast(error.message, "error");
  } finally {
    button.disabled = false;
  }
}

function collectMatrixComparisons() {
  return [...document.querySelectorAll(".matrix-select")].map((select) => ({
    criterion_a_id: Number(select.dataset.left),
    criterion_b_id: Number(select.dataset.right),
    value: Number(select.value)
  }));
}

async function previewMatrixCalculation() {
  const requestId = ++matrixPreviewRequest;
  try {
    const payload = await api("/api/calculate", {
      method: "POST",
      body: JSON.stringify({ comparisons: collectMatrixComparisons() })
    });
    if (requestId !== matrixPreviewRequest) return;

    state.calculation = payload.calculation;
    elements.matrixAlert.innerHTML = consistencyAlert(state.calculation);
    renderMatrixResult();
    renderOverview();
    renderCriteria();
    renderRanking();
  } catch (error) {
    if (requestId === matrixPreviewRequest) showToast(error.message, "error");
  }
}

document.addEventListener("click", async (event) => {
  const navItem = event.target.closest(".nav-item");
  if (navItem) showSection(navItem.dataset.section);

  const goSection = event.target.closest("[data-go-section]");
  if (goSection) showSection(goSection.dataset.goSection);

  const action = event.target.closest("[data-action]");
  if (!action || !state) return;

  const id = Number(action.dataset.id);
  if (action.dataset.action === "edit-criterion") {
    openCriterionForm(state.criteria.find((item) => item.id === id));
  }
  if (action.dataset.action === "delete-criterion") {
    const criterion = state.criteria.find((item) => item.id === id);
    openConfirm(
      "Hapus kriteria?",
      `${criterion.name} beserta nilai alternatif dan perbandingannya akan dihapus.`,
      async () => {
        const payload = await api(`/api/criteria/${id}`, { method: "DELETE" });
        setState(payload.state, "Kriteria berhasil dihapus.");
      }
    );
  }
  if (action.dataset.action === "edit-alternative") {
    openAlternativeForm(state.alternatives.find((item) => item.id === id));
  }
  if (action.dataset.action === "delete-alternative") {
    const alternative = state.alternatives.find((item) => item.id === id);
    openConfirm("Hapus alternatif?", `${alternative.name} akan dihapus dari perhitungan ranking.`, async () => {
      const payload = await api(`/api/alternatives/${id}`, { method: "DELETE" });
      setState(payload.state, "Alternatif berhasil dihapus.");
    });
  }
});

document.addEventListener("change", (event) => {
  if (!event.target.matches(".matrix-select")) return;
  const left = event.target.dataset.left;
  const right = event.target.dataset.right;
  const reciprocalCell = document.querySelector(`[data-reciprocal="${left}:${right}"]`);
  if (reciprocalCell) reciprocalCell.textContent = formatDecimal(1 / Number(event.target.value), 3);

  clearTimeout(matrixPreviewTimer);
  matrixPreviewTimer = setTimeout(previewMatrixCalculation, 200);
});

elements.modalForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (!modalSubmitHandler) return;
  elements.modalSubmit.disabled = true;
  try {
    await modalSubmitHandler(new FormData(elements.modalForm));
  } catch (error) {
    showToast(error.message, "error");
    elements.modalSubmit.disabled = false;
  }
});

elements.confirmAction.addEventListener("click", async () => {
  if (!confirmHandler) return;
  elements.confirmAction.disabled = true;
  try {
    await confirmHandler();
  } catch (error) {
    showToast(error.message, "error");
    elements.confirmAction.disabled = false;
  }
});

document.querySelector("#add-criterion-button").addEventListener("click", () => openCriterionForm());
document.querySelector("#add-alternative-button").addEventListener("click", () => openAlternativeForm());
document.querySelector("#save-matrix-button").addEventListener("click", saveMatrix);
document.querySelector("#refresh-button").addEventListener("click", () => loadState(false));
document.querySelector("#retry-button").addEventListener("click", () => loadState());
document.querySelector("#modal-close").addEventListener("click", closeModal);
document.querySelector("#modal-cancel").addEventListener("click", closeModal);
document.querySelector("#confirm-cancel").addEventListener("click", closeConfirm);

elements.modal.addEventListener("click", (event) => {
  if (event.target === elements.modal) closeModal();
});
elements.confirm.addEventListener("click", (event) => {
  if (event.target === elements.confirm) closeConfirm();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeModal();
    closeConfirm();
  }
});

loadState();

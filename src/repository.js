const { getPool } = require("./db");

async function getState() {
  const pool = getPool();
  const [criteria] = await pool.query(
    "SELECT id, code, name, type, normalization, unit, description, position FROM criteria ORDER BY position, id"
  );
  const [comparisons] = await pool.query(
    "SELECT criterion_a_id, criterion_b_id, value FROM pairwise_comparisons ORDER BY criterion_a_id, criterion_b_id"
  );
  const [alternatives] = await pool.query(
    `SELECT id, code, name, processor_name, marketplace_url, specification_url, notes
     FROM alternatives ORDER BY code, id`
  );
  const [values] = await pool.query(
    "SELECT alternative_id, criterion_id, value FROM alternative_values"
  );

  const valuesByAlternative = new Map();
  for (const row of values) {
    if (!valuesByAlternative.has(row.alternative_id)) {
      valuesByAlternative.set(row.alternative_id, {});
    }
    valuesByAlternative.get(row.alternative_id)[row.criterion_id] = Number(row.value);
  }

  return {
    criteria,
    comparisons: comparisons.map((comparison) => ({
      ...comparison,
      value: Number(comparison.value)
    })),
    alternatives: alternatives.map((alternative) => ({
      ...alternative,
      values: valuesByAlternative.get(alternative.id) || {}
    }))
  };
}

async function createCriterion(input) {
  const pool = getPool();
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();
    const [[positionRow]] = await connection.query(
      "SELECT COALESCE(MAX(position), 0) + 1 AS next_position FROM criteria"
    );
    const [result] = await connection.execute(
      `INSERT INTO criteria (code, name, type, normalization, unit, description, position)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        input.code,
        input.name,
        input.type,
        input.normalization,
        input.unit,
        input.description,
        positionRow.next_position
      ]
    );
    const [existingCriteria] = await connection.execute(
      "SELECT id FROM criteria WHERE id <> ? ORDER BY id",
      [result.insertId]
    );

    for (const criterion of existingCriteria) {
      await connection.execute(
        `INSERT INTO pairwise_comparisons (criterion_a_id, criterion_b_id, value)
         VALUES (?, ?, 1)`,
        [Math.min(criterion.id, result.insertId), Math.max(criterion.id, result.insertId)]
      );
    }

    await connection.commit();
    return result.insertId;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function updateCriterion(id, input) {
  const [result] = await getPool().execute(
    `UPDATE criteria
     SET code = ?, name = ?, type = ?, normalization = ?, unit = ?, description = ?
     WHERE id = ?`,
    [input.code, input.name, input.type, input.normalization, input.unit, input.description, id]
  );
  return result.affectedRows;
}

async function deleteCriterion(id) {
  const [result] = await getPool().execute("DELETE FROM criteria WHERE id = ?", [id]);
  return result.affectedRows;
}

async function replaceComparisons(comparisons) {
  const connection = await getPool().getConnection();

  try {
    await connection.beginTransaction();
    await connection.query("DELETE FROM pairwise_comparisons");

    for (const comparison of comparisons) {
      await connection.execute(
        `INSERT INTO pairwise_comparisons (criterion_a_id, criterion_b_id, value)
         VALUES (?, ?, ?)`,
        [comparison.criterion_a_id, comparison.criterion_b_id, comparison.value]
      );
    }

    await connection.commit();
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function saveAlternative(id, input) {
  const connection = await getPool().getConnection();

  try {
    await connection.beginTransaction();
    let alternativeId = id;

    if (id) {
      const [result] = await connection.execute(
        `UPDATE alternatives
         SET code = ?, name = ?, processor_name = ?, marketplace_url = ?,
             specification_url = ?, notes = ?
         WHERE id = ?`,
        [
          input.code,
          input.name,
          input.processor_name,
          input.marketplace_url,
          input.specification_url,
          input.notes,
          id
        ]
      );

      if (!result.affectedRows) {
        const error = new Error("Alternatif tidak ditemukan.");
        error.status = 404;
        throw error;
      }
    } else {
      const [result] = await connection.execute(
        `INSERT INTO alternatives
         (code, name, processor_name, marketplace_url, specification_url, notes)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          input.code,
          input.name,
          input.processor_name,
          input.marketplace_url,
          input.specification_url,
          input.notes
        ]
      );
      alternativeId = result.insertId;
    }

    await connection.execute("DELETE FROM alternative_values WHERE alternative_id = ?", [
      alternativeId
    ]);
    for (const [criterionId, value] of Object.entries(input.values)) {
      await connection.execute(
        `INSERT INTO alternative_values (alternative_id, criterion_id, value)
         VALUES (?, ?, ?)`,
        [alternativeId, Number(criterionId), value]
      );
    }

    await connection.commit();
    return alternativeId;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}

async function deleteAlternative(id) {
  const [result] = await getPool().execute("DELETE FROM alternatives WHERE id = ?", [id]);
  return result.affectedRows;
}

module.exports = {
  createCriterion,
  deleteAlternative,
  deleteCriterion,
  getState,
  replaceComparisons,
  saveAlternative,
  updateCriterion
};

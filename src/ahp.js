const RANDOM_INDEX = {
  1: 0,
  2: 0,
  3: 0.58,
  4: 0.9,
  5: 1.12,
  6: 1.24,
  7: 1.32,
  8: 1.41,
  9: 1.45,
  10: 1.49,
  11: 1.51,
  12: 1.48,
  13: 1.56,
  14: 1.57,
  15: 1.59
};

function round(value, precision = 6) {
  const factor = 10 ** precision;
  return Math.round((Number(value) + Number.EPSILON) * factor) / factor;
}

function calculateWeights(criteria, comparisons) {
  const n = criteria.length;

  if (!n) {
    return {
      matrix: [],
      columnSums: [],
      normalizedMatrix: [],
      weights: [],
      weightedSums: [],
      lambdaValues: [],
      lambdaMax: 0,
      ci: 0,
      ri: 0,
      cr: 0,
      isConsistent: true
    };
  }

  const indexById = new Map(criteria.map((criterion, index) => [criterion.id, index]));
  const matrix = Array.from({ length: n }, (_, row) =>
    Array.from({ length: n }, (_, column) => (row === column ? 1 : 1))
  );

  for (const comparison of comparisons) {
    const left = indexById.get(comparison.criterion_a_id);
    const right = indexById.get(comparison.criterion_b_id);
    const value = Number(comparison.value);

    if (left === undefined || right === undefined || !Number.isFinite(value) || value <= 0) {
      continue;
    }

    matrix[left][right] = value;
    matrix[right][left] = 1 / value;
  }

  const columnSums = Array.from({ length: n }, (_, column) =>
    matrix.reduce((sum, row) => sum + row[column], 0)
  );
  const normalizedMatrix = matrix.map((row) =>
    row.map((value, column) => value / columnSums[column])
  );
  const weights = normalizedMatrix.map((row) =>
    row.reduce((sum, value) => sum + value, 0) / n
  );
  const weightedSums = matrix.map((row) =>
    row.reduce((sum, value, column) => sum + value * weights[column], 0)
  );
  const lambdaValues = weightedSums.map((value, index) => value / weights[index]);
  const lambdaMax = lambdaValues.reduce((sum, value) => sum + value, 0) / n;
  const ci = n > 1 ? (lambdaMax - n) / (n - 1) : 0;
  const ri = RANDOM_INDEX[n] ?? RANDOM_INDEX[15];
  const cr = ri ? ci / ri : 0;

  return {
    matrix: matrix.map((row) => row.map((value) => round(value))),
    columnSums: columnSums.map((value) => round(value)),
    normalizedMatrix: normalizedMatrix.map((row) => row.map((value) => round(value))),
    // Keep full precision because Excel uses the unrounded weights in SUMPRODUCT.
    weights,
    weightedSums: weightedSums.map((value) => round(value)),
    lambdaValues: lambdaValues.map((value) => round(value)),
    lambdaMax: round(lambdaMax),
    ci: round(ci),
    ri,
    cr: round(cr),
    isConsistent: cr <= 0.1
  };
}

function calculateRanking(criteria, alternatives, weights) {
  if (!criteria.length || !alternatives.length) {
    return [];
  }

  const limits = criteria.map((criterion) => {
    const values = alternatives
      .map((alternative) => Number(alternative.values[criterion.id]))
      .filter((value) => Number.isFinite(value));

    return {
      min: values.length ? Math.min(...values) : 0,
      max: values.length ? Math.max(...values) : 0
    };
  });

  const ranking = alternatives.map((alternative) => {
    const normalized = {};
    const contributions = {};
    let score = 0;

    criteria.forEach((criterion, index) => {
      const rawValue = Number(alternative.values[criterion.id]) || 0;
      const { min, max } = limits[index];
      let normalizedValue = 0;

      if (criterion.normalization === "direct") {
        normalizedValue = rawValue;
      } else if (criterion.type === "cost") {
        normalizedValue = rawValue > 0 ? min / rawValue : 0;
      } else {
        normalizedValue = max > 0 ? rawValue / max : 0;
      }

      const contribution = normalizedValue * (weights[index] || 0);
      normalized[criterion.id] = round(normalizedValue);
      contributions[criterion.id] = round(contribution);
      score += contribution;
    });

    return {
      ...alternative,
      normalized,
      contributions,
      score: round(score),
      rawScore: score
    };
  });

  ranking.sort(
    (left, right) => right.rawScore - left.rawScore || left.code.localeCompare(right.code)
  );

  let previousScore;
  let rank = 0;
  return ranking.map((alternative, index) => {
    const { rawScore, ...result } = alternative;
    if (index === 0 || rawScore !== previousScore) {
      rank = index + 1;
    }
    previousScore = rawScore;
    return { ...result, rank };
  });
}

function calculateAHP(criteria, comparisons, alternatives) {
  const weightResult = calculateWeights(criteria, comparisons);
  const ranking = calculateRanking(criteria, alternatives, weightResult.weights);

  return {
    ...weightResult,
    ranking,
    criteriaWeights: criteria.map((criterion, index) => ({
      criterionId: criterion.id,
      code: criterion.code,
      name: criterion.name,
      weight: weightResult.weights[index] || 0
    }))
  };
}

module.exports = {
  RANDOM_INDEX,
  calculateAHP,
  calculateRanking,
  calculateWeights,
  round
};

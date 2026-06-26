const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateAHP, calculateRanking, calculateWeights } = require("../src/ahp");

const criteria = [
  { id: 1, code: "C1", name: "Harga", type: "cost", normalization: "standard" },
  { id: 2, code: "C2", name: "RAM", type: "benefit", normalization: "standard" },
  { id: 3, code: "C3", name: "Storage", type: "benefit", normalization: "standard" },
  { id: 4, code: "C4", name: "Prosesor", type: "benefit", normalization: "standard" },
  { id: 5, code: "C5", name: "Kamera", type: "benefit", normalization: "standard" },
  { id: 6, code: "C6", name: "Rating", type: "benefit", normalization: "standard" }
];

const rawMatrix = [
  [1, 2, 3, 2, 5, 4],
  [0.5, 1, 2, 0.5, 4, 2],
  [1 / 3, 0.5, 1, 1 / 3, 3, 2],
  [0.5, 2, 3, 1, 5, 3],
  [0.2, 0.25, 1 / 3, 0.2, 1, 0.5],
  [0.25, 0.5, 0.5, 1 / 3, 2, 1]
];

const comparisons = [];
for (let row = 0; row < criteria.length; row += 1) {
  for (let column = row + 1; column < criteria.length; column += 1) {
    comparisons.push({
      criterion_a_id: criteria[row].id,
      criterion_b_id: criteria[column].id,
      value: rawMatrix[row][column]
    });
  }
}

const alternatives = [
  { id: 1, code: "A1", name: "Redmi 14C", values: { 1: 1599000, 2: 8, 3: 256, 4: 6.5, 5: 6.8, 6: 4.8 } },
  { id: 2, code: "A2", name: "Samsung Galaxy A05s", values: { 1: 1899000, 2: 6, 3: 128, 4: 7, 5: 7, 6: 4.8 } },
  { id: 3, code: "A3", name: "Infinix Hot 50 Pro", values: { 1: 2199000, 2: 8, 3: 256, 4: 8.5, 5: 8, 6: 4.8 } },
  { id: 4, code: "A4", name: "realme C75", values: { 1: 2499000, 2: 8, 3: 256, 4: 7.5, 5: 7.2, 6: 4.8 } },
  { id: 5, code: "A5", name: "OPPO A60", values: { 1: 2499000, 2: 8, 3: 256, 4: 7, 5: 7.5, 6: 4.9 } },
  { id: 6, code: "A6", name: "vivo Y28", values: { 1: 2499000, 2: 8, 3: 256, 4: 6.8, 5: 7.5, 6: 4.8 } },
  { id: 7, code: "A7", name: "POCO C65", values: { 1: 1699000, 2: 8, 3: 256, 4: 6.8, 5: 6.8, 6: 4.8 } },
  { id: 8, code: "A8", name: "Samsung Galaxy A06", values: { 1: 1599000, 2: 4, 3: 128, 4: 6.8, 5: 7, 6: 4.7 } }
];

test("menghasilkan bobot dan CR sesuai matriks pada Excel", () => {
  const result = calculateWeights(criteria, comparisons);

  assert.deepEqual(
    result.weights.map((value) => Number(value.toFixed(3))),
    [0.335, 0.17, 0.115, 0.254, 0.047, 0.08]
  );
  assert.ok(result.cr < 0.1);
  assert.ok(Math.abs(result.cr - 0.020928) < 0.00001);
  assert.equal(result.isConsistent, true);
});

test("menghasilkan nilai akhir dan ranking sesuai Excel", () => {
  const result = calculateAHP(criteria, comparisons, alternatives);

  assert.deepEqual(
    result.ranking.map((alternative) => alternative.code),
    ["A1", "A7", "A3", "A4", "A5", "A6", "A8", "A2"]
  );
  assert.ok(Math.abs(result.ranking[0].score - 0.931584) < 0.000001);
});

test("normalisasi cost, benefit, dan skor langsung dihitung berbeda", () => {
  const smallCriteria = [
    { id: 1, type: "cost", normalization: "standard" },
    { id: 2, type: "benefit", normalization: "standard" },
    { id: 3, type: "benefit", normalization: "direct" }
  ];
  const result = calculateRanking(
    smallCriteria,
    [
      { id: 1, code: "A1", values: { 1: 100, 2: 5, 3: 0.7 } },
      { id: 2, code: "A2", values: { 1: 200, 2: 10, 3: 0.9 } }
    ],
    [1 / 3, 1 / 3, 1 / 3]
  );
  const a1 = result.find((item) => item.code === "A1");

  assert.equal(a1.normalized[1], 1);
  assert.equal(a1.normalized[2], 0.5);
  assert.equal(a1.normalized[3], 0.7);
});

test("ranking yang nilainya sama mengikuti RANK.EQ Excel", () => {
  const result = calculateRanking(
    [{ id: 1, type: "benefit", normalization: "standard" }],
    [
      { id: 1, code: "A1", values: { 1: 10 } },
      { id: 2, code: "A2", values: { 1: 10 } },
      { id: 3, code: "A3", values: { 1: 5 } }
    ],
    [1]
  );

  assert.deepEqual(
    result.map((item) => item.rank),
    [1, 1, 3]
  );
});

const mysql = require("mysql2/promise");
const { database } = require("./config");

let pool;

function getPool() {
  if (!pool) {
    pool = mysql.createPool(database);
  }

  return pool;
}

async function closePool() {
  if (pool) {
    await pool.end();
    pool = undefined;
  }
}

module.exports = {
  closePool,
  getPool
};

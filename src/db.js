const mysql = require("mysql2/promise");
const fs = require("fs");
const { database } = require("./config");

let pool;

function getPool() {
  if (!pool) {
    pool = mysql.createPool({
      ...database,
      ssl: {
        minVersion: "TLSv1.2",
        rejectUnauthorized: false,
      },
    });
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
  getPool,
  closePool,
};

const fs = require("node:fs/promises");
const path = require("node:path");
const mysql = require("mysql2/promise");
const { database } = require("../src/config");

async function run() {
  const baseConfig = { ...database };
  delete baseConfig.database;
  delete baseConfig.waitForConnections;
  delete baseConfig.connectionLimit;

  const bootstrap = await mysql.createConnection(baseConfig);
  await bootstrap.query(
    `CREATE DATABASE IF NOT EXISTS \`${database.database}\`
     CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
  );
  await bootstrap.end();

  const connection = await mysql.createConnection({
    ...baseConfig,
    database: database.database,
    multipleStatements: true
  });
  const schema = await fs.readFile(path.join(process.cwd(), "database", "schema.sql"), "utf8");
  const seed = await fs.readFile(path.join(process.cwd(), "database", "seed.sql"), "utf8");

  await connection.query(schema);
  await connection.query(seed);
  await connection.end();
  console.log(`Database ${database.database} siap dengan data awal workbook Excel.`);
}

run().catch((error) => {
  console.error("Setup database gagal:", error.message);
  process.exitCode = 1;
});

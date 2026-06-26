const path = require("node:path");

require("dotenv").config({ path: path.join(process.cwd(), ".env") });

const databaseName = process.env.DB_NAME || "spk_ahp_handphone";

if (!/^[a-zA-Z0-9_]+$/.test(databaseName)) {
  throw new Error("DB_NAME hanya boleh berisi huruf, angka, dan underscore.");
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  database: {
    host: process.env.DB_HOST || "127.0.0.1",
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || "root",
    password: process.env.DB_PASSWORD || "",
    database: databaseName,
    decimalNumbers: true,
    waitForConnections: true,
    connectionLimit: 10
  }
};

import { pool } from "../../src/config/db.js";

// Seguridad: estos helpers vacían tablas, así que solo pueden correr
// contra una base de test (el nombre tiene que terminar en "_test").
const assertTestDatabase = () => {
  const databaseName = process.env.DB_NAME ?? "";

  if (!databaseName.endsWith("_test")) {
    throw new Error(
      `resetDb() solo puede correr contra una base *_test (actual: "${databaseName}"). ` +
        "Revisá que estés usando --env-file=.env.test.",
    );
  }
};

// Vacía las tablas y reinicia los AUTO_INCREMENT.
// Hay que apagar las FK porque reservas referencia a clases y usuarios.
export const resetDb = async () => {
  assertTestDatabase();

  const connection = await pool.getConnection();

  try {
    await connection.query("SET FOREIGN_KEY_CHECKS = 0");
    await connection.query("TRUNCATE TABLE reservas");
    await connection.query("TRUNCATE TABLE clases");
    await connection.query("TRUNCATE TABLE usuarios");
  } finally {
    // Se vuelve a prender aunque falle algo, para no dejar la conexión rara.
    await connection.query("SET FOREIGN_KEY_CHECKS = 1");
    connection.release();
  }
};

// Cierra el pool para que el proceso de test termine.
export const closeDb = async () => {
  await pool.end();
};

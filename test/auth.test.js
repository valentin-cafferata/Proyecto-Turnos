import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import jwt from "jsonwebtoken";
import { app } from "../src/app.js";
import { pool } from "../src/config/db.js";
import { resetDb, closeDb } from "./helpers/db.js";

beforeEach(resetDb);
after(closeDb);

const USERNAME = "valen";
const PASSWORD = "123456";

const register = (overrides = {}) =>
  request(app)
    .post("/auth/register")
    .send({ username: USERNAME, password: PASSWORD, ...overrides });

const login = (overrides = {}) =>
  request(app)
    .post("/auth/login")
    .send({ username: USERNAME, password: PASSWORD, ...overrides });

const getMe = (token) =>
  request(app).get("/auth/me").set("Authorization", `Bearer ${token}`);

const registerAndLogin = async () => {
  const registerRes = await register();
  const loginRes = await login();

  return { registerRes, loginRes, token: loginRes.body.token };
};

test("POST /auth/register crea el usuario sin devolver el hash", async () => {
  const res = await register();

  assert.equal(res.status, 201);
  assert.equal(res.body.message, "Usuario registrado");
  assert.equal(res.body.user.username, USERNAME);
  assert.equal(typeof res.body.user.id, "number");
  assert.equal("password_hash" in res.body.user, false);
});

test("POST /auth/register guarda la contraseña hasheada", async () => {
  await register();

  const [rows] = await pool.query(
    "SELECT password_hash FROM users WHERE username = ?",
    [USERNAME],
  );

  assert.equal(rows.length, 1);
  assert.notEqual(rows[0].password_hash, PASSWORD);
  assert.match(rows[0].password_hash, /^\$2[aby]\$/);
});

test("POST /auth/register con usuario repetido responde 400", async () => {
  await register();

  const res = await register();

  assert.equal(res.status, 400);
  assert.equal(res.body.message, "El nombre de usuario ya existe");
});

for (const field of ["username", "password"]) {
  test(`POST /auth/register sin ${field} responde 400`, async () => {
    const body = { username: USERNAME, password: PASSWORD };
    delete body[field];

    const res = await request(app).post("/auth/register").send(body);

    assert.equal(res.status, 400);
    assert.match(res.body.message, /Faltan datos obligatorios/);
  });
}

test("POST /auth/register con password corta responde 400", async () => {
  const res = await register({ password: "12345" });

  assert.equal(res.status, 400);
  assert.match(res.body.message, /al menos 6/);
});

test("POST /auth/login devuelve un token válido", async () => {
  const registerRes = await register();

  const res = await login();

  assert.equal(res.status, 200);
  assert.equal(res.body.user.id, registerRes.body.user.id);
  assert.equal(res.body.user.username, USERNAME);
  assert.equal(typeof res.body.token, "string");
  assert.equal("password_hash" in res.body.user, false);

  const payload = jwt.verify(res.body.token, process.env.JWT_SECRET);
  assert.equal(payload.sub, registerRes.body.user.id);
});

test("POST /auth/login con password incorrecta responde 401", async () => {
  await register();

  const res = await login({ password: "incorrecta" });

  assert.equal(res.status, 401);
  assert.equal(res.body.message, "Credenciales inválidas");
});

test("POST /auth/login con usuario inexistente responde 401", async () => {
  const res = await login();

  assert.equal(res.status, 401);
  assert.equal(res.body.message, "Credenciales inválidas");
});

for (const field of ["username", "password"]) {
  test(`POST /auth/login sin ${field} responde 400`, async () => {
    const body = { username: USERNAME, password: PASSWORD };
    delete body[field];

    const res = await request(app).post("/auth/login").send(body);

    assert.equal(res.status, 400);
    assert.match(res.body.message, /Faltan datos obligatorios/);
  });
}

test("GET /auth/me devuelve el usuario logueado", async () => {
  const { registerRes, token } = await registerAndLogin();

  const res = await getMe(token);

  assert.equal(res.status, 200);
  assert.deepEqual(res.body.user, {
    id: registerRes.body.user.id,
    username: USERNAME,
  });
});

test("GET /auth/me sin token responde 401", async () => {
  const res = await request(app).get("/auth/me");

  assert.equal(res.status, 401);
  assert.equal(res.body.message, "Token no proporcionado");
});

test("GET /auth/me con esquema distinto de Bearer responde 401", async () => {
  const res = await request(app)
    .get("/auth/me")
    .set("Authorization", "Basic abc123");

  assert.equal(res.status, 401);
  assert.equal(res.body.message, "Token no proporcionado");
});

test("GET /auth/me con token inválido responde 401", async () => {
  const res = await getMe("no-es-un-token");

  assert.equal(res.status, 401);
  assert.equal(res.body.message, "Token inválido o expirado");
});

test("GET /auth/me con token expirado responde 401", async () => {
  const registerRes = await register();
  const token = jwt.sign(
    { sub: registerRes.body.user.id },
    process.env.JWT_SECRET,
    { expiresIn: "-1s" },
  );

  const res = await getMe(token);

  assert.equal(res.status, 401);
  assert.equal(res.body.message, "Token inválido o expirado");
});

test("GET /auth/me con token firmado con otro secreto responde 401", async () => {
  const registerRes = await register();
  const token = jwt.sign({ sub: registerRes.body.user.id }, "otro-secreto");

  const res = await getMe(token);

  assert.equal(res.status, 401);
  assert.equal(res.body.message, "Token inválido o expirado");
});

test("GET /auth/me con un usuario borrado responde 401", async () => {
  const { registerRes, token } = await registerAndLogin();

  await pool.query("DELETE FROM users WHERE id = ?", [
    registerRes.body.user.id,
  ]);

  const res = await getMe(token);

  assert.equal(res.status, 401);
  assert.equal(res.body.message, "Usuario no encontrado");
});

import { test, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "../src/app.js";
import { closeDb } from "./helpers/db.js";

after(closeDb);

test("GET / responde el healthcheck", async () => {
  const res = await request(app).get("/");

  assert.equal(res.status, 200);
  assert.equal(res.body.status, "OK");
  assert.match(res.body.mensaje, /funcionando/i);
});

test("GET a una ruta inexistente responde 404 con JSON", async () => {
  const res = await request(app).get("/ruta-que-no-existe");

  assert.equal(res.status, 404);
  assert.match(res.body.mensaje, /Ruta no encontrada/);
});

test("POST con JSON malformado responde 400", async () => {
  const res = await request(app)
    .post("/clases")
    .set("Content-Type", "application/json")
    .send('{"nombre": ');

  assert.equal(res.status, 400);
  assert.ok(res.body.mensaje);
});

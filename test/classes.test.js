import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "../src/app.js";
import { resetDb, closeDb } from "./helpers/db.js";
import {
  createUser,
  tokenFor,
  authHeader,
  createClass,
  createReservation,
} from "./helpers/fixtures.js";

beforeEach(resetDb);
after(closeDb);

test("GET /classes devuelve un array vacío si no hay clases", async () => {
  const res = await request(app).get("/classes");

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
});

test("GET /classes/:id devuelve la clase con camelCase y active boolean", async () => {
  const id = await createClass({ name: "Yoga", maxCapacity: 6 });

  const res = await request(app).get(`/classes/${id}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.id, id);
  assert.equal(res.body.name, "Yoga");
  assert.equal(res.body.maxCapacity, 6);
  assert.equal(typeof res.body.active, "boolean");
  assert.equal(res.body.active, true);
});

test("GET /classes/:id inexistente responde 404", async () => {
  const res = await request(app).get("/classes/9999");

  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Clase no encontrada");
});

test("POST /classes crea con los valores por defecto", async () => {
  const res = await request(app)
    .post("/classes")
    .send({ name: "Pilates", instructor: "Ana", schedule: "Lunes 09:00" });

  assert.equal(res.status, 201);
  assert.equal(res.body.message, "Clase creada");
  assert.equal(res.body.class.name, "Pilates");
  assert.equal(res.body.class.maxCapacity, 10);
  assert.equal(res.body.class.active, true);
  assert.equal(typeof res.body.class.id, "number");
});

test("POST /classes respeta maxCapacity y active enviados", async () => {
  const res = await request(app).post("/classes").send({
    name: "Spinning",
    instructor: "Juan",
    schedule: "Martes 20:00",
    maxCapacity: 4,
    active: false,
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.class.maxCapacity, 4);
  assert.equal(res.body.class.active, false);
});

for (const field of ["name", "instructor", "schedule"]) {
  test(`POST /classes sin ${field} responde 400`, async () => {
    const body = {
      name: "Clase",
      instructor: "Instructor",
      schedule: "Lunes 10:00",
    };
    delete body[field];

    const res = await request(app).post("/classes").send(body);

    assert.equal(res.status, 400);
    assert.match(res.body.message, /Faltan datos obligatorios/);
  });
}

test("PATCH /classes/:id actualiza solo los campos enviados", async () => {
  const id = await createClass({
    name: "Original",
    instructor: "Instructor original",
    maxCapacity: 6,
  });

  const res = await request(app)
    .patch(`/classes/${id}`)
    .send({ name: "Actualizada" });

  assert.equal(res.status, 200);
  assert.equal(res.body.message, "Clase actualizada");
  assert.equal(res.body.class.name, "Actualizada");
  assert.equal(res.body.class.instructor, "Instructor original");
  assert.equal(res.body.class.maxCapacity, 6);
  assert.equal(res.body.class.active, true);
});

test("PATCH /classes/:id puede desactivar la clase", async () => {
  const id = await createClass();

  const res = await request(app)
    .patch(`/classes/${id}`)
    .send({ active: false });

  assert.equal(res.status, 200);
  assert.equal(res.body.class.active, false);
});

test("PATCH /classes/:id inexistente responde 404", async () => {
  const res = await request(app)
    .patch("/classes/9999")
    .send({ name: "No existe" });

  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Clase no encontrada");
});

test("DELETE /classes/:id elimina la clase", async () => {
  const id = await createClass();

  const res = await request(app).delete(`/classes/${id}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.message, "Clase eliminada");

  const responseAfterDelete = await request(app).get(`/classes/${id}`);
  assert.equal(responseAfterDelete.status, 404);
});

test("DELETE /classes/:id inexistente responde 404", async () => {
  const res = await request(app).delete("/classes/9999");

  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Clase no encontrada");
});

test("DELETE /classes/:id elimina en cascada sus reservas", async () => {
  const user = await createUser();
  const classId = await createClass();
  await createReservation({ classId, userId: user.id });

  const res = await request(app).delete(`/classes/${classId}`);

  assert.equal(res.status, 200);

  const reservations = await request(app)
    .get("/reservations")
    .set(authHeader(tokenFor(user)));
  assert.deepEqual(reservations.body, []);
});

import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "../src/app.js";
import { resetDb, closeDb } from "./helpers/db.js";
import { createClass, createReservation } from "./helpers/fixtures.js";

beforeEach(resetDb);
after(closeDb);

test("GET /clases devuelve un array vacío si no hay clases", async () => {
  const res = await request(app).get("/clases");

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
});

test("GET /clases/:id devuelve la clase con camelCase y activo boolean", async () => {
  const id = await createClass({ name: "Yoga", maxCapacity: 6 });

  const res = await request(app).get(`/clases/${id}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.id, id);
  assert.equal(res.body.nombre, "Yoga");
  assert.equal(res.body.cupoMaximo, 6);
  assert.equal(typeof res.body.activo, "boolean");
  assert.equal(res.body.activo, true);
});

test("GET /clases/:id inexistente responde 404", async () => {
  const res = await request(app).get("/clases/9999");

  assert.equal(res.status, 404);
  assert.equal(res.body.mensaje, "Clase no encontrada");
});

test("POST /clases crea con los valores por defecto", async () => {
  const res = await request(app)
    .post("/clases")
    .send({ nombre: "Pilates", instructor: "Ana", horario: "Lunes 09:00" });

  assert.equal(res.status, 201);
  assert.equal(res.body.mensaje, "Clase creada");
  assert.equal(res.body.clase.nombre, "Pilates");
  assert.equal(res.body.clase.cupoMaximo, 10);
  assert.equal(res.body.clase.activo, true);
  assert.equal(typeof res.body.clase.id, "number");
});

test("POST /clases respeta cupoMaximo y activo enviados", async () => {
  const res = await request(app).post("/clases").send({
    nombre: "Spinning",
    instructor: "Juan",
    horario: "Martes 20:00",
    cupoMaximo: 4,
    activo: false,
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.clase.cupoMaximo, 4);
  assert.equal(res.body.clase.activo, false);
});

for (const field of ["nombre", "instructor", "horario"]) {
  test(`POST /clases sin ${field} responde 400`, async () => {
    const body = {
      nombre: "Clase",
      instructor: "Instructor",
      horario: "Lunes 10:00",
    };
    delete body[field];

    const res = await request(app).post("/clases").send(body);

    assert.equal(res.status, 400);
    assert.match(res.body.mensaje, /Faltan datos obligatorios/);
  });
}

test("PATCH /clases/:id actualiza solo los campos enviados", async () => {
  const id = await createClass({
    name: "Original",
    instructor: "Instructor original",
    maxCapacity: 6,
  });

  const res = await request(app)
    .patch(`/clases/${id}`)
    .send({ nombre: "Actualizada" });

  assert.equal(res.status, 200);
  assert.equal(res.body.mensaje, "Clase actualizada");
  assert.equal(res.body.clase.nombre, "Actualizada");
  assert.equal(res.body.clase.instructor, "Instructor original");
  assert.equal(res.body.clase.cupoMaximo, 6);
  assert.equal(res.body.clase.activo, true);
});

test("PATCH /clases/:id puede desactivar la clase", async () => {
  const id = await createClass();

  const res = await request(app)
    .patch(`/clases/${id}`)
    .send({ activo: false });

  assert.equal(res.status, 200);
  assert.equal(res.body.clase.activo, false);
});

test("PATCH /clases/:id inexistente responde 404", async () => {
  const res = await request(app)
    .patch("/clases/9999")
    .send({ nombre: "No existe" });

  assert.equal(res.status, 404);
  assert.equal(res.body.mensaje, "Clase no encontrada");
});

test("DELETE /clases/:id elimina la clase", async () => {
  const id = await createClass();

  const res = await request(app).delete(`/clases/${id}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.mensaje, "Clase eliminada");

  const responseAfterDelete = await request(app).get(`/clases/${id}`);
  assert.equal(responseAfterDelete.status, 404);
});

test("DELETE /clases/:id inexistente responde 404", async () => {
  const res = await request(app).delete("/clases/9999");

  assert.equal(res.status, 404);
  assert.equal(res.body.mensaje, "Clase no encontrada");
});

test("DELETE /clases/:id elimina en cascada sus reservas", async () => {
  const classId = await createClass();
  await createReservation({ classId });

  const res = await request(app).delete(`/clases/${classId}`);

  assert.equal(res.status, 200);

  const reservations = await request(app).get("/reservas");
  assert.deepEqual(reservations.body, []);
});

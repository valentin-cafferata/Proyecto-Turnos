import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "../src/app.js";
import { resetDb, closeDb } from "./helpers/db.js";
import { createClass, createReservation } from "./helpers/fixtures.js";

beforeEach(resetDb);
after(closeDb);

test("GET /reservations devuelve un array vacío si no hay reservas", async () => {
  const res = await request(app).get("/reservations");

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
});

test("GET /reservations/:id devuelve la reserva con camelCase", async () => {
  const classId = await createClass();
  const id = await createReservation({
    classId,
    clientName: "Lucía Gómez",
    date: "2026-11-27",
  });

  const res = await request(app).get(`/reservations/${id}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.id, id);
  assert.equal(res.body.classId, classId);
  assert.equal(res.body.clientName, "Lucía Gómez");
  assert.equal(res.body.date, "2026-11-27");
  assert.equal(res.body.status, "confirmed");
});

test("GET /reservations/:id inexistente responde 404", async () => {
  const res = await request(app).get("/reservations/9999");

  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Reserva no encontrada");
});

test("POST /reservations crea la reserva confirmed por defecto", async () => {
  const classId = await createClass();

  const res = await request(app).post("/reservations").send({
    classId,
    clientName: "Mateo Díaz",
    date: "2026-11-27",
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.message, "Reserva creada");
  assert.equal(res.body.reservation.classId, classId);
  assert.equal(res.body.reservation.clientName, "Mateo Díaz");
  assert.equal(res.body.reservation.date, "2026-11-27");
  assert.equal(res.body.reservation.status, "confirmed");
});

test("POST /reservations respeta el estado cancelled", async () => {
  const classId = await createClass();

  const res = await request(app).post("/reservations").send({
    classId,
    clientName: "Sofía Pérez",
    date: "2026-11-28",
    status: "cancelled",
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.reservation.status, "cancelled");
});

for (const field of ["classId", "clientName", "date"]) {
  test(`POST /reservations sin ${field} responde 400`, async () => {
    const classId = await createClass();
    const body = {
      classId,
      clientName: "Cliente",
      date: "2026-11-27",
    };
    delete body[field];

    const res = await request(app).post("/reservations").send(body);

    assert.equal(res.status, 400);
    assert.match(res.body.message, /Faltan datos obligatorios/);
  });
}

for (const invalidDate of ["27-11-2026", "2026-02-30", "2026-13-01"]) {
  test(`POST /reservations con fecha inválida "${invalidDate}" responde 400`, async () => {
    const classId = await createClass();

    const res = await request(app)
      .post("/reservations")
      .send({ classId, clientName: "Cliente", date: invalidDate });

    assert.equal(res.status, 400);
    assert.match(res.body.message, /YYYY-MM-DD/);
  });
}

test("POST /reservations con estado inválido responde 400", async () => {
  const classId = await createClass();

  const res = await request(app).post("/reservations").send({
    classId,
    clientName: "Cliente",
    date: "2026-11-27",
    status: "pending",
  });

  assert.equal(res.status, 400);
  assert.match(res.body.message, /confirmed.*cancelled/);
});

test("POST /reservations con classId no entero responde 400", async () => {
  const res = await request(app).post("/reservations").send({
    classId: "abc",
    clientName: "Cliente",
    date: "2026-11-27",
  });

  assert.equal(res.status, 400);
  assert.match(res.body.message, /número entero/);
});

test("POST /reservations con clase inexistente responde 404", async () => {
  const res = await request(app).post("/reservations").send({
    classId: 9999,
    clientName: "Cliente",
    date: "2026-11-27",
  });

  assert.equal(res.status, 404);
  assert.equal(res.body.message, "La clase indicada no existe");
});

test("POST /reservations con clase inactiva responde 400", async () => {
  const classId = await createClass({ active: false });

  const res = await request(app).post("/reservations").send({
    classId,
    clientName: "Cliente",
    date: "2026-11-27",
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.message, "La clase no está activa");
});

test("POST /reservations sin cupo disponible responde 400", async () => {
  const classId = await createClass({ maxCapacity: 1 });
  await createReservation({ classId });

  const res = await request(app).post("/reservations").send({
    classId,
    clientName: "Otro cliente",
    date: "2026-11-27",
  });

  assert.equal(res.status, 400);
  assert.match(res.body.message, /No quedan cupos/);
});

test("POST /reservations con un cupo libre responde 201", async () => {
  const classId = await createClass({ maxCapacity: 2 });
  await createReservation({ classId });

  const res = await request(app).post("/reservations").send({
    classId,
    clientName: "Otro cliente",
    date: "2026-11-27",
  });

  assert.equal(res.status, 201);
});

test("POST /reservations no cuenta las reservas cancelled para el cupo", async () => {
  const classId = await createClass({ maxCapacity: 1 });
  await createReservation({ classId, status: "cancelled" });

  const res = await request(app).post("/reservations").send({
    classId,
    clientName: "Cliente nuevo",
    date: "2026-11-27",
  });

  assert.equal(res.status, 201);
});

test("PATCH /reservations/:id con fecha inválida responde 400", async () => {
  const classId = await createClass();
  const id = await createReservation({ classId });

  const res = await request(app)
    .patch(`/reservations/${id}`)
    .send({ date: "2026-02-30" });

  assert.equal(res.status, 400);
  assert.match(res.body.message, /YYYY-MM-DD/);
});

test("PATCH /reservations/:id con estado inválido responde 400", async () => {
  const classId = await createClass();
  const id = await createReservation({ classId });

  const res = await request(app)
    .patch(`/reservations/${id}`)
    .send({ status: "pending" });

  assert.equal(res.status, 400);
  assert.match(res.body.message, /confirmed.*cancelled/);
});

test("PATCH /reservations/:id inexistente responde 404", async () => {
  const res = await request(app)
    .patch("/reservations/9999")
    .send({ clientName: "No existe" });

  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Reserva no encontrada");
});

test("PATCH /reservations/:id con clase inexistente responde 404", async () => {
  const classId = await createClass();
  const id = await createReservation({ classId });

  const res = await request(app)
    .patch(`/reservations/${id}`)
    .send({ classId: 9999 });

  assert.equal(res.status, 404);
  assert.equal(res.body.message, "La clase indicada no existe");
});

test("PATCH /reservations/:id actualiza solo los campos enviados", async () => {
  const classId = await createClass();
  const id = await createReservation({
    classId,
    clientName: "Original",
    date: "2026-11-27",
  });

  const res = await request(app)
    .patch(`/reservations/${id}`)
    .send({ clientName: "Actualizado" });

  assert.equal(res.status, 200);
  assert.equal(res.body.message, "Reserva actualizada");
  assert.equal(res.body.reservation.clientName, "Actualizado");
  assert.equal(res.body.reservation.date, "2026-11-27");
  assert.equal(res.body.reservation.status, "confirmed");
  assert.equal(res.body.reservation.classId, classId);
});

test("PATCH /reservations/:id puede cambiar de clase", async () => {
  const originalClass = await createClass({ name: "Original" });
  const newClass = await createClass({ name: "Nueva" });
  const id = await createReservation({ classId: originalClass });

  const res = await request(app)
    .patch(`/reservations/${id}`)
    .send({ classId: newClass });

  assert.equal(res.status, 200);
  assert.equal(res.body.reservation.classId, newClass);
});

test("DELETE /reservations/:id elimina la reserva", async () => {
  const classId = await createClass();
  const id = await createReservation({ classId });

  const res = await request(app).delete(`/reservations/${id}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.message, "Reserva eliminada");

  const responseAfterDelete = await request(app).get(`/reservations/${id}`);
  assert.equal(responseAfterDelete.status, 404);
});

test("DELETE /reservations/:id inexistente responde 404", async () => {
  const res = await request(app).delete("/reservations/9999");

  assert.equal(res.status, 404);
  assert.equal(res.body.message, "Reserva no encontrada");
});

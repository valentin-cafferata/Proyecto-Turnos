import { test, beforeEach, after } from "node:test";
import assert from "node:assert/strict";
import request from "supertest";
import { app } from "../src/app.js";
import { resetDb, closeDb } from "./helpers/db.js";
import { crearClase, crearReserva } from "./helpers/fixtures.js";

beforeEach(resetDb);
after(closeDb);

test("GET /reservas devuelve un array vacío si no hay reservas", async () => {
  const res = await request(app).get("/reservas");

  assert.equal(res.status, 200);
  assert.deepEqual(res.body, []);
});

test("GET /reservas/:id devuelve la reserva con camelCase", async () => {
  const claseId = await crearClase();
  const id = await crearReserva({
    claseId,
    nombreCliente: "Lucía Gómez",
    fecha: "2026-11-27",
  });

  const res = await request(app).get(`/reservas/${id}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.id, id);
  assert.equal(res.body.claseId, claseId);
  assert.equal(res.body.nombreCliente, "Lucía Gómez");
  assert.equal(res.body.fecha, "2026-11-27");
  assert.equal(res.body.estado, "confirmada");
});

test("GET /reservas/:id inexistente responde 404", async () => {
  const res = await request(app).get("/reservas/9999");

  assert.equal(res.status, 404);
  assert.equal(res.body.mensaje, "Reserva no encontrada");
});

test("POST /reservas crea la reserva confirmada por defecto", async () => {
  const claseId = await crearClase();

  const res = await request(app).post("/reservas").send({
    claseId,
    nombreCliente: "Mateo Díaz",
    fecha: "2026-11-27",
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.mensaje, "Reserva creada");
  assert.equal(res.body.reserva.claseId, claseId);
  assert.equal(res.body.reserva.nombreCliente, "Mateo Díaz");
  assert.equal(res.body.reserva.fecha, "2026-11-27");
  assert.equal(res.body.reserva.estado, "confirmada");
});

test("POST /reservas respeta el estado cancelada", async () => {
  const claseId = await crearClase();

  const res = await request(app).post("/reservas").send({
    claseId,
    nombreCliente: "Sofía Pérez",
    fecha: "2026-11-28",
    estado: "cancelada",
  });

  assert.equal(res.status, 201);
  assert.equal(res.body.reserva.estado, "cancelada");
});

for (const campo of ["claseId", "nombreCliente", "fecha"]) {
  test(`POST /reservas sin ${campo} responde 400`, async () => {
    const claseId = await crearClase();
    const body = {
      claseId,
      nombreCliente: "Cliente",
      fecha: "2026-11-27",
    };
    delete body[campo];

    const res = await request(app).post("/reservas").send(body);

    assert.equal(res.status, 400);
    assert.match(res.body.mensaje, /Faltan datos obligatorios/);
  });
}

for (const fecha of ["27-11-2026", "2026-02-30", "2026-13-01"]) {
  test(`POST /reservas con fecha inválida "${fecha}" responde 400`, async () => {
    const claseId = await crearClase();

    const res = await request(app)
      .post("/reservas")
      .send({ claseId, nombreCliente: "Cliente", fecha });

    assert.equal(res.status, 400);
    assert.match(res.body.mensaje, /YYYY-MM-DD/);
  });
}

test("POST /reservas con estado inválido responde 400", async () => {
  const claseId = await crearClase();

  const res = await request(app).post("/reservas").send({
    claseId,
    nombreCliente: "Cliente",
    fecha: "2026-11-27",
    estado: "pendiente",
  });

  assert.equal(res.status, 400);
  assert.match(res.body.mensaje, /confirmada.*cancelada/);
});

test("POST /reservas con claseId no entero responde 400", async () => {
  const res = await request(app).post("/reservas").send({
    claseId: "abc",
    nombreCliente: "Cliente",
    fecha: "2026-11-27",
  });

  assert.equal(res.status, 400);
  assert.match(res.body.mensaje, /número entero/);
});

test("POST /reservas con clase inexistente responde 404", async () => {
  const res = await request(app).post("/reservas").send({
    claseId: 9999,
    nombreCliente: "Cliente",
    fecha: "2026-11-27",
  });

  assert.equal(res.status, 404);
  assert.equal(res.body.mensaje, "La clase indicada no existe");
});

test("POST /reservas con clase inactiva responde 400", async () => {
  const claseId = await crearClase({ activo: false });

  const res = await request(app).post("/reservas").send({
    claseId,
    nombreCliente: "Cliente",
    fecha: "2026-11-27",
  });

  assert.equal(res.status, 400);
  assert.equal(res.body.mensaje, "La clase no está activa");
});

test("POST /reservas sin cupo disponible responde 400", async () => {
  const claseId = await crearClase({ cupoMaximo: 1 });
  await crearReserva({ claseId });

  const res = await request(app).post("/reservas").send({
    claseId,
    nombreCliente: "Otro cliente",
    fecha: "2026-11-27",
  });

  assert.equal(res.status, 400);
  assert.match(res.body.mensaje, /No quedan cupos/);
});

test("POST /reservas con un cupo libre responde 201", async () => {
  const claseId = await crearClase({ cupoMaximo: 2 });
  await crearReserva({ claseId });

  const res = await request(app).post("/reservas").send({
    claseId,
    nombreCliente: "Otro cliente",
    fecha: "2026-11-27",
  });

  assert.equal(res.status, 201);
});

test("POST /reservas no cuenta las reservas canceladas para el cupo", async () => {
  const claseId = await crearClase({ cupoMaximo: 1 });
  await crearReserva({ claseId, estado: "cancelada" });

  const res = await request(app).post("/reservas").send({
    claseId,
    nombreCliente: "Cliente nuevo",
    fecha: "2026-11-27",
  });

  assert.equal(res.status, 201);
});

test("PATCH /reservas/:id con fecha inválida responde 400", async () => {
  const claseId = await crearClase();
  const id = await crearReserva({ claseId });

  const res = await request(app)
    .patch(`/reservas/${id}`)
    .send({ fecha: "2026-02-30" });

  assert.equal(res.status, 400);
  assert.match(res.body.mensaje, /YYYY-MM-DD/);
});

test("PATCH /reservas/:id con estado inválido responde 400", async () => {
  const claseId = await crearClase();
  const id = await crearReserva({ claseId });

  const res = await request(app)
    .patch(`/reservas/${id}`)
    .send({ estado: "pendiente" });

  assert.equal(res.status, 400);
  assert.match(res.body.mensaje, /confirmada.*cancelada/);
});

test("PATCH /reservas/:id inexistente responde 404", async () => {
  const res = await request(app)
    .patch("/reservas/9999")
    .send({ nombreCliente: "No existe" });

  assert.equal(res.status, 404);
  assert.equal(res.body.mensaje, "Reserva no encontrada");
});

test("PATCH /reservas/:id con clase inexistente responde 404", async () => {
  const claseId = await crearClase();
  const id = await crearReserva({ claseId });

  const res = await request(app)
    .patch(`/reservas/${id}`)
    .send({ claseId: 9999 });

  assert.equal(res.status, 404);
  assert.equal(res.body.mensaje, "La clase indicada no existe");
});

test("PATCH /reservas/:id actualiza solo los campos enviados", async () => {
  const claseId = await crearClase();
  const id = await crearReserva({
    claseId,
    nombreCliente: "Original",
    fecha: "2026-11-27",
  });

  const res = await request(app)
    .patch(`/reservas/${id}`)
    .send({ nombreCliente: "Actualizado" });

  assert.equal(res.status, 200);
  assert.equal(res.body.mensaje, "Reserva actualizada");
  assert.equal(res.body.reserva.nombreCliente, "Actualizado");
  assert.equal(res.body.reserva.fecha, "2026-11-27");
  assert.equal(res.body.reserva.estado, "confirmada");
  assert.equal(res.body.reserva.claseId, claseId);
});

test("PATCH /reservas/:id puede cambiar de clase", async () => {
  const claseOriginal = await crearClase({ nombre: "Original" });
  const claseNueva = await crearClase({ nombre: "Nueva" });
  const id = await crearReserva({ claseId: claseOriginal });

  const res = await request(app)
    .patch(`/reservas/${id}`)
    .send({ claseId: claseNueva });

  assert.equal(res.status, 200);
  assert.equal(res.body.reserva.claseId, claseNueva);
});

test("DELETE /reservas/:id elimina la reserva", async () => {
  const claseId = await crearClase();
  const id = await crearReserva({ claseId });

  const res = await request(app).delete(`/reservas/${id}`);

  assert.equal(res.status, 200);
  assert.equal(res.body.mensaje, "Reserva eliminada");

  const despues = await request(app).get(`/reservas/${id}`);
  assert.equal(despues.status, 404);
});

test("DELETE /reservas/:id inexistente responde 404", async () => {
  const res = await request(app).delete("/reservas/9999");

  assert.equal(res.status, 404);
  assert.equal(res.body.mensaje, "Reserva no encontrada");
});

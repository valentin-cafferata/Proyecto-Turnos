import { pool } from "../../src/config/db.js";

// Inserta una clase directamente en la DB y devuelve su id.
// Sirve para preparar el escenario sin depender del endpoint POST.
export const createClass = async (overrides = {}) => {
  const {
    name = "Clase de prueba",
    instructor = "Instructor de prueba",
    schedule = "Lunes 10:00",
    maxCapacity = 10,
    active = true,
  } = overrides;

  const [result] = await pool.query(
    "INSERT INTO classes (name, instructor, schedule, max_capacity, active) VALUES (?, ?, ?, ?, ?)",
    [name, instructor, schedule, maxCapacity, active],
  );

  return result.insertId;
};

// Inserta una reserva directamente en la DB y devuelve su id.
// TODO (Etapa 4): agregar userId cuando los tests creen usuarios.
export const createReservation = async (overrides = {}) => {
  const {
    classId,
    clientName = "Cliente de prueba",
    date = "2026-11-27",
    status = "confirmed",
  } = overrides;

  if (classId === undefined) {
    throw new Error("createReservation() requiere classId");
  }

  const [result] = await pool.query(
    "INSERT INTO reservations (class_id, client_name, date, status) VALUES (?, ?, ?, ?)",
    [classId, clientName, date, status],
  );

  return result.insertId;
};

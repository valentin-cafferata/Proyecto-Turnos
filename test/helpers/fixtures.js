import { pool } from "../../src/config/db.js";

// Inserta una clase directamente en la DB y devuelve su id.
// Sirve para preparar el escenario sin depender del endpoint POST.
export const crearClase = async (overrides = {}) => {
  const {
    nombre = "Clase de prueba",
    instructor = "Instructor de prueba",
    horario = "Lunes 10:00",
    cupoMaximo = 10,
    activo = true,
  } = overrides;

  const [result] = await pool.query(
    "INSERT INTO clases (nombre, instructor, horario, cupo_maximo, activo) VALUES (?, ?, ?, ?, ?)",
    [nombre, instructor, horario, cupoMaximo, activo],
  );

  return result.insertId;
};

// Inserta una reserva directamente en la DB y devuelve su id.
export const crearReserva = async (overrides = {}) => {
  const {
    claseId,
    nombreCliente = "Cliente de prueba",
    fecha = "2026-11-27",
    estado = "confirmada",
  } = overrides;

  if (claseId === undefined) {
    throw new Error("crearReserva() requiere claseId");
  }

  const [result] = await pool.query(
    "INSERT INTO reservas (clase_id, nombre_cliente, fecha, estado) VALUES (?, ?, ?, ?)",
    [claseId, nombreCliente, fecha, estado],
  );

  return result.insertId;
};

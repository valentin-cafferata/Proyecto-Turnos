import { pool } from "../config/db.js";

const VALID_STATES = ["confirmada", "cancelada"];

const SELECT_RESERVATION = `
  SELECT id, clase_id AS claseId, nombre_cliente AS nombreCliente, fecha, estado
  FROM reservas
`;

const isValidDate = (date) => {
  if (typeof date !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return false;
  }

  const parsedDate = new Date(`${date}T00:00:00Z`);

  return (
    !Number.isNaN(parsedDate.getTime()) &&
    parsedDate.toISOString().slice(0, 10) === date
  );
};

// 1. READ ALL: Obtener todas las reservas
export const listReservations = async (req, res) => {
  const [rows] = await pool.query(`${SELECT_RESERVATION} ORDER BY id`);
  res.status(200).json(rows);
};

// 2. READ ONE: Obtener una reserva por ID
export const getReservationById = async (req, res) => {
  const [rows] = await pool.query(`${SELECT_RESERVATION} WHERE id = ?`, [
    Number(req.params.id),
  ]);

  if (rows.length === 0) {
    return res.status(404).json({ mensaje: "Reserva no encontrada" });
  }

  res.status(200).json(rows[0]);
};

// 3. CREATE: Crear una reserva nueva validando existencia, estado y cupo de la clase
export const createReservation = async (req, res) => {
  const {
    claseId: classId,
    nombreCliente: clientName,
    fecha: date,
    estado: status,
  } = req.body || {};

  if (!classId || !clientName || !date) {
    return res.status(400).json({
      mensaje: "Faltan datos obligatorios (claseId, nombreCliente, fecha)",
    });
  }

  if (!isValidDate(date)) {
    return res
      .status(400)
      .json({ mensaje: "La fecha debe tener formato YYYY-MM-DD" });
  }

  if (status !== undefined && !VALID_STATES.includes(status)) {
    return res
      .status(400)
      .json({ mensaje: "El estado debe ser 'confirmada' o 'cancelada'" });
  }

  const numericClassId = Number(classId);

  if (!Number.isInteger(numericClassId)) {
    return res
      .status(400)
      .json({ mensaje: "claseId debe ser un número entero" });
  }

  const [classRows] = await pool.query(
    "SELECT id, activo, cupo_maximo AS cupoMaximo FROM clases WHERE id = ?",
    [numericClassId],
  );

  if (classRows.length === 0) {
    return res.status(404).json({ mensaje: "La clase indicada no existe" });
  }

  const classRecord = classRows[0];

  if (!classRecord.activo) {
    return res.status(400).json({ mensaje: "La clase no está activa" });
  }

  const [capacityRows] = await pool.query(
    `SELECT COUNT(*) AS occupied
     FROM reservas
     WHERE clase_id = ? AND estado = 'confirmada'`,
    [numericClassId],
  );

  if (Number(capacityRows[0].occupied) >= classRecord.cupoMaximo) {
    return res
      .status(400)
      .json({ mensaje: "No quedan cupos disponibles para esta clase" });
  }

  const [result] = await pool.query(
    `INSERT INTO reservas (clase_id, nombre_cliente, fecha, estado)
     VALUES (?, ?, ?, ?)`,
    [numericClassId, clientName, date, status ?? "confirmada"],
  );

  const [rows] = await pool.query(`${SELECT_RESERVATION} WHERE id = ?`, [
    result.insertId,
  ]);

  res.status(201).json({ mensaje: "Reserva creada", reserva: rows[0] });
};

// 4. UPDATE: Actualizar una reserva existente
export const updateReservation = async (req, res) => {
  const id = Number(req.params.id);
  const {
    claseId: classId,
    nombreCliente: clientName,
    fecha: date,
    estado: status,
  } = req.body || {};

  if (date !== undefined && !isValidDate(date)) {
    return res
      .status(400)
      .json({ mensaje: "La fecha debe tener formato YYYY-MM-DD" });
  }

  if (status !== undefined && !VALID_STATES.includes(status)) {
    return res
      .status(400)
      .json({ mensaje: "El estado debe ser 'confirmada' o 'cancelada'" });
  }

  const [rows] = await pool.query(`${SELECT_RESERVATION} WHERE id = ?`, [id]);

  if (rows.length === 0) {
    return res.status(404).json({ mensaje: "Reserva no encontrada" });
  }

  const current = rows[0];
  let newClassId = current.claseId;

  if (classId !== undefined) {
    const numericClassId = Number(classId);

    if (!Number.isInteger(numericClassId)) {
      return res
        .status(400)
        .json({ mensaje: "claseId debe ser un número entero" });
    }

    const [classRows] = await pool.query(
      "SELECT id FROM clases WHERE id = ?",
      [numericClassId],
    );

    if (classRows.length === 0) {
      return res.status(404).json({ mensaje: "La clase indicada no existe" });
    }

    newClassId = numericClassId;
  }

  await pool.query(
    `UPDATE reservas
     SET clase_id = ?, nombre_cliente = ?, fecha = ?, estado = ?
     WHERE id = ?`,
    [
      newClassId,
      clientName ?? current.nombreCliente,
      date ?? current.fecha,
      status ?? current.estado,
      id,
    ],
  );

  const [updated] = await pool.query(`${SELECT_RESERVATION} WHERE id = ?`, [id]);

  res.status(200).json({ mensaje: "Reserva actualizada", reserva: updated[0] });
};

// 5. DELETE: Eliminar una reserva
export const deleteReservation = async (req, res) => {
  const id = Number(req.params.id);
  const [rows] = await pool.query(`${SELECT_RESERVATION} WHERE id = ?`, [id]);

  if (rows.length === 0) {
    return res.status(404).json({ mensaje: "Reserva no encontrada" });
  }

  await pool.query("DELETE FROM reservas WHERE id = ?", [id]);
  res.status(200).json({ mensaje: "Reserva eliminada" });
};

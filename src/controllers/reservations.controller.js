import { pool } from "../config/db.js";

const VALID_STATUSES = ["confirmed", "cancelled"];

const SELECT_RESERVATION = `
  SELECT id, class_id AS classId, user_id AS userId, client_name AS clientName,
         date, status
  FROM reservations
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

// 1. READ ALL: Obtener solo las reservas del usuario logueado
export const listReservations = async (req, res) => {
  const [rows] = await pool.query(
    `${SELECT_RESERVATION} WHERE user_id = ? ORDER BY id`,
    [req.user.id],
  );
  res.status(200).json(rows);
};

// 2. READ ONE: Obtener una reserva propia por ID
export const getReservationById = async (req, res) => {
  const [rows] = await pool.query(
    `${SELECT_RESERVATION} WHERE id = ? AND user_id = ?`,
    [Number(req.params.id), req.user.id],
  );

  if (rows.length === 0) {
    return res.status(404).json({ message: "Reserva no encontrada" });
  }

  res.status(200).json(rows[0]);
};

// 3. CREATE: Crear una reserva nueva validando existencia, estado y cupo de la clase
export const createReservation = async (req, res) => {
  const {
    classId,
    clientName,
    date,
    status,
  } = req.body || {};

  if (!classId || !clientName || !date) {
    return res.status(400).json({
      message: "Faltan datos obligatorios (classId, clientName, date)",
    });
  }

  if (!isValidDate(date)) {
    return res
      .status(400)
      .json({ message: "La fecha debe tener formato YYYY-MM-DD" });
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    return res
      .status(400)
      .json({ message: "El estado debe ser 'confirmed' o 'cancelled'" });
  }

  const numericClassId = Number(classId);

  if (!Number.isInteger(numericClassId)) {
    return res
      .status(400)
      .json({ message: "classId debe ser un número entero" });
  }

  const [classRows] = await pool.query(
    "SELECT id, active, max_capacity AS maxCapacity FROM classes WHERE id = ?",
    [numericClassId],
  );

  if (classRows.length === 0) {
    return res.status(404).json({ message: "La clase indicada no existe" });
  }

  const classRecord = classRows[0];

  if (!classRecord.active) {
    return res.status(400).json({ message: "La clase no está activa" });
  }

  const [capacityRows] = await pool.query(
    `SELECT COUNT(*) AS occupied
     FROM reservations
     WHERE class_id = ? AND status = 'confirmed'`,
    [numericClassId],
  );

  if (Number(capacityRows[0].occupied) >= classRecord.maxCapacity) {
    return res
      .status(400)
      .json({ message: "No quedan cupos disponibles para esta clase" });
  }

  // El dueño sale siempre del token, nunca del body.
  const [result] = await pool.query(
    `INSERT INTO reservations (class_id, user_id, client_name, date, status)
     VALUES (?, ?, ?, ?, ?)`,
    [numericClassId, req.user.id, clientName, date, status ?? "confirmed"],
  );

  const [rows] = await pool.query(
    `${SELECT_RESERVATION} WHERE id = ? AND user_id = ?`,
    [result.insertId, req.user.id],
  );

  res.status(201).json({ message: "Reserva creada", reservation: rows[0] });
};

// 4. UPDATE: Actualizar una reserva existente
export const updateReservation = async (req, res) => {
  const id = Number(req.params.id);
  const {
    classId,
    clientName,
    date,
    status,
  } = req.body || {};

  if (date !== undefined && !isValidDate(date)) {
    return res
      .status(400)
      .json({ message: "La fecha debe tener formato YYYY-MM-DD" });
  }

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    return res
      .status(400)
      .json({ message: "El estado debe ser 'confirmed' o 'cancelled'" });
  }

  const [rows] = await pool.query(
    `${SELECT_RESERVATION} WHERE id = ? AND user_id = ?`,
    [id, req.user.id],
  );

  if (rows.length === 0) {
    return res.status(404).json({ message: "Reserva no encontrada" });
  }

  const current = rows[0];
  let newClassId = current.classId;

  if (classId !== undefined) {
    const numericClassId = Number(classId);

    if (!Number.isInteger(numericClassId)) {
      return res
        .status(400)
        .json({ message: "classId debe ser un número entero" });
    }

    const [classRows] = await pool.query(
      "SELECT id FROM classes WHERE id = ?",
      [numericClassId],
    );

    if (classRows.length === 0) {
      return res.status(404).json({ message: "La clase indicada no existe" });
    }

    newClassId = numericClassId;
  }

  await pool.query(
    `UPDATE reservations
     SET class_id = ?, client_name = ?, date = ?, status = ?
     WHERE id = ? AND user_id = ?`,
    [
      newClassId,
      clientName ?? current.clientName,
      date ?? current.date,
      status ?? current.status,
      id,
      req.user.id,
    ],
  );

  const [updated] = await pool.query(
    `${SELECT_RESERVATION} WHERE id = ? AND user_id = ?`,
    [id, req.user.id],
  );

  res.status(200).json({ message: "Reserva actualizada", reservation: updated[0] });
};

// 5. DELETE: Eliminar una reserva propia
export const deleteReservation = async (req, res) => {
  const id = Number(req.params.id);
  const [rows] = await pool.query(
    `${SELECT_RESERVATION} WHERE id = ? AND user_id = ?`,
    [id, req.user.id],
  );

  if (rows.length === 0) {
    return res.status(404).json({ message: "Reserva no encontrada" });
  }

  await pool.query("DELETE FROM reservations WHERE id = ? AND user_id = ?", [
    id,
    req.user.id,
  ]);
  res.status(200).json({ message: "Reserva eliminada" });
};

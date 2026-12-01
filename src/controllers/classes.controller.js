import { pool } from "../config/db.js";

const SELECT_CLASS = `
  SELECT id, name, instructor, schedule, max_capacity AS maxCapacity, active
  FROM classes
`;

const mapClass = (classRow) => ({
  ...classRow,
  active: Boolean(classRow.active),
});

export const listClasses = async (req, res) => {
  const [rows] = await pool.query(`${SELECT_CLASS} ORDER BY id`);
  res.json(rows.map(mapClass));
};

export const getClassById = async (req, res) => {
  const [rows] = await pool.query(`${SELECT_CLASS} WHERE id = ?`, [
    Number(req.params.id),
  ]);

  if (rows.length === 0) {
    return res.status(404).json({ message: "Clase no encontrada" });
  }

  res.json(mapClass(rows[0]));
};

export const createClass = async (req, res) => {
  const {
    name,
    instructor,
    schedule,
    maxCapacity,
    active,
  } = req.body || {};

  if (!name || !instructor || !schedule) {
    return res.status(400).json({
      message: "Faltan datos obligatorios (name, instructor, schedule)",
    });
  }

  const [result] = await pool.query(
    "INSERT INTO classes (name, instructor, schedule, max_capacity, active) VALUES (?, ?, ?, ?, ?)",
    [
      name,
      instructor,
      schedule,
      maxCapacity ?? 10,
      active !== undefined ? Boolean(active) : true,
    ],
  );

  const [rows] = await pool.query(`${SELECT_CLASS} WHERE id = ?`, [
    result.insertId,
  ]);

  res.status(201).json({ message: "Clase creada", class: mapClass(rows[0]) });
};

export const updateClass = async (req, res) => {
  const id = Number(req.params.id);
  const {
    name,
    instructor,
    schedule,
    maxCapacity,
    active,
  } = req.body || {};

  const [rows] = await pool.query(`${SELECT_CLASS} WHERE id = ?`, [id]);

  if (rows.length === 0) {
    return res.status(404).json({ message: "Clase no encontrada" });
  }

  const current = mapClass(rows[0]);

  await pool.query(
    `UPDATE classes
     SET name = ?, instructor = ?, schedule = ?, max_capacity = ?, active = ?
     WHERE id = ?`,
    [
      name ?? current.name,
      instructor ?? current.instructor,
      schedule ?? current.schedule,
      maxCapacity ?? current.maxCapacity,
      active !== undefined ? Boolean(active) : current.active,
      id,
    ],
  );

  const [updated] = await pool.query(`${SELECT_CLASS} WHERE id = ?`, [id]);

  res.json({
    message: "Clase actualizada",
    class: mapClass(updated[0]),
  });
};

export const deleteClass = async (req, res) => {
  const id = Number(req.params.id);
  const [rows] = await pool.query(`${SELECT_CLASS} WHERE id = ?`, [id]);

  if (rows.length === 0) {
    return res.status(404).json({ message: "Clase no encontrada" });
  }

  await pool.query("DELETE FROM classes WHERE id = ?", [id]);
  res.json({ message: "Clase eliminada" });
};

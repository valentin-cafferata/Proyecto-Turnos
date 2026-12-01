import { pool } from "../config/db.js";

const SELECT_CLASS = `
  SELECT id, nombre, instructor, horario, cupo_maximo AS cupoMaximo, activo
  FROM clases
`;

const mapClass = (classRow) => ({
  ...classRow,
  activo: Boolean(classRow.activo),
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
    return res.status(404).json({ mensaje: "Clase no encontrada" });
  }

  res.json(mapClass(rows[0]));
};

export const createClass = async (req, res) => {
  const {
    nombre: name,
    instructor,
    horario: schedule,
    cupoMaximo: maxCapacity,
    activo: active,
  } = req.body || {};

  if (!name || !instructor || !schedule) {
    return res.status(400).json({
      mensaje: "Faltan datos obligatorios (nombre, instructor, horario)",
    });
  }

  const [result] = await pool.query(
    "INSERT INTO clases (nombre, instructor, horario, cupo_maximo, activo) VALUES (?, ?, ?, ?, ?)",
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

  res.status(201).json({ mensaje: "Clase creada", clase: mapClass(rows[0]) });
};

export const updateClass = async (req, res) => {
  const id = Number(req.params.id);
  const {
    nombre: name,
    instructor,
    horario: schedule,
    cupoMaximo: maxCapacity,
    activo: active,
  } = req.body || {};

  const [rows] = await pool.query(`${SELECT_CLASS} WHERE id = ?`, [id]);

  if (rows.length === 0) {
    return res.status(404).json({ mensaje: "Clase no encontrada" });
  }

  const current = mapClass(rows[0]);

  await pool.query(
    `UPDATE clases
     SET nombre = ?, instructor = ?, horario = ?, cupo_maximo = ?, activo = ?
     WHERE id = ?`,
    [
      name ?? current.nombre,
      instructor ?? current.instructor,
      schedule ?? current.horario,
      maxCapacity ?? current.cupoMaximo,
      active !== undefined ? Boolean(active) : current.activo,
      id,
    ],
  );

  const [updated] = await pool.query(`${SELECT_CLASS} WHERE id = ?`, [id]);

  res.json({
    mensaje: "Clase actualizada",
    clase: mapClass(updated[0]),
  });
};

export const deleteClass = async (req, res) => {
  const id = Number(req.params.id);
  const [rows] = await pool.query(`${SELECT_CLASS} WHERE id = ?`, [id]);

  if (rows.length === 0) {
    return res.status(404).json({ mensaje: "Clase no encontrada" });
  }

  await pool.query("DELETE FROM clases WHERE id = ?", [id]);
  res.json({ mensaje: "Clase eliminada" });
};

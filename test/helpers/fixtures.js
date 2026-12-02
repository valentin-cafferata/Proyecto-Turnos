import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../../src/config/db.js";

// Mismo costo que usa el controller de auth.
const SALT_ROUNDS = 10;

// Inserta un usuario directamente en la DB y devuelve sus datos.
// La contraseña se hashea igual que en POST /auth/register.
export const createUser = async (overrides = {}) => {
  const { username = "usuario", password = "123456" } = overrides;

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const [result] = await pool.query(
    "INSERT INTO users (username, password_hash) VALUES (?, ?)",
    [username, passwordHash],
  );

  return { id: result.insertId, username, password };
};

// Firma un token válido para el usuario, sin pasar por POST /auth/login.
export const tokenFor = (user) =>
  jwt.sign({ sub: user.id }, process.env.JWT_SECRET, { expiresIn: "1h" });

// Header listo para usar con supertest: .set(authHeader(token))
export const authHeader = (token) => ({ Authorization: `Bearer ${token}` });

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
export const createReservation = async (overrides = {}) => {
  const {
    classId,
    userId,
    clientName = "Cliente de prueba",
    date = "2026-11-27",
    status = "confirmed",
  } = overrides;

  if (classId === undefined || userId === undefined) {
    throw new Error("createReservation() requiere classId y userId");
  }

  const [result] = await pool.query(
    "INSERT INTO reservations (class_id, user_id, client_name, date, status) VALUES (?, ?, ?, ?, ?)",
    [classId, userId, clientName, date, status],
  );

  return result.insertId;
};

import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";

const SALT_ROUNDS = 10;
const TOKEN_EXPIRES_IN = "1h";

export const register = async (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res
      .status(400)
      .json({ message: "Faltan datos obligatorios (username, password)" });
  }

  if (password.length < 6) {
    return res
      .status(400)
      .json({ message: "La contraseña debe tener al menos 6 caracteres" });
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  let insertId;
  try {
    const [result] = await pool.query(
      "INSERT INTO users (username, password_hash) VALUES (?, ?)",
      [username, passwordHash],
    );
    insertId = result.insertId;
  } catch (error) {
    // Solo el duplicado es esperado; el resto lo maneja el middleware central.
    if (error.code === "ER_DUP_ENTRY") {
      return res
        .status(400)
        .json({ message: "El nombre de usuario ya existe" });
    }
    throw error;
  }

  res.status(201).json({
    message: "Usuario registrado",
    user: { id: insertId, username },
  });
};

export const login = async (req, res) => {
  const { username, password } = req.body || {};

  if (!username || !password) {
    return res
      .status(400)
      .json({ message: "Faltan datos obligatorios (username, password)" });
  }

  const [rows] = await pool.query(
    "SELECT id, username, password_hash FROM users WHERE username = ?",
    [username],
  );

  const user = rows[0];

  // Mismo mensaje si no existe o si la contraseña no coincide.
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return res.status(401).json({ message: "Credenciales inválidas" });
  }

  const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
    expiresIn: TOKEN_EXPIRES_IN,
  });

  res.json({
    token,
    user: { id: user.id, username: user.username },
  });
};

export const me = async (req, res) => {
  // req.user lo setea el middleware authenticate.
  res.json({ user: req.user });
};

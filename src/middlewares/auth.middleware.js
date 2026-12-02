import jwt from "jsonwebtoken";
import { pool } from "../config/db.js";

export const authenticate = async (req, res, next) => {
  const header = req.headers.authorization ?? "";
  const [scheme, token] = header.split(" ");

  if (scheme !== "Bearer" || !token) {
    return res.status(401).json({ message: "Token no proporcionado" });
  }

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res.status(401).json({ message: "Token inválido o expirado" });
  }

  const [rows] = await pool.query(
    "SELECT id, username FROM users WHERE id = ?",
    [payload.sub],
  );

  if (rows.length === 0) {
    return res.status(401).json({ message: "Usuario no encontrado" });
  }

  req.user = rows[0];
  next();
};

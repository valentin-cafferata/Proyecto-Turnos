import express from "express";
import "dotenv/config";
import classesRoutes from "./routes/clases.routes.js";
import reservationsRoutes from "./routes/reservas.routes.js";

const app = express();

// Middleware para que Express entienda JSON en el body de las peticiones
app.use(express.json());

// Ruta de prueba para verificar que el servidor responde
app.get("/", (req, res) => {
  res.json({
    status: "OK",
    mensaje: "Servidor del Gestor de Turnos funcionando",
  });
});

app.use("/clases", classesRoutes);
app.use("/reservas", reservationsRoutes);

//cuando no matchea ninguna ruta
app.use((req, res) => {
  res.status(404).json({
    mensaje: `Ruta no encontrada: ${req.method} ${req.originalUrl}`,
  });
});

app.use((err, req, res, next) => {
  console.error(err);

  const status = err.status || err.statusCode || 500;
  const message = status === 500 ? "Error interno del servidor" : err.message;

  res.status(status).json({ mensaje: message });
});

export { app };

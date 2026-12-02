import { Router } from "express";
import { authenticate } from "../middlewares/auth.middleware.js";
import {
  listReservations,
  getReservationById,
  createReservation,
  updateReservation,
  deleteReservation,
} from "../controllers/reservations.controller.js";

const router = Router();

router.use(authenticate);

router.get("/", listReservations);
router.get("/:id", getReservationById);
router.post("/", createReservation);
router.patch("/:id", updateReservation);
router.delete("/:id", deleteReservation);

export default router;

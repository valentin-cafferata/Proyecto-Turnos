import { Router } from "express";
import {
  listClasses,
  getClassById,
  createClass,
  updateClass,
  deleteClass,
} from "../controllers/classes.controller.js";

const router = Router();

router.get("/", listClasses);
router.get("/:id", getClassById);
router.post("/", createClass);
router.patch("/:id", updateClass);
router.delete("/:id", deleteClass);

export default router;

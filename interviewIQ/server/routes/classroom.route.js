import express from "express";
import isAuth from "../middlewares/isAuth.js";
import {
  lookupClassByCode,
  joinClassByCode,
  getMyJoinedClasses,
  leaveJoinedClass,
} from "../controllers/classroom.student.controller.js";

const classroomRouter = express.Router();

// Public lookup so QR link can preview class name & teacher before student logs in
classroomRouter.get("/lookup/:joinCode", lookupClassByCode);

// Authenticated student class actions
classroomRouter.get("/my", isAuth, getMyJoinedClasses);
classroomRouter.post("/join", isAuth, joinClassByCode);
classroomRouter.delete("/:classId/leave", isAuth, leaveJoinedClass);

export default classroomRouter;

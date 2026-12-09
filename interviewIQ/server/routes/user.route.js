import express from "express";
import isAuth from "../middlewares/isAuth.js";
import { getCurrentUser, updateStudentSection } from "../controllers/user.controller.js";

const userRouter = express.Router();

userRouter.get("/current-user", isAuth, getCurrentUser);
userRouter.get("/current-user/:id", isAuth, getCurrentUser);
userRouter.patch("/section", isAuth, updateStudentSection);

export default userRouter;
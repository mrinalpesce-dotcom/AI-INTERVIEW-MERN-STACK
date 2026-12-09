import express from "express";
import isAuth from "../middlewares/isAuth.js";
import {
  getStudentQuizzes,
  getStudentQuizById,
  submitStudentQuiz,
  getStudentSubmissionReview,
} from "../controllers/mcq.student.controller.js";

const mcqRouter = express.Router();

mcqRouter.use(isAuth);

mcqRouter.get("/quizzes", getStudentQuizzes);
mcqRouter.get("/quizzes/:id", getStudentQuizById);
mcqRouter.post("/quizzes/:id/submit", submitStudentQuiz);
mcqRouter.get("/submissions/:submissionId", getStudentSubmissionReview);

export default mcqRouter;

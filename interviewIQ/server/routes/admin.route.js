import express from "express";
import isAdmin from "../middlewares/isAdmin.js";
import {
  getDashboardOverview,
  getCustomers,
  getCustomerById,
  updateCustomerStatus,
  adjustCustomerCredits,
  updateCustomerSection,
  getCustomerActivities,
  getGlobalActivities,
  getAnalytics,
  getAuditLogs,
} from "../controllers/admin.controller.js";
import {
  getAdminQuizzes,
  getAdminQuizById,
  createMcqQuiz,
  updateMcqQuiz,
  addQuestionToQuiz,
  deleteQuestionFromQuiz,
  duplicateQuizToSection,
  deleteMcqQuiz,
  getAdminSubmissions,
  getAdminResultsMatrix,
} from "../controllers/mcq.admin.controller.js";

const adminRouter = express.Router();

// Apply role-based authentication check to ALL admin management routes
adminRouter.use(isAdmin);

adminRouter.get("/dashboard", getDashboardOverview);
adminRouter.get("/customers", getCustomers);
adminRouter.get("/customers/:id", getCustomerById);
adminRouter.patch("/customers/:id/status", updateCustomerStatus);
adminRouter.patch("/customers/:id/credits", adjustCustomerCredits);
adminRouter.patch("/customers/:id/section", updateCustomerSection);
adminRouter.get("/customers/:id/activities", getCustomerActivities);
adminRouter.get("/activities", getGlobalActivities);
adminRouter.get("/analytics", getAnalytics);
adminRouter.get("/audit-logs", getAuditLogs);

// Staff MCQ & Class Assessment routes
adminRouter.get("/mcq/quizzes", getAdminQuizzes);
adminRouter.get("/mcq/quizzes/:id", getAdminQuizById);
adminRouter.post("/mcq/quizzes", createMcqQuiz);
adminRouter.put("/mcq/quizzes/:id", updateMcqQuiz);
adminRouter.post("/mcq/quizzes/:id/questions", addQuestionToQuiz);
adminRouter.delete("/mcq/quizzes/:id/questions/:questionId", deleteQuestionFromQuiz);
adminRouter.post("/mcq/quizzes/:id/duplicate", duplicateQuizToSection);
adminRouter.delete("/mcq/quizzes/:id", deleteMcqQuiz);
adminRouter.get("/mcq/submissions", getAdminSubmissions);
adminRouter.get("/mcq/results-matrix", getAdminResultsMatrix);

export default adminRouter;

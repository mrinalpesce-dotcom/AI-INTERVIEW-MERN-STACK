import express from "express";
import isAdmin, { requireSuperAdmin } from "../middlewares/isAdmin.js";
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
import {
  getTeacherClasses,
  getTeacherClassById,
  createTeacherClass,
  updateTeacherClass,
  deleteTeacherClass,
  removeStudentFromClass,
} from "../controllers/classroom.admin.controller.js";

const adminRouter = express.Router();

// Apply staff/admin authentication check to ALL routes under /api/admin
adminRouter.use(isAdmin);

// Global Platform Admin Routes (restricted to super-admin role)
adminRouter.get("/dashboard", requireSuperAdmin, getDashboardOverview);
adminRouter.get("/customers", requireSuperAdmin, getCustomers);
adminRouter.get("/customers/:id", requireSuperAdmin, getCustomerById);
adminRouter.patch("/customers/:id/status", requireSuperAdmin, updateCustomerStatus);
adminRouter.patch("/customers/:id/credits", requireSuperAdmin, adjustCustomerCredits);
adminRouter.patch("/customers/:id/section", requireSuperAdmin, updateCustomerSection);
adminRouter.get("/customers/:id/activities", requireSuperAdmin, getCustomerActivities);
adminRouter.get("/activities", requireSuperAdmin, getGlobalActivities);
adminRouter.get("/analytics", requireSuperAdmin, getAnalytics);
adminRouter.get("/audit-logs", requireSuperAdmin, getAuditLogs);

// Teacher Classrooms & QR Join Code Management (strictly scoped to req.admin._id)
adminRouter.get("/classes", getTeacherClasses);
adminRouter.get("/classes/:id", getTeacherClassById);
adminRouter.post("/classes", createTeacherClass);
adminRouter.patch("/classes/:id", updateTeacherClass);
adminRouter.delete("/classes/:id", deleteTeacherClass);
adminRouter.delete("/classes/:id/students/:studentId", removeStudentFromClass);

// Staff MCQ & Class Assessment routes (strictly scoped to req.admin._id)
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

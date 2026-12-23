import McqQuiz from "../models/mcqQuiz.model.js";
import McqSubmission from "../models/mcqSubmission.model.js";
import { recordActivity } from "../services/activity.service.js";

const normalizeSection = (value) =>
  String(value || "")
    .trim()
    .replace(/^section\s+/i, "")
    .toUpperCase();

const normalizeSemester = (value) => {
  const s = String(value || "").trim().toUpperCase();
  if (!s) return "";
  if (s === "ALL") return "ALL";
  const match = s.match(/(\d+)/);
  return match ? match[1] : s;
};

const isSectionAuthorized = (quizSection, userSection) => {
  const qSec = normalizeSection(quizSection);
  const uSec = normalizeSection(userSection);
  if (!uSec) return false;
  return qSec === "ALL" || qSec === uSec;
};

const isSemesterAuthorized = (quizSemester, userSemester) => {
  const qSem = normalizeSemester(quizSemester);
  const uSem = normalizeSemester(userSemester);
  if (!qSem || qSem === "ALL") return true;
  if (!uSem) return false;
  return qSem === uSem;
};

/**
 * GET /api/mcq/quizzes
 * List published MCQ quizzes available for the logged-in student's class section.
 */
export const getStudentQuizzes = async (req, res) => {
  try {
    const userSection = normalizeSection(req.user.section);
    const userSemester = normalizeSemester(req.user.semester) || "";

    if (!userSection || !userSemester) {
      return res.status(200).json({
        success: true,
        needsSection: true,
        semester: userSemester,
        section: userSection,
        usn: req.user.usn || "",
        sectionLocked: Boolean(req.user.sectionLocked),
        quizzes: [],
      });
    }

    const quizzes = await McqQuiz.find({
      isPublished: true,
      targetSection: { $in: [userSection, "ALL"] },
      semester: { $in: [userSemester, "ALL", ""] },
    })
      .sort({ createdAt: -1 })
      .lean();

    const quizIds = quizzes.map((q) => q._id);
    const submissions = await McqSubmission.find({
      userId: req.user._id,
      quizId: { $in: quizIds },
    })
      .sort({ createdAt: -1 })
      .lean();

    // Map latest submission per quiz
    const latestSubmissionMap = new Map();
    for (const sub of submissions) {
      const key = String(sub.quizId);
      if (!latestSubmissionMap.has(key)) {
        latestSubmissionMap.set(key, sub);
      }
    }

    const sanitizedQuizzes = quizzes.map((quiz) => {
      const totalMarks = (quiz.questions || []).reduce((sum, q) => sum + (q.marks || 1), 0);
      const latestSub = latestSubmissionMap.get(String(quiz._id));

      return {
        _id: quiz._id,
        title: quiz.title,
        quizLabel: quiz.quizLabel || "Quiz",
        semester: quiz.semester || userSemester,
        subject: quiz.subject,
        targetSection: quiz.targetSection,
        description: quiz.description,
        durationMinutes: quiz.durationMinutes,
        allowRetake: quiz.allowRetake,
        createdByName: quiz.createdByName,
        createdAt: quiz.createdAt,
        questionCount: quiz.questions?.length || 0,
        totalMarks,
        attempted: Boolean(latestSub),
        latestSubmission: latestSub
          ? {
              _id: latestSub._id,
              score: latestSub.score,
              totalMarks: latestSub.totalMarks,
              percentage: latestSub.percentage,
              correctCount: latestSub.correctCount,
              totalQuestions: latestSub.totalQuestions,
              createdAt: latestSub.createdAt,
            }
          : null,
      };
    });

    return res.status(200).json({
      success: true,
      needsSection: false,
      semester: userSemester,
      section: userSection,
      usn: req.user.usn || "",
      sectionLocked: Boolean(req.user.sectionLocked),
      quizzes: sanitizedQuizzes,
    });
  } catch (error) {
    console.error("[Student Get Quizzes Error]:", error);
    return res.status(500).json({ message: "Failed to load class quizzes: " + error.message });
  }
};

/**
 * GET /api/mcq/quizzes/:id
 * Fetch a published quiz for taking (never exposes correctOptionIndex before submission).
 */
export const getStudentQuizById = async (req, res) => {
  try {
    const userSection = normalizeSection(req.user.section);
    const userSemester = normalizeSemester(req.user.semester);
    if (!userSection || !userSemester) {
      return res.status(400).json({
        message: "Please select your semester and class section before starting a quiz.",
      });
    }

    const quiz = await McqQuiz.findById(req.params.id).lean();
    if (!quiz || !quiz.isPublished) {
      return res.status(404).json({ message: "Quiz not found or not published yet." });
    }

    if (
      !isSectionAuthorized(quiz.targetSection, userSection) ||
      !isSemesterAuthorized(quiz.semester, userSemester)
    ) {
      return res.status(403).json({
        message: `Access denied: This quiz is assigned only to Sem ${quiz.semester || "All"} • Section ${quiz.targetSection}.`,
      });
    }

    const existingSubmission = await McqSubmission.findOne({
      quizId: quiz._id,
      userId: req.user._id,
    })
      .sort({ createdAt: -1 })
      .lean();

    if (existingSubmission && !quiz.allowRetake) {
      return res.status(200).json({
        success: true,
        alreadySubmitted: true,
        submissionId: existingSubmission._id,
      });
    }

    const safeQuestions = (quiz.questions || []).map((q) => ({
      _id: q._id,
      questionText: q.questionText,
      options: q.options,
      marks: q.marks || 1,
    }));

    return res.status(200).json({
      success: true,
      alreadySubmitted: false,
      quiz: {
        _id: quiz._id,
        title: quiz.title,
        quizLabel: quiz.quizLabel || "Quiz",
        semester: quiz.semester || userSemester,
        subject: quiz.subject,
        targetSection: quiz.targetSection,
        description: quiz.description,
        durationMinutes: quiz.durationMinutes,
        allowRetake: quiz.allowRetake,
        createdByName: quiz.createdByName,
        totalMarks: safeQuestions.reduce((sum, q) => sum + q.marks, 0),
        questions: safeQuestions,
      },
    });
  } catch (error) {
    console.error("[Student Get Quiz By ID Error]:", error);
    return res.status(500).json({ message: "Failed to load quiz: " + error.message });
  }
};

/**
 * POST /api/mcq/quizzes/:id/submit
 * Grade student's MCQ answers server-side and save McqSubmission.
 */
export const submitStudentQuiz = async (req, res) => {
  try {
    const userSection = normalizeSection(req.user.section);
    const userSemester = normalizeSemester(req.user.semester);
    if (!userSection || !userSemester) {
      return res.status(400).json({ message: "Please set your semester and class section first." });
    }

    const quiz = await McqQuiz.findById(req.params.id).lean();
    if (!quiz || !quiz.isPublished) {
      return res.status(404).json({ message: "Quiz not found or unavailable." });
    }

    if (
      !isSectionAuthorized(quiz.targetSection, userSection) ||
      !isSemesterAuthorized(quiz.semester, userSemester)
    ) {
      return res.status(403).json({
        message: `Access denied: This quiz is only for Sem ${quiz.semester || "All"} • Section ${quiz.targetSection}.`,
      });
    }

    if (!quiz.allowRetake) {
      const prior = await McqSubmission.findOne({
        quizId: quiz._id,
        userId: req.user._id,
      }).lean();
      if (prior) {
        return res.status(409).json({
          message: "You have already submitted this quiz.",
          submissionId: prior._id,
        });
      }
    }

    const { answers = [], timeTakenSeconds = 0 } = req.body;
    // answers can be array of { questionId, selectedOptionIndex } or a map { [questionId]: selectedOptionIndex }
    const answerMap = new Map();
    if (Array.isArray(answers)) {
      for (const a of answers) {
        if (a && a.questionId !== undefined) {
          answerMap.set(String(a.questionId), parseInt(a.selectedOptionIndex, 10));
        }
      }
    } else if (answers && typeof answers === "object") {
      for (const [qId, optIdx] of Object.entries(answers)) {
        answerMap.set(String(qId), parseInt(optIdx, 10));
      }
    }

    let score = 0;
    let totalMarks = 0;
    let correctCount = 0;

    const gradedAnswers = (quiz.questions || []).map((q) => {
      const qMarks = q.marks || 1;
      totalMarks += qMarks;

      const rawSelected = answerMap.get(String(q._id));
      const selectedOptionIndex =
        rawSelected !== undefined && !isNaN(rawSelected) ? rawSelected : -1;
      const isCorrect = selectedOptionIndex === q.correctOptionIndex;
      const marksAwarded = isCorrect ? qMarks : 0;

      if (isCorrect) {
        score += qMarks;
        correctCount += 1;
      }

      return {
        questionId: q._id,
        selectedOptionIndex,
        isCorrect,
        marksAwarded,
      };
    });

    const totalQuestions = quiz.questions?.length || 0;
    const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

    const submission = await McqSubmission.create({
      quizId: quiz._id,
      userId: req.user._id,
      studentName: req.user.name,
      studentEmail: req.user.email,
      studentUsn: req.user.usn || "",
      semester: userSemester,
      section: userSection,
      subject: quiz.subject,
      quizLabel: quiz.quizLabel || "Quiz",
      quizTitle: quiz.title,
      answers: gradedAnswers,
      score,
      totalMarks,
      correctCount,
      totalQuestions,
      percentage,
      timeTakenSeconds: Math.max(0, parseInt(timeTakenSeconds, 10) || 0),
    });

    await recordActivity({
      userId: req.user._id,
      userEmail: req.user.email,
      userName: req.user.name,
      activityType: "MCQ_QUIZ_SUBMITTED",
      description: `Submitted ${quiz.subject} quiz "${quiz.title}" (Section ${userSection}) — ${score}/${totalMarks} (${percentage}%)`,
      resourceId: submission._id,
      metadata: {
        quizId: String(quiz._id),
        subject: quiz.subject,
        section: userSection,
        score,
        totalMarks,
        percentage,
      },
      req,
    });

    return res.status(201).json({
      success: true,
      message: "Quiz submitted successfully!",
      submissionId: submission._id,
      result: {
        _id: submission._id,
        score,
        totalMarks,
        correctCount,
        totalQuestions,
        percentage,
      },
    });
  } catch (error) {
    console.error("[Student Submit Quiz Error]:", error);
    return res.status(500).json({ message: "Failed to submit quiz: " + error.message });
  }
};

/**
 * GET /api/mcq/submissions/:submissionId
 * View graded quiz review with correct options and explanations.
 */
export const getStudentSubmissionReview = async (req, res) => {
  try {
    const submission = await McqSubmission.findOne({
      _id: req.params.submissionId,
      userId: req.user._id,
    }).lean();

    if (!submission) {
      return res.status(404).json({ message: "Submission not found." });
    }

    const quiz = await McqQuiz.findById(submission.quizId).lean();
    if (!quiz) {
      return res.status(404).json({ message: "Original quiz no longer exists." });
    }

    const answerByQuestionId = new Map(
      (submission.answers || []).map((a) => [String(a.questionId), a])
    );

    const reviewQuestions = (quiz.questions || []).map((q) => {
      const subAns = answerByQuestionId.get(String(q._id));
      return {
        _id: q._id,
        questionText: q.questionText,
        options: q.options,
        correctOptionIndex: q.correctOptionIndex,
        explanation: q.explanation || "",
        marks: q.marks || 1,
        selectedOptionIndex: subAns ? subAns.selectedOptionIndex : -1,
        isCorrect: subAns ? subAns.isCorrect : false,
        marksAwarded: subAns ? subAns.marksAwarded : 0,
      };
    });

    return res.status(200).json({
      success: true,
      submission: {
        _id: submission._id,
        quizId: submission.quizId,
        quizLabel: submission.quizLabel || "Quiz",
        quizTitle: submission.quizTitle,
        subject: submission.subject,
        semester: submission.semester || "",
        section: submission.section,
        score: submission.score,
        totalMarks: submission.totalMarks,
        correctCount: submission.correctCount,
        totalQuestions: submission.totalQuestions,
        percentage: submission.percentage,
        timeTakenSeconds: submission.timeTakenSeconds,
        createdAt: submission.createdAt,
      },
      questions: reviewQuestions,
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to load submission review: " + error.message });
  }
};

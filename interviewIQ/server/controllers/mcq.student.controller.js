import McqQuiz from "../models/mcqQuiz.model.js";
import McqSubmission from "../models/mcqSubmission.model.js";
import ClassEnrollment from "../models/classEnrollment.model.js";
import Classroom from "../models/classroom.model.js";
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
 * List published MCQ quizzes for classes the student has joined (plus optional legacy section quizzes).
 */
export const getStudentQuizzes = async (req, res) => {
  try {
    const userSection = normalizeSection(req.user.section);
    const userSemester = normalizeSemester(req.user.semester) || "";
    const filterClassId = req.query.classId ? String(req.query.classId).trim() : "all";

    const enrollments = await ClassEnrollment.find({ studentId: req.user._id }).lean();
    const joinedClassIds = enrollments.map((e) => e.classId);

    const joinedClasses =
      joinedClassIds.length > 0
        ? await Classroom.find({ _id: { $in: joinedClassIds } })
            .select("name subject semester section joinCode teacherName")
            .lean()
        : [];
    const classMap = new Map(joinedClasses.map((c) => [String(c._id), c]));

    let quizFilter;
    if (filterClassId && filterClassId !== "all") {
      const isJoined = joinedClassIds.some((id) => String(id) === filterClassId);
      if (!isJoined) {
        return res.status(403).json({ message: "You have not joined this class." });
      }
      quizFilter = { isPublished: true, classId: filterClassId };
    } else {
      const orConditions = [];
      if (joinedClassIds.length > 0) {
        orConditions.push({ classId: { $in: joinedClassIds } });
      }
      // Backward-compatible fallback for standalone section quizzes without a classId
      if (userSection && userSemester) {
        orConditions.push({
          classId: null,
          targetSection: { $in: [userSection, "ALL"] },
          semester: { $in: [userSemester, "ALL", ""] },
        });
      }

      if (orConditions.length === 0) {
        return res.status(200).json({
          success: true,
          needsClassOrSection: true,
          semester: userSemester,
          section: userSection,
          usn: req.user.usn || "",
          sectionLocked: Boolean(req.user.sectionLocked),
          joinedClasses: [],
          quizzes: [],
        });
      }

      quizFilter = { isPublished: true, $or: orConditions };
    }

    const quizzes = await McqQuiz.find(quizFilter).sort({ createdAt: -1 }).lean();

    const quizIds = quizzes.map((q) => q._id);
    const submissions = await McqSubmission.find({
      userId: req.user._id,
      quizId: { $in: quizIds },
    })
      .sort({ createdAt: -1 })
      .lean();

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
      const cls = quiz.classId ? classMap.get(String(quiz.classId)) : null;

      return {
        _id: quiz._id,
        title: quiz.title,
        quizLabel: quiz.quizLabel || "Quiz",
        semester: quiz.semester || userSemester,
        subject: quiz.subject,
        targetSection: quiz.targetSection,
        classId: quiz.classId || null,
        className: cls?.name || "",
        teacherName: cls?.teacherName || quiz.createdByName || "Teacher",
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
      needsClassOrSection: false,
      semester: userSemester,
      section: userSection,
      usn: req.user.usn || "",
      sectionLocked: Boolean(req.user.sectionLocked),
      joinedClasses,
      quizzes: sanitizedQuizzes,
    });
  } catch (error) {
    console.error("[Student Get Quizzes Error]:", error);
    return res.status(500).json({ message: "Failed to load class quizzes: " + error.message });
  }
};

const verifyStudentAccessToQuiz = async (quiz, user) => {
  if (quiz.classId) {
    const enrolled = await ClassEnrollment.exists({
      classId: quiz.classId,
      studentId: user._id,
    });
    if (!enrolled) {
      return {
        ok: false,
        message: "Access denied: Please join this teacher's class using the class code or QR code first.",
      };
    }
    return { ok: true };
  }

  const userSection = normalizeSection(user.section);
  const userSemester = normalizeSemester(user.semester);
  if (
    !isSectionAuthorized(quiz.targetSection, userSection) ||
    !isSemesterAuthorized(quiz.semester, userSemester)
  ) {
    return {
      ok: false,
      message: `Access denied: This quiz is assigned only to Sem ${quiz.semester || "All"} • Section ${quiz.targetSection}.`,
    };
  }
  return { ok: true };
};

/**
 * GET /api/mcq/quizzes/:id
 * Fetch a published quiz for taking (never exposes correctOptionIndex before submission).
 */
export const getStudentQuizById = async (req, res) => {
  try {
    const quiz = await McqQuiz.findById(req.params.id).lean();
    if (!quiz || !quiz.isPublished) {
      return res.status(404).json({ message: "Quiz not found or not published yet." });
    }

    const access = await verifyStudentAccessToQuiz(quiz, req.user);
    if (!access.ok) {
      return res.status(403).json({ message: access.message });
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
        semester: quiz.semester,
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
    const quiz = await McqQuiz.findById(req.params.id).lean();
    if (!quiz || !quiz.isPublished) {
      return res.status(404).json({ message: "Quiz not found or unavailable." });
    }

    const access = await verifyStudentAccessToQuiz(quiz, req.user);
    if (!access.ok) {
      return res.status(403).json({ message: access.message });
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

    const enrollment = quiz.classId
      ? await ClassEnrollment.findOne({
          classId: quiz.classId,
          studentId: req.user._id,
        }).lean()
      : null;

    const { answers = [], timeTakenSeconds = 0 } = req.body;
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
    const studentUsn = req.user.usn || enrollment?.studentUsn || "";
    const finalSection =
      quiz.targetSection !== "ALL"
        ? quiz.targetSection
        : normalizeSection(req.user.section) || enrollment?.section || "ALL";
    const finalSemester =
      quiz.semester || normalizeSemester(req.user.semester) || enrollment?.semester || "5";

    const submission = await McqSubmission.create({
      quizId: quiz._id,
      classId: quiz.classId || null,
      teacherId: quiz.teacherId || quiz.createdBy || null,
      userId: req.user._id,
      studentName: req.user.name,
      studentEmail: req.user.email,
      studentUsn,
      semester: finalSemester,
      section: finalSection,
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
      description: `Submitted ${quiz.subject} ${quiz.quizLabel || "Quiz"} "${quiz.title}" (Sem ${finalSemester} • Sec ${finalSection}) — ${score}/${totalMarks} (${percentage}%)`,
      resourceId: submission._id,
      metadata: {
        quizId: String(quiz._id),
        classId: quiz.classId ? String(quiz.classId) : null,
        subject: quiz.subject,
        semester: finalSemester,
        section: finalSection,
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

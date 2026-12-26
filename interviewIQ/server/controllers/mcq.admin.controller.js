import McqQuiz from "../models/mcqQuiz.model.js";
import McqSubmission from "../models/mcqSubmission.model.js";
import Classroom from "../models/classroom.model.js";
import ClassEnrollment from "../models/classEnrollment.model.js";
import { recordAuditLog } from "../services/activity.service.js";

const normalizeSection = (value) =>
  String(value || "")
    .trim()
    .replace(/^section\s+/i, "")
    .toUpperCase();

const normalizeSemester = (value) => {
  const s = String(value || "").trim().toUpperCase();
  if (!s) return "";
  if (s === "ALL" || s === "ALL_SEMESTERS") return s;
  const match = s.match(/(\d+)/);
  return match ? match[1] : s;
};

const teacherOwnershipFilter = (teacherId) => ({
  $or: [{ teacherId }, { createdBy: teacherId }],
});

const validateAndSanitizeQuestions = (questions = []) => {
  if (!Array.isArray(questions)) {
    throw new Error("Questions must be an array.");
  }

  return questions.map((q, index) => {
    const questionText = String(q.questionText || "").trim();
    if (!questionText) {
      throw new Error(`Question #${index + 1}: question text is required.`);
    }

    const rawOptions = Array.isArray(q.options) ? q.options : [];
    const options = rawOptions.map((opt) => String(opt ?? "").trim()).filter(Boolean);
    if (options.length < 2 || options.length > 6) {
      throw new Error(
        `Question #${index + 1}: please provide between 2 and 6 non-empty options.`
      );
    }

    const correctOptionIndex = parseInt(q.correctOptionIndex, 10);
    if (
      isNaN(correctOptionIndex) ||
      correctOptionIndex < 0 ||
      correctOptionIndex >= options.length
    ) {
      throw new Error(
        `Question #${index + 1}: correctOptionIndex must be between 0 and ${options.length - 1}.`
      );
    }

    const marks = Math.max(1, parseInt(q.marks, 10) || 1);
    const explanation = String(q.explanation || "").trim();

    return {
      ...(q._id ? { _id: q._id } : {}),
      questionText,
      options,
      correctOptionIndex,
      marks,
      explanation,
    };
  });
};

/**
 * GET /api/admin/mcq/quizzes
 * List ONLY the logged-in teacher's MCQ quizzes, filterable by classId, semester, section, subject, status, search.
 */
export const getAdminQuizzes = async (req, res) => {
  try {
    const teacherId = req.admin._id;
    const classId = req.query.classId ? String(req.query.classId).trim() : "all";
    const semester = req.query.semester ? normalizeSemester(req.query.semester) : "ALL_SEMESTERS";
    const section = req.query.section ? normalizeSection(req.query.section) : "ALL_FILTER";
    const subject = req.query.subject ? String(req.query.subject).trim() : "";
    const status = req.query.status ? String(req.query.status).trim() : "all";
    const search = req.query.search ? String(req.query.search).trim() : "";

    const andClauses = [teacherOwnershipFilter(teacherId)];

    if (classId && classId !== "all") {
      andClauses.push({ classId });
    }
    if (semester && semester !== "ALL_SEMESTERS" && semester !== "ALL") {
      andClauses.push({ semester });
    }
    if (section && section !== "ALL_FILTER" && section !== "ALL_SECTIONS") {
      andClauses.push({ targetSection: section });
    }
    if (subject && subject !== "all") {
      andClauses.push({ subject: { $regex: `^${subject}$`, $options: "i" } });
    }
    if (status === "published") {
      andClauses.push({ isPublished: true });
    } else if (status === "draft") {
      andClauses.push({ isPublished: false });
    }
    if (search) {
      andClauses.push({
        $or: [
          { title: { $regex: search, $options: "i" } },
          { quizLabel: { $regex: search, $options: "i" } },
          { subject: { $regex: search, $options: "i" } },
          { targetSection: { $regex: search, $options: "i" } },
          { semester: { $regex: search, $options: "i" } },
        ],
      });
    }

    const query = andClauses.length === 1 ? andClauses[0] : { $and: andClauses };
    const quizzes = await McqQuiz.find(query)
      .populate("classId", "name joinCode semester section subject")
      .sort({ createdAt: -1 })
      .lean();

    const quizIds = quizzes.map((q) => q._id);
    const submissionStats = await McqSubmission.aggregate([
      { $match: { quizId: { $in: quizIds } } },
      {
        $group: {
          _id: "$quizId",
          submissionCount: { $sum: 1 },
          avgPercentage: { $avg: "$percentage" },
        },
      },
    ]);

    const statsMap = new Map(
      submissionStats.map((s) => [
        String(s._id),
        {
          submissionCount: s.submissionCount,
          avgPercentage: Math.round(s.avgPercentage || 0),
        },
      ])
    );

    const enrichedQuizzes = quizzes.map((q) => {
      const stat = statsMap.get(String(q._id)) || { submissionCount: 0, avgPercentage: 0 };
      const totalMarks = (q.questions || []).reduce((sum, item) => sum + (item.marks || 1), 0);
      return {
        ...q,
        classInfo: q.classId && typeof q.classId === "object" ? q.classId : null,
        classId: q.classId && typeof q.classId === "object" ? q.classId._id : q.classId,
        questionCount: q.questions?.length || 0,
        totalMarks,
        submissionCount: stat.submissionCount,
        avgPercentage: stat.avgPercentage,
      };
    });

    const [semesters, subjects, sections, teacherClasses] = await Promise.all([
      McqQuiz.distinct("semester", teacherOwnershipFilter(teacherId)),
      McqQuiz.distinct("subject", teacherOwnershipFilter(teacherId)),
      McqQuiz.distinct("targetSection", teacherOwnershipFilter(teacherId)),
      Classroom.find({ teacherId })
        .select("name subject semester section joinCode")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      quizzes: enrichedQuizzes,
      classes: teacherClasses,
      filters: {
        semesters: semesters.filter(Boolean).sort(),
        subjects: subjects.filter(Boolean).sort(),
        sections: sections.filter(Boolean).sort(),
      },
    });
  } catch (error) {
    console.error("[Admin Get MCQ Quizzes Error]:", error);
    return res.status(500).json({ message: "Failed to load MCQ quizzes: " + error.message });
  }
};

/**
 * GET /api/admin/mcq/quizzes/:id
 * Fetch a single quiz owned by the logged-in teacher.
 */
export const getAdminQuizById = async (req, res) => {
  try {
    const quiz = await McqQuiz.findOne({
      _id: req.params.id,
      ...teacherOwnershipFilter(req.admin._id),
    }).lean();
    if (!quiz) {
      return res.status(404).json({ message: "MCQ quiz not found or unauthorized." });
    }
    return res.status(200).json({ success: true, quiz });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch quiz: " + error.message });
  }
};

/**
 * POST /api/admin/mcq/quizzes
 * Create a new MCQ quiz for a teacher's class (auto-populates sem/sec/subj when classId is given).
 */
export const createMcqQuiz = async (req, res) => {
  try {
    const teacherId = req.admin._id;
    let {
      title,
      quizLabel = "Quiz 1",
      classId = null,
      semester = "5",
      subject,
      targetSection,
      description = "",
      durationMinutes = 15,
      isPublished = true,
      allowRetake = false,
      questions = [],
    } = req.body;

    let linkedClass = null;
    if (classId && classId !== "none") {
      linkedClass = await Classroom.findOne({ _id: classId, teacherId }).lean();
      if (!linkedClass) {
        return res.status(403).json({
          message: "Selected class not found or does not belong to your account.",
        });
      }
      semester = linkedClass.semester;
      targetSection = linkedClass.section;
      subject = linkedClass.subject;
    }

    const cleanTitle = String(title || "").trim();
    const cleanQuizLabel = String(quizLabel || "Quiz 1").trim();
    const cleanSemester = normalizeSemester(semester) || "5";
    const cleanSubject = String(subject || "").trim();
    const cleanSection = normalizeSection(targetSection);

    if (!cleanTitle || !cleanSubject || !cleanSection) {
      return res.status(400).json({
        message: "Quiz title, subject, and target class/section are required.",
      });
    }

    const sanitizedQuestions = validateAndSanitizeQuestions(questions);

    const quiz = await McqQuiz.create({
      title: cleanTitle,
      quizLabel: cleanQuizLabel,
      semester: cleanSemester,
      subject: cleanSubject,
      targetSection: cleanSection,
      description: String(description || "").trim(),
      durationMinutes: Math.max(0, parseInt(durationMinutes, 10) || 0),
      isPublished: Boolean(isPublished),
      allowRetake: Boolean(allowRetake),
      createdBy: teacherId,
      teacherId,
      classId: linkedClass ? linkedClass._id : null,
      createdByName: req.admin.name || "Teacher",
      questions: sanitizedQuestions,
    });

    await recordAuditLog({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: "MCQ_QUIZ_CREATED",
      targetId: quiz._id,
      targetType: "McqQuiz",
      details: {
        title: quiz.title,
        quizLabel: quiz.quizLabel,
        classId: quiz.classId,
        semester: quiz.semester,
        subject: quiz.subject,
        targetSection: quiz.targetSection,
        questionCount: quiz.questions.length,
      },
      req,
    });

    return res.status(201).json({
      success: true,
      message: `${quiz.quizLabel} "${quiz.title}" created for Sem ${quiz.semester} • Section ${quiz.targetSection} (${quiz.subject}).`,
      quiz,
    });
  } catch (error) {
    console.error("[Admin Create MCQ Quiz Error]:", error);
    return res.status(400).json({ message: error.message || "Failed to create MCQ quiz." });
  }
};

/**
 * PUT /api/admin/mcq/quizzes/:id
 * Update a quiz owned by the logged-in teacher.
 */
export const updateMcqQuiz = async (req, res) => {
  try {
    const teacherId = req.admin._id;
    const quiz = await McqQuiz.findOne({
      _id: req.params.id,
      ...teacherOwnershipFilter(teacherId),
    });
    if (!quiz) {
      return res.status(404).json({ message: "MCQ quiz not found or unauthorized." });
    }

    const {
      title,
      quizLabel,
      classId,
      semester,
      subject,
      targetSection,
      description,
      durationMinutes,
      isPublished,
      allowRetake,
      questions,
    } = req.body;

    if (classId !== undefined) {
      if (!classId || classId === "none") {
        quiz.classId = null;
      } else {
        const linkedClass = await Classroom.findOne({ _id: classId, teacherId }).lean();
        if (!linkedClass) {
          return res.status(403).json({ message: "Invalid class selected." });
        }
        quiz.classId = linkedClass._id;
        quiz.semester = linkedClass.semester;
        quiz.targetSection = linkedClass.section;
        quiz.subject = linkedClass.subject;
      }
    }

    if (title !== undefined) {
      const t = String(title).trim();
      if (!t) return res.status(400).json({ message: "Title cannot be empty." });
      quiz.title = t;
    }
    if (quizLabel !== undefined) {
      quiz.quizLabel = String(quizLabel).trim() || "Quiz 1";
    }
    if (semester !== undefined && (!classId || classId === "none")) {
      const sem = normalizeSemester(semester);
      if (!sem) return res.status(400).json({ message: "Semester cannot be empty." });
      quiz.semester = sem;
    }
    if (subject !== undefined && (!classId || classId === "none")) {
      const s = String(subject).trim();
      if (!s) return res.status(400).json({ message: "Subject cannot be empty." });
      quiz.subject = s;
    }
    if (targetSection !== undefined && (!classId || classId === "none")) {
      const sec = normalizeSection(targetSection);
      if (!sec) return res.status(400).json({ message: "Target section cannot be empty." });
      quiz.targetSection = sec;
    }
    if (description !== undefined) quiz.description = String(description).trim();
    if (durationMinutes !== undefined) {
      quiz.durationMinutes = Math.max(0, parseInt(durationMinutes, 10) || 0);
    }
    if (isPublished !== undefined) quiz.isPublished = Boolean(isPublished);
    if (allowRetake !== undefined) quiz.allowRetake = Boolean(allowRetake);
    if (questions !== undefined) {
      quiz.questions = validateAndSanitizeQuestions(questions);
    }
    if (!quiz.teacherId) quiz.teacherId = teacherId;

    await quiz.save();

    await recordAuditLog({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: "MCQ_QUIZ_UPDATED",
      targetId: quiz._id,
      targetType: "McqQuiz",
      details: {
        title: quiz.title,
        classId: quiz.classId,
        subject: quiz.subject,
        targetSection: quiz.targetSection,
        isPublished: quiz.isPublished,
        questionCount: quiz.questions.length,
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: "Quiz updated successfully.",
      quiz,
    });
  } catch (error) {
    console.error("[Admin Update MCQ Quiz Error]:", error);
    return res.status(400).json({ message: error.message || "Failed to update MCQ quiz." });
  }
};

/**
 * POST /api/admin/mcq/quizzes/:id/questions
 */
export const addQuestionToQuiz = async (req, res) => {
  try {
    const quiz = await McqQuiz.findOne({
      _id: req.params.id,
      ...teacherOwnershipFilter(req.admin._id),
    });
    if (!quiz) {
      return res.status(404).json({ message: "MCQ quiz not found or unauthorized." });
    }

    const [sanitized] = validateAndSanitizeQuestions([req.body]);
    quiz.questions.push(sanitized);
    await quiz.save();

    return res.status(201).json({
      success: true,
      message: "Question added to quiz.",
      quiz,
    });
  } catch (error) {
    return res.status(400).json({ message: error.message || "Failed to add question." });
  }
};

/**
 * DELETE /api/admin/mcq/quizzes/:id/questions/:questionId
 */
export const deleteQuestionFromQuiz = async (req, res) => {
  try {
    const { id, questionId } = req.params;
    const quiz = await McqQuiz.findOne({
      _id: id,
      ...teacherOwnershipFilter(req.admin._id),
    });
    if (!quiz) {
      return res.status(404).json({ message: "MCQ quiz not found or unauthorized." });
    }

    const beforeCount = quiz.questions.length;
    quiz.questions = quiz.questions.filter((q) => String(q._id) !== String(questionId));

    if (quiz.questions.length === beforeCount) {
      return res.status(404).json({ message: "Question not found in this quiz." });
    }

    await quiz.save();

    return res.status(200).json({
      success: true,
      message: "Question deleted.",
      quiz,
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to delete question: " + error.message });
  }
};

/**
 * POST /api/admin/mcq/quizzes/:id/duplicate
 * Clone one of the teacher's quizzes to another class or section.
 */
export const duplicateQuizToSection = async (req, res) => {
  try {
    const teacherId = req.admin._id;
    const source = await McqQuiz.findOne({
      _id: req.params.id,
      ...teacherOwnershipFilter(teacherId),
    }).lean();
    if (!source) {
      return res.status(404).json({ message: "Source MCQ quiz not found or unauthorized." });
    }

    let targetClass = null;
    if (req.body.classId && req.body.classId !== "none") {
      targetClass = await Classroom.findOne({ _id: req.body.classId, teacherId }).lean();
      if (!targetClass) {
        return res.status(403).json({ message: "Selected target class does not belong to you." });
      }
    }

    const targetSection = targetClass
      ? targetClass.section
      : normalizeSection(req.body.targetSection);
    if (!targetSection) {
      return res.status(400).json({ message: "Target section or class is required." });
    }
    const targetSemester = targetClass
      ? targetClass.semester
      : req.body.semester
      ? normalizeSemester(req.body.semester)
      : source.semester || "5";

    const newTitle = String(req.body.title || `${source.title} (Section ${targetSection})`).trim();
    const copyQuestions = req.body.copyQuestions !== false;

    const cloned = await McqQuiz.create({
      title: newTitle,
      quizLabel: String(req.body.quizLabel || source.quizLabel || "Quiz 1").trim(),
      semester: targetSemester,
      subject: targetClass ? targetClass.subject : source.subject,
      targetSection,
      description: source.description,
      durationMinutes: source.durationMinutes,
      isPublished: false,
      allowRetake: source.allowRetake,
      createdBy: teacherId,
      teacherId,
      classId: targetClass ? targetClass._id : null,
      createdByName: req.admin.name || "Teacher",
      questions: copyQuestions
        ? (source.questions || []).map((q) => ({
            questionText: q.questionText,
            options: q.options,
            correctOptionIndex: q.correctOptionIndex,
            marks: q.marks,
            explanation: q.explanation,
          }))
        : [],
    });

    await recordAuditLog({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: "MCQ_QUIZ_DUPLICATED",
      targetId: cloned._id,
      targetType: "McqQuiz",
      details: {
        sourceQuizId: source._id,
        targetClassId: cloned.classId,
        targetSection: cloned.targetSection,
        copiedQuestions: copyQuestions,
      },
      req,
    });

    return res.status(201).json({
      success: true,
      message: `Quiz cloned for Section ${targetSection} as draft.`,
      quiz: cloned,
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to duplicate quiz: " + error.message });
  }
};

/**
 * DELETE /api/admin/mcq/quizzes/:id
 */
export const deleteMcqQuiz = async (req, res) => {
  try {
    const quiz = await McqQuiz.findOneAndDelete({
      _id: req.params.id,
      ...teacherOwnershipFilter(req.admin._id),
    });
    if (!quiz) {
      return res.status(404).json({ message: "MCQ quiz not found or unauthorized." });
    }

    await McqSubmission.deleteMany({ quizId: quiz._id });

    await recordAuditLog({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: "MCQ_QUIZ_DELETED",
      targetId: quiz._id,
      targetType: "McqQuiz",
      details: {
        title: quiz.title,
        subject: quiz.subject,
        targetSection: quiz.targetSection,
      },
      req,
    });

    return res.status(200).json({
      success: true,
      message: `Quiz "${quiz.title}" deleted.`,
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to delete quiz: " + error.message });
  }
};

/**
 * GET /api/admin/mcq/submissions
 * View ONLY submissions belonging to the logged-in teacher's quizzes/classes.
 */
export const getAdminSubmissions = async (req, res) => {
  try {
    const teacherId = req.admin._id;
    const classId = req.query.classId ? String(req.query.classId).trim() : "all";
    const semester = req.query.semester ? normalizeSemester(req.query.semester) : "";
    const section = req.query.section ? normalizeSection(req.query.section) : "";
    const subject = req.query.subject ? String(req.query.subject).trim() : "";
    const quizId = req.query.quizId ? String(req.query.quizId).trim() : "";
    const search = req.query.search ? String(req.query.search).trim() : "";

    // Find all quizzes owned by this teacher first so we guarantee strict isolation
    const teacherQuizFilter = [teacherOwnershipFilter(teacherId)];
    if (classId && classId !== "all") {
      teacherQuizFilter.push({ classId });
    }
    const teacherQuizzes = await McqQuiz.find(
      teacherQuizFilter.length === 1 ? teacherQuizFilter[0] : { $and: teacherQuizFilter }
    )
      .select("_id")
      .lean();
    const allowedQuizIds = teacherQuizzes.map((q) => q._id);

    if (allowedQuizIds.length === 0) {
      return res.status(200).json({
        success: true,
        submissions: [],
        summary: { totalSubmissions: 0, avgPercentage: 0 },
      });
    }

    const query = { quizId: { $in: allowedQuizIds } };
    if (semester && semester !== "ALL_SEMESTERS" && semester !== "ALL") {
      query.semester = semester;
    }
    if (section && section !== "ALL_SECTIONS") {
      query.section = section;
    }
    if (subject && subject !== "all") {
      query.subject = { $regex: `^${subject}$`, $options: "i" };
    }
    if (quizId && quizId !== "all") {
      const requestedAllowed = allowedQuizIds.some((id) => String(id) === quizId);
      if (!requestedAllowed) {
        return res.status(200).json({
          success: true,
          submissions: [],
          summary: { totalSubmissions: 0, avgPercentage: 0 },
        });
      }
      query.quizId = quizId;
    }
    if (search) {
      query.$or = [
        { studentName: { $regex: search, $options: "i" } },
        { studentEmail: { $regex: search, $options: "i" } },
        { studentUsn: { $regex: search, $options: "i" } },
        { quizTitle: { $regex: search, $options: "i" } },
      ];
    }

    const submissions = await McqSubmission.find(query)
      .sort({ createdAt: -1 })
      .limit(200)
      .lean();

    const totalSubmissions = submissions.length;
    const avgPercentage =
      totalSubmissions > 0
        ? Math.round(
            submissions.reduce((sum, s) => sum + (s.percentage || 0), 0) / totalSubmissions
          )
        : 0;

    return res.status(200).json({
      success: true,
      submissions,
      summary: {
        totalSubmissions,
        avgPercentage,
      },
    });
  } catch (error) {
    console.error("[Admin Get Submissions Error]:", error);
    return res.status(500).json({ message: "Failed to fetch submissions: " + error.message });
  }
};

/**
 * GET /api/admin/mcq/results-matrix
 * Teacher-isolated Consolidated Gradebook / Marksheet:
 * ONLY lists students registered in the teacher's class(es) and ONLY the teacher's quizzes/marks.
 */
export const getAdminResultsMatrix = async (req, res) => {
  try {
    const teacherId = req.admin._id;
    const classId = req.query.classId ? String(req.query.classId).trim() : "all";
    const semester = req.query.semester ? normalizeSemester(req.query.semester) : "ALL_SEMESTERS";
    const section = req.query.section ? normalizeSection(req.query.section) : "ALL_SECTIONS";
    const subject = req.query.subject ? String(req.query.subject).trim() : "";
    const search = req.query.search ? String(req.query.search).trim() : "";

    const andClauses = [teacherOwnershipFilter(teacherId)];
    if (classId && classId !== "all") {
      andClauses.push({ classId });
    }
    if (semester && semester !== "ALL_SEMESTERS" && semester !== "ALL") {
      andClauses.push({ semester: { $in: [semester, "ALL"] } });
    }
    if (section && section !== "ALL_SECTIONS" && section !== "ALL") {
      andClauses.push({ targetSection: { $in: [section, "ALL"] } });
    }
    if (subject && subject !== "all") {
      andClauses.push({ subject: { $regex: `^${subject}$`, $options: "i" } });
    }

    const quizQuery = andClauses.length === 1 ? andClauses[0] : { $and: andClauses };
    const quizzes = await McqQuiz.find(quizQuery).sort({ createdAt: 1 }).lean();

    quizzes.sort((a, b) => {
      const la = (a.quizLabel || a.title || "").toLowerCase();
      const lb = (b.quizLabel || b.title || "").toLowerCase();
      return la.localeCompare(lb, undefined, { numeric: true });
    });

    const quizColumns = quizzes.map((q, idx) => ({
      _id: q._id,
      label: q.quizLabel || `Quiz ${idx + 1}`,
      title: q.title,
      subject: q.subject,
      semester: q.semester || "5",
      targetSection: q.targetSection,
      classId: q.classId,
      totalMarks: (q.questions || []).reduce((sum, item) => sum + (item.marks || 1), 0),
    }));

    const quizIds = quizzes.map((q) => q._id);

    const subQuery = { quizId: { $in: quizIds } };
    if (section && section !== "ALL_SECTIONS" && section !== "ALL") {
      subQuery.section = section;
    }

    const enrollmentQuery = { teacherId };
    if (classId && classId !== "all") {
      enrollmentQuery.classId = classId;
    }
    if (semester && semester !== "ALL_SEMESTERS" && semester !== "ALL") {
      enrollmentQuery.semester = semester;
    }
    if (section && section !== "ALL_SECTIONS" && section !== "ALL") {
      enrollmentQuery.section = section;
    }

    const [submissions, enrollments] = await Promise.all([
      quizIds.length > 0 ? McqSubmission.find(subQuery).sort({ createdAt: -1 }).lean() : [],
      ClassEnrollment.find(enrollmentQuery).lean(),
    ]);

    const rowMap = new Map();
    for (const enr of enrollments) {
      rowMap.set(String(enr.studentId), {
        userId: String(enr.studentId),
        studentName: enr.studentName,
        email: enr.studentEmail,
        usn: enr.studentUsn || "",
        semester: enr.semester || "",
        section: enr.section || "",
        scores: {},
      });
    }

    for (const sub of submissions) {
      const uid = String(sub.userId);
      const qid = String(sub.quizId);

      if (!rowMap.has(uid)) {
        rowMap.set(uid, {
          userId: uid,
          studentName: sub.studentName || "Student",
          email: sub.studentEmail || "",
          usn: sub.studentUsn || "",
          semester: sub.semester || "",
          section: sub.section || "",
          scores: {},
        });
      }

      const row = rowMap.get(uid);
      if (!row.usn && sub.studentUsn) row.usn = sub.studentUsn;
      if (!row.scores[qid]) {
        row.scores[qid] = {
          submissionId: sub._id,
          score: sub.score,
          totalMarks: sub.totalMarks,
          percentage: sub.percentage,
          correctCount: sub.correctCount,
          totalQuestions: sub.totalQuestions,
          submittedAt: sub.createdAt,
        };
      }
    }

    let rows = Array.from(rowMap.values()).map((row) => {
      let totalScored = 0;
      let totalMaxMarks = 0;
      let attemptedCount = 0;

      for (const col of quizColumns) {
        const cell = row.scores[String(col._id)];
        if (cell) {
          totalScored += cell.score;
          totalMaxMarks += cell.totalMarks;
          attemptedCount += 1;
        }
      }

      return {
        ...row,
        attemptedCount,
        totalScored,
        totalMaxMarks,
        overallPercentage:
          totalMaxMarks > 0 ? Math.round((totalScored / totalMaxMarks) * 100) : 0,
      };
    });

    if (search) {
      const needle = search.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.studentName?.toLowerCase().includes(needle) ||
          r.usn?.toLowerCase().includes(needle) ||
          r.email?.toLowerCase().includes(needle)
      );
    }

    rows.sort((a, b) => {
      if (a.usn && b.usn) return a.usn.localeCompare(b.usn);
      if (a.usn && !b.usn) return -1;
      if (!a.usn && b.usn) return 1;
      return (a.studentName || "").localeCompare(b.studentName || "");
    });

    return res.status(200).json({
      success: true,
      quizColumns,
      rows,
    });
  } catch (error) {
    console.error("[Admin Results Matrix Error]:", error);
    return res.status(500).json({ message: "Failed to load results marksheet: " + error.message });
  }
};

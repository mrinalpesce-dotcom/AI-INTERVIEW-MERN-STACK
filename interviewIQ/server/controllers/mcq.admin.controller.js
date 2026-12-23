import McqQuiz from "../models/mcqQuiz.model.js";
import McqSubmission from "../models/mcqSubmission.model.js";
import User from "../models/user.model.js";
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
 * List all MCQ quizzes with filters (section, subject, status, search) and submission counts.
 */
export const getAdminQuizzes = async (req, res) => {
  try {
    const semester = req.query.semester ? normalizeSemester(req.query.semester) : "ALL_SEMESTERS";
    const section = req.query.section ? normalizeSection(req.query.section) : "ALL_FILTER";
    const subject = req.query.subject ? String(req.query.subject).trim() : "";
    const status = req.query.status ? String(req.query.status).trim() : "all";
    const search = req.query.search ? String(req.query.search).trim() : "";

    const query = {};
    if (semester && semester !== "ALL_SEMESTERS" && semester !== "ALL") {
      query.semester = semester;
    }
    if (section && section !== "ALL_FILTER" && section !== "ALL_SECTIONS") {
      query.targetSection = section;
    }
    if (subject && subject !== "all") {
      query.subject = { $regex: `^${subject}$`, $options: "i" };
    }
    if (status === "published") {
      query.isPublished = true;
    } else if (status === "draft") {
      query.isPublished = false;
    }
    if (search) {
      query.$or = [
        { title: { $regex: search, $options: "i" } },
        { quizLabel: { $regex: search, $options: "i" } },
        { subject: { $regex: search, $options: "i" } },
        { targetSection: { $regex: search, $options: "i" } },
        { semester: { $regex: search, $options: "i" } },
      ];
    }

    const quizzes = await McqQuiz.find(query).sort({ createdAt: -1 }).lean();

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
        questionCount: q.questions?.length || 0,
        totalMarks,
        submissionCount: stat.submissionCount,
        avgPercentage: stat.avgPercentage,
      };
    });

    // Also collect distinct semesters, subjects and sections for filter dropdowns
    const [semesters, subjects, sections] = await Promise.all([
      McqQuiz.distinct("semester"),
      McqQuiz.distinct("subject"),
      McqQuiz.distinct("targetSection"),
    ]);

    return res.status(200).json({
      success: true,
      quizzes: enrichedQuizzes,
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
 * Fetch a single quiz with all questions (including correctOptionIndex).
 */
export const getAdminQuizById = async (req, res) => {
  try {
    const quiz = await McqQuiz.findById(req.params.id).lean();
    if (!quiz) {
      return res.status(404).json({ message: "MCQ quiz not found." });
    }
    return res.status(200).json({ success: true, quiz });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch quiz: " + error.message });
  }
};

/**
 * POST /api/admin/mcq/quizzes
 * Create a new MCQ quiz targeted at a specific class section (e.g. C or D) and subject (e.g. DevOps).
 */
export const createMcqQuiz = async (req, res) => {
  try {
    const {
      title,
      quizLabel = "Quiz 1",
      semester = "5",
      subject,
      targetSection,
      description = "",
      durationMinutes = 15,
      isPublished = true,
      allowRetake = false,
      questions = [],
    } = req.body;

    const cleanTitle = String(title || "").trim();
    const cleanQuizLabel = String(quizLabel || "Quiz 1").trim();
    const cleanSemester = normalizeSemester(semester) || "5";
    const cleanSubject = String(subject || "").trim();
    const cleanSection = normalizeSection(targetSection);

    if (!cleanTitle || !cleanSubject || !cleanSection) {
      return res.status(400).json({
        message: "Quiz title, subject, and target class section are required.",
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
      createdBy: req.admin._id,
      createdByName: req.admin.name || "Professor",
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
 * Update quiz metadata and/or its full questions list.
 */
export const updateMcqQuiz = async (req, res) => {
  try {
    const quiz = await McqQuiz.findById(req.params.id);
    if (!quiz) {
      return res.status(404).json({ message: "MCQ quiz not found." });
    }

    const {
      title,
      quizLabel,
      semester,
      subject,
      targetSection,
      description,
      durationMinutes,
      isPublished,
      allowRetake,
      questions,
    } = req.body;

    if (title !== undefined) {
      const t = String(title).trim();
      if (!t) return res.status(400).json({ message: "Title cannot be empty." });
      quiz.title = t;
    }
    if (quizLabel !== undefined) {
      quiz.quizLabel = String(quizLabel).trim() || "Quiz 1";
    }
    if (semester !== undefined) {
      const sem = normalizeSemester(semester);
      if (!sem) return res.status(400).json({ message: "Semester cannot be empty." });
      quiz.semester = sem;
    }
    if (subject !== undefined) {
      const s = String(subject).trim();
      if (!s) return res.status(400).json({ message: "Subject cannot be empty." });
      quiz.subject = s;
    }
    if (targetSection !== undefined) {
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

    await quiz.save();

    await recordAuditLog({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: "MCQ_QUIZ_UPDATED",
      targetId: quiz._id,
      targetType: "McqQuiz",
      details: {
        title: quiz.title,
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
 * Add a single MCQ question to an existing quiz.
 */
export const addQuestionToQuiz = async (req, res) => {
  try {
    const quiz = await McqQuiz.findById(req.params.id);
    if (!quiz) {
      return res.status(404).json({ message: "MCQ quiz not found." });
    }

    const [sanitized] = validateAndSanitizeQuestions([req.body]);
    quiz.questions.push(sanitized);
    await quiz.save();

    await recordAuditLog({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: "MCQ_QUESTION_ADDED",
      targetId: quiz._id,
      targetType: "McqQuiz",
      details: {
        quizTitle: quiz.title,
        targetSection: quiz.targetSection,
        totalQuestions: quiz.questions.length,
      },
      req,
    });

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
 * Remove a question from a quiz.
 */
export const deleteQuestionFromQuiz = async (req, res) => {
  try {
    const { id, questionId } = req.params;
    const quiz = await McqQuiz.findById(id);
    if (!quiz) {
      return res.status(404).json({ message: "MCQ quiz not found." });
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
 * Clone a quiz to another section (e.g. copy C's template to D, or create a separate set for D).
 */
export const duplicateQuizToSection = async (req, res) => {
  try {
    const source = await McqQuiz.findById(req.params.id).lean();
    if (!source) {
      return res.status(404).json({ message: "Source MCQ quiz not found." });
    }

    const targetSection = normalizeSection(req.body.targetSection);
    if (!targetSection) {
      return res.status(400).json({ message: "Target section is required." });
    }
    const targetSemester = req.body.semester
      ? normalizeSemester(req.body.semester)
      : source.semester || "5";

    const newTitle = String(req.body.title || `${source.title} (Section ${targetSection})`).trim();
    const copyQuestions = req.body.copyQuestions !== false;

    const cloned = await McqQuiz.create({
      title: newTitle,
      quizLabel: String(req.body.quizLabel || source.quizLabel || "Quiz 1").trim(),
      semester: targetSemester,
      subject: source.subject,
      targetSection,
      description: source.description,
      durationMinutes: source.durationMinutes,
      isPublished: false, // keep as draft so staff can customize questions before publishing
      allowRetake: source.allowRetake,
      createdBy: req.admin._id,
      createdByName: req.admin.name || "Professor",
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
        sourceSection: source.targetSection,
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
 * Delete an MCQ quiz and its submissions.
 */
export const deleteMcqQuiz = async (req, res) => {
  try {
    const quiz = await McqQuiz.findByIdAndDelete(req.params.id);
    if (!quiz) {
      return res.status(404).json({ message: "MCQ quiz not found." });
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
 * View student MCQ submissions filtered by section, subject, quizId, or search.
 */
export const getAdminSubmissions = async (req, res) => {
  try {
    const semester = req.query.semester ? normalizeSemester(req.query.semester) : "";
    const section = req.query.section ? normalizeSection(req.query.section) : "";
    const subject = req.query.subject ? String(req.query.subject).trim() : "";
    const quizId = req.query.quizId ? String(req.query.quizId).trim() : "";
    const search = req.query.search ? String(req.query.search).trim() : "";

    const query = {};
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
 * Consolidated Gradebook / Marksheet view:
 * Rows = students (Student Name, USN, Sem, Sec)
 * Columns = Quiz 1, Quiz 2, ... filtered by Semester, Section, Subject
 */
export const getAdminResultsMatrix = async (req, res) => {
  try {
    const semester = req.query.semester ? normalizeSemester(req.query.semester) : "ALL_SEMESTERS";
    const section = req.query.section ? normalizeSection(req.query.section) : "ALL_SECTIONS";
    const subject = req.query.subject ? String(req.query.subject).trim() : "";
    const search = req.query.search ? String(req.query.search).trim() : "";

    const quizQuery = {};
    if (semester && semester !== "ALL_SEMESTERS" && semester !== "ALL") {
      quizQuery.semester = { $in: [semester, "ALL"] };
    }
    if (section && section !== "ALL_SECTIONS" && section !== "ALL") {
      quizQuery.targetSection = { $in: [section, "ALL"] };
    }
    if (subject && subject !== "all") {
      quizQuery.subject = { $regex: `^${subject}$`, $options: "i" };
    }

    // Sort quizzes so Quiz 1, Quiz 2 appear in natural chronological/label order
    const quizzes = await McqQuiz.find(quizQuery)
      .sort({ createdAt: 1 })
      .lean();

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
      totalMarks: (q.questions || []).reduce((sum, item) => sum + (item.marks || 1), 0),
    }));

    const quizIds = quizzes.map((q) => q._id);

    // Fetch submissions for the matching quizzes (and section if filtered)
    const subQuery = { quizId: { $in: quizIds } };
    if (section && section !== "ALL_SECTIONS" && section !== "ALL") {
      subQuery.section = section;
    }

    const submissions =
      quizIds.length > 0
        ? await McqSubmission.find(subQuery).sort({ createdAt: -1 }).lean()
        : [];

    // Fetch registered students matching semester/section so even students who haven't attempted show up in marksheet
    const studentQuery = { role: "user" };
    if (semester && semester !== "ALL_SEMESTERS" && semester !== "ALL") {
      studentQuery.semester = semester;
    }
    if (section && section !== "ALL_SECTIONS" && section !== "ALL") {
      studentQuery.section = section;
    }
    const students = await User.find(studentQuery)
      .select("name email usn semester section")
      .lean();

    // Build student map keyed by userId
    const rowMap = new Map();
    for (const st of students) {
      rowMap.set(String(st._id), {
        userId: String(st._id),
        studentName: st.name,
        email: st.email,
        usn: st.usn || "",
        semester: st.semester || "",
        section: st.section || "",
        scores: {},
      });
    }

    // Attach latest submission per (userId, quizId); also include students who submitted even if profile moved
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
      // Keep latest submission (since sorted createdAt desc)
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

    // Sort by USN ascending (if present), else by Student Name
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

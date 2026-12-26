import Classroom from "../models/classroom.model.js";
import ClassEnrollment from "../models/classEnrollment.model.js";
import McqQuiz from "../models/mcqQuiz.model.js";
import McqSubmission from "../models/mcqSubmission.model.js";
import { recordAuditLog } from "../services/activity.service.js";

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

const generateRandomCode = (len = 6) => {
  let code = "";
  for (let i = 0; i < len; i++) {
    code += CODE_ALPHABET[Math.floor(Math.random() * CODE_ALPHABET.length)];
  }
  return code;
};

const generateUniqueJoinCode = async () => {
  for (let attempt = 0; attempt < 15; attempt++) {
    const candidate = generateRandomCode(6);
    const exists = await Classroom.exists({ joinCode: candidate });
    if (!exists) return candidate;
  }
  return generateRandomCode(8);
};

const normalizeSemester = (value) => {
  const s = String(value || "").trim().toUpperCase();
  if (!s) return "5";
  const match = s.match(/(\d+)/);
  return match ? match[1] : s;
};

const normalizeSection = (value) =>
  String(value || "")
    .trim()
    .replace(/^section\s+/i, "")
    .toUpperCase();

/**
 * GET /api/admin/classes
 * List ONLY the classes created by the logged-in teacher/staff member,
 * along with registered student counts and quiz counts.
 */
export const getTeacherClasses = async (req, res) => {
  try {
    const teacherId = req.admin._id;

    const classes = await Classroom.find({ teacherId })
      .sort({ createdAt: -1 })
      .lean();

    const classIds = classes.map((c) => c._id);

    const [enrollmentCounts, quizCounts, submissionCounts] = await Promise.all([
      ClassEnrollment.aggregate([
        { $match: { classId: { $in: classIds } } },
        { $group: { _id: "$classId", count: { $sum: 1 } } },
      ]),
      McqQuiz.aggregate([
        { $match: { classId: { $in: classIds }, teacherId } },
        { $group: { _id: "$classId", count: { $sum: 1 } } },
      ]),
      McqSubmission.aggregate([
        { $match: { classId: { $in: classIds }, teacherId } },
        { $group: { _id: "$classId", count: { $sum: 1 } } },
      ]),
    ]);

    const enrollMap = new Map(enrollmentCounts.map((e) => [String(e._id), e.count]));
    const quizMap = new Map(quizCounts.map((q) => [String(q._id), q.count]));
    const subMap = new Map(submissionCounts.map((s) => [String(s._id), s.count]));

    const enriched = classes.map((cls) => ({
      ...cls,
      registeredCount: enrollMap.get(String(cls._id)) || 0,
      quizCount: quizMap.get(String(cls._id)) || 0,
      submissionCount: subMap.get(String(cls._id)) || 0,
    }));

    return res.status(200).json({
      success: true,
      classes: enriched,
    });
  } catch (error) {
    console.error("[Get Teacher Classes Error]:", error);
    return res.status(500).json({ message: "Failed to load classes: " + error.message });
  }
};

/**
 * GET /api/admin/classes/:id
 * Fetch a single class (strictly owned by req.admin._id) with its registered student roster.
 */
export const getTeacherClassById = async (req, res) => {
  try {
    const classroom = await Classroom.findOne({
      _id: req.params.id,
      teacherId: req.admin._id,
    }).lean();

    if (!classroom) {
      return res.status(404).json({
        message: "Classroom not found or you do not have access to this class.",
      });
    }

    const [enrollments, quizzes] = await Promise.all([
      ClassEnrollment.find({ classId: classroom._id })
        .sort({ studentUsn: 1, studentName: 1 })
        .lean(),
      McqQuiz.find({ classId: classroom._id, teacherId: req.admin._id })
        .select("title quizLabel subject semester targetSection isPublished durationMinutes questions createdAt")
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    return res.status(200).json({
      success: true,
      classroom: {
        ...classroom,
        registeredCount: enrollments.length,
      },
      students: enrollments,
      quizzes: quizzes.map((q) => ({
        ...q,
        questionCount: q.questions?.length || 0,
        totalMarks: (q.questions || []).reduce((s, item) => s + (item.marks || 1), 0),
      })),
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch class details: " + error.message });
  }
};

/**
 * POST /api/admin/classes
 * Create a new classroom for the logged-in teacher with a unique joinCode (and QR link).
 */
export const createTeacherClass = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    const subject = String(req.body.subject || "").trim();
    const semester = normalizeSemester(req.body.semester);
    const section = normalizeSection(req.body.section);
    const description = String(req.body.description || "").trim();

    if (!name || !subject || !semester || !section) {
      return res.status(400).json({
        message: "Class name, subject, semester, and section are required.",
      });
    }

    const joinCode = await generateUniqueJoinCode();

    const classroom = await Classroom.create({
      name,
      subject,
      semester,
      section,
      description,
      joinCode,
      isActive: true,
      teacherId: req.admin._id,
      teacherName: req.admin.name || "Teacher",
      teacherEmail: req.admin.email || "",
    });

    await recordAuditLog({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: "CLASSROOM_CREATED",
      targetId: classroom._id,
      targetType: "Classroom",
      details: {
        name: classroom.name,
        subject: classroom.subject,
        semester: classroom.semester,
        section: classroom.section,
        joinCode: classroom.joinCode,
      },
      req,
    });

    return res.status(201).json({
      success: true,
      message: `Class "${classroom.name}" created! Join Code: ${classroom.joinCode}`,
      classroom: {
        ...classroom.toObject(),
        registeredCount: 0,
        quizCount: 0,
        submissionCount: 0,
      },
    });
  } catch (error) {
    console.error("[Create Classroom Error]:", error);
    return res.status(500).json({ message: "Failed to create class: " + error.message });
  }
};

/**
 * PATCH /api/admin/classes/:id
 * Update class details, toggle isActive (accepting students), or regenerate joinCode.
 */
export const updateTeacherClass = async (req, res) => {
  try {
    const classroom = await Classroom.findOne({
      _id: req.params.id,
      teacherId: req.admin._id,
    });

    if (!classroom) {
      return res.status(404).json({
        message: "Classroom not found or you do not have permission to modify it.",
      });
    }

    if (req.body.name !== undefined && String(req.body.name).trim()) {
      classroom.name = String(req.body.name).trim();
    }
    if (req.body.subject !== undefined && String(req.body.subject).trim()) {
      classroom.subject = String(req.body.subject).trim();
    }
    if (req.body.semester !== undefined) {
      classroom.semester = normalizeSemester(req.body.semester);
    }
    if (req.body.section !== undefined && normalizeSection(req.body.section)) {
      classroom.section = normalizeSection(req.body.section);
    }
    if (req.body.description !== undefined) {
      classroom.description = String(req.body.description).trim();
    }
    if (req.body.isActive !== undefined) {
      classroom.isActive = Boolean(req.body.isActive);
    }
    if (req.body.regenerateCode === true) {
      classroom.joinCode = await generateUniqueJoinCode();
    }

    await classroom.save();

    return res.status(200).json({
      success: true,
      message: req.body.regenerateCode
        ? `New join code generated: ${classroom.joinCode}`
        : "Classroom updated successfully.",
      classroom,
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to update class: " + error.message });
  }
};

/**
 * DELETE /api/admin/classes/:id
 * Delete a teacher's own classroom, enrollments, quizzes, and submissions.
 */
export const deleteTeacherClass = async (req, res) => {
  try {
    const classroom = await Classroom.findOneAndDelete({
      _id: req.params.id,
      teacherId: req.admin._id,
    });

    if (!classroom) {
      return res.status(404).json({
        message: "Classroom not found or unauthorized.",
      });
    }

    await Promise.all([
      ClassEnrollment.deleteMany({ classId: classroom._id }),
      McqQuiz.deleteMany({ classId: classroom._id, teacherId: req.admin._id }),
      McqSubmission.deleteMany({ classId: classroom._id, teacherId: req.admin._id }),
    ]);

    await recordAuditLog({
      adminId: req.admin._id,
      adminEmail: req.admin.email,
      action: "CLASSROOM_DELETED",
      targetId: classroom._id,
      targetType: "Classroom",
      details: { name: classroom.name, joinCode: classroom.joinCode },
      req,
    });

    return res.status(200).json({
      success: true,
      message: `Class "${classroom.name}" deleted.`,
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to delete class: " + error.message });
  }
};

/**
 * DELETE /api/admin/classes/:id/students/:studentId
 * Remove a registered student from the teacher's class.
 */
export const removeStudentFromClass = async (req, res) => {
  try {
    const classroom = await Classroom.findOne({
      _id: req.params.id,
      teacherId: req.admin._id,
    }).lean();

    if (!classroom) {
      return res.status(404).json({ message: "Classroom not found or unauthorized." });
    }

    const removed = await ClassEnrollment.findOneAndDelete({
      classId: classroom._id,
      studentId: req.params.studentId,
    });

    if (!removed) {
      return res.status(404).json({ message: "Student is not registered in this class." });
    }

    return res.status(200).json({
      success: true,
      message: `Removed ${removed.studentName} from ${classroom.name}.`,
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to remove student: " + error.message });
  }
};

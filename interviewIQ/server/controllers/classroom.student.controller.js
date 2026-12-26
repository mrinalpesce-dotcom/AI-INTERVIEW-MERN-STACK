import Classroom from "../models/classroom.model.js";
import ClassEnrollment from "../models/classEnrollment.model.js";
import McqQuiz from "../models/mcqQuiz.model.js";
import User from "../models/user.model.js";
import { recordActivity } from "../services/activity.service.js";

const normalizeCode = (value) => String(value || "").trim().toUpperCase();

/**
 * GET /api/classes/lookup/:joinCode
 * Preview basic class info from a join code / QR link before joining.
 */
export const lookupClassByCode = async (req, res) => {
  try {
    const joinCode = normalizeCode(req.params.joinCode);
    if (!joinCode) {
      return res.status(400).json({ message: "Join code is required." });
    }

    const classroom = await Classroom.findOne({ joinCode })
      .select("name subject semester section description teacherName isActive joinCode")
      .lean();

    if (!classroom) {
      return res.status(404).json({ message: `No class found with code "${joinCode}".` });
    }

    const registeredCount = await ClassEnrollment.countDocuments({ classId: classroom._id });

    return res.status(200).json({
      success: true,
      classroom: {
        ...classroom,
        registeredCount,
      },
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to look up class: " + error.message });
  }
};

/**
 * POST /api/classes/join
 * Join a teacher's classroom using its joinCode (entered manually or via QR scan).
 */
export const joinClassByCode = async (req, res) => {
  try {
    const joinCode = normalizeCode(req.body.joinCode);
    const usnInput = String(req.body.usn || "").trim().toUpperCase();

    if (!joinCode) {
      return res.status(400).json({ message: "Please enter a valid class join code." });
    }

    const classroom = await Classroom.findOne({ joinCode }).lean();
    if (!classroom) {
      return res.status(404).json({
        message: `Invalid class code "${joinCode}". Please check with your teacher.`,
      });
    }

    if (!classroom.isActive) {
      return res.status(403).json({
        message: `Joining is currently paused for "${classroom.name}". Contact ${classroom.teacherName}.`,
      });
    }

    const student = await User.findById(req.user._id);
    if (!student) {
      return res.status(404).json({ message: "Student account not found." });
    }

    const finalUsn = usnInput || student.usn || "";
    if (usnInput && usnInput !== student.usn) {
      student.usn = usnInput;
    }
    if (!student.semester && classroom.semester) {
      student.semester = classroom.semester;
    }
    if (!student.section && classroom.section) {
      student.section = classroom.section;
    }
    await student.save();

    const existing = await ClassEnrollment.findOne({
      classId: classroom._id,
      studentId: student._id,
    });

    if (existing) {
      if (finalUsn && existing.studentUsn !== finalUsn) {
        existing.studentUsn = finalUsn;
        await existing.save();
      }
      return res.status(200).json({
        success: true,
        alreadyJoined: true,
        message: `You are already registered in "${classroom.name}".`,
        classroom,
      });
    }

    const enrollment = await ClassEnrollment.create({
      classId: classroom._id,
      teacherId: classroom.teacherId,
      studentId: student._id,
      studentName: student.name,
      studentEmail: student.email,
      studentUsn: finalUsn,
      semester: classroom.semester,
      section: classroom.section,
    });

    await recordActivity({
      userId: student._id,
      userEmail: student.email,
      userName: student.name,
      activityType: "CLASS_JOINED",
      description: `Joined class "${classroom.name}" (${classroom.subject} • Sem ${classroom.semester} Sec ${classroom.section}) via code ${classroom.joinCode}`,
      resourceId: classroom._id,
      metadata: {
        classId: String(classroom._id),
        joinCode: classroom.joinCode,
        subject: classroom.subject,
        semester: classroom.semester,
        section: classroom.section,
        teacherName: classroom.teacherName,
      },
      req,
    });

    return res.status(201).json({
      success: true,
      alreadyJoined: false,
      message: `Successfully joined "${classroom.name}" (${classroom.teacherName})!`,
      classroom,
      enrollment,
    });
  } catch (error) {
    console.error("[Join Class Error]:", error);
    return res.status(500).json({ message: "Failed to join class: " + error.message });
  }
};

/**
 * GET /api/classes/my
 * List all classrooms that the logged-in student has joined.
 */
export const getMyJoinedClasses = async (req, res) => {
  try {
    const enrollments = await ClassEnrollment.find({ studentId: req.user._id })
      .sort({ createdAt: -1 })
      .lean();

    const classIds = enrollments.map((e) => e.classId);
    const [classes, quizCounts] = await Promise.all([
      Classroom.find({ _id: { $in: classIds } }).lean(),
      McqQuiz.aggregate([
        { $match: { classId: { $in: classIds }, isPublished: true } },
        { $group: { _id: "$classId", count: { $sum: 1 } } },
      ]),
    ]);

    const classMap = new Map(classes.map((c) => [String(c._id), c]));
    const quizCountMap = new Map(quizCounts.map((q) => [String(q._id), q.count]));

    const joinedClasses = enrollments
      .map((enr) => {
        const cls = classMap.get(String(enr.classId));
        if (!cls) return null;
        return {
          ...cls,
          joinedAt: enr.createdAt,
          studentUsn: enr.studentUsn,
          publishedQuizCount: quizCountMap.get(String(cls._id)) || 0,
        };
      })
      .filter(Boolean);

    return res.status(200).json({
      success: true,
      classes: joinedClasses,
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to fetch joined classes: " + error.message });
  }
};

/**
 * DELETE /api/classes/:classId/leave
 * Leave a joined class.
 */
export const leaveJoinedClass = async (req, res) => {
  try {
    const removed = await ClassEnrollment.findOneAndDelete({
      classId: req.params.classId,
      studentId: req.user._id,
    });

    if (!removed) {
      return res.status(404).json({ message: "You are not enrolled in this class." });
    }

    return res.status(200).json({
      success: true,
      message: "Left class successfully.",
    });
  } catch (error) {
    return res.status(500).json({ message: "Failed to leave class: " + error.message });
  }
};

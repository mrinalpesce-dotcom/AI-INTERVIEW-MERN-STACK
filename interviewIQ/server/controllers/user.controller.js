import User from "../models/user.model.js";
import { recordActivity } from "../services/activity.service.js";

export const getCurrentUser = async (req, res) => {
  try {
    const userId = req.userId || req.user?.id || req.user?._id;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }
    return res.status(200).json({ user });
  } catch (error) {
    return res.status(500).json({ message: `Failed to get current user: ${error.message}` });
  }
};

export const updateStudentSection = async (req, res) => {
  try {
    const userId = req.userId || req.user?.id || req.user?._id;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (user.sectionLocked) {
      return res.status(403).json({
        message: "Your class section has been locked by your professor/admin. Contact staff to change it.",
      });
    }

    const rawSection = String(req.body.section || "")
      .trim()
      .replace(/^section\s+/i, "")
      .toUpperCase();

    if (!rawSection) {
      return res.status(400).json({ message: "Class section is required (e.g. C or D)." });
    }

    const rawSem = String(req.body.semester ?? user.semester ?? "5")
      .trim()
      .toUpperCase();
    const semMatch = rawSem.match(/(\d+)/);
    const cleanSemester = semMatch ? semMatch[1] : rawSem || "5";

    const usn = req.body.usn !== undefined ? String(req.body.usn).trim().toUpperCase() : user.usn;

    user.semester = cleanSemester;
    user.section = rawSection;
    user.usn = usn || "";
    await user.save();

    await recordActivity({
      userId: user._id,
      userEmail: user.email,
      userName: user.name,
      activityType: "SECTION_UPDATED",
      description: `Student set class details to Sem ${user.semester}, Section ${user.section}${user.usn ? ` (USN: ${user.usn})` : ""}`,
      metadata: { semester: user.semester, section: user.section, usn: user.usn },
      req,
    });

    return res.status(200).json({
      success: true,
      message: `Class updated to Sem ${user.semester} • Section ${user.section}.`,
      user,
    });
  } catch (error) {
    return res.status(500).json({ message: `Failed to update section: ${error.message}` });
  }
};

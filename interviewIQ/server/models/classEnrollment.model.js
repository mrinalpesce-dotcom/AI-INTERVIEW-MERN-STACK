import mongoose from "mongoose";

const classEnrollmentSchema = new mongoose.Schema(
  {
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Classroom",
      required: true,
      index: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    studentName: {
      type: String,
      default: "",
      trim: true,
    },
    studentEmail: {
      type: String,
      default: "",
      trim: true,
    },
    studentUsn: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    semester: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
    section: {
      type: String,
      default: "",
      trim: true,
      uppercase: true,
    },
  },
  { timestamps: true }
);

classEnrollmentSchema.index({ classId: 1, studentId: 1 }, { unique: true });

const ClassEnrollment = mongoose.model("ClassEnrollment", classEnrollmentSchema);
export default ClassEnrollment;

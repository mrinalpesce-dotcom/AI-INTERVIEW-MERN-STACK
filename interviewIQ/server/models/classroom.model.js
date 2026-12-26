import mongoose from "mongoose";

const classroomSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    semester: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    section: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    description: {
      type: String,
      default: "",
      trim: true,
    },
    joinCode: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      uppercase: true,
      index: true,
    },
    isActive: {
      type: Boolean,
      default: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    teacherName: {
      type: String,
      default: "Teacher",
      trim: true,
    },
    teacherEmail: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

classroomSchema.index({ teacherId: 1, createdAt: -1 });

const Classroom = mongoose.model("Classroom", classroomSchema);
export default Classroom;

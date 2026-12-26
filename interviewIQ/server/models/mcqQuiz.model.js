import mongoose from "mongoose";

const mcqQuestionSchema = new mongoose.Schema(
  {
    questionText: {
      type: String,
      required: true,
      trim: true,
    },
    options: {
      type: [String],
      required: true,
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2 && arr.length <= 6,
        message: "Each MCQ must have between 2 and 6 options.",
      },
    },
    correctOptionIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    marks: {
      type: Number,
      default: 1,
      min: 1,
    },
    explanation: {
      type: String,
      default: "",
      trim: true,
    },
  },
  { timestamps: true }
);

const mcqQuizSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
    },
    quizLabel: {
      type: String,
      default: "Quiz 1",
      trim: true,
    },
    semester: {
      type: String,
      required: true,
      default: "5",
      trim: true,
      uppercase: true,
      index: true,
    },
    subject: {
      type: String,
      required: true,
      trim: true,
      index: true,
    },
    targetSection: {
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
    durationMinutes: {
      type: Number,
      default: 15,
      min: 0,
    },
    isPublished: {
      type: Boolean,
      default: true,
      index: true,
    },
    allowRetake: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      index: true,
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Classroom",
      default: null,
      index: true,
    },
    createdByName: {
      type: String,
      default: "Staff",
    },
    questions: [mcqQuestionSchema],
  },
  { timestamps: true }
);

mcqQuizSchema.index({ semester: 1, targetSection: 1, subject: 1, isPublished: 1 });
mcqQuizSchema.index({ teacherId: 1, classId: 1, createdAt: -1 });
mcqQuizSchema.index({ createdAt: -1 });

const McqQuiz = mongoose.model("McqQuiz", mcqQuizSchema);
export default McqQuiz;

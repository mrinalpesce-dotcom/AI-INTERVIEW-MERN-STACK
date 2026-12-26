import mongoose from "mongoose";

const submittedAnswerSchema = new mongoose.Schema(
  {
    questionId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    selectedOptionIndex: {
      type: Number,
      default: -1,
    },
    isCorrect: {
      type: Boolean,
      required: true,
    },
    marksAwarded: {
      type: Number,
      default: 0,
    },
  },
  { _id: false }
);

const mcqSubmissionSchema = new mongoose.Schema(
  {
    quizId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "McqQuiz",
      required: true,
      index: true,
    },
    classId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Classroom",
      default: null,
      index: true,
    },
    teacherId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    studentName: {
      type: String,
      default: "",
    },
    studentEmail: {
      type: String,
      default: "",
    },
    studentUsn: {
      type: String,
      default: "",
    },
    semester: {
      type: String,
      default: "5",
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
    subject: {
      type: String,
      required: true,
      trim: true,
    },
    quizLabel: {
      type: String,
      default: "",
      trim: true,
    },
    quizTitle: {
      type: String,
      required: true,
      trim: true,
    },
    answers: [submittedAnswerSchema],
    score: {
      type: Number,
      required: true,
      default: 0,
    },
    totalMarks: {
      type: Number,
      required: true,
      default: 0,
    },
    correctCount: {
      type: Number,
      required: true,
      default: 0,
    },
    totalQuestions: {
      type: Number,
      required: true,
      default: 0,
    },
    percentage: {
      type: Number,
      required: true,
      default: 0,
    },
    timeTakenSeconds: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

mcqSubmissionSchema.index({ quizId: 1, userId: 1, createdAt: -1 });
mcqSubmissionSchema.index({ teacherId: 1, classId: 1, createdAt: -1 });
mcqSubmissionSchema.index({ semester: 1, section: 1, subject: 1, createdAt: -1 });

const McqSubmission = mongoose.model("McqSubmission", mcqSubmissionSchema);
export default McqSubmission;

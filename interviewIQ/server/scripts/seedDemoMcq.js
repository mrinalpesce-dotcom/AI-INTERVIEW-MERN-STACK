import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/user.model.js";
import McqQuiz from "../models/mcqQuiz.model.js";
import McqSubmission from "../models/mcqSubmission.model.js";
import Activity from "../models/activity.model.js";

const DEMO_QUIZZES = [
  {
    title: "DevOps Unit 1: Git, CI/CD & Docker",
    subject: "DevOps",
    targetSection: "C",
    description:
      "Section C assessment covering version control branching, CI/CD pipelines, and Docker fundamentals.",
    durationMinutes: 15,
    isPublished: true,
    allowRetake: true,
    questions: [
      {
        questionText: "Which Git command creates a new branch and immediately switches to it?",
        options: [
          "git branch -new feature",
          "git checkout -b feature",
          "git merge --create feature",
          "git commit -b feature",
        ],
        correctOptionIndex: 1,
        marks: 2,
        explanation:
          "`git checkout -b <branch>` (or `git switch -c <branch>`) creates a new branch and switches to it in one step.",
      },
      {
        questionText: "In a CI/CD pipeline, what does Continuous Integration (CI) primarily ensure?",
        options: [
          "Automatic scaling of cloud virtual machines",
          "Frequent merging of code changes with automated build and test checks",
          "Manual code review before every deployment",
          "Encrypting database backups on schedule",
        ],
        correctOptionIndex: 1,
        marks: 2,
        explanation:
          "Continuous Integration automatically builds and tests every code commit pushed to the shared repository.",
      },
      {
        questionText: "Which file defines the instructions to build a Docker image?",
        options: ["docker-compose.yml", "package.json", "Dockerfile", "Jenkinsfile"],
        correctOptionIndex: 2,
        marks: 2,
        explanation:
          "A `Dockerfile` contains sequential instructions (FROM, RUN, COPY, CMD) used by `docker build` to create an image.",
      },
      {
        questionText: "Which Docker command lists all running containers?",
        options: ["docker images", "docker ps", "docker build", "docker pull"],
        correctOptionIndex: 1,
        marks: 2,
        explanation:
          "`docker ps` lists currently running containers; adding `-a` shows stopped containers as well.",
      },
      {
        questionText: "What is the main benefit of Infrastructure as Code (IaC) tools like Terraform?",
        options: [
          "Eliminates the need for networking",
          "Provisions and manages infrastructure reproducibly using versioned config files",
          "Replaces application unit testing",
          "Compiles JavaScript faster in browsers",
        ],
        correctOptionIndex: 1,
        marks: 2,
        explanation:
          "IaC lets teams define servers, networks, and cloud resources in declarative code that can be versioned and reused.",
      },
    ],
  },
  {
    title: "DevOps Unit 1: Containers, Jenkins & Kubernetes",
    subject: "DevOps",
    targetSection: "D",
    description:
      "Section D assessment featuring a separate question set on Jenkins automation, Docker networking, and Kubernetes.",
    durationMinutes: 15,
    isPublished: true,
    allowRetake: true,
    questions: [
      {
        questionText: "What is the smallest deployable unit of computing in Kubernetes?",
        options: ["Node", "Cluster", "Pod", "Namespace"],
        correctOptionIndex: 2,
        marks: 2,
        explanation:
          "A Pod is the smallest deployable object in Kubernetes and wraps one or more tightly coupled containers.",
      },
      {
        questionText: "Which file is used in Jenkins to define a Declarative Pipeline as code?",
        options: ["Dockerfile", "Jenkinsfile", "buildspec.yml", "Makefile"],
        correctOptionIndex: 1,
        marks: 2,
        explanation:
          "A `Jenkinsfile` defines stages, steps, and agents for a Jenkins pipeline directly inside source control.",
      },
      {
        questionText: "In Docker, what does the `-p 8080:80` flag do in `docker run`?",
        options: [
          "Creates 8080 parallel processes",
          "Maps host port 8080 to container port 80",
          "Limits container memory to 80 MB",
          "Sets container priority to 80",
        ],
        correctOptionIndex: 1,
        marks: 2,
        explanation:
          "`-p hostPort:containerPort` publishes container port 80 so it can be accessed on host port 8080.",
      },
      {
        questionText: "Which Kubernetes component ensures a specified number of Pod replicas are always running?",
        options: ["ConfigMap", "Ingress", "ReplicaSet / Deployment", "Secret"],
        correctOptionIndex: 2,
        marks: 2,
        explanation:
          "A Deployment manages a ReplicaSet to maintain the desired count of healthy Pod replicas.",
      },
      {
        questionText: "What is Ansible primarily used for in DevOps?",
        options: [
          "Agentless configuration management and server automation",
          "Browser UI unit testing",
          "SQL query optimization",
          "Frontend CSS bundling",
        ],
        correctOptionIndex: 0,
        marks: 2,
        explanation:
          "Ansible automates software provisioning, configuration management, and deployments over SSH using YAML playbooks.",
      },
    ],
  },
  {
    title: "Cloud Computing: Virtualization & AWS Basics",
    subject: "Cloud Computing",
    targetSection: "C",
    description: "Quick MCQ check on cloud service models (IaaS, PaaS, SaaS) and AWS core services.",
    durationMinutes: 10,
    isPublished: true,
    allowRetake: false,
    questions: [
      {
        questionText: "Which cloud service model gives you virtualized compute, storage, and networking directly?",
        options: ["SaaS", "PaaS", "IaaS", "FaaS"],
        correctOptionIndex: 2,
        marks: 1,
        explanation:
          "Infrastructure as a Service (IaaS) provides fundamental compute, storage, and network resources (e.g., AWS EC2).",
      },
      {
        questionText: "Which AWS service provides object storage via buckets?",
        options: ["Amazon EC2", "Amazon S3", "Amazon RDS", "AWS Lambda"],
        correctOptionIndex: 1,
        marks: 1,
        explanation: "Amazon S3 (Simple Storage Service) stores objects inside buckets.",
      },
      {
        questionText: "What does a Type-1 (bare-metal) hypervisor run on?",
        options: [
          "Inside a host operating system like Windows",
          "Directly on the physical server hardware",
          "Inside a web browser",
          "Only on mobile devices",
        ],
        correctOptionIndex: 1,
        marks: 1,
        explanation:
          "Type-1 hypervisors (e.g., VMware ESXi, KVM) run directly on hardware without an underlying host OS.",
      },
      {
        questionText: "Which AWS service lets you run code without provisioning or managing servers?",
        options: ["AWS Lambda", "Amazon EBS", "Amazon VPC", "AWS Direct Connect"],
        correctOptionIndex: 0,
        marks: 1,
        explanation: "AWS Lambda is a serverless compute service that runs functions on demand.",
      },
    ],
  },
  {
    title: "DevOps Mid-Term Practice Set (Upcoming)",
    subject: "DevOps",
    targetSection: "ALL",
    description: "Draft quiz prepared by staff for upcoming revision across all sections.",
    durationMinutes: 20,
    isPublished: false,
    allowRetake: true,
    questions: [
      {
        questionText: "Which metric measures how often a team successfully releases to production?",
        options: [
          "Deployment Frequency",
          "Cyclomatic Complexity",
          "Cache Hit Ratio",
          "Disk Fragmentation",
        ],
        correctOptionIndex: 0,
        marks: 2,
        explanation: "Deployment Frequency is one of the four core DORA DevOps metrics.",
      },
      {
        questionText: "What does Prometheus primarily do in a DevOps stack?",
        options: [
          "Time-series metrics collection and alerting",
          "DNS domain registration",
          "Static code formatting",
          "PDF resume parsing",
        ],
        correctOptionIndex: 0,
        marks: 2,
        explanation:
          "Prometheus scrapes time-series metrics from targets and triggers alerts, often visualized with Grafana.",
      },
    ],
  },
];

const DEMO_STUDENTS = [
  {
    name: "Aarav Sharma",
    email: "aarav.c@pesce.demo.edu",
    section: "C",
    usn: "4PS22CS012",
  },
  {
    name: "Diya Nair",
    email: "diya.c@pesce.demo.edu",
    section: "C",
    usn: "4PS22CS028",
  },
  {
    name: "Rohan Verma",
    email: "rohan.d@pesce.demo.edu",
    section: "D",
    usn: "4PS22CS065",
  },
  {
    name: "Sneha Kulkarni",
    email: "sneha.d@pesce.demo.edu",
    section: "D",
    usn: "4PS22CS084",
  },
];

const seedDemoData = async () => {
  try {
    if (!process.env.MONGODB_URL) {
      console.error("MONGODB_URL is not configured in .env");
      process.exit(1);
    }

    await mongoose.connect(process.env.MONGODB_URL);
    console.log("Connected to MongoDB.");

    const admin =
      (await User.findOne({ role: "admin" }).sort({ createdAt: 1 })) ||
      (await User.findOne());

    if (!admin) {
      console.error("No admin user found. Run `npm run seed:admin` first.");
      process.exit(1);
    }

    // 1. Ensure demo students exist in Section C and Section D
    const seededStudents = [];
    for (const s of DEMO_STUDENTS) {
      let student = await User.findOne({ email: s.email });
      if (!student) {
        student = await User.create({
          name: s.name,
          email: s.email,
          role: "user",
          status: "active",
          section: s.section,
          usn: s.usn,
          sectionLocked: false,
          credits: 50,
          loginCount: 3,
          lastLogin: new Date(),
          lastActivity: new Date(),
        });
        console.log(`Created demo student: ${student.name} (Section ${student.section})`);
      } else if (!student.section) {
        student.section = s.section;
        student.usn = student.usn || s.usn;
        await student.save();
      }
      seededStudents.push(student);
    }

    // Also assign default sections to existing real student accounts that don't have one yet
    // (leaving sectionLocked: false so presenter can switch between C and D anytime during demo)
    const unassignedUsers = await User.find({
      role: "user",
      $or: [{ section: { $exists: false } }, { section: "" }],
    });
    for (let i = 0; i < unassignedUsers.length; i++) {
      const u = unassignedUsers[i];
      u.section = i % 2 === 0 ? "C" : "D";
      u.sectionLocked = false;
      await u.save();
      console.log(`Assigned ${u.email} -> Section ${u.section}`);
    }

    // 2. Seed Demo Quizzes idempotently
    const createdQuizzes = {};
    for (const qData of DEMO_QUIZZES) {
      let quiz = await McqQuiz.findOne({
        title: qData.title,
        targetSection: qData.targetSection,
      });

      if (!quiz) {
        quiz = await McqQuiz.create({
          ...qData,
          createdBy: admin._id,
          createdByName: admin.name || "Prof. Staff",
        });
        console.log(
          `Created quiz: "${quiz.title}" [${quiz.subject} | Section ${quiz.targetSection}]`
        );
      } else {
        console.log(
          `Quiz already exists: "${quiz.title}" [Section ${quiz.targetSection}]`
        );
      }
      createdQuizzes[`${quiz.subject}_${quiz.targetSection}`] = quiz;
    }

    // 3. Seed realistic submissions for demo students (so Admin Results tab has data right away)
    const submissionSpecs = [
      {
        student: seededStudents[0], // Aarav (Sec C)
        quiz: createdQuizzes["DevOps_C"],
        wrongIndexes: [3], // 4/5 = 80%
        timeTakenSeconds: 245,
      },
      {
        student: seededStudents[1], // Diya (Sec C)
        quiz: createdQuizzes["DevOps_C"],
        wrongIndexes: [], // 5/5 = 100%
        timeTakenSeconds: 198,
      },
      {
        student: seededStudents[0], // Aarav (Sec C)
        quiz: createdQuizzes["Cloud Computing_C"],
        wrongIndexes: [1], // 3/4 = 75%
        timeTakenSeconds: 152,
      },
      {
        student: seededStudents[2], // Rohan (Sec D)
        quiz: createdQuizzes["DevOps_D"],
        wrongIndexes: [0, 4], // 3/5 = 60%
        timeTakenSeconds: 310,
      },
      {
        student: seededStudents[3], // Sneha (Sec D)
        quiz: createdQuizzes["DevOps_D"],
        wrongIndexes: [2], // 4/5 = 80%
        timeTakenSeconds: 224,
      },
    ];

    for (const spec of submissionSpecs) {
      if (!spec.student || !spec.quiz) continue;
      const existingSub = await McqSubmission.findOne({
        quizId: spec.quiz._id,
        userId: spec.student._id,
      });
      if (existingSub) continue;

      let score = 0;
      let totalMarks = 0;
      let correctCount = 0;

      const answers = spec.quiz.questions.map((q, idx) => {
        const marks = q.marks || 1;
        totalMarks += marks;
        const isWrong = spec.wrongIndexes.includes(idx);
        const selectedOptionIndex = isWrong
          ? (q.correctOptionIndex + 1) % q.options.length
          : q.correctOptionIndex;
        const isCorrect = selectedOptionIndex === q.correctOptionIndex;
        if (isCorrect) {
          score += marks;
          correctCount += 1;
        }
        return {
          questionId: q._id,
          selectedOptionIndex,
          isCorrect,
          marksAwarded: isCorrect ? marks : 0,
        };
      });

      const percentage = totalMarks > 0 ? Math.round((score / totalMarks) * 100) : 0;

      const sub = await McqSubmission.create({
        quizId: spec.quiz._id,
        userId: spec.student._id,
        studentName: spec.student.name,
        studentEmail: spec.student.email,
        studentUsn: spec.student.usn || "",
        section: spec.student.section,
        subject: spec.quiz.subject,
        quizTitle: spec.quiz.title,
        answers,
        score,
        totalMarks,
        correctCount,
        totalQuestions: spec.quiz.questions.length,
        percentage,
        timeTakenSeconds: spec.timeTakenSeconds,
      });

      await Activity.create({
        userId: spec.student._id,
        userEmail: spec.student.email,
        userName: spec.student.name,
        activityType: "MCQ_QUIZ_SUBMITTED",
        description: `Submitted ${spec.quiz.subject} quiz "${spec.quiz.title}" (Section ${spec.student.section}) — ${score}/${totalMarks} (${percentage}%)`,
        resourceId: String(sub._id),
        metadata: {
          quizId: String(spec.quiz._id),
          subject: spec.quiz.subject,
          section: spec.student.section,
          score,
          totalMarks,
          percentage,
        },
      });

      console.log(
        `Seeded submission: ${spec.student.name} (Sec ${spec.student.section}) -> ${score}/${totalMarks} (${percentage}%)`
      );
    }

    console.log("\nDemo presentation data seeded successfully!");
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error("Failed to seed demo data:", err);
    process.exit(1);
  }
};

seedDemoData();

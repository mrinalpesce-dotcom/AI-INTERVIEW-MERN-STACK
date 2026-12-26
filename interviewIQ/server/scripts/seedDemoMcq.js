import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../models/user.model.js";
import McqQuiz from "../models/mcqQuiz.model.js";
import McqSubmission from "../models/mcqSubmission.model.js";
import Classroom from "../models/classroom.model.js";
import ClassEnrollment from "../models/classEnrollment.model.js";
import Activity from "../models/activity.model.js";

const DEMO_QUIZZES = [
  {
    key: "DevOps_C_1",
    quizLabel: "Quiz 1",
    semester: "5",
    title: "DevOps Unit 1: Git, CI/CD & Docker",
    subject: "DevOps",
    targetSection: "C",
    description:
      "Section C Quiz 1 covering version control branching, CI/CD pipelines, and Docker fundamentals.",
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
    key: "DevOps_C_2",
    quizLabel: "Quiz 2",
    semester: "5",
    title: "DevOps Unit 2: Kubernetes & Monitoring",
    subject: "DevOps",
    targetSection: "C",
    description:
      "Section C Quiz 2 covering Kubernetes pods, deployments, Prometheus, and Grafana.",
    durationMinutes: 15,
    isPublished: true,
    allowRetake: true,
    questions: [
      {
        questionText: "Which Kubernetes object exposes a set of Pods as a network service?",
        options: ["ConfigMap", "Service", "Volume", "Job"],
        correctOptionIndex: 1,
        marks: 2,
        explanation: "A Kubernetes Service provides a stable IP/DNS name for a set of Pods.",
      },
      {
        questionText: "What is Grafana commonly paired with in DevOps observability?",
        options: ["Prometheus", "Git Bash", "Docker Hub", "Maven"],
        correctOptionIndex: 0,
        marks: 2,
        explanation: "Grafana visualizes time-series metrics scraped by Prometheus.",
      },
      {
        questionText: "Which command shows the logs of a Kubernetes pod named `web-pod`?",
        options: [
          "kubectl get web-pod",
          "kubectl logs web-pod",
          "kubectl describe logs web-pod",
          "docker logs web-pod",
        ],
        correctOptionIndex: 1,
        marks: 2,
        explanation: "`kubectl logs <pod-name>` prints the container logs from that pod.",
      },
      {
        questionText: "What does a Blue-Green deployment strategy provide?",
        options: [
          "Zero-downtime releases with quick rollback between two identical environments",
          "Automatic database schema deletion",
          "Single-server manual FTP uploads",
          "Disabling load balancers",
        ],
        correctOptionIndex: 0,
        marks: 2,
        explanation: "Blue-Green maintains two production environments so traffic can switch instantly.",
      },
      {
        questionText: "Which YAML field in a Kubernetes Deployment specifies the desired Pod count?",
        options: ["containers", "replicas", "ports", "restartPolicy"],
        correctOptionIndex: 1,
        marks: 2,
        explanation: "`spec.replicas` defines how many identical Pod instances to maintain.",
      },
    ],
  },
  {
    key: "DevOps_D_1",
    quizLabel: "Quiz 1",
    semester: "5",
    title: "DevOps Unit 1: Containers, Jenkins & Kubernetes",
    subject: "DevOps",
    targetSection: "D",
    description:
      "Section D Quiz 1 featuring a separate question set on Jenkins automation, Docker networking, and Kubernetes.",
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
    key: "DevOps_D_2",
    quizLabel: "Quiz 2",
    semester: "5",
    title: "DevOps Unit 2: Terraform, Helm & Observability",
    subject: "DevOps",
    targetSection: "D",
    description:
      "Section D Quiz 2 covering Terraform state, Helm charts, and log aggregation.",
    durationMinutes: 15,
    isPublished: true,
    allowRetake: true,
    questions: [
      {
        questionText: "Which Terraform command previews infrastructure changes before applying them?",
        options: ["terraform init", "terraform plan", "terraform destroy", "terraform fmt"],
        correctOptionIndex: 1,
        marks: 2,
        explanation: "`terraform plan` creates an execution plan showing what will be created, changed, or destroyed.",
      },
      {
        questionText: "What is Helm in the Kubernetes ecosystem?",
        options: [
          "A package manager for Kubernetes applications using Charts",
          "A Linux kernel firewall",
          "A container image registry",
          "A Git hosting platform",
        ],
        correctOptionIndex: 0,
        marks: 2,
        explanation: "Helm packages Kubernetes manifests into versioned Charts for easy deployment.",
      },
      {
        questionText: "In a Canary deployment, how is the new version rolled out?",
        options: [
          "To 100% of users immediately",
          "Gradually to a small subset of users before full rollout",
          "Only on developer laptops",
          "By shutting down all servers for 1 hour",
        ],
        correctOptionIndex: 1,
        marks: 2,
        explanation: "Canary releases route a small percentage of traffic to the new version first to catch issues safely.",
      },
      {
        questionText: "Which tool is commonly used with Elasticsearch and Kibana for log analytics?",
        options: ["Logstash", "Nginx", "Webpack", "Redis"],
        correctOptionIndex: 0,
        marks: 2,
        explanation: "The ELK stack stands for Elasticsearch, Logstash, and Kibana.",
      },
      {
        questionText: "What does `docker-compose up -d` do?",
        options: [
          "Deletes all images",
          "Starts services defined in docker-compose.yml in detached background mode",
          "Updates the Docker daemon",
          "Runs unit tests inside Jenkins",
        ],
        correctOptionIndex: 1,
        marks: 2,
        explanation: "`-d` runs the containers in detached mode in the background.",
      },
    ],
  },
  {
    key: "Cloud_C_1",
    quizLabel: "Quiz 1",
    semester: "5",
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
    key: "DevOps_ALL_Draft",
    quizLabel: "Quiz 3",
    semester: "5",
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
    semester: "5",
    section: "C",
    usn: "4PS22CS012",
  },
  {
    name: "Diya Nair",
    email: "diya.c@pesce.demo.edu",
    semester: "5",
    section: "C",
    usn: "4PS22CS028",
  },
  {
    name: "Rohan Verma",
    email: "rohan.d@pesce.demo.edu",
    semester: "5",
    section: "D",
    usn: "4PS22CS065",
  },
  {
    name: "Sneha Kulkarni",
    email: "sneha.d@pesce.demo.edu",
    semester: "5",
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
      (await User.findOne({ email: "mrinal7850@gmail.com" })) ||
      (await User.findOne({ role: "admin" }).sort({ createdAt: 1 })) ||
      (await User.findOne());

    if (!admin) {
      console.error("No admin user found. Run `npm run seed:admin` first.");
      process.exit(1);
    }

    // 0. Ensure a dedicated demo Teacher account exists (isolated from admin's DevOps classes)
    let demoTeacher = await User.findOne({ email: "teacher@interviewiq.ai" });
    if (!demoTeacher) {
      const hashedPassword = await bcrypt.hash("Teacher@2026", 12);
      demoTeacher = await User.create({
        name: "Prof. Karthik Bhat",
        email: "teacher@interviewiq.ai",
        password: hashedPassword,
        role: "teacher",
        status: "active",
        lastActivity: new Date(),
      });
      console.log("Created demo teacher account: teacher@interviewiq.ai / Teacher@2026");
    }

    // 0b. Ensure Classrooms with Join Codes exist
    const classSpecs = [
      {
        key: "DevOps_C",
        name: "DevOps - 5th Sem Sec C",
        subject: "DevOps",
        semester: "5",
        section: "C",
        description: "5th Semester Section C DevOps Classroom",
        joinCode: "DEV5C1",
        owner: admin,
      },
      {
        key: "DevOps_D",
        name: "DevOps - 5th Sem Sec D",
        subject: "DevOps",
        semester: "5",
        section: "D",
        description: "5th Semester Section D DevOps Classroom",
        joinCode: "DEV5D1",
        owner: admin,
      },
      {
        key: "Cloud_C",
        name: "Cloud Computing - 5th Sem Sec C",
        subject: "Cloud Computing",
        semester: "5",
        section: "C",
        description: "Prof. Karthik Bhat's Cloud Computing Classroom (Teacher-isolated)",
        joinCode: "CLD5C1",
        owner: demoTeacher,
      },
    ];

    const classrooms = {};
    for (const spec of classSpecs) {
      let cls = await Classroom.findOne({ joinCode: spec.joinCode });
      if (!cls) {
        cls = await Classroom.create({
          name: spec.name,
          subject: spec.subject,
          semester: spec.semester,
          section: spec.section,
          description: spec.description,
          joinCode: spec.joinCode,
          isActive: true,
          teacherId: spec.owner._id,
          teacherName: spec.owner.name,
          teacherEmail: spec.owner.email,
        });
        console.log(`Created Classroom: "${cls.name}" [Code: ${cls.joinCode}] (Owner: ${spec.owner.email})`);
      } else if (String(cls.teacherId) !== String(spec.owner._id)) {
        cls.teacherId = spec.owner._id;
        cls.teacherName = spec.owner.name;
        cls.teacherEmail = spec.owner.email;
        await cls.save();
        await ClassEnrollment.updateMany({ classId: cls._id }, { teacherId: spec.owner._id });
      }
      classrooms[spec.key] = cls;
    }

    // 1. Ensure demo students exist with semester, section, and USN
    const seededStudents = [];
    for (const s of DEMO_STUDENTS) {
      let student = await User.findOne({ email: s.email });
      if (!student) {
        student = await User.create({
          name: s.name,
          email: s.email,
          role: "user",
          status: "active",
          semester: s.semester,
          section: s.section,
          usn: s.usn,
          sectionLocked: false,
          credits: 50,
          loginCount: 3,
          lastLogin: new Date(),
          lastActivity: new Date(),
        });
        console.log(`Created demo student: ${student.name} (Sem ${student.semester} Sec ${student.section})`);
      } else {
        let changed = false;
        if (!student.semester) {
          student.semester = s.semester;
          changed = true;
        }
        if (!student.section) {
          student.section = s.section;
          changed = true;
        }
        if (!student.usn) {
          student.usn = s.usn;
          changed = true;
        }
        if (changed) await student.save();
      }
      seededStudents.push(student);
    }

    // Backfill semester & section for any existing real student users missing them
    const usersNeedingClass = await User.find({
      role: "user",
      $or: [
        { semester: { $exists: false } },
        { semester: "" },
        { section: { $exists: false } },
        { section: "" },
      ],
    });
    for (let i = 0; i < usersNeedingClass.length; i++) {
      const u = usersNeedingClass[i];
      if (!u.semester) u.semester = "5";
      if (!u.section) u.section = i % 2 === 0 ? "C" : "D";
      u.sectionLocked = false;
      await u.save();
      console.log(`Updated ${u.email} -> Sem ${u.semester} • Section ${u.section}`);
    }

    // Enroll demo students (and existing real students in matching sections) into classrooms
    const enrollStudentInClass = async (student, cls) => {
      if (!student || !cls) return;
      const exists = await ClassEnrollment.findOne({
        classId: cls._id,
        studentId: student._id,
      });
      if (!exists) {
        await ClassEnrollment.create({
          classId: cls._id,
          teacherId: cls.teacherId,
          studentId: student._id,
          studentName: student.name,
          studentEmail: student.email,
          studentUsn: student.usn || "",
          semester: cls.semester,
          section: cls.section,
        });
        console.log(`Enrolled ${student.name} -> ${cls.name} (${cls.joinCode})`);
      }
    };

    await enrollStudentInClass(seededStudents[0], classrooms["DevOps_C"]);
    await enrollStudentInClass(seededStudents[1], classrooms["DevOps_C"]);
    await enrollStudentInClass(seededStudents[0], classrooms["Cloud_C"]);
    await enrollStudentInClass(seededStudents[1], classrooms["Cloud_C"]);
    await enrollStudentInClass(seededStudents[2], classrooms["DevOps_D"]);
    await enrollStudentInClass(seededStudents[3], classrooms["DevOps_D"]);

    // 2. Seed Demo Quizzes idempotently & link to Classrooms + Teachers
    const createdQuizzes = {};
    for (const qData of DEMO_QUIZZES) {
      const { key, ...quizFields } = qData;
      const targetClass =
        key.startsWith("DevOps_C")
          ? classrooms["DevOps_C"]
          : key.startsWith("DevOps_D")
          ? classrooms["DevOps_D"]
          : key.startsWith("Cloud_C")
          ? classrooms["Cloud_C"]
          : classrooms["DevOps_C"];

      const owner = targetClass ? { _id: targetClass.teacherId, name: targetClass.teacherName } : admin;

      let quiz = await McqQuiz.findOne({
        title: quizFields.title,
        targetSection: quizFields.targetSection,
      });

      if (!quiz) {
        quiz = await McqQuiz.create({
          ...quizFields,
          createdBy: owner._id,
          teacherId: owner._id,
          classId: targetClass ? targetClass._id : null,
          createdByName: owner.name || "Teacher",
        });
        console.log(
          `Created ${quiz.quizLabel}: "${quiz.title}" [Sem ${quiz.semester} | Sec ${quiz.targetSection} | ${quiz.subject}]`
        );
      } else {
        let updated = false;
        if (!quiz.semester) {
          quiz.semester = quizFields.semester;
          updated = true;
        }
        if (!quiz.quizLabel || quiz.quizLabel !== quizFields.quizLabel) {
          quiz.quizLabel = quizFields.quizLabel;
          updated = true;
        }
        if (!quiz.classId && targetClass) {
          quiz.classId = targetClass._id;
          updated = true;
        }
        if (!quiz.teacherId || String(quiz.teacherId) !== String(owner._id)) {
          quiz.teacherId = owner._id;
          quiz.createdBy = owner._id;
          quiz.createdByName = owner.name;
          updated = true;
        }
        if (updated) await quiz.save();
      }
      createdQuizzes[key] = quiz;
    }

    // Backfill semester, quizLabel, classId, teacherId on any older submissions
    const allSubs = await McqSubmission.find({});
    for (const sub of allSubs) {
      const q = await McqQuiz.findById(sub.quizId).select("semester quizLabel classId teacherId createdBy").lean();
      if (!q) continue;
      let changed = false;
      if (!sub.semester) { sub.semester = q.semester || "5"; changed = true; }
      if (!sub.quizLabel) { sub.quizLabel = q.quizLabel || "Quiz 1"; changed = true; }
      if (!sub.classId && q.classId) { sub.classId = q.classId; changed = true; }
      if (!sub.teacherId || String(sub.teacherId) !== String(q.teacherId || q.createdBy)) {
        sub.teacherId = q.teacherId || q.createdBy;
        changed = true;
      }
      if (changed) await sub.save();
    }

    // 3. Seed realistic submissions for Quiz 1 & Quiz 2 so Marksheet Matrix shows Quiz 1 and Quiz 2 columns populated!
    const submissionSpecs = [
      // Section C — DevOps Quiz 1 & Quiz 2
      {
        student: seededStudents[0], // Aarav (Sec C)
        quiz: createdQuizzes["DevOps_C_1"],
        wrongIndexes: [3], // 8/10 (80%)
        timeTakenSeconds: 245,
      },
      {
        student: seededStudents[0], // Aarav (Sec C)
        quiz: createdQuizzes["DevOps_C_2"],
        wrongIndexes: [], // 10/10 (100%)
        timeTakenSeconds: 210,
      },
      {
        student: seededStudents[1], // Diya (Sec C)
        quiz: createdQuizzes["DevOps_C_1"],
        wrongIndexes: [], // 10/10 (100%)
        timeTakenSeconds: 198,
      },
      {
        student: seededStudents[1], // Diya (Sec C)
        quiz: createdQuizzes["DevOps_C_2"],
        wrongIndexes: [2], // 8/10 (80%)
        timeTakenSeconds: 230,
      },
      {
        student: seededStudents[0], // Aarav (Sec C)
        quiz: createdQuizzes["Cloud_C_1"],
        wrongIndexes: [1], // 3/4 (75%)
        timeTakenSeconds: 152,
      },
      // Section D — DevOps Quiz 1 & Quiz 2
      {
        student: seededStudents[2], // Rohan (Sec D)
        quiz: createdQuizzes["DevOps_D_1"],
        wrongIndexes: [0, 4], // 6/10 (60%)
        timeTakenSeconds: 310,
      },
      {
        student: seededStudents[2], // Rohan (Sec D)
        quiz: createdQuizzes["DevOps_D_2"],
        wrongIndexes: [1], // 8/10 (80%)
        timeTakenSeconds: 265,
      },
      {
        student: seededStudents[3], // Sneha (Sec D)
        quiz: createdQuizzes["DevOps_D_1"],
        wrongIndexes: [2], // 8/10 (80%)
        timeTakenSeconds: 224,
      },
      {
        student: seededStudents[3], // Sneha (Sec D)
        quiz: createdQuizzes["DevOps_D_2"],
        wrongIndexes: [], // 10/10 (100%)
        timeTakenSeconds: 190,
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
        classId: spec.quiz.classId || null,
        teacherId: spec.quiz.teacherId || spec.quiz.createdBy || null,
        userId: spec.student._id,
        studentName: spec.student.name,
        studentEmail: spec.student.email,
        studentUsn: spec.student.usn || "",
        semester: spec.quiz.semester || "5",
        section: spec.student.section,
        subject: spec.quiz.subject,
        quizLabel: spec.quiz.quizLabel || "Quiz 1",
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
        description: `Submitted ${spec.quiz.subject} ${spec.quiz.quizLabel} "${spec.quiz.title}" (Sem ${spec.quiz.semester} • Sec ${spec.student.section}) — ${score}/${totalMarks} (${percentage}%)`,
        resourceId: String(sub._id),
        metadata: {
          quizId: String(spec.quiz._id),
          quizLabel: spec.quiz.quizLabel,
          semester: spec.quiz.semester,
          subject: spec.quiz.subject,
          section: spec.student.section,
          score,
          totalMarks,
          percentage,
        },
      });

      console.log(
        `Seeded ${spec.quiz.quizLabel} submission: ${spec.student.name} (Sem ${spec.quiz.semester} Sec ${spec.student.section}) -> ${score}/${totalMarks}`
      );
    }

    console.log("\nDemo presentation data updated with Semester, Quiz 1 & Quiz 2!");
    await mongoose.disconnect();
    process.exit(0);
  } catch (err) {
    console.error("Failed to seed demo data:", err);
    process.exit(1);
  }
};

seedDemoData();

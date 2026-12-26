import React, { useEffect, useState, useRef } from 'react'
import axios from 'axios'
import { useSelector, useDispatch } from 'react-redux'
import { useNavigate } from 'react-router-dom'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'
import { serverUrl } from '../../App.jsx'
import { setUserData } from '../../redux/user.Slice.js'
import {
  BsMortarboardFill,
  BsClock,
  BsCheckCircleFill,
  BsXCircleFill,
  BsPlayFill,
  BsArrowLeft,
  BsLockFill,
  BsListCheck,
  BsTrophyFill,
  BsQrCodeScan,
  BsPlusLg,
} from 'react-icons/bs'

const COMMON_SEMESTERS = ['1', '2', '3', '4', '5', '6', '7', '8']
const COMMON_SECTIONS = ['A', 'B', 'C', 'D']

function AssessmentsPage() {
  const { userData } = useSelector((state) => state.user)
  const dispatch = useDispatch()
  const navigate = useNavigate()

  const [view, setView] = useState('list') // 'list' | 'taking' | 'review'
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  // Student semester, section & quizzes
  const [semester, setSemester] = useState('')
  const [section, setSection] = useState('')
  const [usn, setUsn] = useState('')
  const [sectionLocked, setSectionLocked] = useState(false)
  const [editingSection, setEditingSection] = useState(false)
  const [semesterInput, setSemesterInput] = useState('5')
  const [sectionInput, setSectionInput] = useState('C')
  const [usnInput, setUsnInput] = useState('')
  const [quizzes, setQuizzes] = useState([])
  const [joinedClasses, setJoinedClasses] = useState([])
  const [selectedClassFilter, setSelectedClassFilter] = useState('ALL')
  const [subjectFilter, setSubjectFilter] = useState('ALL')

  // Quick Join Class by Code
  const [joinCodeInput, setJoinCodeInput] = useState('')
  const [joiningClass, setJoiningClass] = useState(false)

  // Active quiz state
  const [activeQuiz, setActiveQuiz] = useState(null)
  const [answers, setAnswers] = useState({})
  const [secondsLeft, setSecondsLeft] = useState(null)
  const quizStartTimeRef = useRef(null)

  // Review state
  const [reviewData, setReviewData] = useState(null)

  const loadQuizzes = async () => {
    setLoading(true)
    setError('')
    try {
      const res = await axios.get(`${serverUrl}/api/mcq/quizzes`)
      if (res.data.success) {
        setSemester(res.data.semester || '')
        setSection(res.data.section || '')
        setUsn(res.data.usn || '')
        setSectionLocked(Boolean(res.data.sectionLocked))
        setSemesterInput(res.data.semester || '5')
        setSectionInput(res.data.section || 'C')
        setUsnInput(res.data.usn || '')
        setJoinedClasses(res.data.joinedClasses || [])
        setQuizzes(res.data.quizzes || [])
        if (res.data.needsClassOrSection) {
          setEditingSection(true)
        }
      }
    } catch (err) {
      if (err.response?.status === 401) {
        navigate('/')
        return
      }
      setError(err.response?.data?.message || 'Failed to load class quizzes.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadQuizzes()
  }, [])

  // Countdown timer when taking a timed quiz
  useEffect(() => {
    if (view !== 'taking' || secondsLeft === null) return
    if (secondsLeft <= 0) {
      handleSubmitQuiz(true)
      return
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => (prev !== null && prev > 0 ? prev - 1 : 0))
    }, 1000)
    return () => clearInterval(timer)
  }, [view, secondsLeft])

  const handleSaveSection = async (e) => {
    e.preventDefault()
    if (!sectionInput.trim() || !semesterInput.trim()) {
      setError('Please select your semester and class section (e.g. Sem 5, Section C).')
      return
    }
    setError('')
    setSuccessMsg('')
    try {
      const res = await axios.patch(`${serverUrl}/api/user/section`, {
        semester: semesterInput.trim().toUpperCase(),
        section: sectionInput.trim().toUpperCase(),
        usn: usnInput.trim().toUpperCase(),
      })
      if (res.data.success) {
        if (res.data.user) {
          dispatch(setUserData(res.data.user))
        }
        setEditingSection(false)
        setSuccessMsg(res.data.message)
        loadQuizzes()
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Could not update your section.')
    }
  }

  const handleJoinByCode = async (e) => {
    e.preventDefault()
    if (!joinCodeInput.trim()) {
      setError('Please enter your teacher’s class join code.')
      return
    }
    setJoiningClass(true)
    setError('')
    setSuccessMsg('')
    try {
      const res = await axios.post(`${serverUrl}/api/classes/join`, {
        joinCode: joinCodeInput.trim().toUpperCase(),
        usn: usnInput.trim().toUpperCase(),
      })
      if (res.data.success) {
        setSuccessMsg(res.data.message)
        setJoinCodeInput('')
        setEditingSection(false)
        loadQuizzes()
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to join class. Check the code and try again.')
    } finally {
      setJoiningClass(false)
    }
  }

  const handleStartQuiz = async (quizId) => {
    setError('')
    setLoading(true)
    try {
      const res = await axios.get(`${serverUrl}/api/mcq/quizzes/${quizId}`)
      if (res.data.alreadySubmitted && res.data.submissionId) {
        await handleViewReview(res.data.submissionId)
        return
      }
      if (res.data.success && res.data.quiz) {
        const q = res.data.quiz
        setActiveQuiz(q)
        setAnswers({})
        quizStartTimeRef.current = Date.now()
        setSecondsLeft(q.durationMinutes > 0 ? q.durationMinutes * 60 : null)
        setView('taking')
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to open quiz.')
    } finally {
      setLoading(false)
    }
  }

  const handleSubmitQuiz = async (autoTriggered = false) => {
    if (!activeQuiz || submitting) return
    const totalQ = activeQuiz.questions?.length || 0
    const answeredCount = Object.keys(answers).length

    if (!autoTriggered && answeredCount < totalQ) {
      const ok = window.confirm(
        `You answered ${answeredCount} of ${totalQ} questions. Submit anyway?`
      )
      if (!ok) return
    }

    setSubmitting(true)
    setError('')
    try {
      const elapsedSeconds = quizStartTimeRef.current
        ? Math.round((Date.now() - quizStartTimeRef.current) / 1000)
        : 0

      const res = await axios.post(`${serverUrl}/api/mcq/quizzes/${activeQuiz._id}/submit`, {
        answers,
        timeTakenSeconds: elapsedSeconds,
      })

      if (res.data.success && res.data.submissionId) {
        await handleViewReview(res.data.submissionId)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to submit quiz.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleViewReview = async (submissionId) => {
    setLoading(true)
    setError('')
    try {
      const res = await axios.get(`${serverUrl}/api/mcq/submissions/${submissionId}`)
      if (res.data.success) {
        setReviewData(res.data)
        setView('review')
        setSecondsLeft(null)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load quiz results.')
    } finally {
      setLoading(false)
    }
  }

  const formatTimer = (secs) => {
    const m = Math.floor(secs / 60)
    const s = secs % 60
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`
  }

  const subjects = ['ALL', ...Array.from(new Set(quizzes.map((q) => q.subject)))]
  const filteredQuizzes = quizzes.filter((q) => {
    const classMatch =
      selectedClassFilter === 'ALL' || String(q.classId) === String(selectedClassFilter)
    const subjectMatch = subjectFilter === 'ALL' || q.subject === subjectFilter
    return classMatch && subjectMatch
  })

  return (
    <div className="min-h-screen bg-[#f3f3f3] flex flex-col">
      <Navbar />

      <div className="flex-1 px-4 sm:px-6 py-10">
        <div className="max-w-5xl mx-auto space-y-6">
          {/* Error / Success Banners */}
          {error && (
            <div className="p-4 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-sm font-medium flex items-center justify-between">
              <span>{error}</span>
              <button onClick={() => setError('')} className="text-xs font-bold underline">
                Dismiss
              </button>
            </div>
          )}
          {successMsg && (
            <div className="p-4 rounded-2xl bg-green-50 border border-green-200 text-green-700 text-sm font-medium flex items-center justify-between">
              <span>{successMsg}</span>
              <button onClick={() => setSuccessMsg('')} className="text-xs font-bold underline">
                Dismiss
              </button>
            </div>
          )}

          {/* VIEW 1: QUIZ LIST & SECTION SELECTOR */}
          {view === 'list' && (
            <>
              {/* Header Card */}
              <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                  <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-green-50 text-green-700 text-xs font-bold mb-3 border border-green-200">
                    <BsMortarboardFill size={14} /> Class MCQ Assessments
                  </div>
                  <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
                    Subject Quizzes for Your Class
                  </h1>
                  <p className="text-sm text-gray-500 mt-1">
                    View and attempt MCQ tests assigned by your professor specifically to your section.
                  </p>
                </div>

                {section && (
                  <div className="bg-gray-50 border border-gray-200 rounded-2xl px-4 py-3 flex items-center gap-4 shrink-0">
                    <div>
                      <p className="text-[11px] uppercase font-bold text-gray-400">Your Class</p>
                      <p className="text-lg font-bold text-gray-900">
                        {semester ? `Sem ${semester} • ` : ''}Section {section}
                        {usn ? (
                          <span className="ml-2 text-xs font-mono text-gray-500">({usn})</span>
                        ) : null}
                      </p>
                    </div>
                    {sectionLocked ? (
                      <span
                        className="px-2.5 py-1 rounded-lg bg-gray-200 text-gray-600 text-xs font-semibold flex items-center gap-1"
                        title="Section locked by professor"
                      >
                        <BsLockFill size={11} /> Locked
                      </span>
                    ) : (
                      <button
                        onClick={() => setEditingSection((prev) => !prev)}
                        className="px-3 py-1.5 rounded-xl bg-black text-white text-xs font-semibold hover:bg-gray-800 transition cursor-pointer"
                      >
                        {editingSection ? 'Cancel' : 'Change'}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Section Setup / Edit Form */}
              {editingSection && !sectionLocked && (
                <form
                  onSubmit={handleSaveSection}
                  className="bg-white rounded-3xl border-2 border-green-200 p-6 shadow-sm space-y-4"
                >
                  <div>
                    <h2 className="text-base font-bold text-gray-900">
                      {section ? 'Update Your Class Section' : 'Select Your Class Section to Continue'}
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Each section (e.g. Section C vs Section D) receives its own assigned MCQ questions.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Semester *
                      </label>
                      <div className="flex flex-wrap gap-1.5 mb-2">
                        {COMMON_SEMESTERS.map((sem) => (
                          <button
                            type="button"
                            key={sem}
                            onClick={() => setSemesterInput(sem)}
                            className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition cursor-pointer ${
                              semesterInput === sem
                                ? 'bg-black text-white border-black'
                                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                            }`}
                          >
                            Sem {sem}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Class Section *
                      </label>
                      <div className="flex flex-wrap gap-2 mb-2">
                        {COMMON_SECTIONS.map((sec) => (
                          <button
                            type="button"
                            key={sec}
                            onClick={() => setSectionInput(sec)}
                            className={`px-4 py-2 rounded-xl text-xs font-bold border transition cursor-pointer ${
                              sectionInput === sec
                                ? 'bg-black text-white border-black'
                                : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                            }`}
                          >
                            Section {sec}
                          </button>
                        ))}
                      </div>
                      <input
                        type="text"
                        value={sectionInput}
                        onChange={(e) => setSectionInput(e.target.value.toUpperCase())}
                        placeholder="Or type custom section (e.g. CSE-C)"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-green-500"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        USN / Roll Number (Optional)
                      </label>
                      <input
                        type="text"
                        value={usnInput}
                        onChange={(e) => setUsnInput(e.target.value.toUpperCase())}
                        placeholder="e.g. 1PE22CS105"
                        className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-green-500"
                      />
                      <p className="text-[11px] text-gray-400 mt-1.5">
                        Helps your professor identify your quiz submission easily.
                      </p>
                    </div>
                  </div>

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      className="px-6 py-2.5 rounded-full bg-green-600 hover:bg-green-700 text-white text-sm font-semibold shadow-sm transition cursor-pointer"
                    >
                      Save Class Section
                    </button>
                  </div>
                </form>
              )}

              {/* Join Class by Code / QR Card */}
              <div className="bg-white rounded-3xl border border-gray-200 p-5 sm:p-6 shadow-sm space-y-4">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-gray-900 flex items-center gap-2">
                      <BsQrCodeScan className="text-green-600" /> Join a Teacher’s Class
                    </h2>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Enter the 6-character Join Code given by your teacher (or scan their QR code) to register and unlock quizzes.
                    </p>
                  </div>

                  <form onSubmit={handleJoinByCode} className="flex flex-wrap sm:flex-nowrap items-center gap-2">
                    <input
                      type="text"
                      value={joinCodeInput}
                      onChange={(e) => setJoinCodeInput(e.target.value.toUpperCase())}
                      placeholder="Class Code (e.g. DEV5C1)"
                      className="px-3.5 py-2.5 rounded-xl border border-gray-300 text-xs font-mono font-bold uppercase tracking-wider w-44 focus:outline-none focus:ring-2 focus:ring-green-600"
                    />
                    <button
                      type="submit"
                      disabled={joiningClass}
                      className="px-4 py-2.5 rounded-xl bg-green-600 hover:bg-green-700 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer disabled:opacity-50"
                    >
                      <BsPlusLg size={12} /> {joiningClass ? 'Joining...' : 'Join Class'}
                    </button>
                  </form>
                </div>

                {joinedClasses.length > 0 && (
                  <div className="pt-3 border-t border-gray-100">
                    <p className="text-[11px] font-bold uppercase text-gray-400 mb-2">
                      My Joined Classes ({joinedClasses.length})
                    </p>
                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() => setSelectedClassFilter('ALL')}
                        className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                          selectedClassFilter === 'ALL'
                            ? 'bg-black text-white border-black'
                            : 'bg-gray-50 text-gray-700 border-gray-200 hover:bg-gray-100'
                        }`}
                      >
                        All Joined Classes
                      </button>
                      {joinedClasses.map((cls) => (
                        <button
                          type="button"
                          key={cls._id}
                          onClick={() => setSelectedClassFilter(cls._id)}
                          className={`px-3.5 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                            selectedClassFilter === cls._id
                              ? 'bg-green-600 text-white border-green-600'
                              : 'bg-green-50/70 text-green-900 border-green-200 hover:bg-green-100'
                          }`}
                        >
                          {cls.name} • {cls.teacherName} ({cls.joinCode})
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Subject Filter Pills */}
              {quizzes.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {subjects.map((subj) => (
                    <button
                      key={subj}
                      onClick={() => setSubjectFilter(subj)}
                      className={`px-4 py-1.5 rounded-full text-xs font-semibold border transition cursor-pointer ${
                        subjectFilter === subj
                          ? 'bg-black text-white border-black'
                          : 'bg-white text-gray-600 border-gray-200 hover:border-gray-400'
                      }`}
                    >
                      {subj === 'ALL' ? 'All Subjects' : subj}
                    </button>
                  ))}
                </div>
              )}

              {/* Quizzes Grid */}
              {loading ? (
                <div className="bg-white rounded-3xl border border-gray-200 p-14 text-center">
                  <div className="w-8 h-8 border-4 border-green-600 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
                  <p className="text-sm text-gray-500">Loading your class quizzes...</p>
                </div>
              ) : filteredQuizzes.length > 0 ? (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {filteredQuizzes.map((quiz) => (
                    <div
                      key={quiz._id}
                      className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm hover:shadow-md transition flex flex-col justify-between space-y-5"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            {quiz.quizLabel && (
                              <span className="px-2.5 py-1 rounded-full bg-black text-white text-xs font-bold">
                                {quiz.quizLabel}
                              </span>
                            )}
                            <span className="px-2.5 py-1 rounded-full bg-green-100 text-green-800 text-xs font-bold">
                              {quiz.subject}
                            </span>
                            <span className="px-2.5 py-1 rounded-full bg-gray-100 text-gray-700 text-xs font-semibold">
                              Sem {quiz.semester || semester} •{' '}
                              {quiz.targetSection === 'ALL'
                                ? 'All Sec'
                                : `Sec ${quiz.targetSection}`}
                            </span>
                          </div>

                          {quiz.attempted && (
                            <span className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-bold flex items-center gap-1">
                              <BsCheckCircleFill size={12} />
                              {quiz.latestSubmission.score}/{quiz.latestSubmission.totalMarks} (
                              {quiz.latestSubmission.percentage}%)
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-lg font-bold text-gray-900">{quiz.title}</h3>
                          {(quiz.className || quiz.teacherName) && (
                            <p className="text-xs font-medium text-green-700 mt-0.5">
                              {quiz.className ? `${quiz.className} • ` : ''}
                              {quiz.teacherName ? `By ${quiz.teacherName}` : ''}
                            </p>
                          )}
                          {quiz.description && (
                            <p className="text-xs text-gray-500 mt-1 leading-relaxed">
                              {quiz.description}
                            </p>
                          )}
                        </div>

                        <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500 pt-1">
                          <span className="flex items-center gap-1">
                            <BsListCheck size={14} /> {quiz.questionCount} Questions
                          </span>
                          <span className="flex items-center gap-1">
                            <BsTrophyFill size={13} className="text-amber-500" /> {quiz.totalMarks} Marks
                          </span>
                          <span className="flex items-center gap-1">
                            <BsClock size={13} />{' '}
                            {quiz.durationMinutes > 0 ? `${quiz.durationMinutes} min` : 'Untimed'}
                          </span>
                        </div>
                      </div>

                      <div className="pt-3 border-t border-gray-100 flex items-center gap-2.5">
                        {quiz.attempted ? (
                          <>
                            <button
                              onClick={() => handleViewReview(quiz.latestSubmission._id)}
                              className="flex-1 py-2.5 px-4 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold transition cursor-pointer"
                            >
                              View Result & Answers
                            </button>
                            {quiz.allowRetake && (
                              <button
                                onClick={() => handleStartQuiz(quiz._id)}
                                className="py-2.5 px-4 rounded-xl border border-gray-300 hover:bg-gray-100 text-gray-800 text-xs font-semibold transition cursor-pointer"
                              >
                                Retake
                              </button>
                            )}
                          </>
                        ) : (
                          <button
                            onClick={() => handleStartQuiz(quiz._id)}
                            disabled={quiz.questionCount === 0}
                            className="w-full py-2.5 px-4 rounded-xl bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                          >
                            <BsPlayFill size={18} />
                            {quiz.questionCount === 0 ? 'No Questions Yet' : 'Start Quiz'}
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="bg-white rounded-3xl border border-gray-200 p-12 text-center space-y-2">
                  <p className="text-base font-semibold text-gray-800">
                    No MCQ quizzes published for Section {section} yet.
                  </p>
                  <p className="text-xs text-gray-500">
                    When your professor assigns a quiz to Section {section}, it will appear right here.
                  </p>
                </div>
              )}
            </>
          )}

          {/* VIEW 2: TAKING QUIZ */}
          {view === 'taking' && activeQuiz && (
            <div className="space-y-6">
              {/* Sticky Quiz Header */}
              <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="px-2.5 py-0.5 rounded-full bg-green-100 text-green-800 text-xs font-bold">
                      {activeQuiz.subject}
                    </span>
                    <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 text-xs font-semibold">
                      Section {activeQuiz.targetSection}
                    </span>
                  </div>
                  <h2 className="text-xl font-bold text-gray-900">{activeQuiz.title}</h2>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Answered {Object.keys(answers).length} of {activeQuiz.questions.length} questions
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  {secondsLeft !== null && (
                    <div
                      className={`px-4 py-2 rounded-2xl font-mono text-sm font-bold flex items-center gap-2 border ${
                        secondsLeft <= 60
                          ? 'bg-red-50 text-red-600 border-red-200 animate-pulse'
                          : 'bg-gray-50 text-gray-800 border-gray-200'
                      }`}
                    >
                      <BsClock size={15} /> {formatTimer(secondsLeft)}
                    </div>
                  )}
                  <button
                    onClick={() => {
                      if (window.confirm('Leave this quiz without submitting?')) {
                        setView('list')
                        setActiveQuiz(null)
                        setSecondsLeft(null)
                      }
                    }}
                    className="px-3.5 py-2 rounded-xl border border-gray-300 text-xs font-semibold text-gray-700 hover:bg-gray-100 cursor-pointer"
                  >
                    Exit
                  </button>
                </div>
              </div>

              {/* Questions List */}
              <div className="space-y-4">
                {activeQuiz.questions.map((q, idx) => (
                  <div
                    key={q._id}
                    className="bg-white rounded-3xl border border-gray-200 p-6 shadow-sm space-y-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-base font-semibold text-gray-900 leading-snug">
                        <span className="text-green-600 font-bold mr-2">Q{idx + 1}.</span>
                        {q.questionText}
                      </h3>
                      <span className="shrink-0 text-xs font-mono font-semibold text-gray-400">
                        {q.marks} {q.marks === 1 ? 'mark' : 'marks'}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      {q.options.map((opt, optIdx) => {
                        const selected = answers[q._id] === optIdx
                        return (
                          <button
                            type="button"
                            key={optIdx}
                            onClick={() => setAnswers((prev) => ({ ...prev, [q._id]: optIdx }))}
                            className={`text-left p-3.5 rounded-2xl border-2 text-sm flex items-center gap-3 transition cursor-pointer ${
                              selected
                                ? 'border-green-600 bg-green-50 text-gray-900 font-semibold'
                                : 'border-gray-200 bg-gray-50/50 hover:border-gray-300 text-gray-700'
                            }`}
                          >
                            <span
                              className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                                selected
                                  ? 'bg-green-600 text-white'
                                  : 'bg-white border border-gray-300 text-gray-600'
                              }`}
                            >
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <span>{opt}</span>
                          </button>
                        )
                      })}
                    </div>
                  </div>
                ))}
              </div>

              {/* Submit Bar */}
              <div className="flex justify-end">
                <button
                  onClick={() => handleSubmitQuiz(false)}
                  disabled={submitting}
                  className="px-8 py-3.5 rounded-full bg-black hover:bg-gray-800 text-white text-sm font-semibold shadow-md transition cursor-pointer disabled:opacity-50"
                >
                  {submitting ? 'Submitting...' : 'Submit Quiz'}
                </button>
              </div>
            </div>
          )}

          {/* VIEW 3: REVIEW RESULT */}
          {view === 'review' && reviewData && (
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-gray-200 p-6 sm:p-8 shadow-sm space-y-5">
                <button
                  onClick={() => {
                    setView('list')
                    setReviewData(null)
                    loadQuizzes()
                  }}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-gray-600 hover:text-black cursor-pointer"
                >
                  <BsArrowLeft size={14} /> Back to Class Quizzes
                </button>

                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2.5 py-0.5 rounded-full bg-green-100 text-green-800 text-xs font-bold">
                        {reviewData.submission.subject}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-gray-100 text-gray-700 text-xs font-semibold">
                        Section {reviewData.submission.section}
                      </span>
                    </div>
                    <h2 className="text-2xl font-bold text-gray-900">
                      {reviewData.submission.quizTitle}
                    </h2>
                  </div>

                  <div className="bg-green-50 border border-green-200 rounded-2xl px-6 py-4 text-center">
                    <p className="text-xs font-bold uppercase text-green-700">Your Score</p>
                    <p className="text-3xl font-extrabold text-gray-900 font-mono">
                      {reviewData.submission.score} / {reviewData.submission.totalMarks}
                    </p>
                    <p className="text-xs font-semibold text-green-700 mt-0.5">
                      {reviewData.submission.percentage}% • {reviewData.submission.correctCount}/
                      {reviewData.submission.totalQuestions} Correct
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {reviewData.questions.map((q, idx) => (
                  <div
                    key={q._id}
                    className={`bg-white rounded-3xl border-2 p-6 shadow-sm space-y-3 ${
                      q.isCorrect ? 'border-emerald-200' : 'border-red-200'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="text-sm sm:text-base font-semibold text-gray-900">
                        <span className="font-bold mr-2">Q{idx + 1}.</span>
                        {q.questionText}
                      </h3>
                      <span
                        className={`shrink-0 px-2.5 py-1 rounded-full text-xs font-bold flex items-center gap-1 ${
                          q.isCorrect
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-red-100 text-red-700'
                        }`}
                      >
                        {q.isCorrect ? (
                          <>
                            <BsCheckCircleFill size={12} /> +{q.marksAwarded}
                          </>
                        ) : (
                          <>
                            <BsXCircleFill size={12} /> 0/{q.marks}
                          </>
                        )}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, optIdx) => {
                        const isCorrectOpt = optIdx === q.correctOptionIndex
                        const isSelectedOpt = optIdx === q.selectedOptionIndex

                        let style = 'border-gray-200 bg-gray-50 text-gray-700'
                        if (isCorrectOpt) {
                          style = 'border-emerald-500 bg-emerald-50 text-emerald-900 font-semibold'
                        } else if (isSelectedOpt && !isCorrectOpt) {
                          style = 'border-red-400 bg-red-50 text-red-800 font-semibold'
                        }

                        return (
                          <div
                            key={optIdx}
                            className={`p-3 rounded-xl border text-xs flex items-center justify-between gap-2 ${style}`}
                          >
                            <span>
                              <strong className="mr-1.5">{String.fromCharCode(65 + optIdx)}.</strong>
                              {opt}
                            </span>
                            {isCorrectOpt && (
                              <span className="text-[10px] font-bold uppercase text-emerald-700">
                                Correct
                              </span>
                            )}
                            {isSelectedOpt && !isCorrectOpt && (
                              <span className="text-[10px] font-bold uppercase text-red-700">
                                Your Answer
                              </span>
                            )}
                          </div>
                        )
                      })}
                    </div>

                    {q.explanation && (
                      <div className="p-3 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-900">
                        <strong>Explanation:</strong> {q.explanation}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>

      <Footer />
    </div>
  )
}

export default AssessmentsPage

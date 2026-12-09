import React, { useEffect, useState } from 'react'
import { adminApi } from './AdminContext'
import {
  BsPlusLg,
  BsPencilSquare,
  BsTrash,
  BsFiles,
  BsCheckCircleFill,
  BsCircle,
  BsSearch,
  BsFilter,
  BsX,
  BsDownload,
  BsEye,
  BsEyeSlash,
  BsMortarboardFill,
  BsClock,
  BsArrowRepeat,
  BsListCheck,
  BsTrophy,
} from 'react-icons/bs'

const QUICK_SECTIONS = ['A', 'B', 'C', 'D', 'ALL']
const QUICK_SUBJECTS = [
  'DevOps',
  'Cloud Computing',
  'Computer Networks',
  'DBMS',
  'Operating Systems',
  'Software Engineering',
]

const createEmptyQuestion = () => ({
  questionText: '',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  marks: 1,
  explanation: '',
})

const createEmptyQuizForm = () => ({
  title: '',
  subject: 'DevOps',
  targetSection: 'C',
  description: '',
  durationMinutes: 15,
  isPublished: true,
  allowRetake: false,
  questions: [createEmptyQuestion()],
})

const AdminMcqManager = () => {
  const [activeTab, setActiveTab] = useState('quizzes') // 'quizzes' | 'submissions'
  const [quizzes, setQuizzes] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [submissionSummary, setSubmissionSummary] = useState({ totalSubmissions: 0, avgPercentage: 0 })
  const [availableFilters, setAvailableFilters] = useState({ subjects: [], sections: [] })

  // Filters
  const [sectionFilter, setSectionFilter] = useState('ALL_SECTIONS')
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')
  const [subQuizFilter, setSubQuizFilter] = useState('all')

  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  // Editor modal state
  const [editorOpen, setEditorOpen] = useState(false)
  const [editingQuizId, setEditingQuizId] = useState(null)
  const [form, setForm] = useState(createEmptyQuizForm())

  // Duplicate modal state
  const [dupModal, setDupModal] = useState({
    open: false,
    quiz: null,
    targetSection: 'D',
    title: '',
    copyQuestions: false,
  })

  // Submission detail preview
  const [selectedSubmission, setSelectedSubmission] = useState(null)

  const showToast = (type, text) => {
    setToast({ type, text })
    setTimeout(() => setToast(null), 5000)
  }

  const fetchQuizzes = async () => {
    setLoading(true)
    try {
      const res = await adminApi.get('/mcq/quizzes', {
        params: {
          section: sectionFilter,
          subject: subjectFilter,
          status: statusFilter,
          search,
        },
      })
      if (res.data.success) {
        setQuizzes(res.data.quizzes || [])
        setAvailableFilters(res.data.filters || { subjects: [], sections: [] })
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to load MCQ quizzes')
    } finally {
      setLoading(false)
    }
  }

  const fetchSubmissions = async () => {
    setLoading(true)
    try {
      const res = await adminApi.get('/mcq/submissions', {
        params: {
          section: sectionFilter,
          subject: subjectFilter,
          quizId: subQuizFilter,
          search,
        },
      })
      if (res.data.success) {
        setSubmissions(res.data.submissions || [])
        setSubmissionSummary(res.data.summary || { totalSubmissions: 0, avgPercentage: 0 })
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to load submissions')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'quizzes') {
      fetchQuizzes()
    } else {
      fetchSubmissions()
    }
  }, [activeTab, sectionFilter, subjectFilter, statusFilter, subQuizFilter])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    if (activeTab === 'quizzes') fetchQuizzes()
    else fetchSubmissions()
  }

  const openCreateModal = (presetSection = 'C') => {
    setEditingQuizId(null)
    setForm({
      ...createEmptyQuizForm(),
      targetSection: presetSection === 'ALL_SECTIONS' ? 'C' : presetSection,
    })
    setEditorOpen(true)
  }

  const openEditModal = async (quizId) => {
    try {
      const res = await adminApi.get(`/mcq/quizzes/${quizId}`)
      if (res.data.success && res.data.quiz) {
        const q = res.data.quiz
        setEditingQuizId(q._id)
        setForm({
          title: q.title || '',
          subject: q.subject || 'DevOps',
          targetSection: q.targetSection || 'C',
          description: q.description || '',
          durationMinutes: q.durationMinutes ?? 15,
          isPublished: Boolean(q.isPublished),
          allowRetake: Boolean(q.allowRetake),
          questions:
            q.questions && q.questions.length > 0
              ? q.questions.map((item) => ({
                  _id: item._id,
                  questionText: item.questionText || '',
                  options:
                    item.options && item.options.length >= 2
                      ? [...item.options, '', '', '', ''].slice(0, Math.max(4, item.options.length))
                      : ['', '', '', ''],
                  correctOptionIndex: item.correctOptionIndex ?? 0,
                  marks: item.marks ?? 1,
                  explanation: item.explanation || '',
                }))
              : [createEmptyQuestion()],
        })
        setEditorOpen(true)
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to load quiz for editing')
    }
  }

  const updateQuestionField = (qIdx, field, value) => {
    setForm((prev) => {
      const updated = [...prev.questions]
      updated[qIdx] = { ...updated[qIdx], [field]: value }
      return { ...prev, questions: updated }
    })
  }

  const updateOptionText = (qIdx, optIdx, value) => {
    setForm((prev) => {
      const updated = [...prev.questions]
      const opts = [...updated[qIdx].options]
      opts[optIdx] = value
      updated[qIdx] = { ...updated[qIdx], options: opts }
      return { ...prev, questions: updated }
    })
  }

  const addQuestionBlock = () => {
    setForm((prev) => ({
      ...prev,
      questions: [...prev.questions, createEmptyQuestion()],
    }))
  }

  const removeQuestionBlock = (qIdx) => {
    setForm((prev) => {
      if (prev.questions.length <= 1) return prev
      return {
        ...prev,
        questions: prev.questions.filter((_, idx) => idx !== qIdx),
      }
    })
  }

  const handleSaveQuiz = async (e) => {
    e.preventDefault()
    if (!form.title.trim() || !form.subject.trim() || !form.targetSection.trim()) {
      showToast('error', 'Please fill in Quiz Title, Subject, and Target Section.')
      return
    }

    // Validate questions client-side for immediate feedback
    for (let i = 0; i < form.questions.length; i++) {
      const q = form.questions[i]
      if (!q.questionText.trim()) {
        showToast('error', `Question #${i + 1}: Please enter the question text.`)
        return
      }
      const nonEmptyOpts = q.options.map((o) => o.trim()).filter(Boolean)
      if (nonEmptyOpts.length < 2) {
        showToast('error', `Question #${i + 1}: Please provide at least 2 answer options.`)
        return
      }
      if (!q.options[q.correctOptionIndex]?.trim()) {
        showToast('error', `Question #${i + 1}: The selected correct option cannot be empty.`)
        return
      }
    }

    const payload = {
      ...form,
      targetSection: form.targetSection.trim().toUpperCase(),
      questions: form.questions.map((q) => {
        // Keep indices aligned by mapping valid options and remapping correctOptionIndex
        const indexed = q.options
          .map((opt, idx) => ({ text: opt.trim(), wasCorrect: idx === q.correctOptionIndex }))
          .filter((item) => item.text.length > 0)
        const newCorrectIdx = Math.max(
          0,
          indexed.findIndex((item) => item.wasCorrect)
        )
        return {
          ...(q._id ? { _id: q._id } : {}),
          questionText: q.questionText.trim(),
          options: indexed.map((item) => item.text),
          correctOptionIndex: newCorrectIdx,
          marks: Math.max(1, parseInt(q.marks, 10) || 1),
          explanation: q.explanation.trim(),
        }
      }),
    }

    setSaving(true)
    try {
      if (editingQuizId) {
        const res = await adminApi.put(`/mcq/quizzes/${editingQuizId}`, payload)
        if (res.data.success) {
          showToast('success', res.data.message || 'Quiz updated successfully')
          setEditorOpen(false)
          fetchQuizzes()
        }
      } else {
        const res = await adminApi.post('/mcq/quizzes', payload)
        if (res.data.success) {
          showToast('success', res.data.message || 'Quiz created successfully')
          setEditorOpen(false)
          fetchQuizzes()
        }
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to save quiz')
    } finally {
      setSaving(false)
    }
  }

  const handleTogglePublish = async (quiz) => {
    try {
      const res = await adminApi.put(`/mcq/quizzes/${quiz._id}`, {
        isPublished: !quiz.isPublished,
      })
      if (res.data.success) {
        showToast(
          'success',
          `Quiz "${quiz.title}" is now ${!quiz.isPublished ? 'Published (visible to students)' : 'Draft (hidden)'}.`
        )
        fetchQuizzes()
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to toggle publish state')
    }
  }

  const handleDeleteQuiz = async (quiz) => {
    if (!window.confirm(`Delete "${quiz.title}" (Section ${quiz.targetSection}) and all its student submissions?`)) {
      return
    }
    try {
      const res = await adminApi.delete(`/mcq/quizzes/${quiz._id}`)
      if (res.data.success) {
        showToast('success', res.data.message)
        fetchQuizzes()
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to delete quiz')
    }
  }

  const handleDuplicateQuiz = async (e) => {
    e.preventDefault()
    if (!dupModal.quiz || !dupModal.targetSection.trim()) return
    setSaving(true)
    try {
      const res = await adminApi.post(`/mcq/quizzes/${dupModal.quiz._id}/duplicate`, {
        targetSection: dupModal.targetSection.trim().toUpperCase(),
        title: dupModal.title.trim() || undefined,
        copyQuestions: dupModal.copyQuestions,
      })
      if (res.data.success) {
        showToast('success', res.data.message)
        setDupModal({ open: false, quiz: null, targetSection: 'D', title: '', copyQuestions: false })
        fetchQuizzes()
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to duplicate quiz')
    } finally {
      setSaving(false)
    }
  }

  const handleExportCsv = () => {
    if (submissions.length === 0) return
    const headers = ['Student Name', 'USN', 'Email', 'Section', 'Subject', 'Quiz', 'Score', 'Total Marks', 'Percentage', 'Submitted At']
    const rows = submissions.map((s) => [
      `"${(s.studentName || '').replace(/"/g, '""')}"`,
      `"${(s.studentUsn || '').replace(/"/g, '""')}"`,
      `"${(s.studentEmail || '').replace(/"/g, '""')}"`,
      s.section,
      `"${(s.subject || '').replace(/"/g, '""')}"`,
      `"${(s.quizTitle || '').replace(/"/g, '""')}"`,
      s.score,
      s.totalMarks,
      `${s.percentage}%`,
      new Date(s.createdAt).toLocaleString(),
    ])
    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `mcq-results-${sectionFilter.toLowerCase()}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const sectionOptions = Array.from(new Set(['A', 'B', 'C', 'D', 'ALL', ...availableFilters.sections]))

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2.5">
            <BsMortarboardFill className="text-indigo-400" /> Staff MCQ & Class Assessments
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Create subject-wise MCQ quizzes (e.g. DevOps) targeted to specific class sections like Section C or Section D.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={() => openCreateModal('C')}
            className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-600/25 transition cursor-pointer"
          >
            <BsPlusLg size={13} /> Create Class MCQ Quiz
          </button>
          <button
            onClick={() => (activeTab === 'quizzes' ? fetchQuizzes() : fetchSubmissions())}
            className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-2 border border-slate-700 transition cursor-pointer"
          >
            <BsArrowRepeat size={14} /> Refresh
          </button>
        </div>
      </div>

      {/* Toast */}
      {toast && (
        <div
          className={`p-4 rounded-2xl flex items-center justify-between text-xs font-semibold ${
            toast.type === 'error'
              ? 'bg-red-950/60 border border-red-500/30 text-red-300'
              : 'bg-emerald-950/60 border border-emerald-500/30 text-emerald-300'
          }`}
        >
          <span>{toast.text}</span>
          <button onClick={() => setToast(null)} className="text-slate-400 hover:text-white">
            <BsX size={18} />
          </button>
        </div>
      )}

      {/* Tabs: Quizzes vs Submissions */}
      <div className="flex items-center gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-800 w-fit">
        <button
          onClick={() => setActiveTab('quizzes')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'quizzes'
              ? 'bg-indigo-600 text-white shadow'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <BsListCheck size={15} /> Class Quizzes ({quizzes.length})
        </button>
        <button
          onClick={() => setActiveTab('submissions')}
          className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
            activeTab === 'submissions'
              ? 'bg-indigo-600 text-white shadow'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <BsTrophy size={14} /> Student Results & Scores
        </button>
      </div>

      {/* Filter Bar */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <BsSearch size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              activeTab === 'quizzes'
                ? 'Search by quiz title, subject (e.g. DevOps), or section...'
                : 'Search by student name, USN, email, or quiz title...'
            }
            className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </form>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Section Filter */}
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
            <BsFilter size={13} className="text-indigo-400" />
            <span className="text-slate-400">Section:</span>
            <select
              value={sectionFilter}
              onChange={(e) => setSectionFilter(e.target.value)}
              className="bg-transparent text-slate-200 focus:outline-none font-semibold cursor-pointer"
            >
              <option value="ALL_SECTIONS" className="bg-slate-900">All Sections</option>
              {sectionOptions.map((sec) => (
                <option key={sec} value={sec} className="bg-slate-900">
                  {sec === 'ALL' ? 'ALL (Common)' : `Section ${sec}`}
                </option>
              ))}
            </select>
          </div>

          {/* Subject Filter */}
          <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
            <span className="text-slate-400">Subject:</span>
            <select
              value={subjectFilter}
              onChange={(e) => setSubjectFilter(e.target.value)}
              className="bg-transparent text-slate-200 focus:outline-none font-semibold cursor-pointer"
            >
              <option value="all" className="bg-slate-900">All Subjects</option>
              {Array.from(new Set([...QUICK_SUBJECTS, ...availableFilters.subjects])).map((subj) => (
                <option key={subj} value={subj} className="bg-slate-900">
                  {subj}
                </option>
              ))}
            </select>
          </div>

          {activeTab === 'quizzes' ? (
            <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
              <span className="text-slate-400">Status:</span>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-transparent text-slate-200 focus:outline-none font-semibold cursor-pointer"
              >
                <option value="all" className="bg-slate-900">All</option>
                <option value="published" className="bg-slate-900">Published</option>
                <option value="draft" className="bg-slate-900">Draft</option>
              </select>
            </div>
          ) : (
            <button
              onClick={handleExportCsv}
              disabled={submissions.length === 0}
              className="px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
            >
              <BsDownload size={13} /> Export CSV
            </button>
          )}
        </div>
      </div>

      {/* QUIZZES TAB */}
      {activeTab === 'quizzes' && (
        <>
          {loading ? (
            <div className="py-16 text-center bg-slate-900 border border-slate-800 rounded-3xl">
              <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs text-slate-400 font-mono">Loading class MCQ quizzes...</p>
            </div>
          ) : quizzes.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {quizzes.map((quiz) => (
                <div
                  key={quiz._id}
                  className="p-5 rounded-3xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-1 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[11px] font-bold uppercase tracking-wide">
                          {quiz.targetSection === 'ALL'
                            ? 'All Sections'
                            : `Section ${quiz.targetSection}`}
                        </span>
                        <span className="px-2.5 py-1 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold">
                          {quiz.subject}
                        </span>
                      </div>

                      <button
                        onClick={() => handleTogglePublish(quiz)}
                        className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer transition ${
                          quiz.isPublished
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}
                        title="Click to toggle Published / Draft"
                      >
                        {quiz.isPublished ? <BsEye size={11} /> : <BsEyeSlash size={11} />}
                        {quiz.isPublished ? 'Published' : 'Draft'}
                      </button>
                    </div>

                    <div>
                      <h3 className="text-base font-bold text-white leading-snug">{quiz.title}</h3>
                      {quiz.description && (
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">{quiz.description}</p>
                      )}
                    </div>

                    <div className="grid grid-cols-3 gap-2 pt-1 text-center">
                      <div className="p-2.5 rounded-2xl bg-slate-950 border border-slate-800">
                        <p className="text-[10px] text-slate-400 uppercase">Questions</p>
                        <p className="text-sm font-bold text-white font-mono mt-0.5">
                          {quiz.questionCount}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-slate-950 border border-slate-800">
                        <p className="text-[10px] text-slate-400 uppercase">Marks</p>
                        <p className="text-sm font-bold text-emerald-400 font-mono mt-0.5">
                          {quiz.totalMarks}
                        </p>
                      </div>
                      <div className="p-2.5 rounded-2xl bg-slate-950 border border-slate-800">
                        <p className="text-[10px] text-slate-400 uppercase">Submissions</p>
                        <p className="text-sm font-bold text-indigo-400 font-mono mt-0.5">
                          {quiz.submissionCount}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                      <span className="flex items-center gap-1">
                        <BsClock size={12} />{' '}
                        {quiz.durationMinutes > 0 ? `${quiz.durationMinutes} min` : 'Untimed'}
                      </span>
                      <span>
                        {quiz.allowRetake ? 'Retakes Allowed' : 'Single Attempt'}
                      </span>
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-2">
                    <button
                      onClick={() => openEditModal(quiz._id)}
                      className="flex-1 py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <BsPencilSquare size={13} /> Edit Questions
                    </button>
                    <button
                      onClick={() =>
                        setDupModal({
                          open: true,
                          quiz,
                          targetSection: quiz.targetSection === 'C' ? 'D' : 'C',
                          title: `${quiz.title} (Sec ${quiz.targetSection === 'C' ? 'D' : 'C'})`,
                          copyQuestions: false,
                        })
                      }
                      className="p-2 rounded-xl bg-slate-800 hover:bg-indigo-600/30 text-indigo-300 border border-slate-700 transition cursor-pointer"
                      title="Create another set for a different Section (e.g. D)"
                    >
                      <BsFiles size={14} />
                    </button>
                    <button
                      onClick={() => handleDeleteQuiz(quiz)}
                      className="p-2 rounded-xl bg-red-950/50 hover:bg-red-900/60 text-red-400 border border-red-900/40 transition cursor-pointer"
                      title="Delete Quiz"
                    >
                      <BsTrash size={14} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center bg-slate-900 border border-slate-800 rounded-3xl space-y-3">
              <p className="text-sm font-semibold text-slate-300">
                No MCQ quizzes found for this filter.
              </p>
              <p className="text-xs text-slate-500 max-w-md mx-auto">
                Create a DevOps or subject MCQ quiz and target it to Section C, Section D, or any specific class.
              </p>
              <div className="pt-2 flex items-center justify-center gap-3">
                <button
                  onClick={() => openCreateModal('C')}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  + Create for Section C
                </button>
                <button
                  onClick={() => openCreateModal('D')}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl border border-slate-700 cursor-pointer"
                >
                  + Create for Section D
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* SUBMISSIONS TAB */}
      {activeTab === 'submissions' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-semibold uppercase">Filtered Submissions</span>
              <span className="text-2xl font-bold text-white font-mono">
                {submissionSummary.totalSubmissions}
              </span>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-semibold uppercase">Average Score</span>
              <span className="text-2xl font-bold text-emerald-400 font-mono">
                {submissionSummary.avgPercentage}%
              </span>
            </div>
          </div>

          <div className="rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-950/70 border-b border-slate-800 text-slate-400 uppercase tracking-wider text-[11px]">
                    <th className="py-3.5 px-5 font-semibold">Student</th>
                    <th className="py-3.5 px-4 font-semibold">Section</th>
                    <th className="py-3.5 px-4 font-semibold">Subject & Quiz</th>
                    <th className="py-3.5 px-4 font-semibold">Score</th>
                    <th className="py-3.5 px-4 font-semibold">Percentage</th>
                    <th className="py-3.5 px-5 font-semibold text-right">Submitted At</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-400 font-mono">
                        Loading student results...
                      </td>
                    </tr>
                  ) : submissions.length > 0 ? (
                    submissions.map((sub) => (
                      <tr
                        key={sub._id}
                        onClick={() => setSelectedSubmission(sub)}
                        className="hover:bg-slate-800/40 transition cursor-pointer"
                      >
                        <td className="py-3.5 px-5">
                          <div className="font-semibold text-white">{sub.studentName}</div>
                          <div className="text-[11px] text-slate-400 font-mono">
                            {sub.studentUsn ? `${sub.studentUsn} • ` : ''}
                            {sub.studentEmail}
                          </div>
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 font-bold text-[11px]">
                            Sec {sub.section}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-200">{sub.quizTitle}</div>
                          <div className="text-[11px] text-cyan-400">{sub.subject}</div>
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-white">
                          {sub.score} / {sub.totalMarks}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold font-mono ${
                              sub.percentage >= 70
                                ? 'bg-emerald-500/20 text-emerald-300'
                                : sub.percentage >= 40
                                ? 'bg-amber-500/20 text-amber-300'
                                : 'bg-red-500/20 text-red-300'
                            }`}
                          >
                            {sub.percentage}%
                          </span>
                        </td>
                        <td className="py-3.5 px-5 text-right text-slate-400 font-mono text-[11px]">
                          {new Date(sub.createdAt).toLocaleString()}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={6} className="py-12 text-center text-slate-500 font-mono">
                        No student quiz submissions match the selected filters yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT QUIZ MODAL */}
      {editorOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="w-full max-w-4xl bg-slate-900 border border-slate-800 rounded-3xl shadow-2xl my-8 max-h-[90vh] flex flex-col overflow-hidden">
            {/* Modal Header */}
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between bg-slate-950/60">
              <div>
                <h3 className="text-base font-bold text-white">
                  {editingQuizId ? 'Edit Class MCQ Quiz' : 'Create New Class MCQ Quiz'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Assign subject & section (e.g. DevOps for Section C or Section D) and add MCQ questions.
                </p>
              </div>
              <button
                onClick={() => setEditorOpen(false)}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800"
              >
                <BsX size={22} />
              </button>
            </div>

            {/* Modal Body */}
            <form onSubmit={handleSaveQuiz} className="p-6 overflow-y-auto space-y-6 flex-1">
              {/* Metadata Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Quiz Title *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. DevOps CI/CD & Docker Quiz - Set 1"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Subject */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Subject *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    placeholder="e.g. DevOps"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {QUICK_SUBJECTS.map((subj) => (
                      <button
                        type="button"
                        key={subj}
                        onClick={() => setForm({ ...form, subject: subj })}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-semibold transition cursor-pointer ${
                          form.subject.toLowerCase() === subj.toLowerCase()
                            ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-500/40'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {subj}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Target Section */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Target Class Section * (Only students in this section see it)
                  </label>
                  <input
                    type="text"
                    required
                    value={form.targetSection}
                    onChange={(e) =>
                      setForm({ ...form, targetSection: e.target.value.toUpperCase() })
                    }
                    placeholder="e.g. C or D"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {QUICK_SECTIONS.map((sec) => (
                      <button
                        type="button"
                        key={sec}
                        onClick={() => setForm({ ...form, targetSection: sec })}
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
                          form.targetSection === sec
                            ? 'bg-indigo-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {sec === 'ALL' ? 'ALL' : `Sec ${sec}`}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Description */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Instructions / Description (Optional)
                  </label>
                  <input
                    type="text"
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    placeholder="e.g. Answer all 5 questions within 15 minutes."
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                {/* Duration & Toggles */}
                <div className="flex flex-wrap items-end gap-4">
                  <div className="w-28">
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Time (min)
                    </label>
                    <input
                      type="number"
                      min="0"
                      max="180"
                      value={form.durationMinutes}
                      onChange={(e) =>
                        setForm({ ...form, durationMinutes: parseInt(e.target.value, 10) || 0 })
                      }
                      className="w-full px-3 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pb-2.5">
                    <input
                      type="checkbox"
                      checked={form.isPublished}
                      onChange={(e) => setForm({ ...form, isPublished: e.target.checked })}
                      className="rounded accent-indigo-500 w-4 h-4"
                    />
                    Publish now
                  </label>

                  <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pb-2.5">
                    <input
                      type="checkbox"
                      checked={form.allowRetake}
                      onChange={(e) => setForm({ ...form, allowRetake: e.target.checked })}
                      className="rounded accent-indigo-500 w-4 h-4"
                    />
                    Allow retakes
                  </label>
                </div>
              </div>

              {/* Questions Builder */}
              <div className="space-y-4 pt-4 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white">
                    MCQ Questions ({form.questions.length})
                  </h4>
                  <button
                    type="button"
                    onClick={addQuestionBlock}
                    className="px-3 py-1.5 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <BsPlusLg size={12} /> Add Question
                  </button>
                </div>

                {form.questions.map((q, qIdx) => (
                  <div
                    key={qIdx}
                    className="p-4 rounded-2xl bg-slate-950/80 border border-slate-800 space-y-3"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-indigo-400 font-mono">
                        Question #{qIdx + 1}
                      </span>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1.5 text-xs">
                          <span className="text-slate-400">Marks:</span>
                          <input
                            type="number"
                            min="1"
                            max="20"
                            value={q.marks}
                            onChange={(e) =>
                              updateQuestionField(qIdx, 'marks', parseInt(e.target.value, 10) || 1)
                            }
                            className="w-14 px-2 py-1 bg-slate-900 border border-slate-700 rounded-lg text-white font-mono text-xs"
                          />
                        </div>
                        {form.questions.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeQuestionBlock(qIdx)}
                            className="p-1.5 rounded-lg text-red-400 hover:bg-red-950/50 transition cursor-pointer"
                            title="Remove Question"
                          >
                            <BsTrash size={13} />
                          </button>
                        )}
                      </div>
                    </div>

                    <textarea
                      rows={2}
                      value={q.questionText}
                      onChange={(e) => updateQuestionField(qIdx, 'questionText', e.target.value)}
                      placeholder="Enter your MCQ question here (e.g. Which Docker command builds an image from a Dockerfile?)..."
                      className="w-full px-3.5 py-2.5 bg-slate-900 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {q.options.map((opt, optIdx) => {
                        const isCorrect = q.correctOptionIndex === optIdx
                        return (
                          <div
                            key={optIdx}
                            className={`flex items-center gap-2 p-2 rounded-xl border transition ${
                              isCorrect
                                ? 'bg-emerald-950/30 border-emerald-500/50'
                                : 'bg-slate-900 border-slate-800'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => updateQuestionField(qIdx, 'correctOptionIndex', optIdx)}
                              className={`shrink-0 transition cursor-pointer ${
                                isCorrect ? 'text-emerald-400' : 'text-slate-500 hover:text-slate-300'
                              }`}
                              title="Mark as correct answer"
                            >
                              {isCorrect ? <BsCheckCircleFill size={16} /> : <BsCircle size={16} />}
                            </button>
                            <span className="text-[11px] font-mono font-bold text-slate-400 w-4">
                              {String.fromCharCode(65 + optIdx)}
                            </span>
                            <input
                              type="text"
                              value={opt}
                              onChange={(e) => updateOptionText(qIdx, optIdx, e.target.value)}
                              placeholder={`Option ${String.fromCharCode(65 + optIdx)}${
                                optIdx < 2 ? ' *' : ' (optional)'
                              }`}
                              className="w-full bg-transparent text-white text-xs focus:outline-none"
                            />
                          </div>
                        )
                      })}
                    </div>

                    <input
                      type="text"
                      value={q.explanation}
                      onChange={(e) => updateQuestionField(qIdx, 'explanation', e.target.value)}
                      placeholder="Optional explanation shown to students after submission..."
                      className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-300 text-[11px] focus:outline-none focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                ))}

                <button
                  type="button"
                  onClick={addQuestionBlock}
                  className="w-full py-2.5 rounded-2xl border-2 border-dashed border-slate-700 hover:border-indigo-500 text-slate-400 hover:text-indigo-300 text-xs font-semibold transition cursor-pointer"
                >
                  + Add Another MCQ Question
                </button>
              </div>

              {/* Footer buttons */}
              <div className="pt-4 border-t border-slate-800 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  disabled={saving}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-lg shadow-indigo-600/25 cursor-pointer"
                >
                  {saving
                    ? 'Saving...'
                    : editingQuizId
                    ? 'Save Quiz Changes'
                    : `Create Quiz for Section ${form.targetSection || '?'}`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DUPLICATE / CREATE DIFFERENT QUESTION SET FOR ANOTHER SECTION MODAL */}
      {dupModal.open && dupModal.quiz && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleDuplicateQuiz}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <h3 className="text-base font-bold text-white">
              Create Set for Another Section
            </h3>
            <p className="text-xs text-slate-400">
              Source: <strong className="text-white">{dupModal.quiz.title}</strong> ({dupModal.quiz.subject} • Section {dupModal.quiz.targetSection})
            </p>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Target Section (e.g. D)
              </label>
              <input
                type="text"
                required
                value={dupModal.targetSection}
                onChange={(e) =>
                  setDupModal({ ...dupModal, targetSection: e.target.value.toUpperCase() })
                }
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                New Quiz Title
              </label>
              <input
                type="text"
                required
                value={dupModal.title}
                onChange={(e) => setDupModal({ ...dupModal, title: e.target.value })}
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={dupModal.copyQuestions}
                onChange={(e) => setDupModal({ ...dupModal, copyQuestions: e.target.checked })}
                className="rounded accent-indigo-500 w-4 h-4"
              />
              Copy existing questions as a template (uncheck to add brand-new questions)
            </label>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setDupModal({ ...dupModal, open: false })}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Cloning...' : `Create Draft for Sec ${dupModal.targetSection}`}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* SUBMISSION QUICK PREVIEW MODAL */}
      {selectedSubmission && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-base font-bold text-white">Submission Summary</h3>
              <button
                onClick={() => setSelectedSubmission(null)}
                className="text-slate-400 hover:text-white"
              >
                <BsX size={20} />
              </button>
            </div>

            <div className="p-4 rounded-2xl bg-slate-950 border border-slate-800 space-y-2 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Student:</span>
                <span className="text-white font-semibold">{selectedSubmission.studentName}</span>
              </div>
              {selectedSubmission.studentUsn && (
                <div className="flex justify-between">
                  <span className="text-slate-400">USN / Roll No:</span>
                  <span className="text-slate-200 font-mono">{selectedSubmission.studentUsn}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="text-slate-400">Section:</span>
                <span className="text-indigo-400 font-bold">Section {selectedSubmission.section}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Quiz:</span>
                <span className="text-slate-200">{selectedSubmission.quizTitle}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Score:</span>
                <span className="text-emerald-400 font-bold font-mono">
                  {selectedSubmission.score} / {selectedSubmission.totalMarks} ({selectedSubmission.percentage}%)
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Correct Answers:</span>
                <span className="text-white font-mono">
                  {selectedSubmission.correctCount} / {selectedSubmission.totalQuestions}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Time Taken:</span>
                <span className="text-slate-300 font-mono">
                  {selectedSubmission.timeTakenSeconds || 0}s
                </span>
              </div>
            </div>

            <button
              onClick={() => setSelectedSubmission(null)}
              className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold cursor-pointer"
            >
              Close
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminMcqManager

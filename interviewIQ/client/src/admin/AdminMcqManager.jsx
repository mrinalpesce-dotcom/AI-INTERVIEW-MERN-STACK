import React, { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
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
  BsTable,
  BsCardList,
} from 'react-icons/bs'

const QUICK_SEMESTERS = ['1', '2', '3', '4', '5', '6', '7', '8']
const QUICK_SECTIONS = ['A', 'B', 'C', 'D', 'ALL']
const QUICK_SUBJECTS = [
  'DevOps',
  'Cloud Computing',
  'Computer Networks',
  'DBMS',
  'Operating Systems',
  'Software Engineering',
]
const QUICK_QUIZ_LABELS = ['Quiz 1', 'Quiz 2', 'Quiz 3', 'Quiz 4']

const createEmptyQuestion = () => ({
  questionText: '',
  options: ['', '', '', ''],
  correctOptionIndex: 0,
  marks: 1,
  explanation: '',
})

const createEmptyQuizForm = () => ({
  title: '',
  quizLabel: 'Quiz 1',
  classId: 'none',
  semester: '5',
  subject: 'DevOps',
  targetSection: 'C',
  description: '',
  durationMinutes: 15,
  isPublished: true,
  allowRetake: false,
  questions: [createEmptyQuestion()],
})

const AdminMcqManager = ({ embeddedClass = null, forcedTab = null, onDataChanged = null }) => {
  const [searchParams] = useSearchParams()
  const initialClassId = embeddedClass?._id || searchParams.get('classId') || 'all'
  const initialTab = forcedTab || (searchParams.get('tab') === 'results' ? 'results' : 'quizzes')

  const [activeTab, setActiveTab] = useState(initialTab) // 'quizzes' | 'results'
  const [resultViewMode, setResultViewMode] = useState('matrix') // 'matrix' | 'logs'

  const [quizzes, setQuizzes] = useState([])
  const [teacherClasses, setTeacherClasses] = useState([])
  const [submissions, setSubmissions] = useState([])
  const [submissionSummary, setSubmissionSummary] = useState({ totalSubmissions: 0, avgPercentage: 0 })

  // Marksheet matrix state: Student Name | USN | Quiz 1 | Quiz 2 ...
  const [matrixColumns, setMatrixColumns] = useState([])
  const [matrixRows, setMatrixRows] = useState([])

  const [availableFilters, setAvailableFilters] = useState({
    semesters: ['5'],
    subjects: [],
    sections: [],
  })

  // Categorization Filters: Class -> Semester -> Section -> Subject
  const [classFilter, setClassFilter] = useState(initialClassId)
  const [semesterFilter, setSemesterFilter] = useState(initialClassId !== 'all' ? 'ALL_SEMESTERS' : '5')
  const [sectionFilter, setSectionFilter] = useState('ALL_SECTIONS')
  const [subjectFilter, setSubjectFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [search, setSearch] = useState('')

  useEffect(() => {
    if (embeddedClass?._id) {
      setClassFilter(embeddedClass._id)
      setSemesterFilter('ALL_SEMESTERS')
      setSectionFilter('ALL_SECTIONS')
      setSubjectFilter('all')
    }
  }, [embeddedClass?._id])

  useEffect(() => {
    if (forcedTab) {
      setActiveTab(forcedTab)
    }
  }, [forcedTab])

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
    semester: '5',
    targetSection: 'D',
    quizLabel: 'Quiz 1',
    title: '',
    copyQuestions: false,
  })

  // Submission detail preview
  const [selectedSubmission, setSelectedSubmission] = useState(null)

  const showToast = (type, text) => {
    setToast({ type, text })
    setTimeout(() => setToast(null), 5000)
  }

  const fetchTeacherClasses = async () => {
    try {
      const res = await adminApi.get('/classes')
      if (res.data.success) {
        setTeacherClasses(res.data.classes || [])
      }
    } catch (err) {
      console.error(err)
    }
  }

  useEffect(() => {
    fetchTeacherClasses()
  }, [])

  const fetchQuizzes = async () => {
    setLoading(true)
    try {
      const res = await adminApi.get('/mcq/quizzes', {
        params: {
          classId: classFilter,
          semester: semesterFilter,
          section: sectionFilter,
          subject: subjectFilter,
          status: statusFilter,
          search,
        },
      })
      if (res.data.success) {
        setQuizzes(res.data.quizzes || [])
        if (res.data.classes) setTeacherClasses(res.data.classes)
        setAvailableFilters(
          res.data.filters || { semesters: ['5'], subjects: [], sections: [] }
        )
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to load MCQ quizzes')
    } finally {
      setLoading(false)
    }
  }

  const fetchResultsData = async () => {
    setLoading(true)
    try {
      const [matrixRes, subsRes] = await Promise.all([
        adminApi.get('/mcq/results-matrix', {
          params: {
            classId: classFilter,
            semester: semesterFilter,
            section: sectionFilter,
            subject: subjectFilter,
            search,
          },
        }),
        adminApi.get('/mcq/submissions', {
          params: {
            classId: classFilter,
            semester: semesterFilter,
            section: sectionFilter,
            subject: subjectFilter,
            search,
          },
        }),
      ])

      if (matrixRes.data.success) {
        setMatrixColumns(matrixRes.data.quizColumns || [])
        setMatrixRows(matrixRes.data.rows || [])
      }
      if (subsRes.data.success) {
        setSubmissions(subsRes.data.submissions || [])
        setSubmissionSummary(
          subsRes.data.summary || { totalSubmissions: 0, avgPercentage: 0 }
        )
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to load student results')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (activeTab === 'quizzes') {
      fetchQuizzes()
    } else {
      fetchResultsData()
    }
  }, [activeTab, classFilter, semesterFilter, sectionFilter, subjectFilter, statusFilter])

  const handleSearchSubmit = (e) => {
    e.preventDefault()
    if (activeTab === 'quizzes') fetchQuizzes()
    else fetchResultsData()
  }

  const openCreateModal = (presetSection = 'C', presetLabel = 'Quiz 1') => {
    setEditingQuizId(null)
    const selectedCls =
      embeddedClass ||
      (classFilter !== 'all'
        ? teacherClasses.find((c) => String(c._id) === String(classFilter))
        : teacherClasses[0] || null)

    const suggestedNum = quizzes.length + 1
    const autoLabel = embeddedClass ? `Quiz ${suggestedNum}` : presetLabel

    setForm({
      ...createEmptyQuizForm(),
      classId: selectedCls ? selectedCls._id : 'none',
      semester: selectedCls ? selectedCls.semester : semesterFilter === 'ALL_SEMESTERS' ? '5' : semesterFilter,
      targetSection: selectedCls ? selectedCls.section : presetSection === 'ALL_SECTIONS' ? 'C' : presetSection,
      subject: selectedCls ? selectedCls.subject : subjectFilter === 'all' ? 'DevOps' : subjectFilter,
      quizLabel: autoLabel,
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
          quizLabel: q.quizLabel || 'Quiz 1',
          classId: q.classId || 'none',
          semester: q.semester || '5',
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
    if (!form.title.trim() || !form.subject.trim() || !form.targetSection.trim() || !form.semester.trim()) {
      showToast('error', 'Please fill in Semester, Section, Subject, and Quiz Title.')
      return
    }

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
      semester: form.semester.trim().toUpperCase(),
      targetSection: form.targetSection.trim().toUpperCase(),
      quizLabel: form.quizLabel.trim() || 'Quiz 1',
      questions: form.questions.map((q) => {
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
          onDataChanged?.()
        }
      } else {
        const res = await adminApi.post('/mcq/quizzes', payload)
        if (res.data.success) {
          showToast('success', res.data.message || 'Quiz created successfully')
          setEditorOpen(false)
          fetchQuizzes()
          onDataChanged?.()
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
    if (!window.confirm(`Delete "${quiz.title}" (Sem ${quiz.semester || 5} • Section ${quiz.targetSection}) and all its submissions?`)) {
      return
    }
    try {
      const res = await adminApi.delete(`/mcq/quizzes/${quiz._id}`)
      if (res.data.success) {
        showToast('success', res.data.message)
        fetchQuizzes()
        onDataChanged?.()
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
        semester: dupModal.semester.trim().toUpperCase(),
        targetSection: dupModal.targetSection.trim().toUpperCase(),
        quizLabel: dupModal.quizLabel.trim() || 'Quiz 1',
        title: dupModal.title.trim() || undefined,
        copyQuestions: dupModal.copyQuestions,
      })
      if (res.data.success) {
        showToast('success', res.data.message)
        setDupModal({
          open: false,
          quiz: null,
          semester: '5',
          targetSection: 'D',
          quizLabel: 'Quiz 1',
          title: '',
          copyQuestions: false,
        })
        fetchQuizzes()
        onDataChanged?.()
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to duplicate quiz')
    } finally {
      setSaving(false)
    }
  }

  const handleExportMarksheetCsv = () => {
    if (matrixRows.length === 0) return
    const quizHeaders = matrixColumns.map(
      (col) => `"${col.label} (${col.subject} - Sec ${col.targetSection}) [${col.totalMarks}]"`
    )
    const headers = [
      'Student Name',
      'USN',
      'Semester',
      'Section',
      ...quizHeaders,
      'Total Scored',
      'Total Max',
      'Overall %',
    ]

    const rows = matrixRows.map((r) => {
      const quizCells = matrixColumns.map((col) => {
        const cell = r.scores[String(col._id)]
        return cell ? `${cell.score}/${cell.totalMarks}` : 'Not Attempted'
      })
      return [
        `"${(r.studentName || '').replace(/"/g, '""')}"`,
        `"${(r.usn || '-').replace(/"/g, '""')}"`,
        `"Sem ${r.semester || '-'}"`,
        `"Sec ${r.section || '-'}"`,
        ...quizCells,
        r.totalScored,
        r.totalMaxMarks,
        `${r.overallPercentage}%`,
      ]
    })

    const csv = [headers.join(','), ...rows.map((r) => r.join(','))].join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `marksheet-sem${semesterFilter}-sec${sectionFilter}-${subjectFilter}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  const semesterOptions = Array.from(
    new Set([...QUICK_SEMESTERS, ...(availableFilters.semesters || [])])
  ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))

  const sectionOptions = Array.from(
    new Set(['A', 'B', 'C', 'D', 'ALL', ...(availableFilters.sections || [])])
  )

  const subjectOptions = Array.from(
    new Set([...QUICK_SUBJECTS, ...(availableFilters.subjects || [])])
  )

  return (
    <div className="space-y-6">
      {/* Header (hidden when embedded inside a Class Workspace) */}
      {!embeddedClass && (
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2.5">
              <BsMortarboardFill className="text-indigo-400" /> Staff Categorized MCQ & Results Console
            </h2>
            <p className="text-xs text-slate-400 mt-1">
              Organize quizzes by <strong className="text-slate-200">Semester</strong>,{' '}
              <strong className="text-slate-200">Section</strong>, and{' '}
              <strong className="text-slate-200">Subject</strong> — create Quiz 1 / Quiz 2 and view the consolidated Student Marksheet.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => openCreateModal('C', 'Quiz 1')}
              className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-600/25 transition cursor-pointer"
            >
              <BsPlusLg size={13} /> Create Quiz
            </button>
            <button
              onClick={() => (activeTab === 'quizzes' ? fetchQuizzes() : fetchResultsData())}
              className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-2 border border-slate-700 transition cursor-pointer"
            >
              <BsArrowRepeat size={14} /> Refresh
            </button>
          </div>
        </div>
      )}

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

      {/* Primary Action Tabs (or Compact Toolbar when embedded in a Class Workspace) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        {!embeddedClass ? (
          <div className="flex items-center gap-2 bg-slate-900 p-1.5 rounded-2xl border border-slate-800 w-fit">
            <button
              onClick={() => setActiveTab('quizzes')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'quizzes'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BsListCheck size={15} /> Create & Manage Quizzes ({quizzes.length})
            </button>
            <button
              onClick={() => setActiveTab('results')}
              className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                activeTab === 'results'
                  ? 'bg-indigo-600 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BsTrophy size={14} /> View Results (Marksheet)
            </button>
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-2.5">
            {activeTab === 'quizzes' && (
              <button
                onClick={() => openCreateModal(embeddedClass.section, `Quiz ${quizzes.length + 1}`)}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-600/25 transition cursor-pointer"
              >
                <BsPlusLg size={13} /> Create Quiz for {embeddedClass.name}
              </button>
            )}
            <button
              onClick={() => (activeTab === 'quizzes' ? fetchQuizzes() : fetchResultsData())}
              className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-2 border border-slate-700 transition cursor-pointer"
            >
              <BsArrowRepeat size={14} /> Refresh
            </button>
          </div>
        )}

        {activeTab === 'results' && (
          <div className="flex items-center gap-2 bg-slate-900 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setResultViewMode('matrix')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                resultViewMode === 'matrix'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BsTable size={13} /> Marksheet (Quiz 1, Quiz 2)
            </button>
            <button
              onClick={() => setResultViewMode('logs')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer ${
                resultViewMode === 'logs'
                  ? 'bg-emerald-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <BsCardList size={13} /> Submission Log
            </button>
          </div>
        )}
      </div>

      {/* Categorization Bar */}
      <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-3">
        {!embeddedClass && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
              <BsFilter size={13} className="text-indigo-400" /> Categorization Filter (My Class • Semester • Section • Subject)
            </span>
            {(classFilter !== 'all' ||
              semesterFilter !== 'ALL_SEMESTERS' ||
              sectionFilter !== 'ALL_SECTIONS' ||
              subjectFilter !== 'all' ||
              search) && (
              <button
                onClick={() => {
                  setClassFilter('all')
                  setSemesterFilter('ALL_SEMESTERS')
                  setSectionFilter('ALL_SECTIONS')
                  setSubjectFilter('all')
                  setStatusFilter('all')
                  setSearch('')
                }}
                className="text-[11px] text-indigo-400 hover:text-indigo-300 font-semibold cursor-pointer"
              >
                Reset All Filters
              </button>
            )}
          </div>
        )}

        <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
          <form onSubmit={handleSearchSubmit} className="relative flex-1">
            <BsSearch size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                activeTab === 'quizzes'
                  ? 'Search by quiz title or Quiz 1/2...'
                  : 'Search by student name, USN, or email...'
              }
              className="w-full pl-10 pr-4 py-2.5 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </form>

          <div className="flex flex-wrap items-center gap-2.5">
            {!embeddedClass && (
              <>
                {/* My Class Filter */}
                <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                  <span className="text-slate-400">My Class:</span>
                  <select
                    value={classFilter}
                    onChange={(e) => setClassFilter(e.target.value)}
                    className="bg-transparent text-indigo-300 focus:outline-none font-semibold cursor-pointer max-w-[200px]"
                  >
                    <option value="all" className="bg-slate-900">All My Classes</option>
                    {teacherClasses.map((cls) => (
                      <option key={cls._id} value={cls._id} className="bg-slate-900">
                        {cls.name} ({cls.joinCode})
                      </option>
                    ))}
                  </select>
                </div>

                {/* Semester Filter */}
                <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                  <span className="text-slate-400">Sem:</span>
                  <select
                    value={semesterFilter}
                    onChange={(e) => setSemesterFilter(e.target.value)}
                    className="bg-transparent text-slate-200 focus:outline-none font-semibold cursor-pointer"
                  >
                    <option value="ALL_SEMESTERS" className="bg-slate-900">All Semesters</option>
                    {semesterOptions.map((sem) => (
                      <option key={sem} value={sem} className="bg-slate-900">
                        {sem === 'ALL' ? 'All Sem' : `Sem ${sem}`}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Section Filter */}
                <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                  <span className="text-slate-400">Sec:</span>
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
                  <span className="text-slate-400">Subj:</span>
                  <select
                    value={subjectFilter}
                    onChange={(e) => setSubjectFilter(e.target.value)}
                    className="bg-transparent text-slate-200 focus:outline-none font-semibold cursor-pointer"
                  >
                    <option value="all" className="bg-slate-900">All Subjects</option>
                    {subjectOptions.map((subj) => (
                      <option key={subj} value={subj} className="bg-slate-900">
                        {subj}
                      </option>
                    ))}
                  </select>
                </div>
              </>
            )}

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
                onClick={handleExportMarksheetCsv}
                disabled={matrixRows.length === 0}
                className="px-3.5 py-2 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1.5 disabled:opacity-40 cursor-pointer"
              >
                <BsDownload size={13} /> Export Marksheet CSV
              </button>
            )}
          </div>
        </div>
      </div>

      {/* TAB 1: QUIZZES LIST */}
      {activeTab === 'quizzes' && (
        <>
          {loading ? (
            <div className="py-16 text-center bg-slate-900 border border-slate-800 rounded-3xl">
              <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs text-slate-400 font-mono">Loading categorized MCQ quizzes...</p>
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
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-bold uppercase">
                          Sem {quiz.semester || '5'}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-bold uppercase">
                          {quiz.targetSection === 'ALL'
                            ? 'All Sec'
                            : `Sec ${quiz.targetSection}`}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[10px] font-semibold">
                          {quiz.subject}
                        </span>
                      </div>

                      <button
                        onClick={() => handleTogglePublish(quiz)}
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase flex items-center gap-1 cursor-pointer transition ${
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
                      <span className="text-[11px] font-mono font-bold text-emerald-400">
                        {quiz.quizLabel || 'Quiz 1'}
                      </span>
                      <h3 className="text-base font-bold text-white leading-snug mt-0.5">
                        {quiz.title}
                      </h3>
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
                        <p className="text-[10px] text-slate-400 uppercase">Attempts</p>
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
                          semester: quiz.semester || '5',
                          targetSection: quiz.targetSection === 'C' ? 'D' : 'C',
                          quizLabel: quiz.quizLabel || 'Quiz 1',
                          title: `${quiz.title} (Sec ${quiz.targetSection === 'C' ? 'D' : 'C'})`,
                          copyQuestions: false,
                        })
                      }
                      className="p-2 rounded-xl bg-slate-800 hover:bg-indigo-600/30 text-indigo-300 border border-slate-700 transition cursor-pointer"
                      title="Clone to another Section or Quiz 2"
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
                No MCQ quizzes match the selected Semester / Section / Subject filter.
              </p>
              <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => openCreateModal('C', 'Quiz 1')}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  + Create Quiz 1 (Section C)
                </button>
                <button
                  onClick={() => openCreateModal('D', 'Quiz 1')}
                  className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-xl border border-slate-700 cursor-pointer"
                >
                  + Create Quiz 1 (Section D)
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* TAB 2: VIEW RESULTS — MARKSHEET MATRIX (Student Name, USN, Quiz 1, Quiz 2) */}
      {activeTab === 'results' && resultViewMode === 'matrix' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-semibold uppercase">Students Listed</span>
              <span className="text-2xl font-bold text-white font-mono">{matrixRows.length}</span>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-semibold uppercase">Quizzes in Category</span>
              <span className="text-2xl font-bold text-indigo-400 font-mono">{matrixColumns.length}</span>
            </div>
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <span className="text-xs text-slate-400 font-semibold uppercase">Total Submissions</span>
              <span className="text-2xl font-bold text-emerald-400 font-mono">
                {submissionSummary.totalSubmissions}
              </span>
            </div>
          </div>

          <div className="rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="bg-slate-950/80 border-b border-slate-800 text-slate-300 uppercase tracking-wider text-[11px]">
                    <th className="py-3.5 px-5 font-bold sticky left-0 bg-slate-950 z-10">
                      Student Name
                    </th>
                    <th className="py-3.5 px-4 font-bold">USN</th>
                    <th className="py-3.5 px-3 font-bold">Sem / Sec</th>
                    {matrixColumns.map((col) => (
                      <th key={col._id} className="py-3.5 px-4 font-bold min-w-[130px]">
                        <div className="text-indigo-300">{col.label}</div>
                        <div className="text-[10px] font-normal normal-case text-slate-400 truncate max-w-[160px]" title={col.title}>
                          {col.subject} • Sec {col.targetSection} ({col.totalMarks}m)
                        </div>
                      </th>
                    ))}
                    <th className="py-3.5 px-5 font-bold text-right">Total</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {loading ? (
                    <tr>
                      <td colSpan={4 + matrixColumns.length} className="py-12 text-center text-slate-400 font-mono">
                        Building student marksheet...
                      </td>
                    </tr>
                  ) : matrixRows.length > 0 ? (
                    matrixRows.map((row) => (
                      <tr key={row.userId} className="hover:bg-slate-800/40 transition">
                        <td className="py-3.5 px-5 font-semibold text-white sticky left-0 bg-slate-900/95">
                          <div>{row.studentName}</div>
                          <div className="text-[10px] text-slate-400 font-mono font-normal">
                            {row.email}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 font-mono text-slate-200 font-semibold">
                          {row.usn || <span className="text-slate-500">—</span>}
                        </td>
                        <td className="py-3.5 px-3">
                          <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 text-[10px] font-mono">
                            {row.semester ? `S${row.semester}` : '—'} / {row.section || '—'}
                          </span>
                        </td>
                        {matrixColumns.map((col) => {
                          const cell = row.scores[String(col._id)]
                          return (
                            <td key={col._id} className="py-3.5 px-4">
                              {cell ? (
                                <span
                                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg font-mono font-bold text-[11px] ${
                                    cell.percentage >= 70
                                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                      : cell.percentage >= 40
                                      ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                      : 'bg-red-500/20 text-red-300 border border-red-500/30'
                                  }`}
                                >
                                  {cell.score}/{cell.totalMarks}
                                  <span className="text-[10px] opacity-80">({cell.percentage}%)</span>
                                </span>
                              ) : (
                                <span className="text-slate-500 font-mono text-[11px]">—</span>
                              )}
                            </td>
                          )
                        })}
                        <td className="py-3.5 px-5 text-right font-mono font-bold">
                          {row.totalMaxMarks > 0 ? (
                            <span className="text-indigo-300">
                              {row.totalScored}/{row.totalMaxMarks}{' '}
                              <span className="text-[10px] text-slate-400">
                                ({row.overallPercentage}%)
                              </span>
                            </span>
                          ) : (
                            <span className="text-slate-500">—</span>
                          )}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={4 + matrixColumns.length} className="py-12 text-center text-slate-500 font-mono">
                        No students or quiz results found for the selected Semester / Section / Subject.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2 (ALT): INDIVIDUAL SUBMISSION LOG */}
      {activeTab === 'results' && resultViewMode === 'logs' && (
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
                    <th className="py-3.5 px-5 font-semibold">Student Name & USN</th>
                    <th className="py-3.5 px-4 font-semibold">Sem / Sec</th>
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
                            {sub.semester ? `Sem ${sub.semester} • ` : ''}Sec {sub.section}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <div className="font-semibold text-slate-200">
                            {sub.quizLabel ? `${sub.quizLabel}: ` : ''}
                            {sub.quizTitle}
                          </div>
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
                  {editingQuizId ? 'Edit Categorized MCQ Quiz' : 'Create New Categorized MCQ Quiz'}
                </h3>
                <p className="text-[11px] text-slate-400">
                  Categorize by Semester, Section (e.g. C or D), Subject (e.g. DevOps), and Quiz Label (Quiz 1 / Quiz 2).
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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Link to Teacher's Class */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Assign to Your Classroom (Recommended — auto-fills Semester, Section & Subject)
                  </label>
                  <select
                    value={form.classId || 'none'}
                    onChange={(e) => {
                      const cid = e.target.value
                      if (cid === 'none') {
                        setForm({ ...form, classId: 'none' })
                        return
                      }
                      const cls = teacherClasses.find((c) => String(c._id) === String(cid))
                      if (cls) {
                        setForm({
                          ...form,
                          classId: cls._id,
                          semester: cls.semester,
                          targetSection: cls.section,
                          subject: cls.subject,
                        })
                      }
                    }}
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-indigo-300 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="none" className="bg-slate-900">
                      -- Custom / No Specific Classroom --
                    </option>
                    {teacherClasses.map((cls) => (
                      <option key={cls._id} value={cls._id} className="bg-slate-900">
                        {cls.name} • Sem {cls.semester} Sec {cls.section} ({cls.subject}) [Code: {cls.joinCode}]
                      </option>
                    ))}
                  </select>
                </div>

                {/* Quiz Label (Quiz 1, Quiz 2...) */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Quiz Number / Label * (Appears in Marksheet Column)
                  </label>
                  <input
                    type="text"
                    required
                    value={form.quizLabel}
                    onChange={(e) => setForm({ ...form, quizLabel: e.target.value })}
                    placeholder="e.g. Quiz 1 or Quiz 2"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {QUICK_QUIZ_LABELS.map((lbl) => (
                      <button
                        type="button"
                        key={lbl}
                        onClick={() => setForm({ ...form, quizLabel: lbl })}
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
                          form.quizLabel === lbl
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        {lbl}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Semester */}
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Semester *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.semester}
                    onChange={(e) => setForm({ ...form, semester: e.target.value.toUpperCase() })}
                    placeholder="e.g. 5"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono uppercase focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                  <div className="flex flex-wrap gap-1.5 mt-2">
                    {QUICK_SEMESTERS.map((sem) => (
                      <button
                        type="button"
                        key={sem}
                        onClick={() => setForm({ ...form, semester: sem })}
                        className={`px-2.5 py-0.5 rounded-md text-[10px] font-bold transition cursor-pointer ${
                          form.semester === sem
                            ? 'bg-purple-600 text-white'
                            : 'bg-slate-800 text-slate-400 hover:text-white'
                        }`}
                      >
                        Sem {sem}
                      </button>
                    ))}
                  </div>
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
                    Target Class Section *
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

                {/* Title */}
                <div className="md:col-span-2">
                  <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                    Quiz Title / Topic *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    placeholder="e.g. Git, CI/CD & Docker Fundamentals"
                    className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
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
                    placeholder="e.g. Answer all questions within 15 minutes."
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
                      placeholder="Enter your MCQ question here..."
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
                    : `Create ${form.quizLabel} (Sem ${form.semester} • Sec ${form.targetSection || '?'})`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DUPLICATE / CLONE MODAL */}
      {dupModal.open && dupModal.quiz && (
        <div className="fixed inset-0 bg-black/75 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleDuplicateQuiz}
            className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <h3 className="text-base font-bold text-white">
              Clone to Section / Quiz Number
            </h3>
            <p className="text-xs text-slate-400">
              Source: <strong className="text-white">{dupModal.quiz.title}</strong> (Sem {dupModal.quiz.semester || '5'} • {dupModal.quiz.subject} • Sec {dupModal.quiz.targetSection})
            </p>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Semester</label>
                <input
                  type="text"
                  required
                  value={dupModal.semester}
                  onChange={(e) =>
                    setDupModal({ ...dupModal, semester: e.target.value.toUpperCase() })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Section</label>
                <input
                  type="text"
                  required
                  value={dupModal.targetSection}
                  onChange={(e) =>
                    setDupModal({ ...dupModal, targetSection: e.target.value.toUpperCase() })
                  }
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">Quiz Label</label>
                <input
                  type="text"
                  required
                  value={dupModal.quizLabel}
                  onChange={(e) => setDupModal({ ...dupModal, quizLabel: e.target.value })}
                  className="w-full px-3 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs"
                />
              </div>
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
                <span className="text-slate-400">Semester / Section:</span>
                <span className="text-indigo-400 font-bold">
                  Sem {selectedSubmission.semester || '5'} • Section {selectedSubmission.section}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Quiz:</span>
                <span className="text-slate-200">
                  {selectedSubmission.quizLabel ? `${selectedSubmission.quizLabel}: ` : ''}
                  {selectedSubmission.quizTitle}
                </span>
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

import React, { useEffect, useState, useRef } from 'react'
import { QRCodeSVG } from 'qrcode.react'
import { adminApi, useAdmin } from './AdminContext'
import AdminMcqManager from './AdminMcqManager'
import {
  BsPlusLg,
  BsQrCode,
  BsPeopleFill,
  BsClipboardCheck,
  BsTrash,
  BsArrowRepeat,
  BsX,
  BsListCheck,
  BsTrophy,
  BsDownload,
  BsLink45Deg,
  BsToggleOn,
  BsToggleOff,
  BsCollectionFill,
  BsArrowLeft,
  BsSearch,
  BsFilter,
} from 'react-icons/bs'

const QUICK_SEMESTERS = ['1', '2', '3', '4', '5', '6', '7', '8']
const QUICK_SECTIONS = ['A', 'B', 'C', 'D']
const QUICK_SUBJECTS = [
  'DevOps',
  'Cloud Computing',
  'Computer Networks',
  'DBMS',
  'Operating Systems',
  'Software Engineering',
]

const AdminClasses = () => {
  const { admin } = useAdmin()

  const [classes, setClasses] = useState([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [toast, setToast] = useState(null)

  // Categorization filters on My Classes list
  const [search, setSearch] = useState('')
  const [semesterFilter, setSemesterFilter] = useState('ALL')
  const [sectionFilter, setSectionFilter] = useState('ALL')
  const [subjectFilter, setSubjectFilter] = useState('ALL')

  // Selected class workspace: null = all classes grid, object = opened class workspace
  const [selectedClass, setSelectedClass] = useState(null)
  const [workspaceTab, setWorkspaceTab] = useState('quizzes') // 'quizzes' | 'results' | 'students'
  const [rosterStudents, setRosterStudents] = useState([])
  const [rosterLoading, setRosterLoading] = useState(false)

  // Create class modal
  const [createOpen, setCreateOpen] = useState(false)
  const [form, setForm] = useState({
    name: '',
    subject: 'DevOps',
    semester: '5',
    section: 'C',
    description: '',
  })

  // QR Code modal
  const [qrClass, setQrClass] = useState(null)
  const qrWrapperRef = useRef(null)

  const showToast = (type, text) => {
    setToast({ type, text })
    setTimeout(() => setToast(null), 5000)
  }

  const fetchClasses = async () => {
    setLoading(true)
    try {
      const res = await adminApi.get('/classes')
      if (res.data.success) {
        const list = res.data.classes || []
        setClasses(list)
        if (selectedClass) {
          const updated = list.find((c) => String(c._id) === String(selectedClass._id))
          if (updated) setSelectedClass(updated)
        }
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to load your classes.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchClasses()
  }, [])

  const fetchRosterForClass = async (classId) => {
    setRosterLoading(true)
    try {
      const res = await adminApi.get(`/classes/${classId}`)
      if (res.data.success) {
        setRosterStudents(res.data.students || [])
        if (res.data.classroom) {
          setSelectedClass((prev) =>
            prev && String(prev._id) === String(classId)
              ? { ...prev, ...res.data.classroom }
              : prev
          )
        }
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to load registered students.')
    } finally {
      setRosterLoading(false)
    }
  }

  const openClassWorkspace = (cls, tab = 'quizzes') => {
    setSelectedClass(cls)
    setWorkspaceTab(tab)
    if (tab === 'students') {
      fetchRosterForClass(cls._id)
    }
  }

  useEffect(() => {
    if (selectedClass && workspaceTab === 'students') {
      fetchRosterForClass(selectedClass._id)
    }
  }, [selectedClass?._id, workspaceTab])

  const getJoinUrl = (joinCode) => `${window.location.origin}/join-class/${joinCode}`

  const handleCopy = (text, label) => {
    navigator.clipboard?.writeText(text)
    showToast('success', `${label} copied: ${text}`)
  }

  const handleCreateClass = async (e) => {
    e.preventDefault()
    if (!form.name.trim() || !form.subject.trim() || !form.semester.trim() || !form.section.trim()) {
      showToast('error', 'Please fill in Class Name, Subject, Semester, and Section.')
      return
    }
    setSaving(true)
    try {
      const res = await adminApi.post('/classes', {
        ...form,
        semester: form.semester.trim().toUpperCase(),
        section: form.section.trim().toUpperCase(),
      })
      if (res.data.success) {
        showToast('success', res.data.message)
        setCreateOpen(false)
        setForm({ name: '', subject: 'DevOps', semester: '5', section: 'C', description: '' })
        await fetchClasses()
        if (res.data.classroom) {
          setQrClass(res.data.classroom)
        }
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to create class.')
    } finally {
      setSaving(false)
    }
  }

  const handleToggleActive = async (cls) => {
    try {
      const res = await adminApi.patch(`/classes/${cls._id}`, {
        isActive: !cls.isActive,
      })
      if (res.data.success) {
        showToast(
          'success',
          `Class joining is now ${!cls.isActive ? 'OPEN' : 'PAUSED'} for "${cls.name}".`
        )
        fetchClasses()
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to update class status.')
    }
  }

  const handleRegenerateCode = async (cls) => {
    if (!window.confirm(`Generate a new join code for "${cls.name}"? The old QR/code will stop working.`)) {
      return
    }
    try {
      const res = await adminApi.patch(`/classes/${cls._id}`, { regenerateCode: true })
      if (res.data.success) {
        showToast('success', res.data.message)
        fetchClasses()
        if (qrClass && qrClass._id === cls._id) {
          setQrClass(res.data.classroom)
        }
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to regenerate code.')
    }
  }

  const handleDeleteClass = async (cls) => {
    if (!window.confirm(`Delete class "${cls.name}" and all its quizzes, enrollments, and marks?`)) {
      return
    }
    try {
      const res = await adminApi.delete(`/classes/${cls._id}`)
      if (res.data.success) {
        showToast('success', res.data.message)
        if (selectedClass && String(selectedClass._id) === String(cls._id)) {
          setSelectedClass(null)
        }
        fetchClasses()
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to delete class.')
    }
  }

  const handleRemoveStudent = async (studentId, studentName) => {
    if (!selectedClass) return
    if (!window.confirm(`Remove ${studentName} from "${selectedClass.name}"?`)) return
    try {
      const res = await adminApi.delete(
        `/classes/${selectedClass._id}/students/${studentId}`
      )
      if (res.data.success) {
        showToast('success', res.data.message)
        fetchRosterForClass(selectedClass._id)
        fetchClasses()
      }
    } catch (err) {
      showToast('error', err.response?.data?.message || 'Failed to remove student.')
    }
  }

  const handleDownloadQrPng = () => {
    if (!qrWrapperRef.current || !qrClass) return
    const svg = qrWrapperRef.current.querySelector('svg')
    if (!svg) return
    const svgData = new XMLSerializer().serializeToString(svg)
    const canvas = document.createElement('canvas')
    const ctx = canvas.getContext('2d')
    const img = new Image()
    const svgBlob = new Blob([svgData], { type: 'image/svg+xml;charset=utf-8' })
    const url = URL.createObjectURL(svgBlob)
    img.onload = () => {
      canvas.width = 400
      canvas.height = 460
      ctx.fillStyle = '#ffffff'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.drawImage(img, 40, 30, 320, 320)
      ctx.fillStyle = '#0f172a'
      ctx.font = 'bold 20px sans-serif'
      ctx.textAlign = 'center'
      ctx.fillText(qrClass.name, 200, 385)
      ctx.font = 'bold 24px monospace'
      ctx.fillStyle = '#4f46e5'
      ctx.fillText(`CODE: ${qrClass.joinCode}`, 200, 425)
      URL.revokeObjectURL(url)
      const pngUrl = canvas.toDataURL('image/png')
      const link = document.createElement('a')
      link.href = pngUrl
      link.download = `class-qr-${qrClass.joinCode}.png`
      link.click()
    }
    img.src = url
  }

  const totalRegistered = classes.reduce((sum, c) => sum + (c.registeredCount || 0), 0)

  const filteredClasses = classes.filter((cls) => {
    const semOk = semesterFilter === 'ALL' || cls.semester === semesterFilter
    const secOk = sectionFilter === 'ALL' || cls.section === sectionFilter
    const subjOk =
      subjectFilter === 'ALL' ||
      cls.subject?.toLowerCase() === subjectFilter.toLowerCase()
    const needle = search.trim().toLowerCase()
    const searchOk =
      !needle ||
      cls.name?.toLowerCase().includes(needle) ||
      cls.subject?.toLowerCase().includes(needle) ||
      cls.joinCode?.toLowerCase().includes(needle) ||
      cls.section?.toLowerCase().includes(needle)
    return semOk && secOk && subjOk && searchOk
  })

  const uniqueSemesters = Array.from(new Set(classes.map((c) => c.semester).filter(Boolean))).sort()
  const uniqueSections = Array.from(new Set(classes.map((c) => c.section).filter(Boolean))).sort()
  const uniqueSubjects = Array.from(new Set(classes.map((c) => c.subject).filter(Boolean))).sort()

  return (
    <div className="space-y-6">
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

      {/* ===================================================================== */}
      {/* VIEW A: ALL MY CLASSES GRID                                           */}
      {/* ===================================================================== */}
      {!selectedClass && (
        <>
          {/* Header */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div>
              <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2.5">
                <BsCollectionFill className="text-indigo-400" /> My Classes, Quizzes & Marks
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Welcome, <strong className="text-white">{admin?.name}</strong> — Create classes, share your Join Code or QR Code, add MCQs, and view marks for your classes only.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => setCreateOpen(true)}
                className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl flex items-center gap-2 shadow-lg shadow-indigo-600/25 transition cursor-pointer"
              >
                <BsPlusLg size={13} /> Create New Class
              </button>
              <button
                onClick={fetchClasses}
                className="px-3.5 py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-xl flex items-center gap-2 border border-slate-700 transition cursor-pointer"
              >
                <BsArrowRepeat size={14} /> Refresh
              </button>
            </div>
          </div>

          {/* Summary KPI Row */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-400 uppercase font-semibold">My Total Classes</p>
                <p className="text-2xl font-bold text-white font-mono mt-0.5">{classes.length}</p>
              </div>
              <BsCollectionFill size={24} className="text-indigo-400/70" />
            </div>
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-400 uppercase font-semibold">Registered Students</p>
                <p className="text-2xl font-bold text-emerald-400 font-mono mt-0.5">{totalRegistered}</p>
              </div>
              <BsPeopleFill size={24} className="text-emerald-400/70" />
            </div>
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
              <div>
                <p className="text-[11px] text-slate-400 uppercase font-semibold">Private Teacher Scope</p>
                <p className="text-xs font-semibold text-indigo-300 mt-1 truncate max-w-[210px]">
                  {admin?.email}
                </p>
              </div>
              <BsQrCode size={24} className="text-purple-400/70" />
            </div>
          </div>

          {/* Categorization Filter Bar (Sem • Sec • Subj) */}
          {classes.length > 0 && (
            <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
              <div className="relative flex-1">
                <BsSearch size={14} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search classes by name, subject, section, or join code..."
                  className="w-full pl-10 pr-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-white placeholder-slate-500 text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                  <BsFilter size={12} className="text-indigo-400" />
                  <span className="text-slate-400">Sem:</span>
                  <select
                    value={semesterFilter}
                    onChange={(e) => setSemesterFilter(e.target.value)}
                    className="bg-transparent text-slate-200 focus:outline-none font-semibold cursor-pointer"
                  >
                    <option value="ALL" className="bg-slate-900">All Sem</option>
                    {uniqueSemesters.map((s) => (
                      <option key={s} value={s} className="bg-slate-900">Sem {s}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                  <span className="text-slate-400">Sec:</span>
                  <select
                    value={sectionFilter}
                    onChange={(e) => setSectionFilter(e.target.value)}
                    className="bg-transparent text-slate-200 focus:outline-none font-semibold cursor-pointer"
                  >
                    <option value="ALL" className="bg-slate-900">All Sec</option>
                    {uniqueSections.map((sec) => (
                      <option key={sec} value={sec} className="bg-slate-900">Sec {sec}</option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center gap-1.5 bg-slate-950 border border-slate-800 rounded-xl px-3 py-2 text-xs">
                  <span className="text-slate-400">Subj:</span>
                  <select
                    value={subjectFilter}
                    onChange={(e) => setSubjectFilter(e.target.value)}
                    className="bg-transparent text-slate-200 focus:outline-none font-semibold cursor-pointer"
                  >
                    <option value="ALL" className="bg-slate-900">All Subjects</option>
                    {uniqueSubjects.map((subj) => (
                      <option key={subj} value={subj} className="bg-slate-900">{subj}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Classes Grid */}
          {loading ? (
            <div className="py-16 text-center bg-slate-900 border border-slate-800 rounded-3xl">
              <div className="w-8 h-8 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-3" />
              <p className="text-xs text-slate-400 font-mono">Loading your classrooms...</p>
            </div>
          ) : filteredClasses.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
              {filteredClasses.map((cls) => (
                <div
                  key={cls._id}
                  className="p-5 rounded-3xl bg-slate-900 border border-slate-800 hover:border-slate-700 transition flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-3">
                    {/* Badges + Joining Active Toggle */}
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <span className="px-2 py-0.5 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-bold uppercase">
                          Sem {cls.semester}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[10px] font-bold uppercase">
                          Sec {cls.section}
                        </span>
                        <span className="px-2 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[10px] font-semibold">
                          {cls.subject}
                        </span>
                      </div>

                      <button
                        onClick={() => handleToggleActive(cls)}
                        className={`flex items-center gap-1 text-[10px] font-bold px-2.5 py-0.5 rounded-full border cursor-pointer transition ${
                          cls.isActive
                            ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                            : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                        }`}
                        title="Click to open/pause student joining"
                      >
                        {cls.isActive ? <BsToggleOn size={14} /> : <BsToggleOff size={14} />}
                        {cls.isActive ? 'Open' : 'Paused'}
                      </button>
                    </div>

                    <div
                      onClick={() => openClassWorkspace(cls, 'quizzes')}
                      className="cursor-pointer group"
                    >
                      <h3 className="text-base font-bold text-white group-hover:text-indigo-300 transition leading-snug">
                        {cls.name}
                      </h3>
                      {cls.description && (
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">{cls.description}</p>
                      )}
                    </div>

                    {/* Join Code + QR Box */}
                    <div className="p-3 rounded-2xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-2">
                      <div>
                        <p className="text-[10px] uppercase font-bold text-slate-400">Join Code</p>
                        <p className="text-lg font-extrabold font-mono tracking-widest text-indigo-300">
                          {cls.joinCode}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => handleCopy(cls.joinCode, 'Join code')}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                          title="Copy Join Code"
                        >
                          <BsClipboardCheck size={14} />
                        </button>
                        <button
                          onClick={() => handleCopy(getJoinUrl(cls.joinCode), 'Join link')}
                          className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 transition cursor-pointer"
                          title="Copy Direct Join Link"
                        >
                          <BsLink45Deg size={15} />
                        </button>
                        <button
                          onClick={() => setQrClass(cls)}
                          className="px-2.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                          title="Show QR Code for Students to Scan"
                        >
                          <BsQrCode size={14} /> QR
                        </button>
                      </div>
                    </div>

                    {/* Stats: Registered Students | Quizzes | Submissions */}
                    <div className="grid grid-cols-3 gap-2 text-center">
                      <button
                        onClick={() => openClassWorkspace(cls, 'students')}
                        className="p-2.5 rounded-2xl bg-slate-950 hover:bg-slate-800/80 border border-slate-800 transition cursor-pointer"
                      >
                        <p className="text-[10px] text-slate-400 uppercase">Registered</p>
                        <p className="text-sm font-bold text-emerald-400 font-mono mt-0.5">
                          {cls.registeredCount || 0}
                        </p>
                      </button>
                      <button
                        onClick={() => openClassWorkspace(cls, 'quizzes')}
                        className="p-2.5 rounded-2xl bg-slate-950 hover:bg-slate-800/80 border border-slate-800 transition cursor-pointer"
                      >
                        <p className="text-[10px] text-slate-400 uppercase">Quizzes</p>
                        <p className="text-sm font-bold text-white font-mono mt-0.5">
                          {cls.quizCount || 0}
                        </p>
                      </button>
                      <button
                        onClick={() => openClassWorkspace(cls, 'results')}
                        className="p-2.5 rounded-2xl bg-slate-950 hover:bg-slate-800/80 border border-slate-800 transition cursor-pointer"
                      >
                        <p className="text-[10px] text-slate-400 uppercase">Attempts</p>
                        <p className="text-sm font-bold text-indigo-400 font-mono mt-0.5">
                          {cls.submissionCount || 0}
                        </p>
                      </button>
                    </div>
                  </div>

                  {/* Footer Actions */}
                  <div className="pt-3 border-t border-slate-800 flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => openClassWorkspace(cls, 'quizzes')}
                      className="flex-1 py-2 px-3 rounded-xl bg-indigo-600/20 hover:bg-indigo-600/30 text-indigo-300 border border-indigo-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <BsListCheck size={13} /> Quizzes
                    </button>
                    <button
                      onClick={() => openClassWorkspace(cls, 'results')}
                      className="flex-1 py-2 px-3 rounded-xl bg-emerald-600/20 hover:bg-emerald-600/30 text-emerald-300 border border-emerald-500/30 text-xs font-semibold flex items-center justify-center gap-1.5 transition cursor-pointer"
                    >
                      <BsTrophy size={12} /> Results
                    </button>
                    <button
                      onClick={() => openClassWorkspace(cls, 'students')}
                      className="py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 transition cursor-pointer"
                      title="Registered Students"
                    >
                      <BsPeopleFill size={13} /> {cls.registeredCount || 0}
                    </button>
                    <button
                      onClick={() => handleDeleteClass(cls)}
                      className="p-2 rounded-xl bg-red-950/50 hover:bg-red-900/60 text-red-400 border border-red-900/40 transition cursor-pointer"
                      title="Delete Class"
                    >
                      <BsTrash size={13} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="p-12 text-center bg-slate-900 border border-slate-800 rounded-3xl space-y-3">
              <BsQrCode size={36} className="mx-auto text-indigo-400/70" />
              <p className="text-base font-bold text-white">
                {classes.length === 0 ? "You haven't created any classes yet" : 'No classes match your filter'}
              </p>
              <p className="text-xs text-slate-400 max-w-md mx-auto">
                Create your class (e.g. DevOps — 5th Sem Section C) to get a unique Join Code & QR Code, add MCQs, and view marks for your students.
              </p>
              {classes.length === 0 && (
                <button
                  onClick={() => setCreateOpen(true)}
                  className="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold rounded-xl cursor-pointer"
                >
                  + Create Your First Class
                </button>
              )}
            </div>
          )}
        </>
      )}

      {/* ===================================================================== */}
      {/* VIEW B: INSIDE A CLASS WORKSPACE (QUIZZES | RESULTS | STUDENTS)       */}
      {/* ===================================================================== */}
      {selectedClass && (
        <div className="space-y-6">
          {/* Class Workspace Header */}
          <div className="p-5 sm:p-6 rounded-3xl bg-slate-900 border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                onClick={() => setSelectedClass(null)}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer"
              >
                <BsArrowLeft size={14} /> Back to All My Classes
              </button>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => handleToggleActive(selectedClass)}
                  className={`flex items-center gap-1 text-xs font-bold px-3 py-1.5 rounded-xl border cursor-pointer transition ${
                    selectedClass.isActive
                      ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  }`}
                >
                  {selectedClass.isActive ? <BsToggleOn size={15} /> : <BsToggleOff size={15} />}
                  {selectedClass.isActive ? 'Joining Open' : 'Joining Paused'}
                </button>
                <button
                  onClick={() => setQrClass(selectedClass)}
                  className="px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <BsQrCode size={14} /> Show QR ({selectedClass.joinCode})
                </button>
              </div>
            </div>

            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
              <div>
                <div className="flex flex-wrap items-center gap-1.5 mb-2">
                  <span className="px-2.5 py-0.5 rounded-lg bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[11px] font-bold">
                    Sem {selectedClass.semester}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-[11px] font-bold">
                    Section {selectedClass.section}
                  </span>
                  <span className="px-2.5 py-0.5 rounded-lg bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold">
                    {selectedClass.subject}
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-white tracking-tight">
                  {selectedClass.name}
                </h2>
                {selectedClass.description && (
                  <p className="text-xs text-slate-400 mt-1">{selectedClass.description}</p>
                )}
              </div>

              {/* Integrated Workspace Tabs */}
              <div className="flex flex-wrap items-center gap-1.5 bg-slate-950 p-1.5 rounded-2xl border border-slate-800">
                <button
                  onClick={() => setWorkspaceTab('quizzes')}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                    workspaceTab === 'quizzes'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <BsListCheck size={14} /> Quizzes ({selectedClass.quizCount || 0})
                </button>
                <button
                  onClick={() => setWorkspaceTab('results')}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                    workspaceTab === 'results'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <BsTrophy size={13} /> Results & Marksheet
                </button>
                <button
                  onClick={() => setWorkspaceTab('students')}
                  className={`px-4 py-2 rounded-xl text-xs font-semibold flex items-center gap-2 transition cursor-pointer ${
                    workspaceTab === 'students'
                      ? 'bg-indigo-600 text-white shadow'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  <BsPeopleFill size={13} /> Registered Students ({selectedClass.registeredCount || 0})
                </button>
              </div>
            </div>
          </div>

          {/* Tab 1 & 2: Embedded Quizzes or Results Marksheet scoped strictly to selectedClass */}
          {(workspaceTab === 'quizzes' || workspaceTab === 'results') && (
            <AdminMcqManager
              embeddedClass={selectedClass}
              forcedTab={workspaceTab}
              onDataChanged={fetchClasses}
            />
          )}

          {/* Tab 3: Registered Students Roster Inline */}
          {workspaceTab === 'students' && (
            <div className="rounded-3xl bg-slate-900 border border-slate-800 overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-800 flex flex-wrap items-center justify-between gap-3 bg-slate-950/60">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Registered Students ({rosterStudents.length})
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Students who joined via code{' '}
                    <span className="font-mono text-indigo-300 font-bold">{selectedClass.joinCode}</span> or QR scan.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleCopy(getJoinUrl(selectedClass.joinCode), 'Join link')}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <BsLink45Deg size={14} /> Copy Invite Link
                  </button>
                  <button
                    onClick={() => fetchRosterForClass(selectedClass._id)}
                    className="px-3 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
                  >
                    <BsArrowRepeat size={13} /> Refresh
                  </button>
                </div>
              </div>

              <div className="p-6 overflow-x-auto">
                {rosterLoading ? (
                  <p className="text-center py-8 text-xs text-slate-400 font-mono">
                    Loading registered students...
                  </p>
                ) : rosterStudents.length > 0 ? (
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-slate-400 uppercase text-[11px]">
                        <th className="py-2.5 pr-4">#</th>
                        <th className="py-2.5 pr-4">Student Name</th>
                        <th className="py-2.5 pr-4">USN</th>
                        <th className="py-2.5 pr-4">Joined On</th>
                        <th className="py-2.5 text-right">Remove</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60">
                      {rosterStudents.map((st, idx) => (
                        <tr key={st._id} className="hover:bg-slate-800/30">
                          <td className="py-3 pr-4 font-mono text-slate-500">{idx + 1}</td>
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-white">{st.studentName}</div>
                            <div className="text-[11px] text-slate-400 font-mono">{st.studentEmail}</div>
                          </td>
                          <td className="py-3 pr-4 font-mono text-indigo-300 font-semibold">
                            {st.studentUsn || '—'}
                          </td>
                          <td className="py-3 pr-4 font-mono text-slate-400 text-[11px]">
                            {new Date(st.createdAt).toLocaleString()}
                          </td>
                          <td className="py-3 text-right">
                            <button
                              onClick={() => handleRemoveStudent(st.studentId, st.studentName)}
                              className="p-1.5 rounded-lg bg-red-950/50 hover:bg-red-900/60 text-red-400 cursor-pointer"
                              title="Remove student from class"
                            >
                              <BsTrash size={12} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <div className="text-center py-10 space-y-3">
                    <p className="text-sm font-semibold text-slate-300">No students have joined yet</p>
                    <p className="text-xs text-slate-500">
                      Share join code{' '}
                      <strong className="font-mono text-indigo-300">{selectedClass.joinCode}</strong> or show the QR code so students can register.
                    </p>
                    <button
                      onClick={() => setQrClass(selectedClass)}
                      className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <BsQrCode size={14} /> Show QR Code
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* CREATE CLASS MODAL */}
      {createOpen && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateClass}
            className="w-full max-w-lg bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl space-y-4"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-white">Create New Class</h3>
                <p className="text-[11px] text-slate-400">
                  A unique Join Code & scannable QR Code will be generated automatically.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <BsX size={22} />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Class Name *
              </label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="e.g. DevOps - 5th Sem Sec C"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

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
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold cursor-pointer ${
                      form.subject === subj
                        ? 'bg-cyan-500/30 text-cyan-200 border border-cyan-500/40'
                        : 'bg-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {subj}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Semester *
                </label>
                <input
                  type="text"
                  required
                  value={form.semester}
                  onChange={(e) => setForm({ ...form, semester: e.target.value.toUpperCase() })}
                  className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono uppercase"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {QUICK_SEMESTERS.map((s) => (
                    <button
                      type="button"
                      key={s}
                      onClick={() => setForm({ ...form, semester: s })}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        form.semester === s
                          ? 'bg-purple-600 text-white'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      S{s}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Section *
                </label>
                <input
                  type="text"
                  required
                  value={form.section}
                  onChange={(e) => setForm({ ...form, section: e.target.value.toUpperCase() })}
                  className="w-full px-3.5 py-2 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs font-mono uppercase"
                />
                <div className="flex flex-wrap gap-1 mt-1.5">
                  {QUICK_SECTIONS.map((sec) => (
                    <button
                      type="button"
                      key={sec}
                      onClick={() => setForm({ ...form, section: sec })}
                      className={`px-2.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                        form.section === sec
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-800 text-slate-400'
                      }`}
                    >
                      Sec {sec}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                Description (Optional)
              </label>
              <input
                type="text"
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                placeholder="e.g. Odd Sem 2026 • Room 304"
                className="w-full px-3.5 py-2.5 bg-slate-950 border border-slate-700 rounded-xl text-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold cursor-pointer"
              >
                {saving ? 'Creating...' : 'Create Class & Generate QR'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* QR CODE MODAL */}
      {qrClass && (
        <div className="fixed inset-0 bg-black/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-3xl p-6 shadow-2xl text-center space-y-4">
            <div className="flex items-center justify-between text-left">
              <div>
                <h3 className="text-base font-bold text-white">{qrClass.name}</h3>
                <p className="text-xs text-slate-400">
                  {qrClass.subject} • Sem {qrClass.semester} • Section {qrClass.section}
                </p>
              </div>
              <button onClick={() => setQrClass(null)} className="text-slate-400 hover:text-white">
                <BsX size={22} />
              </button>
            </div>

            <div
              ref={qrWrapperRef}
              className="bg-white p-5 rounded-3xl inline-flex flex-col items-center justify-center shadow-inner"
            >
              <QRCodeSVG
                value={getJoinUrl(qrClass.joinCode)}
                size={210}
                level="M"
                includeMargin={true}
              />
              <p className="mt-2 text-xs font-bold text-slate-500 uppercase tracking-wider">
                Scan QR or Enter Code
              </p>
              <p className="text-2xl font-extrabold font-mono tracking-[0.2em] text-indigo-600">
                {qrClass.joinCode}
              </p>
            </div>

            <p className="text-[11px] text-slate-400 font-mono break-all px-2">
              {getJoinUrl(qrClass.joinCode)}
            </p>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                onClick={handleDownloadQrPng}
                className="py-2.5 px-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BsDownload size={13} /> Download QR PNG
              </button>
              <button
                onClick={() => handleCopy(getJoinUrl(qrClass.joinCode), 'Join Link')}
                className="py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <BsLink45Deg size={15} /> Copy Join Link
              </button>
            </div>

            <button
              onClick={() => handleRegenerateCode(qrClass)}
              className="text-[11px] text-slate-400 hover:text-amber-300 underline cursor-pointer"
            >
              Regenerate Join Code & QR
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default AdminClasses

import React, { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useSelector, useDispatch } from 'react-redux'
import axios from 'axios'
import { signInWithPopup } from 'firebase/auth'
import { FcGoogle } from 'react-icons/fc'
import {
  BsMortarboardFill,
  BsQrCodeScan,
  BsCheckCircleFill,
  BsPersonBadge,
  BsArrowRight,
} from 'react-icons/bs'
import { auth, provider } from '../../utils/firebase'
import { serverUrl } from '../../App.jsx'
import { setUserData } from '../../redux/user.Slice.js'
import Navbar from '../components/Navbar.jsx'
import Footer from '../components/Footer.jsx'

function JoinClassPage() {
  const { code: paramCode } = useParams()
  const navigate = useNavigate()
  const dispatch = useDispatch()
  const { userData } = useSelector((state) => state.user)

  const [joinCode, setJoinCode] = useState((paramCode || '').toUpperCase())
  const [usn, setUsn] = useState(userData?.usn || '')
  const [classInfo, setClassInfo] = useState(null)
  const [lookupLoading, setLookupLoading] = useState(false)
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  useEffect(() => {
    if (userData?.usn && !usn) {
      setUsn(userData.usn)
    }
  }, [userData])

  const lookupClass = async (codeToCheck) => {
    const clean = String(codeToCheck || '').trim().toUpperCase()
    if (!clean) return
    setLookupLoading(true)
    setError('')
    setClassInfo(null)
    try {
      const res = await axios.get(`${serverUrl}/api/classes/lookup/${clean}`)
      if (res.data.success && res.data.classroom) {
        setClassInfo(res.data.classroom)
      }
    } catch (err) {
      setError(err.response?.data?.message || `No class found with code "${clean}".`)
    } finally {
      setLookupLoading(false)
    }
  }

  useEffect(() => {
    if (paramCode) {
      setJoinCode(paramCode.toUpperCase())
      lookupClass(paramCode)
    }
  }, [paramCode])

  const handleGoogleSignIn = async () => {
    setError('')
    try {
      const response = await signInWithPopup(auth, provider)
      const { displayName: name, email } = response.user

      const result = await axios.post(
        `${serverUrl}/api/auth/google`,
        { name, email },
        { withCredentials: true }
      )
      if (result.data?.token) {
        localStorage.setItem('token', result.data.token)
      }
      dispatch(setUserData(result.data))
    } catch (err) {
      setError(err.response?.data?.message || 'Google sign-in failed. Please try again.')
    }
  }

  const handleJoinClass = async (e) => {
    e.preventDefault()
    if (!joinCode.trim()) {
      setError('Please enter a class join code.')
      return
    }
    setJoining(true)
    setError('')
    try {
      const res = await axios.post(`${serverUrl}/api/classes/join`, {
        joinCode: joinCode.trim().toUpperCase(),
        usn: usn.trim().toUpperCase(),
      })
      if (res.data.success) {
        setSuccessMsg(res.data.message)
        setTimeout(() => {
          navigate('/assessments')
        }, 1200)
      }
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to join class.')
    } finally {
      setJoining(false)
    }
  }

  return (
    <div className="min-h-screen bg-[#f3f3f3] flex flex-col">
      <Navbar />

      <div className="flex-1 flex items-center justify-center px-4 py-12">
        <div className="w-full max-w-lg bg-white rounded-3xl border border-gray-200 shadow-lg p-7 sm:p-9 space-y-6">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-green-100 text-green-700 mb-1">
              <BsQrCodeScan size={26} />
            </div>
            <h1 className="text-2xl font-bold text-gray-900">Join Teacher's Class</h1>
            <p className="text-xs sm:text-sm text-gray-500">
              Register using your teacher's class code or QR link to access quizzes and submit marks.
            </p>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold">
              {error}
            </div>
          )}

          {successMsg && (
            <div className="p-4 rounded-2xl bg-green-50 border border-green-200 text-green-800 text-sm font-semibold flex items-center gap-2">
              <BsCheckCircleFill size={18} className="text-green-600 shrink-0" />
              <span>{successMsg} Redirecting to your quizzes...</span>
            </div>
          )}

          {/* Code Lookup Input */}
          <div className="space-y-2">
            <label className="block text-xs font-bold text-gray-700 uppercase">
              Class Join Code
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="Enter 6-char code (e.g. DEV5C1)"
                className="flex-1 px-4 py-3 rounded-xl border border-gray-300 text-sm font-mono font-bold uppercase tracking-widest focus:outline-none focus:ring-2 focus:ring-green-600"
              />
              <button
                type="button"
                onClick={() => lookupClass(joinCode)}
                disabled={lookupLoading}
                className="px-4 py-3 rounded-xl bg-gray-900 hover:bg-black text-white text-xs font-semibold cursor-pointer"
              >
                {lookupLoading ? 'Checking...' : 'Find Class'}
              </button>
            </div>
          </div>

          {/* Previewed Classroom Card */}
          {classInfo && (
            <div className="p-5 rounded-2xl bg-green-50/70 border border-green-200 space-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2.5 py-0.5 rounded-full bg-green-600 text-white text-[11px] font-bold">
                  {classInfo.subject}
                </span>
                <span className="px-2.5 py-0.5 rounded-full bg-white text-gray-800 border border-gray-200 text-[11px] font-semibold">
                  Sem {classInfo.semester} • Section {classInfo.section}
                </span>
              </div>
              <h2 className="text-lg font-bold text-gray-900">{classInfo.name}</h2>
              <p className="text-xs text-gray-600 flex items-center gap-1.5">
                <BsPersonBadge size={13} className="text-green-700" />
                Teacher: <strong>{classInfo.teacherName}</strong> • {classInfo.registeredCount || 0} students registered
              </p>
              {!classInfo.isActive && (
                <p className="text-xs font-semibold text-red-600">
                  Note: Joining is currently paused by this teacher.
                </p>
              )}
            </div>
          )}

          {/* Student Auth or Join Form */}
          {!userData ? (
            <div className="pt-2 space-y-3">
              <p className="text-xs text-center text-gray-500 font-medium">
                Sign in with your Google account to join this class:
              </p>
              <button
                type="button"
                onClick={handleGoogleSignIn}
                className="w-full py-3.5 px-4 rounded-2xl bg-black hover:bg-gray-800 text-white text-sm font-semibold flex items-center justify-center gap-2.5 shadow-md transition cursor-pointer"
              >
                <FcGoogle size={20} /> Continue with Google
              </button>
            </div>
          ) : (
            <form onSubmit={handleJoinClass} className="space-y-4 pt-1">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                  Your USN / Roll Number (for Teacher's Marksheet)
                </label>
                <input
                  type="text"
                  value={usn}
                  onChange={(e) => setUsn(e.target.value.toUpperCase())}
                  placeholder="e.g. 4PS22CS015"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-green-600"
                />
              </div>

              <button
                type="submit"
                disabled={joining || (classInfo && !classInfo.isActive)}
                className="w-full py-3.5 px-4 rounded-full bg-green-600 hover:bg-green-700 disabled:opacity-50 text-white text-sm font-semibold flex items-center justify-center gap-2 shadow-sm transition cursor-pointer"
              >
                <BsMortarboardFill size={16} />
                <span>{joining ? 'Joining Class...' : 'Join Class Now'}</span>
                <BsArrowRight size={15} />
              </button>
            </form>
          )}
        </div>
      </div>

      <Footer />
    </div>
  )
}

export default JoinClassPage

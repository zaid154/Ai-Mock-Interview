import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import api, { apiError } from '../utils/api'
import { useAuth } from '../context/AuthContext'
import { CURATED_TRACKS, DIFFICULTY_MAP } from '../data/practiceTracks'
import PracticeForm from '../components/dashboard/PracticeForm'

export default function Practice() {
  const { user, setUser } = useAuth()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()

  const [role, setRole] = useState(user?.targetRole || 'Fullstack Developer')
  const [topic, setTopic] = useState('React & Modern Web Architecture')
  const [customTopic, setCustomTopic] = useState('')
  const [numQuestions, setNumQuestions] = useState(5)
  const [difficulty, setDifficulty] = useState('Intermediate')
  const [timerMinutes, setTimerMinutes] = useState('0')
  const [resumeFileName, setResumeFileName] = useState(user?.resumeFileName || '')
  const [guestResumeContext, setGuestResumeContext] = useState(null)
  const [busy, setBusy] = useState(false)
  const cancelRef = useRef(false)

  useEffect(() => {
    const track = searchParams.get('track')
    if (track) {
      const normalizedTrack = track.toLowerCase()
      const firstWord = normalizedTrack.split(' ')[0]
      const match = CURATED_TRACKS.find(
        (t) =>
          t.title.toLowerCase().includes(normalizedTrack) ||
          t.role.toLowerCase().includes(normalizedTrack) ||
          t.role.toLowerCase().startsWith(firstWord)
      )
      if (match) applyTrack(match)
    }

    if (!user) return undefined

    if (user.resumeFileName) {
      setResumeFileName(user.resumeFileName)
    }

    let mounted = true
    api
      .get('/interviews/resume/active')
      .then(({ data }) => {
        if (mounted && data?.active && data?.fileName) {
          setResumeFileName(data.fileName)
          if (typeof setUser === 'function') {
            setUser((prev) => (prev ? { ...prev, resumeFileName: data.fileName, hasResume: true } : prev))
          }
        }
      })
      .catch(() => {})

    return () => {
      mounted = false
    }
  }, [searchParams, user])

  function applyTrack(track) {
    setRole(track.role)
    setTopic(track.topic)
    setDifficulty(track.difficulty)
    setNumQuestions(track.count || 5)
    setTimerMinutes(track.timer || '0')
    toast.success(`Loaded "${track.title}"!`)
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0]
    if (!file) return
    if (file.type !== 'application/pdf') {
      return toast.error('Only PDF resumes are supported')
    }
    if (file.size > 5 * 1024 * 1024) {
      return toast.error('File size must be under 5 MB')
    }

    const form = new FormData()
    form.append('resume', file)

    const loadingToast = toast.loading('Parsing resume...')
    try {
      const { data } = await api.post('/interviews/resume', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      })
      const finalFileName = data.fileName || file.name
      setResumeFileName(finalFileName)
      if (!user) {
        setGuestResumeContext(data.resumeContext || null)
      } else if (typeof setUser === 'function') {
        setUser((prev) => (prev ? { ...prev, resumeFileName: finalFileName, hasResume: true } : prev))
      }
      toast.success('Resume attached for tailoring', { id: loadingToast })
    } catch (err) {
      toast.error(apiError(err, 'Failed to parse resume'), { id: loadingToast })
    } finally {
      if (e.target) e.target.value = ''
    }
  }

  async function handleRemoveResume() {
    if (!user) {
      setResumeFileName('')
      setGuestResumeContext(null)
      return toast.success('Resume removed')
    }
    try {
      await api.delete('/interviews/resume/active')
      setResumeFileName('')
      if (typeof setUser === 'function') {
        setUser((prev) => (prev ? { ...prev, resumeFileName: '', hasResume: false } : prev))
      }
      toast.success('Resume removed')
    } catch (err) {
      toast.error(apiError(err, 'Failed to remove resume'))
    }
  }

  async function createSession(e, overrideParams = null) {
    if (e && e.preventDefault) e.preventDefault()

    const targetRole = (overrideParams?.role || role).trim()
    const rawTopic = overrideParams?.topic || topic
    const finalTopic = rawTopic === 'Custom Topic' ? (overrideParams?.customTopic || customTopic).trim() : rawTopic
    const targetDiff = overrideParams?.difficulty || difficulty
    const targetCount = Number(overrideParams?.count || overrideParams?.numQuestions || numQuestions) || 5
    const targetTimer = Number(overrideParams?.timer || overrideParams?.timerMinutes || timerMinutes) || 0

    if (!targetRole) return toast.error('Target role is required')
    if (!finalTopic) return toast.error('Please specify a topic')

    setBusy(true)
    cancelRef.current = false

    try {
      const { data } = await api.post('/interviews', {
        role: targetRole,
        category: finalTopic,
        experience: targetDiff,
        difficulty: DIFFICULTY_MAP[targetDiff] || 'medium',
        count: targetCount,
        timerMinutes: targetTimer,
        mode: 'questions',
        ...(!user && guestResumeContext ? { resumeContext: guestResumeContext } : {}),
      })

      if (cancelRef.current) return

      const session = data.interview || data
      if (data.guestToken) {
        sessionStorage.setItem(`guest_token_${session._id}`, data.guestToken)
      }
      toast.success('Interview session ready!')
      navigate(`/interview/${session._id}`)
    } catch (err) {
      if (!cancelRef.current) {
        setBusy(false)
        toast.error(apiError(err, 'Could not start session'))
      }
    }
  }

  return (
    <main className="max-w-4xl mx-auto px-4 sm:px-6 py-6 flex-1 flex flex-col w-full">
      <div className="mb-4">
        <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
          Practice Studio
        </h1>
        <p className="text-xs text-slate-500 mt-0.5">
          Configure your target role, focus topic, and interview parameters.
        </p>
      </div>

      <PracticeForm
        role={role}
        setRole={setRole}
        topic={topic}
        setTopic={setTopic}
        customTopic={customTopic}
        setCustomTopic={setCustomTopic}
        numQuestions={numQuestions}
        setNumQuestions={setNumQuestions}
        difficulty={difficulty}
        setDifficulty={setDifficulty}
        timerMinutes={timerMinutes}
        setTimerMinutes={setTimerMinutes}
        resumeFileName={resumeFileName}
        handleFileUpload={handleFileUpload}
        handleRemoveResume={handleRemoveResume}
        createSession={createSession}
        busy={busy}
        isGuest={!user}
        onCancel={() => {
          cancelRef.current = true
          setBusy(false)
          toast('Generation cancelled')
        }}
      />
    </main>
  )
}

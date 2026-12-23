import { useEffect, useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import toast from 'react-hot-toast'
import { apiError } from '../lib/api'
import { getInterview, probeFollowUp, submitInterview } from '../services/interviewService'
import { listBookmarks, toggleBookmark } from '../services/bookmarkService'
import { normalizePrompt } from '../lib/text'
import { useAuth } from '../context/AuthContext'
import InterviewHeader from '../components/interview/InterviewHeader'
import AnswerEditor from '../components/interview/AnswerEditor'

const MAX_ANSWER_CHARS = 3000
const MAX_NOTE_CHARS = 1000

export default function Interview() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()

  const [interview, setInterview] = useState(null)
  const [answers, setAnswers] = useState([])
  const [notes, setNotes] = useState([])
  const [current, setCurrent] = useState(0)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [bookmarkedMap, setBookmarkedMap] = useState({})
  const [probing, setProbing] = useState(false)
  const [followUpMap, setFollowUpMap] = useState({})
  const [tabSwitches, setTabSwitches] = useState(0)

  // Real Assessment Integrity: Tab Switch Monitoring
  useEffect(() => {
    function handleVisibilityChange() {
      if (document.hidden) {
        setTabSwitches((prev) => prev + 1)
      } else {
        setTabSwitches((count) => {
          if (count > 0) {
            toast(
              `⚠️ Tab switch detected (${count}). In a real assessment or proctored test, switching tabs triggers an anti-cheat flag!`,
              {
                id: 'tab-switch-warning',
                duration: 5000,
                icon: '⚠️',
                style: {
                  background: '#fff1f2',
                  color: '#9f1239',
                  border: '1px solid #fecdd3',
                  fontSize: '12px',
                  fontWeight: 600,
                },
              }
            )
          }
          return count
        })
      }
    }

    document.addEventListener('visibilitychange', handleVisibilityChange)
    return () => document.removeEventListener('visibilitychange', handleVisibilityChange)
  }, [])

  useEffect(() => {
    getInterview(id)
      .then((resData) => {
        const data = resData.interview
        if (data.status === 'completed') {
          navigate(`/results/${data._id}`, { replace: true })
          return
        }
        setInterview(data)
        setAnswers(data.questions.map((q) => q.answer || ''))
        setNotes(data.questions.map((q) => q.notes || ''))
        const existingProbes = {}
        data.questions.forEach((q, idx) => {
          if (q.followUpPrompt) existingProbes[idx] = q.followUpPrompt
        })
        setFollowUpMap(existingProbes)
      })
      .catch((err) => {
        toast.error(apiError(err, 'Could not load the interview'))
        navigate(user ? '/dashboard' : '/practice')
      })
      .finally(() => setLoading(false))

    if (user) {
      listBookmarks()
        .then((resData) => {
          const map = {}
          ;(resData.bookmarks || []).forEach((b) => {
            map[normalizePrompt(b.prompt)] = true
          })
          setBookmarkedMap(map)
        })
        .catch(() => {})
    }
  }, [id, navigate, user])

  const total = interview?.questions?.length ?? 0
  const answeredCount = useMemo(() => answers.filter((a) => a.trim()).length, [answers])
  const isLast = current === total - 1
  const currentAnswer = answers[current] || ''

  const wordCount = useMemo(() => {
    const trimmed = currentAnswer.trim()
    return trimmed ? trimmed.split(/\s+/).length : 0
  }, [currentAnswer])

  function updateAnswer(value) {
    setAnswers((prev) =>
      prev.map((a, i) => {
        if (i !== current) return a
        const next = String((typeof value === 'function' ? value(a) : value) ?? '')
        if (next.length > MAX_ANSWER_CHARS) {
          toast.error(`Answer limit reached (${MAX_ANSWER_CHARS.toLocaleString()} characters max).`, { id: 'answer-limit' })
          return next.slice(0, MAX_ANSWER_CHARS)
        }
        return next
      })
    )
  }

  function updateNote(value) {
    const next = String(value ?? '').slice(0, MAX_NOTE_CHARS)
    setNotes((prev) => prev.map((n, i) => (i === current ? next : n)))
  }

  function clearCurrentAnswer() {
    updateAnswer('')
    toast.success('Answer field cleared')
  }

  async function handleBookmark(prompt) {
    if (!user) {
      return toast('Sign in to bookmark questions.', { id: 'guest-bookmark' })
    }
    const key = normalizePrompt(prompt)
    const currentStatus = Boolean(bookmarkedMap[key])
    setBookmarkedMap((prev) => ({ ...prev, [key]: !currentStatus }))

    try {
      const data = await toggleBookmark({
        prompt,
        role: interview.role,
        category: interview.category || 'General',
        interviewId: interview._id,
      })
      toast.success(data.bookmarked ? 'Question saved to bookmarks' : 'Question removed from bookmarks')
    } catch {
      setBookmarkedMap((prev) => ({ ...prev, [key]: currentStatus }))
      toast.error('Could not update bookmark')
    }
  }

  async function handleProbeFollowUp() {
    const trimmed = currentAnswer.trim()
    if (trimmed.length < 3) {
      return toast.error('Enter a brief answer before asking for a follow-up probe.', { id: 'probe-error' })
    }
    setProbing(true)
    try {
      const data = await probeFollowUp(id, {
        questionIndex: current,
        candidateAnswer: trimmed.slice(0, MAX_ANSWER_CHARS),
      })
      if (data.followUpPrompt) {
        setFollowUpMap((prev) => ({ ...prev, [current]: data.followUpPrompt }))
        toast.success('Interviewer follow-up generated!')
      }
    } catch (err) {
      toast.error(apiError(err, 'Failed to generate follow-up question'), { id: 'probe-error' })
    } finally {
      setProbing(false)
    }
  }

  function handleTimeUp() {
    toast.error('Time is up! Submitting your interview...')
    submit()
  }

  async function submit() {
    if (answeredCount === 0) {
      return toast.error('Please answer at least one question before finishing.', { id: 'submit-interview-error' })
    }
    const overLimit = answers.some((a) => a.length > MAX_ANSWER_CHARS)
    if (overLimit) {
      return toast.error(`Each answer must be at most ${MAX_ANSWER_CHARS.toLocaleString()} characters.`, { id: 'submit-interview-error' })
    }
    setSubmitting(true)
    const payload = answers.map((answer, i) => ({
      answer: answer.slice(0, MAX_ANSWER_CHARS),
      notes: (notes[i] || '').slice(0, MAX_NOTE_CHARS),
    }))

    try {
      await submitInterview(id, payload)
      toast.success('Interview submitted! Generating comprehensive rubric evaluation...')
      navigate(`/results/${id}`)
    } catch (err) {
      toast.error(apiError(err, 'Failed to submit interview'), { id: 'submit-interview-error' })
      setSubmitting(false)
    }
  }

  if (loading) {
    return (
      <div className="flex-1 flex items-center justify-center p-8 text-xs font-mono text-slate-400">
        Loading interview workbench...
      </div>
    )
  }

  if (!interview) return null

  const question = interview.questions[current]
  if (!question) return null

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 flex-1 flex flex-col w-full">
      <InterviewHeader
        interview={interview}
        current={current}
        total={total}
        answeredCount={answeredCount}
        answers={answers}
        onSelectQuestion={setCurrent}
        onTimeUp={handleTimeUp}
        onFinish={submit}
        submitting={submitting}
        tabSwitches={tabSwitches}
      />

      <AnswerEditor
        question={question}
        current={current}
        total={total}
        answer={answers[current] || ''}
        note={notes[current] || ''}
        wordCount={wordCount}
        isBookmarked={Boolean(bookmarkedMap[normalizePrompt(question?.prompt)])}
        onUpdateAnswer={updateAnswer}
        onUpdateNote={updateNote}
        onClearAnswer={clearCurrentAnswer}
        onBookmark={handleBookmark}
        onProbeFollowUp={handleProbeFollowUp}
        probing={probing}
        followUpPrompt={followUpMap[current] || ''}
        onPrevious={() => setCurrent((c) => c - 1)}
        onNext={() => setCurrent((c) => c + 1)}
        onSubmit={submit}
        isLast={isLast}
        submitting={submitting}
      />
    </main>
  )
}

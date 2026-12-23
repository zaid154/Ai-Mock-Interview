import { useState, useEffect, useRef } from 'react'
import { Bookmark, FileText, Edit3, Mic, MicOff, Layers, Target, MessageSquarePlus, ChevronLeft, ChevronRight, CheckCircle2 } from 'lucide-react'
import toast from 'react-hot-toast'
import PromptText from '../PromptText'

const MAX_ANSWER = 3000
const MAX_STAR = 700
const MAX_NOTE = 1000

const STAR_FIELDS = [
  { key: 'situation', label: 'Situation (Context)', rows: 2, placeholder: 'Context and technical bottleneck...' },
  { key: 'task', label: 'Task (Objective)', rows: 2, placeholder: 'Your responsibility or engineering goal...' },
  { key: 'action', label: 'Action (Technical Steps)', rows: 3, placeholder: 'Architecture, caching, indexing, or trade-offs...' },
  { key: 'result', label: 'Result (Outcome)', rows: 2, placeholder: 'Measured impact (latency, reliability, cost)...' },
]

export default function AnswerEditor({
  question, current, total, answer, note, wordCount, isBookmarked,
  onUpdateAnswer, onUpdateNote, onClearAnswer, onBookmark, onProbeFollowUp,
  probing = false, followUpPrompt = '', onPrevious, onNext, onSubmit, isLast, submitting,
}) {
  const [listening, setListening] = useState(false)
  const [tab, setTab] = useState('freeform')
  const [starGuide, setStarGuide] = useState(false)
  const [star, setStar] = useState({ situation: '', task: '', action: '', result: '' })
  const micRef = useRef(null)

  useEffect(() => {
    if (listening && micRef.current) {
      micRef.current.stop()
      setListening(false)
    }
  }, [current])

  function toggleMic() {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition
    if (!SR) return toast.error('Voice dictation is not supported in this browser.')
    if (listening) {
      micRef.current?.stop()
      setListening(false)
      return toast('Voice recording paused')
    }
    try {
      const rec = new SR()
      rec.continuous = true
      rec.interimResults = true
      rec.lang = 'en-US'
      rec.onstart = () => { setListening(true); toast.success('Microphone active! Speak naturally.') }
      rec.onresult = (e) => {
        let text = ''
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) text += e.results[i][0].transcript + ' '
        }
        if (text.trim()) onUpdateAnswer((prev) => (prev ? `${prev.trim()} ${text.trim()}` : text.trim()))
      }
      rec.onerror = (err) => {
        setListening(false)
        if (err.error === 'not-allowed') toast.error('Microphone access denied.')
      }
      rec.onend = () => setListening(false)
      micRef.current = rec
      rec.start()
    } catch {
      setListening(false)
    }
  }

  function applyStar() {
    const parts = STAR_FIELDS.filter((s) => star[s.key].trim()).map(
      (s) => `**${s.label.split(' ')[0]}:** ${star[s.key].trim().slice(0, MAX_STAR)}`
    )
    if (!parts.length) return toast.error('Fill in at least one STAR section.')
    onUpdateAnswer(parts.join('\n\n').slice(0, MAX_ANSWER))
    setTab('freeform')
    toast.success('STAR response inserted!')
  }

  if (!question) return null

  const depth =
    wordCount < 30
      ? { label: 'Add more depth', cls: 'bg-amber-50 text-amber-700 border border-amber-200' }
      : wordCount < 120
      ? { label: 'Good depth', cls: 'bg-blue-50 text-blue-700 border border-blue-200' }
      : { label: 'Thorough response', cls: 'bg-emerald-50 text-emerald-700 border border-emerald-200' }

  const probeText = followUpPrompt || question.followUpPrompt

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start w-full">
      <div className="col-span-1 lg:col-span-5 space-y-3">
        <div className="card p-4 sm:p-5 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-blue-600" />
              <span className="text-xs font-bold text-slate-800 uppercase tracking-wider">Question {current + 1} of {total}</span>
            </div>
            <button
              type="button"
              onClick={() => onBookmark(question.prompt)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-[11px] font-medium transition cursor-pointer ${isBookmarked ? 'bg-blue-50 border-blue-300 text-blue-700 font-semibold' : 'border-slate-200 text-slate-600 hover:bg-slate-50'}`}
            >
              <Bookmark size={12} fill={isBookmarked ? 'currentColor' : 'none'} />
              <span>{isBookmarked ? 'Bookmarked' : 'Save Question'}</span>
            </button>
          </div>

          <div className="text-sm sm:text-[15px] font-semibold text-slate-900 leading-relaxed">
            <PromptText text={question.prompt} />
          </div>

          {probeText && (
            <div className="p-3 rounded-lg bg-blue-50/80 border border-blue-200/80 flex flex-col gap-1">
              <div className="flex items-center gap-1.5 text-blue-700 font-bold text-[11px] uppercase tracking-wider">
                <MessageSquarePlus size={13} />
                <span>Interviewer Follow-Up Probe</span>
              </div>
              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed font-medium m-0">{probeText}</p>
            </div>
          )}
        </div>

        <div className="bg-slate-50 border border-slate-200 rounded-xl p-3.5 text-xs text-slate-600">
          <div className="flex items-center justify-between mb-1">
            <span className="font-semibold text-slate-800 flex items-center gap-1.5">
              <Target size={13} className="text-blue-600" /> Evaluation Focus
            </span>
            <button type="button" onClick={() => setStarGuide((v) => !v)} className="text-[11px] font-medium text-blue-600 hover:underline cursor-pointer">
              {starGuide ? 'Hide STAR tips' : 'STAR framework'}
            </button>
          </div>
          <p className="text-[11px] text-slate-500 m-0 leading-relaxed">
            Focus on real trade-offs, constraints, and measurable impact rather than textbook definitions.
          </p>
          {starGuide && (
            <div className="mt-2 pt-2 border-t border-slate-200 space-y-1 text-[11px] text-slate-600">
              {STAR_FIELDS.map((s) => (
                <p key={s.key}><strong className="text-slate-800">{s.label.split(' ')[0]}:</strong> {s.placeholder}</p>
              ))}
            </div>
          )}
        </div>

        <div className="card p-3.5">
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <label htmlFor="workbench-note" className="text-[11px] font-semibold text-slate-700 flex items-center gap-1.5">
              <Edit3 size={12} className="text-slate-400" /> Private Scratchpad
            </label>
            <span className="text-[10px] font-mono text-slate-400">{note.length}/{MAX_NOTE}</span>
          </div>
          <textarea
            id="workbench-note"
            rows={2}
            maxLength={MAX_NOTE}
            value={note}
            onChange={(e) => onUpdateNote(e.target.value)}
            placeholder="Jot down quick reminders, trade-offs, or edge cases..."
            className="w-full px-3 py-2 rounded-lg border border-slate-200 text-xs bg-slate-50 focus:bg-white focus:border-blue-500 outline-none resize-none"
          />
        </div>
      </div>

      <div className="col-span-1 lg:col-span-7 card p-4 sm:p-5 flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5 pb-3 border-b border-slate-100">
          <div className="inline-flex bg-slate-100 p-0.5 rounded-lg border border-slate-200 self-start">
            {[
              { id: 'freeform', label: 'Standard Answer' },
              { id: 'star', label: 'STAR Builder' },
            ].map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => setTab(t.id)}
                className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${tab === t.id ? 'bg-white text-blue-600 font-bold' : 'text-slate-600 hover:text-slate-900'}`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            {onProbeFollowUp && (
              <button
                type="button"
                disabled={probing || !answer.trim()}
                onClick={onProbeFollowUp}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-40"
              >
                <MessageSquarePlus size={13} className="text-blue-600" />
                <span>{probing ? 'Probing...' : 'Ask Follow-Up'}</span>
              </button>
            )}
            <button
              type="button"
              onClick={toggleMic}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${listening ? 'bg-rose-50 text-rose-700 border border-rose-300' : 'bg-slate-100 hover:bg-slate-200/80 text-slate-700 border border-slate-200'}`}
            >
              {listening ? <MicOff size={13} /> : <Mic size={13} className="text-blue-600" />}
              <span>{listening ? 'Stop Mic' : 'Voice Dictate'}</span>
            </button>
          </div>
        </div>

        {listening && (
          <div className="p-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-rose-500 shrink-0" />
            <span>Microphone active — speak clearly.</span>
          </div>
        )}

        {tab === 'star' ? (
          <div className="space-y-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <span className="text-xs font-bold text-slate-900 flex items-center gap-1.5">
              <Layers size={13} className="text-blue-600" /> STAR Response Builder
            </span>
            {STAR_FIELDS.map((sec) => (
              <div key={sec.key}>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-semibold text-slate-700">{sec.label}</label>
                  <span className="text-[10px] font-mono text-slate-400">{star[sec.key].length}/{MAX_STAR}</span>
                </div>
                <textarea
                  rows={sec.rows}
                  maxLength={MAX_STAR}
                  value={star[sec.key]}
                  onChange={(e) => setStar({ ...star, [sec.key]: e.target.value.slice(0, MAX_STAR) })}
                  placeholder={sec.placeholder}
                  className="w-full p-2.5 rounded-lg border border-slate-300 text-xs focus:ring-1 focus:ring-blue-500 outline-none bg-white"
                />
              </div>
            ))}
            <div className="flex justify-end gap-2 pt-1">
              <button type="button" onClick={() => setTab('freeform')} className="px-3 py-1 rounded-md border border-slate-200 text-xs text-slate-600 hover:bg-slate-100 cursor-pointer">Cancel</button>
              <button type="button" onClick={applyStar} className="px-3.5 py-1 rounded-md bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs cursor-pointer">Insert into Response</button>
            </div>
          </div>
        ) : (
          <div className="space-y-2">
            <textarea
              value={answer}
              maxLength={MAX_ANSWER}
              onChange={(e) => onUpdateAnswer(e.target.value)}
              placeholder="Type or voice-dictate your answer... Cover trade-offs, patterns, and edge cases."
              rows={9}
              className="w-full p-3.5 rounded-xl border border-slate-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-500 outline-none text-xs sm:text-sm leading-relaxed text-slate-800 bg-slate-50 focus:bg-white resize-y"
            />
            <div className="flex items-center justify-between text-xs text-slate-500 pt-0.5 flex-wrap gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-mono flex items-center gap-1 font-semibold text-slate-700 text-[11px]">
                  <FileText size={12} className="text-slate-400" /> {wordCount} {wordCount === 1 ? 'word' : 'words'}
                </span>
                <span className={`font-mono text-[11px] ${answer.length >= MAX_ANSWER ? 'text-rose-600 font-semibold' : answer.length >= MAX_ANSWER * 0.9 ? 'text-amber-600 font-semibold' : 'text-slate-400'}`}>
                  {answer.length.toLocaleString()} / {MAX_ANSWER.toLocaleString()} chars
                </span>
                {wordCount > 0 && <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${depth.cls}`}>{depth.label}</span>}
              </div>
              {answer.trim() && <button type="button" onClick={onClearAnswer} className="text-[11px] text-slate-400 hover:text-rose-600 cursor-pointer">Clear</button>}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between gap-3 pt-2.5 border-t border-slate-100">
          <button type="button" onClick={onPrevious} disabled={current === 0} className="inline-flex items-center gap-1 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-40">
            <ChevronLeft size={14} /><span>Previous</span>
          </button>
          {isLast ? (
            <button type="button" onClick={onSubmit} disabled={submitting} className="inline-flex items-center gap-1.5 px-5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs cursor-pointer disabled:opacity-50">
              {submitting ? 'Submitting...' : <><span>Finish &amp; Score</span><CheckCircle2 size={14} /></>}
            </button>
          ) : (
            <button type="button" onClick={onNext} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs cursor-pointer">
              <span>Next Question</span><ChevronRight size={14} />
            </button>
          )}
        </div>
      </div>
    </div>
  )
}

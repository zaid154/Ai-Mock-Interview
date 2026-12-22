import { useState, useRef, useEffect } from 'react'
import { Briefcase, Upload, FileCheck, X, ArrowRight, ChevronDown, ChevronUp, Loader2 } from 'lucide-react'

const ROLES = [
  { short: 'Frontend', full: 'Frontend Engineer', topic: 'React & Modern Web Architecture' },
  { short: 'Backend', full: 'Backend Developer', topic: 'Node.js, Express & Microservices' },
  { short: 'Fullstack', full: 'Fullstack Developer', topic: 'MERN Architecture & Performance' },
  { short: 'System Design', full: 'System Design Architect', topic: 'System Design, Scalability & Caching' },
  { short: 'DevOps', full: 'DevOps & Cloud Engineer', topic: 'Cloud Infrastructure, CI/CD & DevOps' },
  { short: 'Data Analyst', full: 'Data Analyst', topic: 'SQL, Data Analysis & Business Intelligence' },
]

const TOPICS = [
  'React & Modern Web Architecture',
  'Node.js, Express & Microservices',
  'MERN Architecture & Performance',
  'System Design, Scalability & Caching',
  'SQL, Data Analysis & Business Intelligence',
  'Cloud Infrastructure, CI/CD & DevOps',
  'Product Strategy, Metrics & Trade-offs',
  'Behavioral Leadership & Conflict Resolution',
  'Data Structures & Algorithms',
  'Custom Topic',
]

const QUICK_TOPICS = [
  { label: 'React', value: 'React & Modern Web Architecture' },
  { label: 'Node.js', value: 'Node.js, Express & Microservices' },
  { label: 'MERN', value: 'MERN Architecture & Performance' },
  { label: 'System Design', value: 'System Design, Scalability & Caching' },
  { label: 'SQL & Data', value: 'SQL, Data Analysis & Business Intelligence' },
  { label: 'Custom +', value: 'Custom Topic' },
]

const TIMERS = [
  { label: 'Untimed', value: '0' },
  { label: '5m', title: '5 min', value: '5' },
  { label: '10m', title: '10 min', value: '10' },
  { label: '15m', title: '15 min', value: '15' },
  { label: '20m', title: '20 min', value: '20' },
]

const LEVELS = [
  { id: 'Junior', label: 'Junior', sub: '0–2y' },
  { id: 'Intermediate', label: 'Mid-Level', sub: '2–5y' },
  { id: 'Senior', label: 'Senior', sub: '5+y' },
]

const chipCls = (on) =>
  `text-[11px] py-1 px-1.5 rounded-md border text-center transition cursor-pointer font-medium truncate ${
    on ? 'bg-blue-50 border-blue-400 text-blue-700 font-semibold' : 'bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
  }`

const activeBtn = (on) =>
  on ? 'bg-blue-600 border-blue-600 text-white font-bold' : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'

export default function PracticeForm({
  role, setRole,
  topic, setTopic,
  customTopic, setCustomTopic,
  numQuestions, setNumQuestions,
  difficulty, setDifficulty,
  timerMinutes, setTimerMinutes,
  resumeFileName, handleFileUpload, handleRemoveResume,
  createSession, busy, onCancel, isGuest = false,
}) {
  const count = Number(numQuestions) || 5
  const counts = isGuest ? [3, 5] : [3, 5, 7, 10]
  const [open, setOpen] = useState(false)
  const dropRef = useRef(null)

  useEffect(() => {
    if (!open) return undefined
    const close = (e) => { if (dropRef.current && !dropRef.current.contains(e.target)) setOpen(false) }
    document.addEventListener('mousedown', close)
    return () => document.removeEventListener('mousedown', close)
  }, [open])

  return (
    <div className="relative card overflow-hidden">
      {busy && (
        <div className="absolute inset-0 z-30 bg-white/95 flex flex-col items-center justify-center p-6 text-center">
          <Loader2 size={28} className="text-blue-600 animate-spin mb-3" />
          <h3 className="text-sm font-semibold text-slate-900 m-0">Preparing your interview</h3>
          <p className="text-xs text-slate-500 mt-1 max-w-sm m-0">
            Creating {count} questions for <span className="font-medium text-slate-700">{role || 'Fullstack Developer'}</span>
          </p>
          {onCancel && (
            <button type="button" onClick={onCancel} className="text-xs text-slate-500 hover:text-slate-800 font-medium mt-4 px-3 py-1 rounded-md border border-slate-200 hover:bg-slate-50 cursor-pointer">
              Cancel
            </button>
          )}
        </div>
      )}

      <form onSubmit={createSession}>
        <div className="p-5 sm:p-6 grid grid-cols-1 md:grid-cols-2 gap-5 sm:gap-6 items-start">
          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="practice-role" className="text-xs font-semibold text-slate-700">Target Role</label>
                <span className="text-[11px] text-blue-600 font-medium">Type custom or pick below</span>
              </div>
              <div className="relative">
                <Briefcase size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  id="practice-role"
                  type="text"
                  placeholder="Type any role (e.g. iOS Developer, ML Engineer, SRE)..."
                  value={role}
                  onChange={(e) => setRole(e.target.value)}
                  required
                  className="w-full pl-8 pr-8 py-2 rounded-lg border border-slate-300 text-xs font-medium text-slate-800 placeholder-slate-400 focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                />
                {role && (
                  <button type="button" onClick={() => setRole('')} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-0.5 cursor-pointer" title="Clear to type custom role">
                    <X size={13} />
                  </button>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5 mt-2">
                {ROLES.map((r) => {
                  const on = role.toLowerCase().includes(r.short.toLowerCase()) || role.toLowerCase().includes(r.full.toLowerCase())
                  return (
                    <button
                      key={r.short}
                      type="button"
                      onClick={() => { setRole(r.full); if (topic !== 'Custom Topic') setTopic(r.topic) }}
                      className={chipCls(on)}
                      title={r.full}
                    >
                      {r.short}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5">Experience Level</label>
              <div className="grid grid-cols-3 gap-1.5" role="radiogroup" aria-label="Seniority level">
                {LEVELS.map((lvl) => {
                  const on = difficulty === lvl.id
                  return (
                    <button key={lvl.id} type="button" role="radio" aria-checked={on} onClick={() => setDifficulty(lvl.id)} className={`py-1.5 px-2 rounded-lg border text-center transition cursor-pointer ${activeBtn(on)}`}>
                      <span className="block text-xs font-semibold leading-tight">{lvl.label}</span>
                      <span className={`block text-[10px] ${on ? 'text-blue-100' : 'text-slate-400'}`}>{lvl.sub}</span>
                    </button>
                  )
                })}
              </div>
            </div>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-semibold text-slate-700">Topic &amp; Focus Area</label>
                <span className="text-[11px] text-blue-600 font-medium">Select or choose Custom</span>
              </div>

              <div className="relative" ref={dropRef}>
                <button
                  type="button"
                  onClick={() => setOpen((p) => !p)}
                  className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl border text-xs font-medium transition cursor-pointer text-left bg-white ${open ? 'border-blue-500 ring-2 ring-blue-500/20 text-slate-900' : 'border-slate-300 text-slate-800 hover:border-slate-400'}`}
                >
                  <span className="truncate pr-2">{topic}</span>
                  {open ? <ChevronUp size={15} className="text-slate-500 shrink-0" /> : <ChevronDown size={15} className="text-slate-400 shrink-0" />}
                </button>
                {open && (
                  <div className="absolute left-0 right-0 top-full mt-1 z-50 card shadow-md overflow-hidden max-h-56 overflow-y-auto">
                    {TOPICS.map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => { setTopic(t); setOpen(false) }}
                        className={`w-full px-4 py-2 text-xs text-left cursor-pointer truncate ${topic === t ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-700 hover:bg-slate-50'}`}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              <div className="grid grid-cols-3 gap-1.5 mt-2">
                {QUICK_TOPICS.map((pt) => (
                  <button key={pt.value} type="button" onClick={() => { setTopic(pt.value); setOpen(false) }} className={chipCls(topic === pt.value)} title={pt.value}>
                    {pt.label}
                  </button>
                ))}
              </div>

              {topic === 'Custom Topic' && (
                <input
                  type="text"
                  placeholder="Type custom focus topic (e.g. Next.js, Redis, Kafka)"
                  value={customTopic}
                  onChange={(e) => setCustomTopic(e.target.value)}
                  required
                  autoFocus
                  className="mt-2 w-full px-3 py-1.5 rounded-lg border border-slate-300 text-xs focus:ring-2 focus:ring-blue-500 outline-none bg-white"
                />
              )}
            </div>

            <div className="grid grid-cols-12 gap-2.5 pt-0.5">
              <div className="col-span-4">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">Questions</label>
                  <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">{count} Qs</span>
                </div>
                <div className={`grid ${isGuest ? 'grid-cols-2' : 'grid-cols-4'} gap-1`} role="radiogroup">
                  {counts.map((n) => (
                    <button key={n} type="button" role="radio" aria-checked={count === n} onClick={() => setNumQuestions(n)} className={`py-1.5 rounded-md border text-center text-xs transition cursor-pointer font-semibold ${activeBtn(count === n)}`}>
                      {n}
                    </button>
                  ))}
                </div>
              </div>

              <div className="col-span-8">
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">Session Timer</label>
                  <span className="text-[10px] text-slate-400 font-mono hidden sm:inline">{timerMinutes === '0' ? 'Untimed' : `${timerMinutes} min total`}</span>
                </div>
                <div className="flex gap-1" role="radiogroup">
                  {TIMERS.map((t) => {
                    const untimed = t.value === '0'
                    return (
                      <button
                        key={t.value}
                        type="button"
                        role="radio"
                        aria-checked={String(timerMinutes) === t.value}
                        title={t.title || t.label}
                        onClick={() => setTimerMinutes(t.value)}
                        className={`py-1.5 rounded-md border text-center text-xs transition cursor-pointer font-medium whitespace-nowrap ${untimed ? 'px-2.5 shrink-0' : 'flex-1'} ${activeBtn(String(timerMinutes) === t.value)}`}
                      >
                        {t.label}
                      </button>
                    )
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>

        <div className="px-5 sm:px-6 py-3.5 bg-slate-50 border-t border-slate-200 rounded-b-xl flex flex-col sm:flex-row items-center justify-between gap-3">
          <div className="w-full sm:w-auto flex flex-wrap items-center gap-3">
            {resumeFileName ? (
              <div className="inline-flex items-center gap-2 text-xs bg-emerald-50 text-emerald-800 px-3 py-1.5 rounded-lg border border-emerald-200">
                <FileCheck size={14} className="text-emerald-600 shrink-0" />
                <span className="font-medium truncate max-w-[200px]">{resumeFileName}</span>
                <button type="button" onClick={handleRemoveResume} className="text-slate-400 hover:text-rose-600 cursor-pointer ml-1" title="Remove resume">
                  <X size={13} />
                </button>
              </div>
            ) : (
              <label className="inline-flex items-center gap-1.5 text-xs text-slate-600 hover:text-slate-900 cursor-pointer bg-white hover:bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 transition">
                <input type="file" accept=".pdf" onChange={handleFileUpload} className="hidden" />
                <Upload size={13} className="text-slate-400" />
                <span>Attach Resume (Optional PDF)</span>
              </label>
            )}
            {isGuest && <span className="text-xs text-slate-500">Guest mode (up to 5 Qs) &mdash; sign in to save history.</span>}
          </div>

          <button type="submit" disabled={busy} className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm px-6 py-2.5 rounded-lg transition cursor-pointer disabled:opacity-50">
            {busy ? <><Loader2 size={14} className="animate-spin" /><span>Preparing Session...</span></> : <><span>Start Interview</span><ArrowRight size={14} /></>}
          </button>
        </div>
      </form>
    </div>
  )
}

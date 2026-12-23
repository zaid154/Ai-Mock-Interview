import { Link } from 'react-router-dom'
import { ChevronLeft, FileCheck, CheckCircle2 } from 'lucide-react'
import Timer from '../Timer'

export default function InterviewHeader({
  interview, current, total, answeredCount, answers,
  onSelectQuestion, onTimeUp, onFinish, submitting, tabSwitches = 0,
}) {
  const role = interview.role && interview.role !== 'Resume-based Interview' ? interview.role : 'Fullstack Developer'

  return (
    <header className="card px-3 py-2 sm:px-4 mb-4">
      <div className="flex flex-wrap lg:flex-nowrap items-center justify-between gap-2.5">
        {/* Left: Exit, role, and compact status badges */}
        <div className="flex items-center gap-2 min-w-0 flex-wrap sm:flex-nowrap">
          <Link to="/practice" className="inline-flex items-center gap-0.5 text-slate-400 hover:text-slate-700 text-xs font-medium shrink-0 transition">
            <ChevronLeft size={14} />
            <span className="hidden sm:inline">Exit</span>
          </Link>
          <div className="h-3.5 w-px bg-slate-200 hidden sm:block shrink-0" />

          <h1 className="text-xs sm:text-sm font-bold text-slate-900 truncate max-w-[170px] sm:max-w-[210px]">
            {role}
          </h1>

          {interview.category && interview.category !== 'General' && (
            <span
              title={interview.category}
              className="hidden xl:inline-block text-[11px] font-medium text-slate-600 bg-slate-100 border border-slate-200 px-2 py-0.5 rounded-md truncate max-w-[180px]"
            >
              {interview.category}
            </span>
          )}

          <span className="text-[10px] font-semibold uppercase tracking-wider text-blue-700 bg-blue-50 border border-blue-200 px-1.5 py-0.5 rounded shrink-0">
            {interview.difficulty || 'Medium'}
          </span>

          {interview.usesResume && (
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap">
              <FileCheck size={11} className="text-emerald-600" />
              <span className="hidden sm:inline">Resume</span>
            </span>
          )}

          {tabSwitches > 0 && (
            <span className="inline-flex items-center text-[10px] font-semibold text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.5 rounded shrink-0 whitespace-nowrap">
              Tabs: {tabSwitches}
            </span>
          )}
        </div>

        {/* Right: Question switcher, timer, and Finish button */}
        <div className="flex items-center gap-2.5 ml-auto shrink-0">
          <div className="flex items-center gap-1">
            {interview.questions.map((_, i) => {
              const active = i === current
              const answered = Boolean(answers[i]?.trim())
              const cls = active
                ? 'bg-blue-600 text-white font-bold'
                : answered
                ? 'bg-emerald-50 text-emerald-700 border border-emerald-300 font-semibold hover:bg-emerald-100'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
              return (
                <button
                  key={i}
                  type="button"
                  onClick={() => onSelectQuestion(i)}
                  className={`w-7 h-7 rounded-lg text-xs transition flex items-center justify-center cursor-pointer ${cls}`}
                >
                  {i + 1}
                </button>
              )
            })}
            <span className="text-[11px] font-mono text-slate-400 ml-1 whitespace-nowrap">
              {answeredCount}/{total}
            </span>
          </div>

          {interview.timerMinutes > 0 ? (
            <Timer minutes={interview.timerMinutes} onTimeUp={onTimeUp} />
          ) : (
            <span className="text-[11px] font-medium text-slate-400 bg-slate-50 px-2 py-1 rounded-md border border-slate-200 hidden sm:inline whitespace-nowrap">
              Untimed
            </span>
          )}

          {onFinish && (
            <button
              type="button"
              onClick={onFinish}
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
            >
              <CheckCircle2 size={13} />
              <span>{submitting ? 'Submitting...' : 'Finish Round'}</span>
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

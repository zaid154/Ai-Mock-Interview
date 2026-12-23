import { useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, Code2, CheckCircle2, Database, Network, Compass, BarChart3, FileText, Mic, Layers } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

const TRACKS = [
  {
    id: 'frontend',
    name: 'Frontend',
    icon: Code2,
    role: 'Frontend Developer',
    topic: 'React & Modern Web Architecture',
    title: 'Component Rendering & State Architecture',
    question:
      'How does React reconciliation work under the hood, and when can useMemo or useCallback actually hurt performance instead of helping?',
    topics: ['Virtual DOM Reconciliation', 'Key Prop Mechanics', 'Memoization Trade-offs', 'State Colocation'],
  },
  {
    id: 'backend',
    name: 'Backend & APIs',
    icon: Database,
    role: 'Backend Developer',
    topic: 'Node.js, Express & Microservices',
    title: 'Authentication & Connection Management',
    question:
      'How do you design a secure JWT auth flow with access and refresh tokens, and protect against XSS and CSRF?',
    topics: ['HttpOnly Cookies', 'Refresh Token Rotation', 'Connection Pooling', 'CSRF Mitigation'],
  },
  {
    id: 'fullstack',
    name: 'MERN Fullstack',
    icon: Layers,
    role: 'Fullstack Developer',
    topic: 'MERN Architecture & Performance',
    title: 'End-to-End Latency & Query Optimization',
    question:
      'Walk through how you would diagnose and fix a slow dashboard endpoint taking over 3 seconds to return aggregated user data.',
    topics: ['Database Indexing', 'Aggregation Pipelines', 'Waterfall Analysis', 'Optimistic UI'],
  },
  {
    id: 'systems',
    name: 'System Design',
    icon: Network,
    role: 'System Design Architect',
    topic: 'Distributed Systems & Scalability',
    title: 'High-Availability URL Shortener',
    question:
      'How would you design a scalable URL shortener? Walk through API design, database choice, Base62 hashing, and cache invalidation.',
    topics: ['Base62 Hashing', 'Redis Cache-Aside', 'Read-Heavy Sharding', 'Rate Limiting'],
  },
  {
    id: 'product',
    name: 'Product',
    icon: Compass,
    role: 'Product Engineer',
    topic: 'Product Strategy, Metrics & Trade-offs',
    title: 'Feature Trade-offs & User Metrics',
    question:
      'You are launching a new collaborative feature with tight latency constraints. Which metrics do you instrument first and what trade-offs do you make?',
    topics: ['Activation & Retention', 'API Latency Budget', 'Rollout Flags', 'Error Budgets'],
  },
  {
    id: 'data',
    name: 'Data',
    icon: BarChart3,
    role: 'Data Analyst',
    topic: 'SQL, Data Analysis & Business Intelligence',
    title: 'Retention Cohorts & Query Tuning',
    question:
      'How would you write a SQL query to measure 30-day cohort retention and debug why an aggregation query slowed down 10x?',
    topics: ['Window Functions', 'Cohort Analysis', 'Composite Indexes', 'Query Plans'],
  },
]

const HIGHLIGHTS = [
  { icon: FileText, title: 'Resume Tailoring', desc: 'Upload a PDF resume to generate questions matched to your stack.' },
  { icon: Mic, title: 'Voice or Text Input', desc: 'Answer via live speech-to-text dictation or the structured editor.' },
  { icon: Layers, title: '4-Pillar Rubric', desc: 'Get scored on accuracy, depth, structure, and communication.' },
]

export default function Landing() {
  const { user, loading, allowGuestInterviews } = useAuth()
  const [activeId, setActiveId] = useState(TRACKS[0].id)
  const track = TRACKS.find((t) => t.id === activeId) || TRACKS[0]
  const canPractice = Boolean(user || allowGuestInterviews)
  const primaryTo = user ? '/dashboard' : allowGuestInterviews ? '/practice' : '/register'
  const primaryLabel = user ? 'Go to Dashboard' : loading ? 'Start Practicing' : allowGuestInterviews ? 'Start Practicing Free' : 'Create Free Account'

  return (
    <div className="flex-1 flex flex-col bg-slate-50">
      <section className="pt-14 pb-16 sm:pt-20 sm:pb-20 bg-white border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center">
          <span className="inline-block px-3 py-1 rounded-full bg-slate-100 border border-slate-200 text-slate-700 text-xs font-medium mb-5">
            Technical Interview Practice
          </span>

          <h1 className="text-3xl sm:text-5xl font-extrabold text-slate-900 leading-[1.14] mb-4">
            Master Your Technical Interviews. <br className="hidden sm:inline" />
            <span className="text-blue-600">With Real-Time AI Feedback.</span>
          </h1>

          <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed mb-8">
            Practice coding scenarios, system design, and STAR behavioral rounds using voice dictation or text, and get structured rubric evaluations.
          </p>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-12">
            <Link
              to={primaryTo}
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm px-5 py-2.5 rounded-lg transition"
            >
              <span>{primaryLabel}</span>
              <ArrowRight size={15} />
            </Link>
            <a
              href="#tracks"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-2 bg-white hover:bg-slate-50 text-slate-700 border border-slate-300 font-medium text-xs sm:text-sm px-5 py-2.5 rounded-lg transition"
            >
              <Code2 size={15} className="text-slate-500" />
              <span>Explore Role Tracks</span>
            </a>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-left">
            {HIGHLIGHTS.map(({ icon: Icon, title, desc }) => (
              <div key={title} className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                <Icon size={16} className="text-blue-600 mb-2" />
                <h2 className="text-xs font-bold text-slate-900 mb-1">{title}</h2>
                <p className="text-xs text-slate-600 leading-relaxed m-0">{desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section id="tracks" className="py-14 sm:py-18 bg-slate-50 border-b border-slate-200">
        <div className="max-w-4xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-xl mx-auto mb-8">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mb-2">
              Practice Questions by Role
            </h2>
            <p className="text-xs sm:text-sm text-slate-500">
              Select a track to preview a sample question and key evaluation criteria.
            </p>
          </div>

          <div className="flex flex-wrap items-center justify-center gap-2 mb-6" role="tablist">
            {TRACKS.map((t) => {
              const Icon = t.icon
              const selected = t.id === activeId
              return (
                <button
                  key={t.id}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  onClick={() => setActiveId(t.id)}
                  className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition cursor-pointer border ${
                    selected
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon size={14} className={selected ? 'text-white' : 'text-slate-500'} />
                  <span>{t.name}</span>
                </button>
              )
            })}
          </div>

          <div className="card p-6 sm:p-7">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-100">
              <div>
                <div className="flex flex-wrap items-center gap-2 mb-1.5">
                  <span className="text-xs font-semibold px-2.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                    {track.role}
                  </span>
                  <span className="text-xs text-slate-500">{track.topic}</span>
                </div>
                <h3 className="text-base sm:text-lg font-bold text-slate-900">{track.title}</h3>
              </div>

              <Link
                to={canPractice ? `/practice?track=${encodeURIComponent(track.role)}` : '/register'}
                className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold px-4 py-2.5 rounded-lg transition shrink-0"
              >
                <span>Practice This Track</span>
                <ArrowRight size={13} />
              </Link>
            </div>

            <div className="my-5 p-4 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500 block mb-1.5">
                Sample Question
              </span>
              <p className="text-sm sm:text-base font-medium text-slate-900 leading-relaxed m-0">
                &ldquo;{track.question}&rdquo;
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              {track.topics.map((item) => (
                <span
                  key={item}
                  className="inline-flex items-center text-xs font-medium text-slate-700 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-md"
                >
                  <CheckCircle2 size={13} className="text-emerald-600 mr-1.5 shrink-0" />
                  {item}
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="py-14 sm:py-16 bg-slate-900 text-white text-center">
        <div className="max-w-xl mx-auto px-4 sm:px-6">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-white mb-3">
            Ready to sharpen your interview skills?
          </h2>
          <p className="text-xs sm:text-sm text-slate-300 mb-7 leading-relaxed">
            Pick a role or attach your resume to start a timed or untimed mock round.
          </p>
          <Link
            to={primaryTo}
            className="inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold text-xs sm:text-sm px-6 py-3 rounded-lg transition"
          >
            <span>{user ? 'Return to Dashboard' : 'Start Practicing Now'}</span>
            <ArrowRight size={15} />
          </Link>
        </div>
      </section>
    </div>
  )
}

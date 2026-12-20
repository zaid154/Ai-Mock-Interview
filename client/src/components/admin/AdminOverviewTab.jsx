import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Users, ClipboardCheck, TrendingUp, BookOpen } from 'lucide-react'
import api, { apiError } from '../../lib/api'

function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default function AdminOverviewTab({ onNavigateTab, refreshKey = 0 }) {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  async function loadOverview() {
    setLoading(true)
    try {
      const res = await api.get('/admin/overview')
      setData(res.data)
    } catch (err) {
      toast.error(apiError(err, 'Could not load admin overview'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadOverview()
  }, [refreshKey])

  if (loading && !data) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-400 font-mono">
        Loading platform overview...
      </div>
    )
  }

  const stats = data?.stats || {}
  const recentUsers = data?.recentUsers || []
  const recentInterviews = data?.recentInterviews || []

  const cards = [
    {
      label: 'Total Users',
      value: stats.totalUsers || 0,
      note: stats.blockedUsers
        ? `${stats.verifiedUsers || 0} verified • ${stats.blockedUsers} blocked`
        : `${stats.verifiedUsers || 0} verified • ${stats.adminCount || 0} admins`,
      icon: Users,
      iconClass: 'bg-blue-50 text-blue-600 border-blue-100',
    },
    {
      label: 'Completed Sessions',
      value: stats.completedInterviews || 0,
      note: `Out of ${stats.totalInterviews || 0} total sessions`,
      icon: ClipboardCheck,
      iconClass: 'bg-emerald-50 text-emerald-600 border-emerald-100',
    },
    {
      label: 'Average Score',
      value: `${stats.avgScore || 0}%`,
      note: 'Across all completed interviews',
      icon: TrendingUp,
      iconClass: 'bg-indigo-50 text-indigo-600 border-indigo-100',
    },
    {
      label: 'Question Bank',
      value: stats.questionBankCount || 0,
      note: 'Offline fallback questions',
      icon: BookOpen,
      iconClass: 'bg-amber-50 text-amber-600 border-amber-100',
    },
  ]

  return (
    <div className="flex flex-col gap-5">
      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div
              key={card.label}
              className="bg-white rounded-xl border border-slate-200 p-4 sm:p-5 shadow-2xs flex flex-col justify-between"
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-xs font-medium text-slate-500">{card.label}</span>
                <div className={`w-8 h-8 rounded-lg border flex items-center justify-center ${card.iconClass}`}>
                  <Icon size={16} />
                </div>
              </div>
              <div className="text-2xl font-bold font-mono text-slate-900 mb-1">{card.value}</div>
              <div className="text-[11px] text-slate-500">{card.note}</div>
            </div>
          )
        })}
      </div>

      {/* Recent Activity Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Recent Users */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900 m-0">Recent Users</h2>
            <button
              type="button"
              onClick={() => onNavigateTab('users')}
              className="text-xs font-semibold text-blue-600 hover:underline cursor-pointer"
            >
              Manage all &rarr;
            </button>
          </div>

          {recentUsers.length === 0 ? (
            <p className="text-xs text-slate-500 m-0">No users registered yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentUsers.map((u) => (
                <div key={u._id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">{u.name}</div>
                    <div className="text-[11px] text-slate-500 truncate">{u.email}</div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-[10px] font-semibold px-2 py-0.5 rounded capitalize ${
                        u.role === 'admin'
                          ? 'bg-blue-50 text-blue-700 border border-blue-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {u.role}
                    </span>
                    <span className="text-[11px] text-slate-400 hidden sm:inline">
                      {formatDate(u.createdAt)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Recent Sessions */}
        <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
          <div className="flex items-center justify-between mb-4 pb-3 border-b border-slate-100">
            <h2 className="text-sm font-bold text-slate-900 m-0">Recent Sessions</h2>
            <span className="text-[11px] text-slate-400">Latest 5</span>
          </div>

          {recentInterviews.length === 0 ? (
            <p className="text-xs text-slate-500 m-0">No interview sessions yet.</p>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentInterviews.map((session) => (
                <div key={session._id} className="py-2.5 flex items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-slate-900 truncate">
                      {session.role}
                    </div>
                    <div className="text-[11px] text-slate-500 truncate">
                      {session.userName} &bull; {session.questionCount} Qs &bull; {formatDate(session.createdAt)}
                    </div>
                  </div>
                  <div className="shrink-0">
                    {session.status === 'completed' ? (
                      <span className="text-[11px] font-mono font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                        {session.overallScore}%
                      </span>
                    ) : (
                      <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                        In Progress
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  )
}

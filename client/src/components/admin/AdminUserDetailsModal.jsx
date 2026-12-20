import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { X, Shield, Ban, CheckCircle2, Clock, FileText } from 'lucide-react'

function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default function AdminUserDetailsModal({ details, loading, onClose }) {
  useEffect(() => {
    function handleKey(e) {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  }, [onClose])

  const user = details?.user
  const stats = details?.stats || {}
  const recentInterviews = details?.recentInterviews || []

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-xs"
      onMouseDown={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-[85vh] bg-white rounded-2xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden"
        onMouseDown={(e) => e.stopPropagation()}
        role="dialog"
        aria-modal="true"
        aria-label="User details"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-100 flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h3 className="text-base font-bold text-slate-900 m-0 truncate">
                {user?.name || 'User Details'}
              </h3>
              {user && (
                <span
                  className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded capitalize ${
                    user.role === 'admin'
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'bg-slate-100 text-slate-600'
                  }`}
                >
                  {user.role === 'admin' && <Shield size={10} />}
                  {user.role}
                </span>
              )}
              {user?.isBlocked ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-rose-50 text-rose-700 border border-rose-200">
                  <Ban size={10} /> Blocked
                </span>
              ) : user?.isVerified ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200">
                  <CheckCircle2 size={10} /> Verified
                </span>
              ) : user ? (
                <span className="inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                  <Clock size={10} /> Pending
                </span>
              ) : null}
            </div>
            {user && <p className="text-xs text-slate-500 m-0 mt-0.5 truncate">{user.email}</p>}
          </div>

          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer shrink-0"
            aria-label="Close details"
          >
            <X size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-5 text-xs">
          {loading || !user ? (
            <div className="py-10 text-center text-slate-400 font-mono">Loading user details...</div>
          ) : (
            <>
              {user.isBlocked && (
                <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-800 space-y-0.5">
                  <div className="font-semibold">Account Suspended</div>
                  <div className="text-[11px] text-rose-700">
                    {user.blockedReason || 'No reason recorded.'}
                    {user.blockedAt ? ` • Blocked on ${formatDate(user.blockedAt)}` : ''}
                  </div>
                </div>
              )}

              {/* Quick Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-semibold text-slate-500 uppercase">Sessions</div>
                  <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">
                    {stats.totalInterviews || 0}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-semibold text-slate-500 uppercase">Completed</div>
                  <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">
                    {stats.completedInterviews || 0}
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-semibold text-slate-500 uppercase">Avg Score</div>
                  <div className="text-lg font-bold font-mono text-emerald-700 mt-0.5">
                    {stats.avgScore || 0}%
                  </div>
                </div>
                <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div className="text-[10px] font-semibold text-slate-500 uppercase">Bookmarks</div>
                  <div className="text-lg font-bold font-mono text-slate-900 mt-0.5">
                    {stats.bookmarkCount || 0}
                  </div>
                </div>
              </div>

              {/* Account Meta */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 rounded-lg border border-slate-200 bg-white">
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase block">Joined</span>
                  <span className="text-slate-800 font-medium">{formatDate(user.createdAt)}</span>
                </div>
                <div>
                  <span className="text-[10px] font-semibold text-slate-400 uppercase block">Resume Attached</span>
                  <span className="inline-flex items-center gap-1 text-slate-800 font-medium">
                    <FileText size={12} className="text-slate-400" />
                    {user.resumeFileName || 'None'}
                  </span>
                </div>
                {user.bio && (
                  <div className="sm:col-span-2 pt-2 border-t border-slate-100">
                    <span className="text-[10px] font-semibold text-slate-400 uppercase block mb-0.5">Bio</span>
                    <p className="text-slate-700 m-0 whitespace-pre-wrap leading-relaxed">{user.bio}</p>
                  </div>
                )}
              </div>

              {/* Recent Interviews */}
              <div>
                <h4 className="text-xs font-bold text-slate-900 mb-2">Recent Interviews</h4>
                {recentInterviews.length === 0 ? (
                  <p className="text-slate-500 m-0 p-3 rounded-lg bg-slate-50 border border-slate-200">
                    No interviews started yet.
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-lg divide-y divide-slate-100">
                    {recentInterviews.map((session) => (
                      <div key={session._id} className="px-3.5 py-2.5 flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{session.role}</div>
                          <div className="text-[11px] text-slate-500 truncate capitalize">
                            {session.difficulty} &bull; {session.questionCount} Qs &bull; {formatDate(session.createdAt)}
                          </div>
                        </div>
                        {session.status === 'completed' ? (
                          <span className="font-mono font-semibold text-[11px] px-2 py-0.5 rounded bg-emerald-50 text-emerald-700 border border-emerald-200 shrink-0">
                            {session.overallScore}%
                          </span>
                        ) : (
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-600 shrink-0">
                            In Progress
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>,
    document.body
  )
}

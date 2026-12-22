import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import { Search, MoreVertical, Eye, Shield, ShieldOff, CheckCircle2, XCircle, Ban, LogOut, Trash2 } from 'lucide-react'
import api, { apiError } from '../../lib/api'
import { useAuth } from '../../context/AuthContext'
import { useConfirm } from '../ConfirmDialog'
import UserModal from './UserModal'

const formatDate = (val) =>
  val ? new Date(val).toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' }) : '-'

export default function UsersTab({ refreshKey = 0 }) {
  const { user: currentUser } = useAuth()
  const { confirm, promptText } = useConfirm()

  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [busyId, setBusyId] = useState(null)
  const [openMenu, setOpenMenu] = useState(null)
  const [details, setDetails] = useState({ open: false, loading: false, data: null })

  useEffect(() => {
    const timer = setTimeout(async () => {
      setLoading(true)
      try {
        const res = await api.get('/admin/users', { params: { search: search.trim(), role: roleFilter, status: statusFilter } })
        setUsers(res.data.users || [])
      } catch (err) {
        toast.error(apiError(err, 'Failed to load users'))
      } finally {
        setLoading(false)
      }
    }, 250)
    return () => clearTimeout(timer)
  }, [search, roleFilter, statusFilter, refreshKey])

  useEffect(() => {
    if (!openMenu) return undefined
    const close = () => setOpenMenu(null)
    const onKey = (e) => e.key === 'Escape' && close()
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [openMenu])

  async function runAction(id, fn, fallbackErr) {
    setBusyId(id)
    try {
      await fn()
    } catch (err) {
      toast.error(apiError(err, fallbackErr))
    } finally {
      setBusyId(null)
    }
  }

  function toggleMenu(e, target) {
    const rect = e.currentTarget.getBoundingClientRect()
    const left = Math.max(12, Math.min(window.innerWidth - 220, rect.right - 208))
    const top = rect.bottom + 260 > window.innerHeight ? Math.max(12, rect.top - 266) : rect.bottom + 6
    setOpenMenu((prev) => (prev?.user?._id === target._id ? null : { user: target, top, left }))
  }

  async function viewDetails(target) {
    setOpenMenu(null)
    setDetails({ open: true, loading: true, data: null })
    try {
      const res = await api.get(`/admin/users/${target._id}`)
      setDetails({ open: true, loading: false, data: res.data })
    } catch (err) {
      setDetails({ open: false, loading: false, data: null })
      toast.error(apiError(err, 'Could not load user details'))
    }
  }

  function toggleVerified(target) {
    setOpenMenu(null)
    const next = !target.isVerified
    runAction(
      target._id,
      async () => {
        await api.patch(`/admin/users/${target._id}/verify`, { isVerified: next })
        setUsers((prev) => prev.map((u) => (u._id === target._id ? { ...u, isVerified: next } : u)))
        toast.success(next ? 'User marked as verified' : 'User marked as pending verification')
      },
      'Could not update verification status'
    )
  }

  async function toggleBlock(target) {
    setOpenMenu(null)
    const blocking = !target.isBlocked
    let reason = ''
    if (blocking) {
      const entered = await promptText({
        title: `Block ${target.name}?`,
        message: `Suspending ${target.email} will sign them out immediately. Optional reason:`,
        placeholder: 'e.g. Policy violation',
        confirmText: 'Block Account',
      })
      if (entered === null) return
      reason = entered.trim()
    } else if (!(await confirm({ title: `Unblock ${target.name}?`, message: `${target.email} will be able to sign in again.`, confirmText: 'Unblock Account' }))) {
      return
    }

    runAction(
      target._id,
      async () => {
        const res = await api.patch(`/admin/users/${target._id}/block`, { isBlocked: blocking, reason })
        const u = res.data.user
        setUsers((prev) => prev.map((x) => (x._id === target._id ? { ...x, isBlocked: u.isBlocked, blockedAt: u.blockedAt, blockedReason: u.blockedReason } : x)))
        toast.success(blocking ? 'Account blocked and signed out' : 'Account unblocked')
      },
      'Could not update account status'
    )
  }

  async function forceSignOut(target) {
    setOpenMenu(null)
    if (!(await confirm({ title: 'Force Sign Out', message: `Invalidate all active sessions for ${target.email}?`, confirmText: 'Sign Out User' }))) return
    runAction(
      target._id,
      async () => {
        await api.post(`/admin/users/${target._id}/sign-out`)
        toast.success(`All sessions revoked for ${target.name}`)
      },
      'Could not revoke sessions'
    )
  }

  async function toggleRole(target) {
    setOpenMenu(null)
    const nextRole = target.role === 'admin' ? 'user' : 'admin'
    const ok = await confirm({
      title: nextRole === 'admin' ? 'Promote to Admin?' : 'Remove Admin Access?',
      message: `${target.email} will ${nextRole === 'admin' ? 'get Admin Console access' : 'lose Admin Console access'}.`,
      confirmText: nextRole === 'admin' ? 'Make Admin' : 'Make User',
      danger: nextRole !== 'admin',
    })
    if (!ok) return

    runAction(
      target._id,
      async () => {
        const res = await api.patch(`/admin/users/${target._id}/role`, { role: nextRole })
        setUsers((prev) => prev.map((u) => (u._id === target._id ? { ...u, role: res.data.user.role } : u)))
        toast.success(`${target.name} is now ${nextRole}`)
      },
      'Could not update role'
    )
  }

  async function deleteUser(target) {
    setOpenMenu(null)
    const ok = await confirm({
      title: 'Delete User Account',
      message: `Permanently delete ${target.email} along with all interviews, bookmarks, and resumes?`,
      confirmText: 'Delete Account',
      danger: true,
    })
    if (!ok) return

    runAction(
      target._id,
      async () => {
        await api.delete(`/admin/users/${target._id}`)
        setUsers((prev) => prev.filter((u) => u._id !== target._id))
        toast.success('User deleted')
      },
      'Could not delete user'
    )
  }

  const selfId = String(currentUser?._id || currentUser?.id || '')
  const menuUser = openMenu?.user
  const menuIsSelf = menuUser && String(menuUser._id) === selfId

  const menuItem = (label, Icon, onClick, cls = 'text-slate-700 hover:bg-slate-50', iconCls = 'text-slate-400') => (
    <button type="button" role="menuitem" onClick={onClick} className={`w-full px-3 py-2 flex items-center gap-2.5 cursor-pointer text-left ${cls}`}>
      <Icon size={14} className={iconCls} />
      <span>{label}</span>
    </button>
  )

  return (
    <>
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 m-0">Users ({users.length})</h2>
            <p className="text-xs text-slate-500 m-0 mt-0.5">Review accounts, suspend access, revoke sessions, and manage roles.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                className="pl-8 pr-3 py-1.5 w-52 sm:w-56 rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <select value={roleFilter} onChange={(e) => setRoleFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white outline-none cursor-pointer">
              <option value="all">All roles</option>
              <option value="admin">Admins</option>
              <option value="user">Users</option>
            </select>

            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white outline-none cursor-pointer">
              <option value="all">All status</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
              <option value="pending">Pending verification</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-500 uppercase tracking-wider">
                <th className="px-4 py-3">User</th>
                <th className="px-4 py-3">Role</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Sessions</th>
                <th className="px-4 py-3">Joined</th>
                <th className="px-4 py-3 text-right w-20">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-400 font-mono">Loading users...</td></tr>
              ) : users.length === 0 ? (
                <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No users match the selected filters.</td></tr>
              ) : (
                users.map((u) => {
                  const isSelf = String(u._id) === selfId
                  const badge = u.isBlocked
                    ? { Icon: Ban, label: 'Blocked', cls: 'bg-rose-50 text-rose-700 border-rose-200', title: u.blockedReason || 'Account blocked' }
                    : u.isVerified
                    ? { Icon: CheckCircle2, label: 'Verified', cls: 'bg-emerald-50 text-emerald-700 border-emerald-200' }
                    : { Icon: XCircle, label: 'Pending', cls: 'bg-amber-50 text-amber-700 border-amber-200' }
                  const BadgeIcon = badge.Icon

                  return (
                    <tr key={u._id} className="hover:bg-slate-50 transition">
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => viewDetails(u)} className="text-left group cursor-pointer">
                          <div className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                            {u.name} {isSelf && <span className="text-[10px] text-blue-600 font-medium">(You)</span>}
                          </div>
                          <div className="text-[11px] text-slate-500">{u.email}</div>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded capitalize ${u.role === 'admin' ? 'bg-blue-50 text-blue-700 border border-blue-200' : 'bg-slate-100 text-slate-600'}`}>
                          {u.role === 'admin' && <Shield size={10} />}
                          {u.role}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span title={badge.title} className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded border ${badge.cls}`}>
                          <BadgeIcon size={12} />
                          <span>{badge.label}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <span className="font-mono font-semibold text-slate-800">{u.interviewCount}</span>
                        {u.interviewCount > 0 && <span className="text-[11px] text-slate-400 ml-1">({u.completedCount} done)</span>}
                      </td>
                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">{formatDate(u.createdAt)}</td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={busyId === u._id}
                          onClick={(e) => toggleMenu(e, u)}
                          aria-label={`Actions for ${u.name}`}
                          aria-haspopup="menu"
                          aria-expanded={openMenu?.user?._id === u._id}
                          className="inline-flex items-center justify-center w-8 h-8 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition cursor-pointer disabled:opacity-40"
                        >
                          <MoreVertical size={15} />
                        </button>
                      </td>
                    </tr>
                  )
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {openMenu &&
        createPortal(
          <>
            <div className="fixed inset-0 z-40" onMouseDown={() => setOpenMenu(null)} />
            <div role="menu" style={{ top: openMenu.top, left: openMenu.left }} className="fixed z-50 w-52 bg-white rounded-xl border border-slate-200 shadow-md py-1.5 text-xs">
              {menuItem('View Details', Eye, () => viewDetails(menuUser))}
              {menuItem(
                menuUser.isVerified ? 'Mark Unverified' : 'Mark Verified',
                menuUser.isVerified ? XCircle : CheckCircle2,
                () => toggleVerified(menuUser),
                'text-slate-700 hover:bg-slate-50',
                menuUser.isVerified ? 'text-amber-500' : 'text-emerald-600'
              )}
              {!menuIsSelf && (
                <>
                  {menuItem('Force Sign Out', LogOut, () => forceSignOut(menuUser))}
                  {menuItem(
                    menuUser.role === 'admin' ? 'Make User' : 'Make Admin',
                    menuUser.role === 'admin' ? ShieldOff : Shield,
                    () => toggleRole(menuUser),
                    'text-slate-700 hover:bg-slate-50',
                    menuUser.role === 'admin' ? 'text-slate-400' : 'text-blue-600'
                  )}
                  <div className="my-1 border-t border-slate-100" />
                  {menuItem(
                    menuUser.isBlocked ? 'Unblock Account' : 'Block Account',
                    Ban,
                    () => toggleBlock(menuUser),
                    menuUser.isBlocked ? 'text-emerald-700 hover:bg-emerald-50' : 'text-amber-700 hover:bg-amber-50',
                    ''
                  )}
                  {menuItem('Delete Account', Trash2, () => deleteUser(menuUser), 'text-rose-600 hover:bg-rose-50', '')}
                </>
              )}
            </div>
          </>,
          document.body
        )}

      {details.open && (
        <UserModal details={details.data} loading={details.loading} onClose={() => setDetails({ open: false, loading: false, data: null })} />
      )}
    </>
  )
}

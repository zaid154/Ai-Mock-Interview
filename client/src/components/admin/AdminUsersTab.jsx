import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import toast from 'react-hot-toast'
import {
  Search,
  MoreVertical,
  Eye,
  Shield,
  ShieldOff,
  CheckCircle2,
  XCircle,
  Ban,
  LogOut,
  Trash2,
} from 'lucide-react'
import api, { apiError } from '../../lib/api'
import { useAuth } from '../../context/AuthContext'
import { useConfirm } from '../ConfirmDialog'
import AdminUserDetailsModal from './AdminUserDetailsModal'

function formatDate(value) {
  if (!value) return '-'
  return new Date(value).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  })
}

export default function AdminUsersTab({ refreshKey = 0 }) {
  const { user: currentUser } = useAuth()
  const { confirm, promptText } = useConfirm()

  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [roleFilter, setRoleFilter] = useState('all')
  const [statusFilter, setStatusFilter] = useState('all')
  const [busyId, setBusyId] = useState(null)

  const [openMenu, setOpenMenu] = useState(null) // { user, top, left }
  const [detailsOpen, setDetailsOpen] = useState(false)
  const [detailsLoading, setDetailsLoading] = useState(false)
  const [selectedDetails, setSelectedDetails] = useState(null)

  async function loadUsers(searchText = search, role = roleFilter, status = statusFilter) {
    setLoading(true)
    try {
      const res = await api.get('/admin/users', {
        params: { search: searchText.trim(), role, status },
      })
      setUsers(res.data.users || [])
    } catch (err) {
      toast.error(apiError(err, 'Failed to load users'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => loadUsers(search, roleFilter, statusFilter), 250)
    return () => clearTimeout(timer)
  }, [search, roleFilter, statusFilter, refreshKey])

  // Close floating menu on Escape, scroll, or resize.
  useEffect(() => {
    if (!openMenu) return undefined
    const close = () => setOpenMenu(null)
    const onKey = (e) => {
      if (e.key === 'Escape') close()
    }
    window.addEventListener('keydown', onKey)
    window.addEventListener('scroll', close, true)
    window.addEventListener('resize', close)
    return () => {
      window.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', close, true)
      window.removeEventListener('resize', close)
    }
  }, [openMenu])

  function handleOpenMenu(e, targetUser) {
    const rect = e.currentTarget.getBoundingClientRect()
    const menuWidth = 208
    const estimatedHeight = 260
    const left = Math.max(12, Math.min(window.innerWidth - menuWidth - 12, rect.right - menuWidth))
    const openUpward = rect.bottom + estimatedHeight > window.innerHeight
    const top = openUpward ? Math.max(12, rect.top - estimatedHeight - 6) : rect.bottom + 6
    setOpenMenu((prev) =>
      prev?.user?._id === targetUser._id ? null : { user: targetUser, top, left }
    )
  }

  async function handleViewDetails(target) {
    setOpenMenu(null)
    setDetailsOpen(true)
    setDetailsLoading(true)
    setSelectedDetails(null)
    try {
      const res = await api.get(`/admin/users/${target._id}`)
      setSelectedDetails(res.data)
    } catch (err) {
      setDetailsOpen(false)
      toast.error(apiError(err, 'Could not load user details'))
    } finally {
      setDetailsLoading(false)
    }
  }

  async function handleToggleVerified(target) {
    setOpenMenu(null)
    const nextVerified = !target.isVerified
    setBusyId(target._id)
    try {
      await api.patch(`/admin/users/${target._id}/verify`, { isVerified: nextVerified })
      setUsers((prev) =>
        prev.map((u) => (u._id === target._id ? { ...u, isVerified: nextVerified } : u))
      )
      toast.success(nextVerified ? 'User marked as verified' : 'User marked as pending verification')
    } catch (err) {
      toast.error(apiError(err, 'Could not update verification status'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleToggleBlock(target) {
    setOpenMenu(null)
    const blocking = !target.isBlocked
    let reason = ''

    if (blocking) {
      const entered = await promptText({
        title: `Block ${target.name}?`,
        message: `Suspending ${target.email} will sign them out immediately and prevent new logins. Add an optional reason:`,
        placeholder: 'e.g. Spam activity or policy violation',
        confirmText: 'Block Account',
      })
      if (entered === null) return
      reason = entered.trim()
    } else {
      const ok = await confirm({
        title: `Unblock ${target.name}?`,
        message: `${target.email} will be able to sign in again.`,
        confirmText: 'Unblock Account',
      })
      if (!ok) return
    }

    setBusyId(target._id)
    try {
      const res = await api.patch(`/admin/users/${target._id}/block`, { isBlocked: blocking, reason })
      const updated = res.data.user
      setUsers((prev) =>
        prev.map((u) =>
          u._id === target._id
            ? {
                ...u,
                isBlocked: updated.isBlocked,
                blockedAt: updated.blockedAt,
                blockedReason: updated.blockedReason,
              }
            : u
        )
      )
      toast.success(blocking ? 'Account blocked and signed out' : 'Account unblocked')
    } catch (err) {
      toast.error(apiError(err, 'Could not update account status'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleForceSignOut(target) {
    setOpenMenu(null)
    const ok = await confirm({
      title: 'Force Sign Out',
      message: `Invalidate all active sessions for ${target.email}? They will need to sign in again.`,
      confirmText: 'Sign Out User',
    })
    if (!ok) return

    setBusyId(target._id)
    try {
      await api.post(`/admin/users/${target._id}/sign-out`)
      toast.success(`All sessions revoked for ${target.name}`)
    } catch (err) {
      toast.error(apiError(err, 'Could not revoke sessions'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleToggleRole(target) {
    setOpenMenu(null)
    const nextRole = target.role === 'admin' ? 'user' : 'admin'
    const ok = await confirm({
      title: nextRole === 'admin' ? 'Promote to Admin?' : 'Remove Admin Access?',
      message:
        nextRole === 'admin'
          ? `${target.email} will get full access to the Admin Console, users, and settings.`
          : `${target.email} will become a standard user and lose Admin Console access.`,
      confirmText: nextRole === 'admin' ? 'Make Admin' : 'Make User',
      danger: nextRole !== 'admin',
    })
    if (!ok) return

    setBusyId(target._id)
    try {
      const res = await api.patch(`/admin/users/${target._id}/role`, { role: nextRole })
      setUsers((prev) =>
        prev.map((u) => (u._id === target._id ? { ...u, role: res.data.user.role } : u))
      )
      toast.success(`${target.name} is now ${nextRole}`)
    } catch (err) {
      toast.error(apiError(err, 'Could not update role'))
    } finally {
      setBusyId(null)
    }
  }

  async function handleDeleteUser(target) {
    setOpenMenu(null)
    const ok = await confirm({
      title: 'Delete User Account',
      message: `This will permanently delete ${target.email} along with all their interviews, bookmarks, and resumes.`,
      confirmText: 'Delete Account',
      danger: true,
    })
    if (!ok) return

    setBusyId(target._id)
    try {
      await api.delete(`/admin/users/${target._id}`)
      setUsers((prev) => prev.filter((u) => u._id !== target._id))
      toast.success('User deleted')
    } catch (err) {
      toast.error(apiError(err, 'Could not delete user'))
    } finally {
      setBusyId(null)
    }
  }

  const menuUser = openMenu?.user
  const menuIsSelf = menuUser && String(menuUser._id) === String(currentUser?._id || currentUser?.id)

  return (
    <>
      <section className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        {/* Toolbar */}
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-slate-900 m-0">Users ({users.length})</h2>
            <p className="text-xs text-slate-500 m-0 mt-0.5">
              Review accounts, suspend access, revoke sessions, and manage roles.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name or email..."
                className="pl-8 pr-3 py-1.5 w-52 sm:w-56 rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500 outline-none"
              />
            </div>

            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="px-3 py-1.5 w-auto rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
            >
              <option value="all">All roles</option>
              <option value="admin">Admins</option>
              <option value="user">Users</option>
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="px-3 py-1.5 w-auto rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
            >
              <option value="all">All status</option>
              <option value="active">Active</option>
              <option value="blocked">Blocked</option>
              <option value="pending">Pending verification</option>
            </select>
          </div>
        </div>

        {/* Table */}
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
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400 font-mono">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-500">
                    No users match the selected filters.
                  </td>
                </tr>
              ) : (
                users.map((u) => {
                  const isSelf = String(u._id) === String(currentUser?._id || currentUser?.id)
                  const isBusy = busyId === u._id
                  return (
                    <tr key={u._id} className="hover:bg-slate-50/70 transition">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => handleViewDetails(u)}
                          className="text-left group cursor-pointer"
                        >
                          <div className="font-semibold text-slate-900 group-hover:text-blue-600 transition">
                            {u.name}{' '}
                            {isSelf && (
                              <span className="text-[10px] text-blue-600 font-medium">(You)</span>
                            )}
                          </div>
                          <div className="text-[11px] text-slate-500">{u.email}</div>
                        </button>
                      </td>

                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded capitalize ${
                            u.role === 'admin'
                              ? 'bg-blue-50 text-blue-700 border border-blue-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {u.role === 'admin' && <Shield size={10} />}
                          {u.role}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        {u.isBlocked ? (
                          <span
                            className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded border bg-rose-50 text-rose-700 border-rose-200"
                            title={u.blockedReason || 'Account blocked'}
                          >
                            <Ban size={12} />
                            <span>Blocked</span>
                          </span>
                        ) : u.isVerified ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded border bg-emerald-50 text-emerald-700 border-emerald-200">
                            <CheckCircle2 size={12} />
                            <span>Verified</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded border bg-amber-50 text-amber-700 border-amber-200">
                            <XCircle size={12} />
                            <span>Pending</span>
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3">
                        <span className="font-mono font-semibold text-slate-800">{u.interviewCount}</span>
                        {u.interviewCount > 0 && (
                          <span className="text-[11px] text-slate-400 ml-1">
                            ({u.completedCount} done)
                          </span>
                        )}
                      </td>

                      <td className="px-4 py-3 text-slate-500 whitespace-nowrap">
                        {formatDate(u.createdAt)}
                      </td>

                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={(e) => handleOpenMenu(e, u)}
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

      {/* Portal Action Menu (never clipped by table overflow) */}
      {openMenu &&
        createPortal(
          <>
            <div className="fixed inset-0 z-40" onMouseDown={() => setOpenMenu(null)} />
            <div
              role="menu"
              style={{ top: openMenu.top, left: openMenu.left }}
              className="fixed z-50 w-52 bg-white rounded-xl border border-slate-200 shadow-xl py-1.5 text-xs"
            >
              <button
                type="button"
                role="menuitem"
                onClick={() => handleViewDetails(menuUser)}
                className="w-full px-3 py-2 flex items-center gap-2.5 text-slate-700 hover:bg-slate-50 cursor-pointer text-left"
              >
                <Eye size={14} className="text-slate-400" />
                <span>View Details</span>
              </button>

              <button
                type="button"
                role="menuitem"
                onClick={() => handleToggleVerified(menuUser)}
                className="w-full px-3 py-2 flex items-center gap-2.5 text-slate-700 hover:bg-slate-50 cursor-pointer text-left"
              >
                {menuUser.isVerified ? (
                  <>
                    <XCircle size={14} className="text-amber-500" />
                    <span>Mark Unverified</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={14} className="text-emerald-600" />
                    <span>Mark Verified</span>
                  </>
                )}
              </button>

              {!menuIsSelf && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleForceSignOut(menuUser)}
                    className="w-full px-3 py-2 flex items-center gap-2.5 text-slate-700 hover:bg-slate-50 cursor-pointer text-left"
                  >
                    <LogOut size={14} className="text-slate-400" />
                    <span>Force Sign Out</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleToggleRole(menuUser)}
                    className="w-full px-3 py-2 flex items-center gap-2.5 text-slate-700 hover:bg-slate-50 cursor-pointer text-left"
                  >
                    {menuUser.role === 'admin' ? (
                      <>
                        <ShieldOff size={14} className="text-slate-400" />
                        <span>Make User</span>
                      </>
                    ) : (
                      <>
                        <Shield size={14} className="text-blue-600" />
                        <span>Make Admin</span>
                      </>
                    )}
                  </button>

                  <div className="my-1 border-t border-slate-100" />

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleToggleBlock(menuUser)}
                    className={`w-full px-3 py-2 flex items-center gap-2.5 cursor-pointer text-left ${
                      menuUser.isBlocked
                        ? 'text-emerald-700 hover:bg-emerald-50'
                        : 'text-amber-700 hover:bg-amber-50'
                    }`}
                  >
                    <Ban size={14} />
                    <span>{menuUser.isBlocked ? 'Unblock Account' : 'Block Account'}</span>
                  </button>

                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => handleDeleteUser(menuUser)}
                    className="w-full px-3 py-2 flex items-center gap-2.5 text-rose-600 hover:bg-rose-50 cursor-pointer text-left"
                  >
                    <Trash2 size={14} />
                    <span>Delete Account</span>
                  </button>
                </>
              )}
            </div>
          </>,
          document.body
        )}

      {/* User Details Modal */}
      {detailsOpen && (
        <AdminUserDetailsModal
          details={selectedDetails}
          loading={detailsLoading}
          onClose={() => setDetailsOpen(false)}
        />
      )}
    </>
  )
}

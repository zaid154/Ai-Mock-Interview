import { useState } from 'react'
import { LayoutDashboard, Users, BookOpen, Settings, ShieldCheck, RefreshCw } from 'lucide-react'
import AdminOverviewTab from '../components/admin/AdminOverviewTab'
import AdminUsersTab from '../components/admin/AdminUsersTab'
import AdminQuestionsTab from '../components/admin/AdminQuestionsTab'
import AdminSettingsTab from '../components/admin/AdminSettingsTab'

const TABS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'users', label: 'Users', icon: Users },
  { id: 'questions', label: 'Question Bank', icon: BookOpen },
  { id: 'settings', label: 'Settings', icon: Settings },
]

export default function Admin() {
  const [activeTab, setActiveTab] = useState('overview')
  const [refreshKey, setRefreshKey] = useState(0)

  return (
    <main className="max-w-6xl mx-auto px-4 sm:px-6 py-5 sm:py-6 flex-1 flex flex-col w-full gap-5">
      {/* Page Header & Tabs */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="px-5 pt-5 pb-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 border border-blue-200/70 px-2 py-0.5 rounded-md mb-1.5">
              <ShieldCheck size={12} />
              <span>Admin Console</span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 mb-0.5">
              Platform Management
            </h1>
            <p className="text-xs text-slate-500 m-0">
              Manage users, fallback questions, API keys, and email diagnostics.
            </p>
          </div>

          <button
            type="button"
            onClick={() => setRefreshKey((k) => k + 1)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 transition cursor-pointer self-start sm:self-center shrink-0"
          >
            <RefreshCw size={13} className="text-slate-500" />
            <span>Refresh</span>
          </button>
        </div>

        {/* Clean Underline Tabs (matches Profile page, no visible scrollbar) */}
        <nav
          className="px-5 sm:px-6 border-t border-slate-100 flex items-center gap-6 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          role="tablist"
          aria-label="Admin sections"
        >
          {TABS.map((tab) => {
            const Icon = tab.icon
            const isActive = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-2 py-3 text-xs font-semibold whitespace-nowrap shrink-0 border-b-2 -mb-[1px] transition cursor-pointer ${
                  isActive
                    ? 'border-blue-600 text-blue-600'
                    : 'border-transparent text-slate-500 hover:text-slate-900 hover:border-slate-300'
                }`}
              >
                <Icon size={14} className={isActive ? 'text-blue-600' : 'text-slate-400'} />
                <span>{tab.label}</span>
              </button>
            )
          })}
        </nav>
      </div>

      {/* Active Tab Content */}
      {activeTab === 'overview' && (
        <AdminOverviewTab onNavigateTab={setActiveTab} refreshKey={refreshKey} />
      )}
      {activeTab === 'users' && <AdminUsersTab refreshKey={refreshKey} />}
      {activeTab === 'questions' && <AdminQuestionsTab refreshKey={refreshKey} />}
      {activeTab === 'settings' && <AdminSettingsTab refreshKey={refreshKey} />}
    </main>
  )
}

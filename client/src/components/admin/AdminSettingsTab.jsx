import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { KeyRound, Mail, Plus, Trash2, Activity, CheckCircle2, AlertCircle } from 'lucide-react'
import api, { apiError } from '../../lib/api'
import { useAuth } from '../../context/AuthContext'
import { useConfirm } from '../ConfirmDialog'

export default function AdminSettingsTab({ refreshKey = 0 }) {
  const { setAllowGuestInterviews } = useAuth()
  const { confirm } = useConfirm()

  const [loading, setLoading] = useState(true)
  const [verificationRequired, setVerificationRequired] = useState(false)
  const [guestInterviewsEnabled, setGuestInterviewsEnabled] = useState(true)
  const [apiKeys, setApiKeys] = useState([])
  const [emailStatus, setEmailStatus] = useState(null)
  const [healthResults, setHealthResults] = useState({})

  const [newKeyLabel, setNewKeyLabel] = useState('')
  const [newKeyValue, setNewKeyValue] = useState('')
  const [addingKey, setAddingKey] = useState(false)
  const [testingKeys, setTestingKeys] = useState(false)

  const [testEmailAddress, setTestEmailAddress] = useState('')
  const [sendingEmail, setSendingEmail] = useState(false)

  async function loadSettings() {
    setLoading(true)
    try {
      const res = await api.get('/admin/settings')
      setVerificationRequired(Boolean(res.data.settings?.verificationRequired))
      const guestOn = res.data.settings?.allowGuestInterviews !== false
      setGuestInterviewsEnabled(guestOn)
      setAllowGuestInterviews(guestOn)
      setApiKeys(res.data.apiKeys || [])
      setEmailStatus(res.data.emailStatus || null)
    } catch (err) {
      toast.error(apiError(err, 'Failed to load settings'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    loadSettings()
  }, [refreshKey])

  async function handleToggleVerification() {
    const nextValue = !verificationRequired
    try {
      await api.patch('/admin/settings', { verificationRequired: nextValue })
      setVerificationRequired(nextValue)
      toast.success(
        nextValue ? 'Email verification is now required' : 'Email verification is now optional'
      )
    } catch (err) {
      toast.error(apiError(err, 'Could not update setting'))
    }
  }

  async function handleToggleGuestInterviews() {
    const nextValue = !guestInterviewsEnabled
    try {
      await api.patch('/admin/settings', { allowGuestInterviews: nextValue })
      setGuestInterviewsEnabled(nextValue)
      setAllowGuestInterviews(nextValue)
      toast.success(
        nextValue ? 'Guest interviews enabled' : 'Guest interviews disabled'
      )
    } catch (err) {
      toast.error(apiError(err, 'Could not update setting'))
    }
  }

  async function handleAddApiKey(e) {
    e.preventDefault()
    if (newKeyValue.trim().length < 10) {
      return toast.error('Enter a valid Gemini API key.')
    }

    setAddingKey(true)
    try {
      const res = await api.post('/admin/api-keys', {
        label: newKeyLabel.trim(),
        key: newKeyValue.trim(),
      })
      setApiKeys(res.data.apiKeys || [])
      setNewKeyLabel('')
      setNewKeyValue('')
      toast.success('API key added to pool')
    } catch (err) {
      toast.error(apiError(err, 'Could not add API key'))
    } finally {
      setAddingKey(false)
    }
  }

  async function handleRemoveApiKey(item) {
    const ok = await confirm({
      title: 'Remove API Key',
      message: `Remove "${item.label}" (${item.maskedKey}) from the database key pool?`,
      confirmText: 'Remove',
      danger: true,
    })
    if (!ok) return

    try {
      const res = await api.delete(`/admin/api-keys/${item.dbIndex}`)
      setApiKeys(res.data.apiKeys || [])
      toast.success('API key removed')
    } catch (err) {
      toast.error(apiError(err, 'Could not remove API key'))
    }
  }

  async function handleTestKeys(keyId = null) {
    setTestingKeys(true)
    try {
      const res = await api.post('/admin/api-keys/test', keyId ? { id: keyId } : {})
      const updated = { ...healthResults }
      ;(res.data.results || []).forEach((item) => {
        updated[item.id] = item
      })
      setHealthResults(updated)
      toast.success('API key health check finished')
    } catch (err) {
      toast.error(apiError(err, 'API key health check failed'))
    } finally {
      setTestingKeys(false)
    }
  }

  async function handleSendTestEmail(e) {
    e.preventDefault()
    if (!testEmailAddress.trim()) {
      return toast.error('Enter a target email address.')
    }

    setSendingEmail(true)
    try {
      const res = await api.post('/admin/email/test', { email: testEmailAddress.trim() })
      toast.success(`Test email sent via ${res.data.provider} (${res.data.latencyMs}ms)`)
    } catch (err) {
      toast.error(apiError(err, 'Email delivery test failed'))
    } finally {
      setSendingEmail(false)
    }
  }

  if (loading) {
    return (
      <div className="bg-white rounded-xl border border-slate-200 p-10 text-center text-xs text-slate-400 font-mono">
        Loading settings...
      </div>
    )
  }

  const emailProviders = emailStatus
    ? [
        { name: 'Resend API', info: emailStatus.resend },
        { name: 'Brevo API', info: emailStatus.brevo },
        { name: 'SMTP', info: emailStatus.smtp },
      ]
    : []

  return (
    <div className="flex flex-col gap-6">
      <section className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100 shadow-2xs">
        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-1">Allow Guest Interviews</h2>
            <p className="text-xs text-slate-500 m-0">
              Let visitors start interviews without signing in (max 5 questions, no resume upload, auto-expires in 24h).
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleGuestInterviews}
            aria-pressed={guestInterviewsEnabled}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer shrink-0 ${
              guestInterviewsEnabled
                ? 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {guestInterviewsEnabled ? 'Enabled' : 'Disabled'}
          </button>
        </div>

        <div className="p-5 flex items-center justify-between gap-4">
          <div>
            <h2 className="text-sm font-bold text-slate-900 mb-1">Require Email Verification</h2>
            <p className="text-xs text-slate-500 m-0">
              When enabled, users must verify their email via OTP before accessing the dashboard.
            </p>
          </div>

          <button
            type="button"
            onClick={handleToggleVerification}
            aria-pressed={verificationRequired}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold border transition cursor-pointer shrink-0 ${
              verificationRequired
                ? 'bg-blue-600 border-blue-600 text-white hover:bg-blue-700'
                : 'bg-white border-slate-300 text-slate-700 hover:bg-slate-50'
            }`}
          >
            {verificationRequired ? 'Enabled' : 'Disabled'}
          </button>
        </div>
      </section>

      {/* Gemini API Key Pool */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-100">
          <div>
            <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-0.5">
              <KeyRound size={15} className="text-blue-600" />
              <span>Gemini API Key Pool</span>
            </h2>
            <p className="text-xs text-slate-500 m-0">
              Keys are masked for security. Environment keys are read-only.
            </p>
          </div>
          <button
            type="button"
            disabled={testingKeys || apiKeys.length === 0}
            onClick={() => handleTestKeys()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition cursor-pointer disabled:opacity-50 self-start sm:self-auto"
          >
            <Activity size={13} className="text-blue-600" />
            <span>{testingKeys ? 'Testing...' : 'Test All Keys'}</span>
          </button>
        </div>

        {apiKeys.length === 0 ? (
          <p className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg p-3 m-0">
            No Gemini API keys configured. Add one below or set GEMINI_API_KEY in server/.env.
          </p>
        ) : (
          <div className="divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {apiKeys.map((item) => {
              const check = healthResults[item.id]
              return (
                <div key={item.id} className="p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-semibold text-slate-900">{item.label}</span>
                      <span className="text-[10px] font-medium px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 uppercase">
                        {item.source}
                      </span>
                    </div>
                    <div className="font-mono text-[11px] text-slate-500 mt-0.5">{item.maskedKey}</div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 flex-wrap">
                    {check && (
                      <span
                        className={`inline-flex items-center gap-1 text-[11px] font-medium px-2 py-0.5 rounded border ${
                          check.ok
                            ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                            : 'bg-rose-50 text-rose-700 border-rose-200'
                        }`}
                      >
                        {check.ok ? <CheckCircle2 size={12} /> : <AlertCircle size={12} />}
                        <span>{check.ok ? `OK (${check.latencyMs}ms)` : check.message}</span>
                      </span>
                    )}

                    <button
                      type="button"
                      disabled={testingKeys}
                      onClick={() => handleTestKeys(item.id)}
                      className="px-2.5 py-1 rounded-md border border-slate-200 text-[11px] font-medium text-slate-700 hover:bg-slate-50 cursor-pointer disabled:opacity-50"
                    >
                      Test
                    </button>

                    {item.source === 'db' && (
                      <button
                        type="button"
                        onClick={() => handleRemoveApiKey(item)}
                        className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                        title="Remove key"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        )}

        <form onSubmit={handleAddApiKey} className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 pt-2">
          <input
            type="text"
            value={newKeyLabel}
            onChange={(e) => setNewKeyLabel(e.target.value)}
            placeholder="Label (e.g. Backup Key)"
            maxLength={60}
            className="sm:col-span-4 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <input
            type="password"
            value={newKeyValue}
            onChange={(e) => setNewKeyValue(e.target.value)}
            placeholder="Paste Gemini API key..."
            className="sm:col-span-6 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <button
            type="submit"
            disabled={addingKey}
            className="sm:col-span-2 inline-flex items-center justify-center gap-1 px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer disabled:opacity-50"
          >
            <Plus size={14} />
            <span>{addingKey ? 'Saving...' : 'Add Key'}</span>
          </button>
        </form>
      </section>

      {/* Email Delivery Diagnostics */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
        <div className="pb-3 border-b border-slate-100">
          <h2 className="text-sm font-bold text-slate-900 flex items-center gap-1.5 mb-0.5">
            <Mail size={15} className="text-blue-600" />
            <span>Email Delivery Channels</span>
          </h2>
          <p className="text-xs text-slate-500 m-0">
            Check which OTP mail provider is configured and send a test email.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
          {emailProviders.map((provider) => {
            const ready = Boolean(provider.info?.configured)
            return (
              <div
                key={provider.name}
                className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-1"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-900">{provider.name}</span>
                  <span
                    className={`text-[10px] font-semibold px-2 py-0.5 rounded border ${
                      ready
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                        : 'bg-slate-100 text-slate-500 border-slate-200'
                    }`}
                  >
                    {ready ? 'Configured' : 'Not set'}
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 truncate">
                  {provider.info?.apiKey || provider.info?.user || '--------'}
                </div>
              </div>
            )
          })}
        </div>

        <form onSubmit={handleSendTestEmail} className="flex flex-col sm:flex-row gap-2.5 pt-1">
          <input
            type="email"
            value={testEmailAddress}
            onChange={(e) => setTestEmailAddress(e.target.value)}
            placeholder="Send test email to..."
            className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none"
          />
          <button
            type="submit"
            disabled={sendingEmail}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-900 text-white text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
          >
            {sendingEmail ? 'Sending...' : 'Send Test Email'}
          </button>
        </form>
      </section>
    </div>
  )
}

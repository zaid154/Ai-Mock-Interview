import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import { Plus, Trash2, Search } from 'lucide-react'
import api, { apiError } from '../../lib/api'
import { useConfirm } from '../ConfirmDialog'

const DIFFICULTY_STYLES = {
  easy: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  medium: 'bg-amber-50 text-amber-700 border-amber-200',
  hard: 'bg-rose-50 text-rose-700 border-rose-200',
}

export default function AdminQuestionsTab({ refreshKey = 0 }) {
  const { confirm } = useConfirm()

  const [questions, setQuestions] = useState([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [difficultyFilter, setDifficultyFilter] = useState('all')

  const [role, setRole] = useState('Fullstack Developer')
  const [difficulty, setDifficulty] = useState('medium')
  const [prompt, setPrompt] = useState('')
  const [saving, setSaving] = useState(false)

  async function loadQuestions(searchText = search, diff = difficultyFilter) {
    setLoading(true)
    try {
      const res = await api.get('/admin/questions', {
        params: { search: searchText.trim(), difficulty: diff },
      })
      setQuestions(res.data.questions || [])
    } catch (err) {
      toast.error(apiError(err, 'Failed to load questions'))
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => loadQuestions(search, difficultyFilter), 250)
    return () => clearTimeout(timer)
  }, [search, difficultyFilter, refreshKey])

  async function handleAddQuestion(e) {
    e.preventDefault()
    if (!role.trim() || prompt.trim().length < 10) {
      return toast.error('Enter a role and a question of at least 10 characters.')
    }

    setSaving(true)
    try {
      const res = await api.post('/admin/questions', { role, difficulty, prompt })
      setQuestions((prev) => [res.data.question, ...prev])
      setPrompt('')
      toast.success('Question added to fallback bank')
    } catch (err) {
      toast.error(apiError(err, 'Could not add question'))
    } finally {
      setSaving(false)
    }
  }

  async function handleDelete(item) {
    const ok = await confirm({
      title: 'Delete Question',
      message: 'Remove this question from the offline fallback question bank?',
      confirmText: 'Delete',
      danger: true,
    })
    if (!ok) return

    try {
      await api.delete(`/admin/questions/${item._id}`)
      setQuestions((prev) => prev.filter((q) => q._id !== item._id))
      toast.success('Question removed')
    } catch (err) {
      toast.error(apiError(err, 'Could not delete question'))
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Add Question Form */}
      <section className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs">
        <h2 className="text-sm font-bold text-slate-900 mb-3">Add Fallback Question</h2>
        <form onSubmit={handleAddQuestion} className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Role</label>
              <input
                type="text"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="e.g. Backend Developer"
                maxLength={100}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-600 mb-1">Difficulty</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
              >
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-600 mb-1">Question Prompt</label>
            <textarea
              rows={3}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              maxLength={1500}
              placeholder="Write a clear technical interview question..."
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none"
            />
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold transition cursor-pointer disabled:opacity-50"
            >
              <Plus size={14} />
              <span>{saving ? 'Adding...' : 'Add Question'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Question List */}
      <section className="bg-white rounded-xl border border-slate-200 shadow-2xs overflow-hidden">
        <div className="p-4 sm:p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-bold text-slate-900 m-0">
            Saved Questions ({questions.length})
          </h2>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search questions..."
                className="pl-8 pr-3 py-1.5 w-52 rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>

            <select
              value={difficultyFilter}
              onChange={(e) => setDifficultyFilter(e.target.value)}
              className="px-3 py-1.5 w-auto rounded-lg border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-blue-500 outline-none cursor-pointer"
            >
              <option value="all">All levels</option>
              <option value="easy">Easy</option>
              <option value="medium">Medium</option>
              <option value="hard">Hard</option>
            </select>
          </div>
        </div>

        {loading ? (
          <div className="p-10 text-center text-xs text-slate-400 font-mono">Loading questions...</div>
        ) : questions.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">No fallback questions found.</div>
        ) : (
          <div className="divide-y divide-slate-100">
            {questions.map((q) => (
              <div key={q._id} className="p-4 sm:px-5 flex items-start justify-between gap-4 hover:bg-slate-50/70 transition">
                <div className="min-w-0 space-y-1.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded bg-slate-100 text-slate-700">
                      {q.role}
                    </span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded border capitalize ${DIFFICULTY_STYLES[q.difficulty] || DIFFICULTY_STYLES.medium}`}>
                      {q.difficulty}
                    </span>
                  </div>
                  <p className="text-xs sm:text-[13px] text-slate-800 leading-relaxed m-0">
                    {q.prompt}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => handleDelete(q)}
                  className="p-1.5 rounded-md text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer shrink-0"
                  title="Delete question"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  )
}

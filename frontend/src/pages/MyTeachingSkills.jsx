import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { ErrorState, LoadingState, PageHeader } from '../components/ui'
import ConfirmDialog from '../components/ConfirmDialog'
import Toast from '../components/Toast'

export default function MyTeachingSkills() {
  const { student } = useAuth()
  const [skills, setSkills] = useState([])
  const [available, setAvailable] = useState([])
  const [selectedSkill, setSelectedSkill] = useState('')
  const [proficiency, setProficiency] = useState('Beginner')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [removalId, setRemovalId] = useState(null)
  const [toast, setToast] = useState('')

  async function load() {
    if (!student?.Student_ID) return
    setLoading(true)
    setError('')
    try {
      const [teaching, all] = await Promise.all([
        api.get(`/api/skills/students/${student.Student_ID}/teaching-skills`),
        api.get('/api/skills'),
      ])
      setSkills(teaching.data.teachingSkills)
      setAvailable(all.data.skills)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to load teaching skills.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [student?.Student_ID])

  async function addSkill(event) {
    event.preventDefault()
    setError('')
    try {
      await api.post(`/api/skills/students/${student.Student_ID}/teaching-skills`, {
        Skill_ID: Number(selectedSkill),
        Proficiency_Level: proficiency,
      })
      setSelectedSkill('')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to add teaching skill.')
    }
  }

  function openConfirmDialog(skillId) {
    setRemovalId(skillId)
    setConfirmOpen(true)
  }

  async function removeSkill(skillId) {
    setError('')
    setConfirmOpen(false)
    try {
      await api.delete(`/api/skills/students/${student.Student_ID}/teaching-skills/${skillId}`)
      setToast('Teaching skill removed.')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to remove teaching skill.')
    }
  }

  return (
    <div>
      <PageHeader title="My Teaching Skills" description="Manage skills you can teach" />
      <ErrorState message={error} />

      <form onSubmit={addSkill} className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-[1fr_180px_auto]">
        <select required value={selectedSkill} onChange={(event) => setSelectedSkill(event.target.value)} className="h-11 rounded-lg border border-slate-300 px-3 text-sm outline-none">
          <option value="">Select a skill</option>
          {available.map((skill) => <option key={skill.Skill_ID} value={skill.Skill_ID}>{skill.Skill_Name}</option>)}
        </select>
        <select value={proficiency} onChange={(event) => setProficiency(event.target.value)} className="h-11 rounded-lg border border-slate-300 px-3 text-sm outline-none">
          <option>Beginner</option><option>Intermediate</option><option>Advanced</option>
        </select>
        <button type="submit" className="flex h-11 items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 text-sm font-semibold text-white"><Plus size={18} /> Add</button>
      </form>

      {loading ? <LoadingState /> : (
        <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-slate-200 bg-slate-50 text-slate-600"><tr><th className="px-5 py-3">Skill</th><th className="px-5 py-3">Category</th><th className="px-5 py-3">Proficiency</th><th className="px-5 py-3"></th></tr></thead>
              <tbody>{skills.map((skill) => (
                <tr key={skill.Skill_ID} className="border-b border-slate-100 last:border-0"><td className="px-5 py-4 font-medium text-slate-900">{skill.Skill_Name}</td><td className="px-5 py-4 text-slate-600">{skill.Category}</td><td className="px-5 py-4"><span className="rounded-full bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-700">{skill.Proficiency_Level}</span></td><td className="px-5 py-4 text-right"><button type="button" onClick={() => openConfirmDialog(skill.Skill_ID)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600" aria-label="Remove skill"><Trash2 size={17} /></button></td></tr>
              ))}</tbody>
            </table>
          </div>
          {skills.length === 0 && <p className="p-6 text-center text-sm text-slate-500">You have not added any teaching skills.</p>}
        </div>
      )}

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => removalId && removeSkill(removalId)}
        onCancel={() => setConfirmOpen(false)}
        title="Remove Teaching Skill"
        description="Are you sure you want to remove this teaching skill? This action cannot be undone."
      />

      <Toast
        open={!!toast}
        onClose={() => setToast('')}
        message={toast}
        type="success"
      />
    </div>
  )
}

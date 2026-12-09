import { useEffect, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { ErrorState, LoadingState, PageHeader } from '../components/ui'

export default function MyLearningSkills() {
  const { student } = useAuth()
  const [skills, setSkills] = useState([])
  const [available, setAvailable] = useState([])
  const [selectedSkill, setSelectedSkill] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [learning, all] = await Promise.all([
        api.get(`/api/skills/students/${student.Student_ID}/learning-skills`),
        api.get('/api/skills'),
      ])
      setSkills(learning.data.learningSkills)
      setAvailable(all.data.skills)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to load learning skills.')
    } finally { setLoading(false) }
  }

  useEffect(() => { if (student?.Student_ID) load() }, [student?.Student_ID])

  async function addSkill(event) {
    event.preventDefault()
    setError('')
    try {
      await api.post(`/api/skills/students/${student.Student_ID}/learning-skills`, { Skill_ID: Number(selectedSkill) })
      setSelectedSkill('')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to add learning skill.')
    }
  }

  async function removeSkill(skillId) {
    setError('')
    try {
      await api.delete(`/api/skills/students/${student.Student_ID}/learning-skills/${skillId}`)
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to remove learning skill.')
    }
  }

  return (
    <div>
      <PageHeader title="My Learning Skills" description="Manage skills you want to learn" />
      <ErrorState message={error} />
      <form onSubmit={addSkill} className="mb-5 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:flex-row">
        <select required value={selectedSkill} onChange={(event) => setSelectedSkill(event.target.value)} className="h-11 flex-1 rounded-lg border border-slate-300 px-3 text-sm outline-none">
          <option value="">Select a skill</option>
          {available.map((skill) => <option key={skill.Skill_ID} value={skill.Skill_ID}>{skill.Skill_Name}</option>)}
        </select>
        <button type="submit" className="flex h-11 items-center justify-center gap-2 rounded-lg bg-teal-600 px-4 text-sm font-semibold text-white"><Plus size={18} /> Add</button>
      </form>

      {loading ? <LoadingState /> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {skills.map((skill) => (
            <article key={skill.Skill_ID} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3"><div><h2 className="font-semibold text-slate-900">{skill.Skill_Name}</h2><p className="mt-1 text-sm text-slate-500">{skill.Category}</p></div><button type="button" onClick={() => removeSkill(skill.Skill_ID)} className="rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 size={17} /></button></div>
            </article>
          ))}
          {skills.length === 0 && <div className="sm:col-span-2 xl:col-span-3"><LoadingState text="You have not added any learning skills." /></div>}
        </div>
      )}
    </div>
  )
}

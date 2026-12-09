import { useEffect, useMemo, useState } from 'react'
import { Search, Plus } from 'lucide-react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { ErrorState, LoadingState, PageHeader } from '../components/ui'
import Toast from '../components/Toast'

export default function ExploreSkills() {
  const { student } = useAuth()
  const [skills, setSkills] = useState([])
  const [matches, setMatches] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All categories')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ Skill_Name: '', Description: '', Category: '' })

  async function load() {
    setLoading(true)
    setError('')
    try {
      const requests = [api.get('/api/skills')]
      if (student?.Student_ID) requests.push(api.get(`/api/requests/matches/${student.Student_ID}`))
      const responses = await Promise.all(requests)
      setSkills(responses[0].data.skills)
      setMatches(responses[1]?.data.matches || [])
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to load skill discovery data.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { load() }, [student?.Student_ID])

  const categories = useMemo(() => ['All categories', ...new Set(skills.map((item) => item.Category).filter(Boolean))], [skills])

  const visibleSkills = skills.filter((item) => {
    const matchesSearch = `${item.Skill_Name} ${item.Description || ''}`.toLowerCase().includes(search.toLowerCase())
    return matchesSearch && (category === 'All categories' || item.Category === category)
  })

  async function addSkill(event) {
    event.preventDefault()
    setError('')
    try {
      await api.post('/api/skills', form)
      setForm({ Skill_Name: '', Description: '', Category: '' })
      setShowForm(false)
      setToast('Skill added successfully.')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to add skill.')
    }
  }

  async function requestExchange(match) {
    setError('')
    try {
      await api.post(`/api/requests/students/${student.Student_ID}`, {
        Receiver_Student_ID: match.Teacher_Student_ID,
        Skill_ID: match.Skill_ID,
        Request_Message: `I would like to learn ${match.Skill_Name}.`,
      })
      setToast(`Exchange request sent to ${match.Teacher_Name}.`)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to send exchange request.')
    }
  }

  return (
    <div>
      <PageHeader
        title="Explore skills"
        description="Find skills and students who can teach what you want to learn"
        action={<button type="button" onClick={() => setShowForm(true)} className="flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50"><Plus size={16} /> Add skill</button>}
      />
      <ErrorState message={error} />

      {showForm && (
        <form onSubmit={addSkill} className="mb-5 rounded-lg border border-slate-200 bg-white p-5">
          <h2 className="mb-4 text-sm font-semibold text-slate-900">Add a skill</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <label className="text-sm font-medium text-slate-700">Name<input required maxLength={100} value={form.Skill_Name} onChange={(event) => setForm({ ...form, Skill_Name: event.target.value })} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 font-normal outline-none focus:border-teal-700" /></label>
            <label className="text-sm font-medium text-slate-700">Category<input required maxLength={50} value={form.Category} onChange={(event) => setForm({ ...form, Category: event.target.value })} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 font-normal outline-none focus:border-teal-700" /></label>
            <label className="text-sm font-medium text-slate-700">Description<input maxLength={500} value={form.Description} onChange={(event) => setForm({ ...form, Description: event.target.value })} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 font-normal outline-none focus:border-teal-700" /></label>
          </div>
          <div className="mt-4 flex justify-end gap-2"><button type="button" onClick={() => setShowForm(false)} className="h-9 rounded-md border border-slate-300 px-3.5 text-sm font-medium text-slate-700">Cancel</button><button type="submit" className="h-9 rounded-md bg-[#246b55] px-3.5 text-sm font-medium text-white">Save skill</button></div>
        </form>
      )}

      <div className="mb-4 flex flex-col gap-3 sm:flex-row">
        <div className="relative flex-1"><Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search skill name or description" className="h-10 w-full rounded-md border border-slate-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-teal-700" /></div>
        <select value={category} onChange={(event) => setCategory(event.target.value)} className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-700"><option>All categories</option>{categories.slice(1).map((item) => <option key={item}>{item}</option>)}</select>
      </div>

      {loading ? <LoadingState /> : (
        <div className="overflow-hidden border-y border-slate-200 bg-white">
          {visibleSkills.map((skill) => {
            const teachers = matches.filter((match) => match.Skill_ID === skill.Skill_ID)
            return (
              <div key={skill.Skill_ID} className="grid gap-3 border-b border-slate-100 px-4 py-4 last:border-0 md:grid-cols-[minmax(180px,.9fr)_minmax(220px,1.2fr)_auto] md:items-center">
                <div><p className="text-sm font-semibold text-slate-900">{skill.Skill_Name}</p><p className="mt-1 text-xs text-slate-500">{skill.Category}</p></div>
                <p className="text-sm leading-5 text-slate-600">{skill.Description || 'No description provided.'}</p>
                <div className="flex flex-wrap items-center gap-2 md:justify-end">
                  {teachers.length > 0 ? teachers.slice(0, 2).map((teacher) => (
                    <button key={teacher.Teacher_Student_ID} type="button" onClick={() => requestExchange(teacher)} className="h-8 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:border-teal-700 hover:text-teal-800">
                      Request · {teacher.Teacher_Name}
                    </button>
                  )) : <span className="text-xs text-slate-400">No matched teacher</span>}
                </div>
              </div>
            )
          })}
          {visibleSkills.length === 0 && <div className="py-12 text-center"><p className="text-sm font-medium text-slate-700">No skills found</p><p className="mt-1 text-xs text-slate-500">Try another search or category.</p></div>}
        </div>
      )}
      <Toast message={toast} onClose={() => setToast('')} />
    </div>
  )
}

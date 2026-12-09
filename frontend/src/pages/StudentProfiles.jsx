import { useEffect, useState } from 'react'
import { Search } from 'lucide-react'
import api from '../services/api'
import { ErrorState, LoadingState, PageHeader } from '../components/ui'

export default function StudentProfiles() {
  const [students, setStudents] = useState([])
  const [selected, setSelected] = useState(null)
  const [teaching, setTeaching] = useState([])
  const [learning, setLearning] = useState([])
  const [search, setSearch] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    api.get('/api/students')
      .then((response) => setStudents(response.data.students))
      .catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load students.'))
      .finally(() => setLoading(false))
  }, [])

  async function selectStudent(student) {
    setSelected(student)
    setError('')
    try {
      const [teachingResponse, learningResponse] = await Promise.all([
        api.get(`/api/skills/students/${student.Student_ID}/teaching-skills`),
        api.get(`/api/skills/students/${student.Student_ID}/learning-skills`),
      ])
      setTeaching(teachingResponse.data.teachingSkills)
      setLearning(learningResponse.data.learningSkills)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to load student skills.')
    }
  }

  const visible = students.filter((student) =>
    `${student.Full_Name} ${student.Department}`.toLowerCase().includes(search.toLowerCase()),
  )

  return (
    <div>
      <PageHeader title="Student Profiles" description="Browse students and their teaching and learning interests" />
      <ErrorState message={error} />

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={17} />
            <input value={search} onChange={(event) => setSearch(event.target.value)} className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm" placeholder="Search students" />
          </div>
          {loading ? <LoadingState /> : (
            <div className="max-h-[520px] space-y-2 overflow-y-auto">
              {visible.map((student) => (
                <button key={student.Student_ID} type="button" onClick={() => selectStudent(student)} className={`w-full rounded-lg p-3 text-left transition ${selected?.Student_ID === student.Student_ID ? 'bg-teal-50' : 'hover:bg-slate-50'}`}>
                  <p className="font-semibold text-slate-900">{student.Full_Name}</p>
                  <p className="mt-1 text-xs text-slate-500">{student.Department} • Semester {student.Semester}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          {!selected ? <LoadingState text="Select a student to view profile details." /> : (
            <>
              <div className="mb-6 border-b border-slate-100 pb-5">
                <h2 className="text-xl font-bold text-slate-900">{selected.Full_Name}</h2>
                <p className="mt-1 text-sm text-slate-500">{selected.Department} • Semester {selected.Semester}</p>
                <p className="mt-2 text-sm text-slate-600">{selected.Email}</p>
              </div>
              <div className="grid gap-5 md:grid-cols-2">
                <SkillList title="Teaching Skills" items={teaching} proficiency />
                <SkillList title="Learning Skills" items={learning} />
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

function SkillList({ title, items, proficiency = false }) {
  return (
    <div>
      <h3 className="mb-3 font-semibold text-slate-900">{title}</h3>
      <div className="space-y-2">
        {items.map((skill) => <div key={skill.Skill_ID} className="rounded-lg border border-slate-200 p-3"><p className="font-medium text-slate-800">{skill.Skill_Name}</p>{proficiency && <p className="mt-1 text-xs text-teal-700">{skill.Proficiency_Level}</p>}</div>)}
        {items.length === 0 && <p className="text-sm text-slate-500">No skills added.</p>}
      </div>
    </div>
  )
}

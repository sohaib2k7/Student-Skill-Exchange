import { useEffect, useState } from 'react'
import { ArrowRight, Plus, Search } from 'lucide-react'
import { Link } from 'react-router-dom'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { ErrorState, LoadingState } from '../components/ui'

export default function Dashboard() {
  const { student } = useAuth()
  const [summary, setSummary] = useState(null)
  const [sessions, setSessions] = useState([])
  const [received, setReceived] = useState([])
  const [learning, setLearning] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!student?.Student_ID) return

    Promise.all([
      api.get('/api/dashboard/summary'),
      api.get(`/api/sessions/student/${student.Student_ID}`),
      api.get(`/api/requests/students/${student.Student_ID}/received`),
      api.get(`/api/skills/students/${student.Student_ID}/learning-skills`),
    ]).then(([summaryRes, sessionRes, requestRes, learningRes]) => {
      setSummary(summaryRes.data.summary)
      setSessions(sessionRes.data.sessions.filter((item) => item.Session_Status !== 'Cancelled'))
      setReceived(requestRes.data.requests.filter((item) => item.Request_Status === 'Pending'))
      setLearning(learningRes.data.learningSkills)
    }).catch((requestError) => {
      setError(requestError.response?.data?.error || 'Unable to load dashboard information.')
    }).finally(() => setLoading(false))
  }, [student?.Student_ID])

  if (loading) return <LoadingState text="Loading dashboard..." />

  const upcoming = sessions
    .filter((item) => item.Session_Status === 'Scheduled')
    .sort((a, b) => new Date(a.Session_Date) - new Date(b.Session_Date))
    .slice(0, 4)

  return (
    <div>
      <div className="mb-7 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-sm text-slate-500">Student workspace</p>
          <h1 className="mt-1 text-2xl font-semibold text-slate-900">
            Good to see you, {student?.Full_Name?.split(' ')[0] || 'Student'}
          </h1>
        </div>
        <div className="flex gap-2">
          <Link to="/explore-skills" className="flex h-9 items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
            <Search size={16} /> Explore skills
          </Link>
          <Link to="/my-learning-skills" className="flex h-9 items-center gap-2 rounded-md bg-[#246b55] px-3.5 text-sm font-medium text-white hover:bg-[#1f5d49]">
            <Plus size={16} /> Add learning skill
          </Link>
        </div>
      </div>

      <ErrorState message={error} />

      {summary && (
        <div className="mb-6 grid grid-cols-2 border-y border-slate-200 bg-white lg:grid-cols-4">
          <SummaryItem label="Available skills" value={summary.Total_Skills} />
          <SummaryItem label="Pending requests" value={summary.Pending_Requests} />
          <SummaryItem label="Accepted requests" value={summary.Accepted_Requests} />
          <SummaryItem label="Completed sessions" value={summary.Completed_Sessions} />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(280px,.75fr)]">
        <section>
          <SectionHeader title="Upcoming sessions" to="/learning-sessions" />
          <div className="mt-3 overflow-hidden border-y border-slate-200 bg-white">
            {upcoming.length > 0 ? upcoming.map((session) => (
              <div key={session.Session_ID} className="flex gap-4 border-b border-slate-100 px-4 py-4 last:border-0">
                <div className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-md border border-slate-200 bg-[#f7f8f6]">
                  <span className="text-[10px] font-semibold uppercase text-slate-500">
                    {new Date(session.Session_Date).toLocaleString(undefined, { month: 'short' })}
                  </span>
                  <span className="text-sm font-semibold text-slate-900">
                    {new Date(session.Session_Date).getDate()}
                  </span>
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-slate-900">{session.Skill_Name}</p>
                  <p className="mt-1 text-sm text-slate-500">
                    {session.Meeting_Mode} · {new Date(session.Session_Date).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </p>
                </div>
                <p className="hidden text-right text-sm text-slate-500 sm:block">
                  {session.Sender_Student_ID === student.Student_ID ? session.Receiver_Name : session.Sender_Name}
                </p>
              </div>
            )) : (
              <EmptyRow title="No upcoming sessions" detail="Accepted requests can be scheduled from Learning Sessions." />
            )}
          </div>
        </section>

        <aside>
          <SectionHeader title="Pending requests" to="/exchange-requests" />
          <div className="mt-3 border-y border-slate-200 bg-white">
            {received.length > 0 ? received.slice(0, 4).map((request) => (
              <Link key={request.Request_ID} to="/exchange-requests" className="flex items-start gap-3 border-b border-slate-100 px-4 py-4 last:border-0 hover:bg-slate-50">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#eef3ef] text-xs font-semibold text-[#315c4b]">
                  {request.Sender_Name?.split(' ').map((part) => part[0]).slice(0, 2).join('')}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium text-slate-900">{request.Sender_Name}</p>
                  <p className="mt-1 truncate text-xs text-slate-500">Requests {request.Skill_Name}</p>
                </div>
                <ArrowRight size={15} className="mt-2 text-slate-400" />
              </Link>
            )) : (
              <EmptyRow title="No pending requests" detail="Incoming requests will appear here." />
            )}
          </div>
        </aside>
      </div>

      <section className="mt-8">
        <SectionHeader title="Skills you're learning" to="/my-learning-skills" />
        <div className="mt-3 border-y border-slate-200 bg-white">
          {learning.length > 0 ? learning.slice(0, 6).map((skill) => (
            <div key={skill.Skill_ID} className="flex items-center gap-3 border-b border-slate-100 px-4 py-3.5 last:border-0">
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-slate-900">{skill.Skill_Name}</p>
                <p className="text-xs text-slate-500">{skill.Category}</p>
              </div>
              <Link to="/explore-skills" className="text-xs font-medium text-[#246b55] hover:underline">Find a teacher</Link>
            </div>
          )) : (
            <EmptyRow title="No learning skills yet" detail="Add a skill to find matching teachers." />
          )}
        </div>
      </section>
    </div>
  )
}

function SummaryItem({ label, value }) {
  return (
    <div className="border-b border-r border-slate-100 px-4 py-4 last:border-r-0 sm:px-5">
      <p className="text-xl font-semibold text-slate-900">{value ?? 0}</p>
      <p className="mt-1 text-xs text-slate-500">{label}</p>
    </div>
  )
}

function SectionHeader({ title, to }) {
  return (
    <div className="flex items-center justify-between">
      <h2 className="text-sm font-semibold text-slate-900">{title}</h2>
      <Link to={to} className="flex items-center gap-1 text-xs font-medium text-[#246b55] hover:underline">
        View all <ArrowRight size={13} />
      </Link>
    </div>
  )
}

function EmptyRow({ title, detail }) {
  return (
    <div className="px-4 py-8 text-center">
      <p className="text-sm font-medium text-slate-700">{title}</p>
      <p className="mt-1 text-xs text-slate-500">{detail}</p>
    </div>
  )
}

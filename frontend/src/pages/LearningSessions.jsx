import { useEffect, useState } from 'react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { ErrorState, LoadingState, PageHeader } from '../components/ui'

export default function LearningSessions() {
  const { student } = useAuth()
  const [sessions, setSessions] = useState([])
  const [sentRequests, setSentRequests] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [form, setForm] = useState({ Request_ID: '', Session_Date: '', Duration_Minutes: 60, Meeting_Mode: 'Online', Meeting_Details: '' })

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [sessionsResponse, requestsResponse] = await Promise.all([
        api.get(`/api/sessions/student/${student.Student_ID}`),
        api.get(`/api/requests/students/${student.Student_ID}/sent`),
      ])
      setSessions(sessionsResponse.data.sessions)
      setSentRequests(requestsResponse.data.requests.filter((request) => request.Request_Status === 'Accepted'))
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to load sessions.')
    } finally { setLoading(false) }
  }

  useEffect(() => { if (student?.Student_ID) load() }, [student?.Student_ID])

  async function schedule(event) {
    event.preventDefault()
    setError('')
    try {
      await api.post('/api/sessions', { ...form, Request_ID: Number(form.Request_ID), Duration_Minutes: Number(form.Duration_Minutes) })
      setForm({ Request_ID: '', Session_Date: '', Duration_Minutes: 60, Meeting_Mode: 'Online', Meeting_Details: '' })
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to schedule session.')
    }
  }

  async function updateStatus(sessionId, Session_Status) {
    setError('')
    try { await api.patch(`/api/sessions/${sessionId}/status`, { Session_Status }); await load() }
    catch (requestError) { setError(requestError.response?.data?.error || 'Unable to update session.') }
  }

  return (
    <div>
      <PageHeader title="Learning Sessions" description="Schedule and manage learning sessions" />
      <ErrorState message={error} />

      <form onSubmit={schedule} className="mb-6 grid gap-3 rounded-lg border border-slate-200 bg-white p-4 md:grid-cols-2 xl:grid-cols-5">
        <select required value={form.Request_ID} onChange={(event) => setForm({ ...form, Request_ID: event.target.value })} className="h-11 rounded-lg border border-slate-300 px-3 text-sm"><option value="">Accepted request</option>{sentRequests.map((request) => <option key={request.Request_ID} value={request.Request_ID}>#{request.Request_ID} — {request.Skill_Name}</option>)}</select>
        <input required type="datetime-local" value={form.Session_Date} onChange={(event) => setForm({ ...form, Session_Date: event.target.value })} className="h-11 rounded-lg border border-slate-300 px-3 text-sm" />
        <input required type="number" min="1" value={form.Duration_Minutes} onChange={(event) => setForm({ ...form, Duration_Minutes: event.target.value })} className="h-11 rounded-lg border border-slate-300 px-3 text-sm" placeholder="Minutes" />
        <select value={form.Meeting_Mode} onChange={(event) => setForm({ ...form, Meeting_Mode: event.target.value })} className="h-11 rounded-lg border border-slate-300 px-3 text-sm"><option>Online</option><option>In-Person</option></select>
        <button type="submit" className="h-11 rounded-lg bg-teal-600 px-4 text-sm font-semibold text-white">Schedule</button>
      </form>

      {loading ? <LoadingState /> : (
        <div className="overflow-hidden border-y border-slate-200 bg-white">
          <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="border-b border-slate-200 bg-slate-50 text-slate-600"><tr><th className="px-5 py-3">Skill</th><th className="px-5 py-3">Participants</th><th className="px-5 py-3">Date</th><th className="px-5 py-3">Status</th><th className="px-5 py-3">Actions</th></tr></thead><tbody>{sessions.map((session) => (
            <tr key={session.Session_ID} className="border-b border-slate-100 last:border-0"><td className="px-5 py-4 font-medium text-slate-900">{session.Skill_Name}</td><td className="px-5 py-4 text-slate-600">{session.Sender_Name} / {session.Receiver_Name}</td><td className="px-5 py-4 text-slate-600">{new Date(session.Session_Date).toLocaleString()}</td><td className="px-5 py-4"><span className="text-xs font-semibold text-slate-700">{session.Session_Status}</span></td><td className="px-5 py-4"><div className="flex gap-2">{session.Session_Status === 'Scheduled' && <><button type="button" onClick={() => updateStatus(session.Session_ID, 'Completed')} className="rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">Complete</button><button type="button" onClick={() => updateStatus(session.Session_ID, 'Cancelled')} className="rounded-lg bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700">Cancel</button></>}</div></td></tr>
          ))}</tbody></table></div>
          {sessions.length === 0 && <p className="p-6 text-center text-sm text-slate-500">No learning sessions found.</p>}
        </div>
      )}
    </div>
  )
}

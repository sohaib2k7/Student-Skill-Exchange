import { useEffect, useState } from 'react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { ErrorState, LoadingState, PageHeader } from '../components/ui'

export default function Feedback() {
  const { student } = useAuth()
  const [sessions, setSessions] = useState([])
  const [feedback, setFeedback] = useState([])
  const [selectedSession, setSelectedSession] = useState('')
  const [rating, setRating] = useState(5)
  const [comment, setComment] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [sessionsResponse, feedbackResponse] = await Promise.all([
        api.get(`/api/sessions/student/${student.Student_ID}`),
        api.get(`/api/students/${student.Student_ID}/feedback`),
      ])
      setSessions(sessionsResponse.data.sessions.filter((session) => session.Session_Status === 'Completed'))
      setFeedback(feedbackResponse.data.feedback)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to load feedback.')
    } finally { setLoading(false) }
  }

  useEffect(() => { if (student?.Student_ID) load() }, [student?.Student_ID])

  async function submit(event) {
    event.preventDefault()
    setError('')
    try {
      await api.post(`/api/sessions/${selectedSession}/feedback`, {
        Student_ID: student.Student_ID,
        Rating: Number(rating),
        Comment: comment,
      })
      setSelectedSession('')
      setRating(5)
      setComment('')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to submit feedback.')
    }
  }

  return (
    <div>
      <PageHeader title="Feedback" description="Submit and view completed-session feedback" />
      <ErrorState message={error} />

      <form onSubmit={submit} className="mb-5 grid gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm md:grid-cols-[1fr_120px_2fr_auto]">
        <select required value={selectedSession} onChange={(event) => setSelectedSession(event.target.value)} className="h-11 rounded-lg border border-slate-300 px-3 text-sm">
          <option value="">Completed session</option>
          {sessions.map((session) => <option key={session.Session_ID} value={session.Session_ID}>#{session.Session_ID} — {session.Skill_Name}</option>)}
        </select>
        <select value={rating} onChange={(event) => setRating(event.target.value)} className="h-11 rounded-lg border border-slate-300 px-3 text-sm"><option value="5">5 - Excellent</option><option value="4">4 - Good</option><option value="3">3 - Average</option><option value="2">2 - Poor</option><option value="1">1 - Very poor</option></select>
        <input value={comment} onChange={(event) => setComment(event.target.value)} maxLength={500} className="h-11 rounded-lg border border-slate-300 px-3 text-sm" placeholder="Optional comment" />
        <button type="submit" className="h-11 rounded-lg bg-teal-600 px-4 text-sm font-semibold text-white">Submit</button>
      </form>

      {loading ? <LoadingState /> : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {feedback.map((item) => (
            <article key={item.Feedback_ID} className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"><div className="flex items-center justify-between"><span className="text-sm font-semibold text-slate-900">Session #{item.Session_ID}</span><span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">{item.Rating}/5</span></div><p className="mt-3 text-sm text-slate-600">{item.Comment || 'No comment.'}</p><p className="mt-4 text-xs text-slate-400">{new Date(item.Submitted_At).toLocaleString()}</p></article>
          ))}
          {feedback.length === 0 && <div className="md:col-span-2 xl:col-span-3"><LoadingState text="No feedback submitted." /></div>}
        </div>
      )}
    </div>
  )
}

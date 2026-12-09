import { useEffect, useState } from 'react'
import { Check, X } from 'lucide-react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { ErrorState, LoadingState, PageHeader } from '../components/ui'
import ConfirmDialog from '../components/ConfirmDialog'
import Toast from '../components/Toast'

export default function ExchangeRequests() {
  const { student } = useAuth()
  const [tab, setTab] = useState('received')
  const [requests, setRequests] = useState([])
  const [matches, setMatches] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')
  const [confirm, setConfirm] = useState(null)
  const [form, setForm] = useState({ Receiver_Student_ID: '', Skill_ID: '', Request_Message: '' })

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [received, sent, foundMatches] = await Promise.all([
        api.get(`/api/requests/students/${student.Student_ID}/received`),
        api.get(`/api/requests/students/${student.Student_ID}/sent`),
        api.get(`/api/requests/matches/${student.Student_ID}`),
      ])
      setRequests(tab === 'received' ? received.data.requests : sent.data.requests)
      setMatches(foundMatches.data.matches)
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to load exchange requests.')
    } finally { setLoading(false) }
  }

  useEffect(() => { if (student?.Student_ID) load() }, [student?.Student_ID, tab])

  async function changeStatus(requestId, action) {
    setError('')
    setConfirm(null)
    try {
      await api.patch(`/api/requests/${requestId}/${action}`)
      setToast(action === 'accept' ? 'Request accepted.' : 'Request rejected.')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.error || `Unable to ${action} request.`)
    }
  }

  async function sendRequest(event) {
    event.preventDefault()
    setError('')
    try {
      await api.post(`/api/requests/students/${student.Student_ID}`, {
        Receiver_Student_ID: Number(form.Receiver_Student_ID),
        Skill_ID: Number(form.Skill_ID),
        Request_Message: form.Request_Message,
      })
      setForm({ Receiver_Student_ID: '', Skill_ID: '', Request_Message: '' })
      setTab('sent')
      setToast('Exchange request sent.')
      await load()
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to send exchange request.')
    }
  }

  return (
    <div>
      <PageHeader title="Exchange requests" description="Review incoming requests and track requests you have sent" />
      <ErrorState message={error} />

      <form onSubmit={sendRequest} className="mb-6 rounded-lg border border-slate-200 bg-white p-4">
        <h2 className="mb-3 text-sm font-semibold text-slate-900">Send a request</h2>
        <div className="grid gap-3 md:grid-cols-[1fr_180px_minmax(220px,1.4fr)_auto]">
          <select required value={form.Receiver_Student_ID} onChange={(event) => {
            const value = event.target.value
            const match = matches.find((item) => String(item.Teacher_Student_ID) === value)
            setForm({ ...form, Receiver_Student_ID: value, Skill_ID: match ? String(match.Skill_ID) : '' })
          }} className="h-10 rounded-md border border-slate-300 px-3 text-sm"><option value="">Matched student</option>{matches.map((match) => <option key={`${match.Teacher_Student_ID}-${match.Skill_ID}`} value={match.Teacher_Student_ID}>{match.Teacher_Name} · {match.Skill_Name}</option>)}</select>
          <select required value={form.Skill_ID} onChange={(event) => setForm({ ...form, Skill_ID: event.target.value })} className="h-10 rounded-md border border-slate-300 px-3 text-sm"><option value="">Skill</option>{matches.map((match) => <option key={`${match.Skill_ID}-${match.Teacher_Student_ID}`} value={match.Skill_ID}>{match.Skill_Name}</option>)}</select>
          <input value={form.Request_Message} onChange={(event) => setForm({ ...form, Request_Message: event.target.value })} maxLength={500} className="h-10 rounded-md border border-slate-300 px-3 text-sm" placeholder="Short message (optional)" />
          <button type="submit" className="h-10 rounded-md bg-[#246b55] px-4 text-sm font-medium text-white hover:bg-[#1f5d49]">Send request</button>
        </div>
      </form>

      <div className="mb-3 flex border-b border-slate-200">
        {[['received', 'Received'], ['sent', 'Sent']].map(([value, label]) => (
          <button key={value} type="button" onClick={() => setTab(value)} className={`border-b-2 px-4 py-2.5 text-sm font-medium ${tab === value ? 'border-[#246b55] text-[#246b55]' : 'border-transparent text-slate-500 hover:text-slate-800'}`}>{label}</button>
        ))}
      </div>

      {loading ? <LoadingState /> : (
        <div className="overflow-hidden border-y border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-180 text-left text-sm">
              <thead className="bg-[#fafbfa] text-xs uppercase tracking-wide text-slate-500"><tr><th className="px-4 py-3 font-medium">{tab === 'received' ? 'From' : 'To'}</th><th className="px-4 py-3 font-medium">Skill</th><th className="px-4 py-3 font-medium">Message</th><th className="px-4 py-3 font-medium">Status</th><th className="px-4 py-3 text-right font-medium">Action</th></tr></thead>
              <tbody>{requests.map((request) => (
                <tr key={request.Request_ID} className="border-t border-slate-100"><td className="px-4 py-4 font-medium text-slate-900">{tab === 'received' ? request.Sender_Name : request.Receiver_Name}</td><td className="px-4 py-4 text-slate-700">{request.Skill_Name}</td><td className="max-w-xs px-4 py-4 text-slate-500">{request.Request_Message || '—'}</td><td className="px-4 py-4"><Status status={request.Request_Status} /></td><td className="px-4 py-4 text-right">{tab === 'received' && request.Request_Status === 'Pending' ? <div className="flex justify-end gap-2"><button type="button" onClick={() => setConfirm({ request, action: 'accept' })} className="inline-flex h-8 items-center gap-1.5 rounded-md bg-[#246b55] px-3 text-xs font-medium text-white"><Check size={14} /> Accept</button><button type="button" onClick={() => setConfirm({ request, action: 'reject' })} className="inline-flex h-8 items-center gap-1.5 rounded-md border border-slate-300 px-3 text-xs font-medium text-slate-700"><X size={14} /> Reject</button></div> : <span className="text-xs text-slate-400">No action</span>}</td></tr>
              ))}</tbody>
            </table>
          </div>
          {requests.length === 0 && <div className="py-12 text-center"><p className="text-sm font-medium text-slate-700">No {tab} requests</p><p className="mt-1 text-xs text-slate-500">Requests will appear here when available.</p></div>}
        </div>
      )}

      <ConfirmDialog open={Boolean(confirm)} title={confirm?.action === 'accept' ? 'Accept exchange request?' : 'Reject exchange request?'} description="This action changes the request status and cannot be reversed from this screen." confirmLabel={confirm?.action === 'accept' ? 'Accept request' : 'Reject request'} onCancel={() => setConfirm(null)} onConfirm={() => confirm && changeStatus(confirm.request.Request_ID, confirm.action)} />
      <Toast message={toast} onClose={() => setToast('')} />
    </div>
  )
}

function Status({ status }) {
  const colors = { Pending: 'bg-amber-50 text-amber-800', Accepted: 'bg-emerald-50 text-emerald-800', Rejected: 'bg-red-50 text-red-700', Cancelled: 'bg-slate-100 text-slate-600' }
  return <span className={`rounded px-2 py-1 text-xs font-medium ${colors[status] || 'bg-slate-100 text-slate-600'}`}>{status}</span>
}

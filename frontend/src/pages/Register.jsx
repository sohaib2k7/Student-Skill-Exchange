import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Sparkles, UserPlus } from 'lucide-react'
import api from '../services/api'

export default function Register() {
  const [form, setForm] = useState({
    Full_Name: '',
    Email: '',
    Password: '',
    Department: '',
    Semester: '',
  })
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const navigate = useNavigate()

  function updateField(field, value) {
    setForm((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    try {
      await api.post('/api/students/register', {
        ...form,
        Semester: Number(form.Semester),
      })
      navigate('/login', { state: { registered: true } })
    } catch (requestError) {
      const data = requestError.response?.data
      setError(data?.details?.join(' ') || data?.error || 'Unable to register.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
        <div className="mb-7 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-600 text-white">
            <Sparkles size={22} />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Create account</h1>
            <p className="text-sm text-slate-500">Join the student skill community</p>
          </div>
        </div>

        {error && <div className="mb-5 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="full-name">Full name</label>
            <input id="full-name" value={form.Full_Name} onChange={(event) => updateField('Full_Name', event.target.value)} className="h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" required />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="register-email">Email</label>
            <input id="register-email" type="email" value={form.Email} onChange={(event) => updateField('Email', event.target.value)} className="h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" required />
          </div>

          <div>
            <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="register-password">Password</label>
            <input id="register-password" type="password" value={form.Password} onChange={(event) => updateField('Password', event.target.value)} className="h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" minLength={8} maxLength={72} required />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="department">Department</label>
              <input id="department" value={form.Department} onChange={(event) => updateField('Department', event.target.value)} className="h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" required />
            </div>
            <div>
              <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="semester">Semester</label>
              <input id="semester" type="number" min="1" max="12" value={form.Semester} onChange={(event) => updateField('Semester', event.target.value)} className="h-11 w-full rounded-lg border border-slate-300 px-3 outline-none focus:border-teal-500 focus:ring-2 focus:ring-teal-100" required />
            </div>
          </div>

          <button type="submit" disabled={loading} className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-teal-600 font-semibold text-white hover:bg-teal-700 disabled:opacity-60">
            <UserPlus size={18} />
            {loading ? 'Creating account...' : 'Create account'}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">Already have an account? <Link to="/login" className="font-semibold text-teal-700">Sign in</Link></p>
      </div>
    </div>
  )
}

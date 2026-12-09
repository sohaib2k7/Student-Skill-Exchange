import { useEffect, useState } from 'react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { ErrorState, LoadingState, PageHeader } from '../components/ui'
import Toast from '../components/Toast'

export default function MyProfile() {
  const { student, login, token } = useAuth()
  const [form, setForm] = useState({ Full_Name: '', Email: '', Department: '', Semester: '' })
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [toast, setToast] = useState('')

  useEffect(() => {
    if (!student?.Student_ID) return

    api.get(`/api/students/${student.Student_ID}`)
      .then((response) => {
        const profile = response.data.student
        setForm({
          Full_Name: profile.Full_Name,
          Email: profile.Email,
          Department: profile.Department,
          Semester: String(profile.Semester),
        })
      })
      .catch((requestError) => setError(requestError.response?.data?.error || 'Unable to load profile.'))
      .finally(() => setLoading(false))
  }, [student?.Student_ID])

  async function handleSubmit(event) {
    event.preventDefault()
    setError('')

    if (!form.Full_Name.trim() || !form.Email.trim() || !form.Department.trim()) {
      setError('Full name, email, and department are required.')
      return
    }

    setSaving(true)
    try {
      const response = await api.put(`/api/students/${student.Student_ID}`, {
        ...form,
        Semester: Number(form.Semester),
      })
      login({ token, student: response.data.student })
      setToast('Profile updated successfully.')
    } catch (requestError) {
      setError(requestError.response?.data?.error || 'Unable to update profile.')
    } finally {
      setSaving(false)
    }
  }

  if (loading) return <LoadingState text="Loading profile..." />

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="My profile" description="Manage your account and university details" />
      <ErrorState message={error} />

      <form onSubmit={handleSubmit} className="rounded-lg border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-5 py-4">
          <h2 className="text-sm font-semibold text-slate-900">Personal information</h2>
        </div>
        <div className="grid gap-5 p-5 sm:grid-cols-2">
          <label className="text-sm font-medium text-slate-700">
            Full name
            <input value={form.Full_Name} onChange={(event) => setForm({ ...form, Full_Name: event.target.value })} maxLength={100} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Email
            <input type="email" value={form.Email} onChange={(event) => setForm({ ...form, Email: event.target.value })} maxLength={255} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Department
            <input value={form.Department} onChange={(event) => setForm({ ...form, Department: event.target.value })} maxLength={100} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
          </label>
          <label className="text-sm font-medium text-slate-700">
            Semester
            <input type="number" min="1" max="12" value={form.Semester} onChange={(event) => setForm({ ...form, Semester: event.target.value })} className="mt-2 h-10 w-full rounded-md border border-slate-300 px-3 text-sm outline-none focus:border-teal-700 focus:ring-2 focus:ring-teal-100" />
          </label>
        </div>
        <div className="flex justify-end border-t border-slate-200 px-5 py-4">
          <button type="submit" disabled={saving} className="h-9 rounded-md bg-teal-700 px-4 text-sm font-semibold text-white hover:bg-teal-800 disabled:opacity-50">
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>

      <Toast message={toast} onClose={() => setToast('')} />
    </div>
  )
}

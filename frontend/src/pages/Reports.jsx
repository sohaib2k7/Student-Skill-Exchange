import { useEffect, useState } from 'react'
import api from '../services/api'
import { ErrorState, LoadingState, PageHeader } from '../components/ui'

export default function Reports() {
  const [popular, setPopular] = useState([])
  const [taught, setTaught] = useState([])
  const [rated, setRated] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    Promise.all([
      api.get('/api/dashboard/popular-learning-skills?limit=10'),
      api.get('/api/dashboard/most-taught-skills?limit=10'),
      api.get('/api/dashboard/highest-rated-teachers?limit=10'),
    ]).then(([popularResponse, taughtResponse, ratedResponse]) => {
      setPopular(popularResponse.data.skills)
      setTaught(taughtResponse.data.skills)
      setRated(ratedResponse.data.students)
    }).catch((requestError) => {
      setError(requestError.response?.data?.error || 'Unable to load reports.')
    }).finally(() => setLoading(false))
  }, [])

  return (
    <div>
      <PageHeader title="Reports" description="Database activity and feedback reports" />
      <ErrorState message={error} />
      {loading ? <LoadingState /> : (
        <div className="grid gap-5 xl:grid-cols-2">
          <ReportCard title="Most Popular Learning Skills" headers={['Skill', 'Learners']} rows={popular.map((item) => [item.Skill_Name, item.Total_Learners])} />
          <ReportCard title="Most Taught Skills" headers={['Skill', 'Teachers']} rows={taught.map((item) => [item.Skill_Name, item.Total_Teaching_Students])} />
          <div className="xl:col-span-2"><ReportCard title="Highest-Rated Students" headers={['Student', 'Average', 'Feedback']} rows={rated.map((item) => [item.Full_Name, Number(item.Average_Rating).toFixed(2), item.Total_Feedback])} /></div>
        </div>
      )}
    </div>
  )
}

function ReportCard({ title, headers, rows }) {
  return (
    <div className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
      <h2 className="border-b border-slate-200 px-5 py-4 font-semibold text-slate-900">{title}</h2>
      <div className="overflow-x-auto"><table className="w-full text-left text-sm"><thead className="bg-slate-50 text-slate-600"><tr>{headers.map((header) => <th key={header} className="px-5 py-3">{header}</th>)}</tr></thead><tbody>{rows.map((row, index) => <tr key={index} className="border-t border-slate-100">{row.map((cell, cellIndex) => <td key={cellIndex} className="px-5 py-3 text-slate-700">{cell}</td>)}</tr>)}</tbody></table></div>
    </div>
  )
}

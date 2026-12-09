export default function PlaceholderPage({ title }) {
  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">This page will use the connected backend APIs.</p>
    </div>
  )
}

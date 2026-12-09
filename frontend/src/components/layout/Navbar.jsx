import { Menu, ChevronDown } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

export default function Navbar({ onMenuClick }) {
  const { student } = useAuth()
  const initials = student?.Full_Name
    ? student.Full_Name.split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()
    : 'ST'

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center border-b border-slate-200/90 bg-white px-4 md:px-6">
      <button
        type="button"
        className="mr-3 rounded-md p-2 text-slate-600 hover:bg-slate-100 md:hidden"
        onClick={onMenuClick}
        aria-label="Open navigation"
      >
        <Menu size={19} />
      </button>

      <div className="ml-auto flex items-center gap-3">
        <Link
          to="/my-profile"
          className="flex items-center gap-2 rounded-md px-1.5 py-1 hover:bg-slate-50"
          aria-label="Open my profile"
        >
          <div className="flex h-8 w-8 items-center justify-center rounded-full bg-[#dfe9e4] text-xs font-semibold text-[#315c4b]">
            {initials}
          </div>
          <div className="hidden text-right sm:block">
            <p className="max-w-36 truncate text-sm font-semibold text-slate-800">
              {student?.Full_Name || 'Student'}
            </p>
            <p className="text-xs text-slate-500">Student account</p>
          </div>
          <ChevronDown size={15} className="hidden text-slate-400 sm:block" />
        </Link>
      </div>
    </header>
  )
}

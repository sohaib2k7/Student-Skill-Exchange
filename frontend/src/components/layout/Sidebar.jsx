import {
  LayoutDashboard,
  Users,
  Sparkles,
  GraduationCap,
  Handshake,
  CalendarDays,
  MessageSquareText,
  BarChart3,
  UserRound,
  LogOut,
  X,
} from 'lucide-react'
import { NavLink } from 'react-router-dom'
import { useAuth } from '../../context/AuthContext'

const links = [
  { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/student-profiles', label: 'Student Profiles', icon: Users },
  { to: '/explore-skills', label: 'Explore Skills', icon: Sparkles },
  { to: '/my-teaching-skills', label: 'Teaching Skills', icon: GraduationCap },
  { to: '/my-learning-skills', label: 'Learning Skills', icon: Sparkles },
  { to: '/exchange-requests', label: 'Requests', icon: Handshake },
  { to: '/learning-sessions', label: 'Sessions', icon: CalendarDays },
  { to: '/feedback', label: 'Feedback', icon: MessageSquareText },
  { to: '/reports', label: 'Reports', icon: BarChart3 },
  { to: '/profile', label: 'My Profile', icon: UserRound },
]

export default function Sidebar({ open, onClose }) {
  const { logout } = useAuth()

  return (
    <>
      {open && (
        <button
          type="button"
          className="fixed inset-0 z-40 bg-slate-950/40 md:hidden"
          onClick={onClose}
          aria-label="Close navigation"
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-56 flex-col border-r border-slate-200 bg-white transition-transform md:static md:translate-x-0 ${open ? 'translate-x-0' : '-translate-x-full'}`}
      >
        <div className="flex h-16 items-center justify-between px-5">
          <NavLink to="/dashboard" className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-teal-600 text-white">
              <Sparkles size={19} />
            </div>
            <span className="font-bold text-slate-900">Skill Exchange</span>
          </NavLink>
          <button
            type="button"
            className="rounded-lg p-2 text-slate-500 md:hidden"
            onClick={onClose}
            aria-label="Close navigation"
          >
            <X size={20} />
          </button>
        </div>

        <nav className="flex-1 space-y-1 px-3 py-4">
          {links.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              onClick={onClose}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-teal-50 text-teal-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <Icon size={19} />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-200 p-3">
          <button
            type="button"
            onClick={logout}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-red-50 hover:text-red-600"
          >
            <LogOut size={19} />
            Log out
          </button>
        </div>
      </aside>
    </>
  )
}

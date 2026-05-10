import { NavLink, Outlet } from 'react-router-dom'
import { LayoutDashboard, Table2, Settings, ScrollText, Layers, FileText } from 'lucide-react'
import clsx from 'clsx'

const nav = [
  { to: '/dashboard',    label: 'Dashboard',    icon: LayoutDashboard },
  { to: '/apis',         label: 'APIs',         icon: Table2 },
  { to: '/reports',      label: 'Reports',      icon: FileText },
  { to: '/configuration',label: 'Configuration',icon: Settings },
  { to: '/logs',         label: 'Logs',         icon: ScrollText },
]

export default function Layout() {
  return (
    <div className="flex h-screen overflow-hidden">
      {/* Sidebar */}
      <aside className="w-56 bg-gray-900 text-white flex flex-col shrink-0">
        <div className="flex items-center gap-2 px-5 py-4 border-b border-gray-700">
          <Layers className="w-6 h-6 text-blue-400" />
          <span className="font-bold text-lg leading-tight">Super API<br/>Manager</span>
        </div>
        <nav className="flex-1 py-4">
          {nav.map(({ to, label, icon: Icon }) => (
            <NavLink
              key={to}
              to={to}
              className={({ isActive }) =>
                clsx('flex items-center gap-3 px-5 py-2.5 text-sm transition-colors',
                  isActive ? 'bg-blue-600 text-white' : 'text-gray-300 hover:bg-gray-800')
              }
            >
              <Icon className="w-4 h-4" />
              {label}
            </NavLink>
          ))}
        </nav>
        <div className="px-5 py-3 border-t border-gray-700 text-xs text-gray-500">
          v1.0.0
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 overflow-auto">
        <Outlet />
      </main>
    </div>
  )
}

import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  LayoutDashboard, Users, CalendarDays, Settings,
  LogOut, X, GraduationCap, Bell, MessageSquare
} from 'lucide-react';
import { useAuth } from '@/lib/AuthContext';

const adminLinks = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/students', icon: Users, label: 'Students' },
  { to: '/programs', icon: CalendarDays, label: 'Program Management' },
  { to: '/notifications', icon: Bell, label: 'Notifications' },
  { to: '/ai', icon: MessageSquare, label: 'AI Assistant' },
  { to: '/users', icon: Users, label: 'Users' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

const studentLinks = [
  { to: '/', icon: LayoutDashboard, label: 'Dashboard' },
  { to: '/programs', icon: CalendarDays, label: 'Program Management' },
  { to: '/notifications', icon: Bell, label: 'Notifications' },
  { to: '/ai', icon: MessageSquare, label: 'AI Assistant' },
  { to: '/settings', icon: Settings, label: 'Settings' },
];

export default function Sidebar({ isAdmin, open, onClose }) {
  const location = useLocation();
  const { logout } = useAuth();
  const links = isAdmin ? adminLinks : studentLinks;

  const handleLogout = () => {
    logout();
  };

  return (
    <>
      {open && (
        <div className="fixed inset-0 bg-black/50 z-40 lg:hidden" onClick={onClose} />
      )}
      <aside className={`
        fixed top-0 left-0 z-50 h-full w-64 bg-sidebar text-sidebar-foreground
        flex flex-col transition-transform duration-300 ease-in-out
        lg:translate-x-0 lg:static lg:z-auto
        ${open ? 'translate-x-0' : '-translate-x-full'}
      `}>
        <div className="flex items-center justify-between px-6 py-5 border-b border-sidebar-border">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-lg bg-sidebar-primary flex items-center justify-center">
              <GraduationCap className="w-5 h-5 text-sidebar-primary-foreground" />
            </div>
            <div>
              <h1 className="font-bold text-sm leading-tight">SIM Program Tracker</h1>
              <p className="text-[10px] text-sidebar-foreground/60 leading-tight">Program Management</p>
            </div>
          </div>
          <button onClick={onClose} className="lg:hidden p-1 rounded hover:bg-sidebar-accent">
            <X className="w-4 h-4" />
          </button>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
          {links.map(link => {
            const isPrograms = link.to === '/programs' && (location.pathname === '/programs' || location.pathname.startsWith('/programs/'));
            const active = location.pathname === link.to || isPrograms;
            return (
              <Link
                key={link.to}
                to={link.to}
                onClick={onClose}
                className={`
                  flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-all
                  ${active
                    ? 'bg-sidebar-primary text-sidebar-primary-foreground shadow-md'
                    : 'text-sidebar-foreground/70 hover:bg-sidebar-accent hover:text-sidebar-foreground'
                  }
                `}
              >
                <link.icon className="w-4 h-4 flex-shrink-0" />
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="p-3 border-t border-sidebar-border">
          <button
            onClick={handleLogout}
            className="flex items-center gap-3 px-3 py-2.5 w-full rounded-lg text-sm font-medium text-sidebar-foreground/70 hover:bg-destructive/20 hover:text-red-400 transition-all"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>
    </>
  );
}
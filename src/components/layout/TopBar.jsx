import React from 'react';
import { Menu, Moon, Sun } from 'lucide-react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

export default function TopBar({ user, dark, onToggleTheme, onMenuClick }) {
  const initials = (user?.full_name || 'U').split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  return (
    <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-xl border-b border-border px-4 lg:px-6 h-16 flex items-center justify-between">
      <button onClick={onMenuClick} className="lg:hidden p-2 rounded-lg hover:bg-accent">
        <Menu className="w-5 h-5" />
      </button>

      <div className="hidden lg:block">
        <h2 className="text-sm font-semibold text-foreground">
          Welcome back, {user?.full_name || 'User'}
        </h2>
        <p className="text-xs text-muted-foreground capitalize">{user?.role || 'student'} Portal</p>
      </div>

      <div className="flex items-center gap-2">
        <button
          onClick={onToggleTheme}
          className="p-2 rounded-lg hover:bg-accent transition-colors"
        >
          {dark ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
        </button>

        <div className="flex items-center gap-2 pl-2 border-l border-border">
          <Avatar className="h-8 w-8">
            <AvatarFallback className="bg-primary text-primary-foreground text-xs font-semibold">
              {initials}
            </AvatarFallback>
          </Avatar>
          <div className="hidden sm:block">
            <p className="text-sm font-medium leading-tight">{user?.full_name || 'User'}</p>
            <p className="text-[11px] text-muted-foreground">{user?.email}</p>
          </div>
        </div>
      </div>
    </header>
  );
}
import React from 'react';
import { useOutletContext } from 'react-router-dom';
import { useToast } from '@/components/ui/use-toast';
import PageHeader from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Info, SunMoon } from 'lucide-react';
import useTheme from '@/hooks/useTheme';

export default function Settings() {
  const { user } = useOutletContext();
  const { dark, toggle } = useTheme();
  const { toast } = useToast();

  const handleToggleTheme = () => {
    toggle();
    toast({ title: `Switched to ${dark ? 'light' : 'dark'} mode` });
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Settings" subtitle="Manage your account preferences" />

      <div className="grid gap-4 lg:grid-cols-[1.5fr_0.9fr]">
        <div className="bg-card rounded-xl border border-border p-6 space-y-6">
          <div>
            <h2 className="text-lg font-semibold">Account</h2>
            <p className="text-sm text-muted-foreground mt-1">Your profile information and role.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Name</p>
              <p className="text-sm font-medium">{user?.full_name || 'N/A'}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Email</p>
              <p className="text-sm font-medium">{user?.email || 'N/A'}</p>
            </div>
            <div className="space-y-1">
              <p className="text-xs text-muted-foreground">Role</p>
              <p className="text-sm font-medium capitalize">{user?.role || 'student'}</p>
            </div>
          </div>
        </div>

        <div className="bg-card rounded-xl border border-border p-6 space-y-4">
          <div className="flex items-center gap-3">
            <SunMoon className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-lg font-semibold">Theme</h2>
              <p className="text-sm text-muted-foreground">Switch between light and dark mode for your interface.</p>
            </div>
          </div>
          <Button onClick={handleToggleTheme}>{dark ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</Button>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border p-6 flex items-start gap-4">
        <div className="p-3 rounded-lg bg-primary/10 text-primary">
          <Info className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-sm font-semibold">More settings coming soon</h3>
          <p className="text-sm text-muted-foreground">This section will grow as the application adds preferences and account controls.</p>
        </div>
      </div>
    </div>
  );
}

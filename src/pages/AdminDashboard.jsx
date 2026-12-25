import { api } from '@/api/apiClient';
import React, { useState, useEffect } from 'react';

import { Users, Bell, CalendarDays, Trophy, ListChecks } from 'lucide-react';
import StatCard from '@/components/common/StatCard';
import PageHeader from '@/components/common/PageHeader';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, PieChart, Pie, Cell } from 'recharts';
import { useToast } from '@/components/ui/use-toast';

const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899'];

export default function AdminDashboard() {
  const [stats, setStats] = useState({
    students: 0,
    totalPrograms: 0,
    upcomingPrograms: 0,
    ongoingPrograms: 0,
    completedPrograms: 0,
    totalParticipants: 0,
    notifications: 0,
  });
  const [deptData, setDeptData] = useState([]);
  const [monthData, setMonthData] = useState([]);
  const [programs, setPrograms] = useState([]);
  const [recentPrograms, setRecentPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const { toast } = useToast();

  useEffect(() => {
    async function load() {
      try {
        const [students, programs, notifications] = await Promise.all([
          api.entities.Student.list('-created_date', 50),
          api.entities.Program.filter({}, '-start_date', 200),
          api.entities.Notification.list('-created_date', 10),
        ]);

        const programList = Array.isArray(programs) ? programs : (programs?.data || []);
        const participants = programList.reduce((sum, program) => sum + (program._count?.participants || 0), 0);
        const upcomingPrograms = programList.filter(program => program.status === 'Upcoming').length;
        const ongoingPrograms = programList.filter(program => program.status === 'Ongoing').length;
        const completedPrograms = programList.filter(program => program.status === 'Completed').length;

        setStats({
          students: students.length,
          totalPrograms: programList.length,
          upcomingPrograms,
          ongoingPrograms,
          completedPrograms,
          totalParticipants: participants,
          notifications: notifications.length,
        });

        const deptCounts = programList.reduce((acc, program) => {
          if (!program.department) return acc;
          acc[program.department] = (acc[program.department] || 0) + 1;
          return acc;
        }, {});
        setDeptData(Object.entries(deptCounts).map(([name, value]) => ({ name, value })));

        const monthCounts = programList.reduce((acc, program) => {
          const date = new Date(program.start_date);
          const month = date.toLocaleString('default', { month: 'short', year: 'numeric' });
          acc[month] = (acc[month] || 0) + 1;
          return acc;
        }, {});
        setMonthData(Object.entries(monthCounts).map(([name, value]) => ({ name, value })).sort((a, b) => new Date(a.name) - new Date(b.name)));

        setPrograms(programList);
        setRecentPrograms(programList.slice(0, 5));
      } catch (err) {
        toast({ title: 'Unable to load dashboard data', description: err.message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [toast]);


  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader title="Admin Dashboard" subtitle="Program management and participation overview" />

      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
        <StatCard icon={CalendarDays} label="Total Programs" value={stats.totalPrograms} color="primary" />
        <StatCard icon={ListChecks} label="Upcoming Programs" value={stats.upcomingPrograms} color="secondary" />
        <StatCard icon={Trophy} label="Ongoing Programs" value={stats.ongoingPrograms} color="success" />
        <StatCard icon={Users} label="Completed Programs" value={stats.completedPrograms} color="warning" />
        <StatCard icon={Users} label="Total Participants" value={stats.totalParticipants} color="accent" />
        <StatCard icon={Bell} label="Active Notifications" value={stats.notifications} color="purple" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="bg-card rounded-xl border border-border p-5">
          <h3 className="text-sm font-semibold mb-4">Programs by Department</h3>
          {deptData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <BarChart data={deptData}>
                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" />
                <XAxis dataKey="name" tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <YAxis tick={{ fontSize: 12 }} stroke="hsl(var(--muted-foreground))" />
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="value" radius={[6, 6, 0, 0]} fill={COLORS[0]}>
                  {deptData.map((_, i) => (
                    <Cell key={i} fill={COLORS[i % COLORS.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-12">No program data available yet.</p>
          )}
        </div>

        <div className="bg-card rounded-xl border border-border p-5">
          <h3 className="text-sm font-semibold mb-4">Programs by Month</h3>
          {monthData.length > 0 ? (
            <ResponsiveContainer width="100%" height={250}>
              <PieChart>
                <Pie data={monthData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={90} label>
                  {monthData.map((entry, index) => (
                    <Cell key={entry.name} fill={COLORS[index % COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  contentStyle={{
                    backgroundColor: 'hsl(var(--card))',
                    border: '1px solid hsl(var(--border))',
                    borderRadius: '8px',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-12">No program dates available yet.</p>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <div className="bg-card rounded-xl border border-border p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="text-sm font-semibold">Recent Programs</h3>
              <p className="text-sm text-muted-foreground">Latest created programs and status.</p>
            </div>
          </div>
          {recentPrograms.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-muted/50 border-b border-border">
                    <th className="text-left py-3 px-3 font-medium text-muted-foreground">Name</th>
                    <th className="text-left py-3 px-3 font-medium text-muted-foreground hidden lg:table-cell">Department</th>
                    <th className="text-left py-3 px-3 font-medium text-muted-foreground">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {recentPrograms.map(program => (
                    <tr key={program.id} className="border-b border-border/50 hover:bg-accent/30 transition-colors">
                      <td className="py-3 px-3 font-medium">{program.program_name}</td>
                      <td className="py-3 px-3 hidden lg:table-cell">{program.department}</td>
                      <td className="py-3 px-3 capitalize">{program.status}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-12">No programs created yet.</p>
          )}
        </div>

      </div>
    </div>
  );
}

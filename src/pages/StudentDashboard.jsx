import { api } from '@/api/apiClient';
import React, { useState, useEffect } from 'react';
import { useOutletContext } from 'react-router-dom';
import { User, Award, Users, Trophy } from 'lucide-react';
import StatCard from '@/components/common/StatCard';
import PageHeader from '@/components/common/PageHeader';

export default function StudentDashboard() {
  const { user } = useOutletContext();
  const [student, setStudent] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [studentRecord, notifs] = await Promise.all([
          api.entities.Student.getMine(),
          api.entities.Notification.list('-created_date', 5),
        ]);
        setStudent(studentRecord);
        setNotifications(notifs || []);
      } catch (err) {
        console.error(err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, [user]);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!student) {
    return (
      <div className="flex flex-col items-center justify-center h-64 text-center">
        <User className="w-12 h-12 text-muted-foreground mb-3" />
        <h2 className="text-xl font-semibold">Profile Not Found</h2>
        <p className="text-sm text-muted-foreground mt-2">Your student profile has not been linked yet. Please contact an administrator.</p>
      </div>
    );
  }

  const programCount = student.programParticipants?.length || 0;
  const wins = student.programParticipants?.filter(p => p.participation_status === 'Winner').length || 0;
  const runnerUp = student.programParticipants?.filter(p => p.participation_status === 'Runner Up').length || 0;
  const certificates = student.programParticipants?.filter(p => ['Attended', 'Winner', 'Runner Up'].includes(p.participation_status)).length || 0;

  return (
    <div className="space-y-6">
      <PageHeader title={`Hello, ${student.name}`} subtitle={`${student.department} � Semester ${student.semester} � Batch ${student.batch}`} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard icon={Users} label="Programs Participated" value={programCount} color="primary" />
        <StatCard icon={Trophy} label="Wins" value={wins} color="success" />
        <StatCard icon={Trophy} label="Runner Up" value={runnerUp} color="warning" />
        <StatCard icon={Award} label="Certificates Earned" value={certificates} color="purple" />
      </div>

      <div className="bg-card rounded-xl border border-border p-6">
        <h3 className="text-sm font-semibold mb-4">Profile Information</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {[
            ['Student ID', student.student_id],
            ['Name', student.name],
            ['Email', student.email],
            ['Phone', student.phone || '�'],
            ['Department', student.department],
            ['Semester', student.semester],
            ['Batch', student.batch],
            ['Status', student.status || 'active'],
          ].map(([label, value]) => (
            <div key={label} className="space-y-1">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-sm font-medium">{value}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border p-5">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="text-sm font-semibold">Participated Programs</h3>
            <p className="text-xs text-muted-foreground">Review your recent program participation history.</p>
          </div>
        </div>

        {programCount === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">You have not participated in any programs yet.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 border-b border-border">
                  <th className="text-left py-3 px-3 font-medium text-muted-foreground">Program</th>
                  <th className="text-left py-3 px-3 font-medium text-muted-foreground hidden md:table-cell">Date</th>
                  <th className="text-left py-3 px-3 font-medium text-muted-foreground">Role</th>
                  <th className="text-left py-3 px-3 font-medium text-muted-foreground">Status</th>
                </tr>
              </thead>
              <tbody>
                {student.programParticipants.map(part => (
                  <tr key={part.id} className="border-b border-border/50 hover:bg-accent/30 transition-colors">
                    <td className="py-3 px-3 font-medium">{part.program?.program_name}</td>
                    <td className="py-3 px-3 hidden md:table-cell">{part.program ? new Date(part.program.start_date).toLocaleDateString() : '�'}</td>
                    <td className="py-3 px-3">{part.role}</td>
                    <td className="py-3 px-3 capitalize">{part.participation_status}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="bg-card rounded-xl border border-border p-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold">Recent Notifications</h3>
            <p className="text-xs text-muted-foreground">Latest announcements and program updates for you.</p>
          </div>
        </div>
        {notifications.length === 0 ? (
          <div className="py-12 text-center text-sm text-muted-foreground">No notifications available.</div>
        ) : (
          <div className="space-y-3 mt-4">
            {notifications.map(notification => (
              <div key={notification.id} className="rounded-xl border border-border p-4 bg-accent/50">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="font-medium">{notification.title}</p>
                    <p className="text-xs text-muted-foreground mt-1">{notification.type?.replace(/_/g, ' ')}</p>
                  </div>
                  <span className="text-[10px] uppercase text-muted-foreground">{new Date(notification.created_date).toLocaleDateString()}</span>
                </div>
                <p className="text-sm text-muted-foreground mt-3">{notification.message}</p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

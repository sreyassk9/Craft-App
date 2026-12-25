import { api } from '@/api/apiClient';
import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate, useOutletContext } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useToast } from '@/components/ui/use-toast';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import { Edit3, Trash2, Bell, UserPlus } from 'lucide-react';

const PARTICIPATION_STATUS = ['Registered', 'Confirmed', 'Attended', 'Absent', 'Winner', 'Runner Up'];

const notificationTypes = [
  { value: 'general', label: 'General Announcement' },
  { value: 'program_registration', label: 'Program Registration' },
  { value: 'reminder', label: 'Reminder' },
  { value: 'schedule_update', label: 'Schedule Update' },
  { value: 'venue_change', label: 'Venue Change' },
  { value: 'result_announcement', label: 'Result Announcement' },
];

const initialParticipantForm = {
  student_id: '',
  role: 'Participant',
  participation_status: 'Registered',
  remarks: '',
};

const initialNotification = {
  title: '',
  message: '',
  type: 'general',
};

export default function ProgramDetails() {
  const { isAdmin } = useOutletContext();
  const { id } = useParams();
  const navigate = useNavigate();
  const [program, setProgram] = useState(null);
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [participantSearch, setParticipantSearch] = useState('');
  const [participantDialog, setParticipantDialog] = useState(false);
  const [participantEditing, setParticipantEditing] = useState(null);
  const [participantForm, setParticipantForm] = useState(initialParticipantForm);
  const [studentQuery, setStudentQuery] = useState('');
  const [notificationDialog, setNotificationDialog] = useState(false);
  const [notificationForm, setNotificationForm] = useState(initialNotification);
  const [savingParticipant, setSavingParticipant] = useState(false);
  const [sendingNotification, setSendingNotification] = useState(false);
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const { toast } = useToast();

  const loadProgram = async () => {
    setLoading(true);
    try {
      const programPromise = api.entities.Program.getDetails(id);
      const studentPromise = isAdmin ? api.entities.Student.list('-created_date', 200) : Promise.resolve([]);
      const [programData, studentList] = await Promise.all([programPromise, studentPromise]);
      setProgram(programData);
      setStudents(studentList);
    } catch (error) {
      toast({ title: 'Unable to load program', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProgram();
  }, [id, isAdmin]);

  useEffect(() => {
    if (!participantDialog) setStudentQuery('');
  }, [participantDialog]);

  const participants = useMemo(() => {
    if (!program?.participants) return [];
    return program.participants.filter(part => {
      const query = participantSearch.toLowerCase();
      if (!query) return true;
      return [part.student?.name, part.student?.student_id, part.student?.department, part.student?.email]
        .filter(Boolean)
        .some(value => value.toLowerCase().includes(query));
    });
  }, [participantSearch, program]);

  const openParticipantDialog = (participant = null) => {
    if (participant) {
      setParticipantEditing(participant);
      setParticipantForm({
        student_id: participant.student_id,
        role: participant.role,
        participation_status: participant.participation_status,
        remarks: participant.remarks || '',
      });
    } else {
      setParticipantEditing(null);
      setParticipantForm(initialParticipantForm);
    }
    setParticipantDialog(true);
  };

  const handleParticipantSave = async (e) => {
    e.preventDefault();
    setSavingParticipant(true);
    try {
      const payload = {
        student_id: participantForm.student_id,
        role: participantForm.role,
        participation_status: participantForm.participation_status,
        remarks: participantForm.remarks,
      };
      if (participantEditing) {
        await api.entities.Program.updateParticipant(id, participantEditing.id, payload);
        toast({ title: 'Participant updated' });
      } else {
        await api.entities.Program.addParticipant(id, payload);
        toast({ title: 'Participant added' });
      }
      setParticipantDialog(false);
      loadProgram();
    } catch (error) {
      toast({ title: 'Unable to save participant', description: error.message, variant: 'destructive' });
    } finally {
      setSavingParticipant(false);
    }
  };

  const handleRemoveParticipant = async (participant) => {
    if (!window.confirm(`Remove ${participant.student?.name || 'this student'} from the program?`)) return;
    try {
      await api.entities.Program.removeParticipant(id, participant.id);
      toast({ title: 'Participant removed' });
      loadProgram();
    } catch (error) {
      toast({ title: 'Unable to remove participant', description: error.message, variant: 'destructive' });
    }
  };

  const handleSendNotification = async (e) => {
    e.preventDefault();
    setSendingNotification(true);
    try {
      await api.entities.Notification.create({
        title: notificationForm.title,
        message: notificationForm.message,
        type: notificationForm.type,
        target_program_id: id,
      });
      toast({ title: 'Notification sent to program participants' });
      setNotificationDialog(false);
      setNotificationForm(initialNotification);
    } catch (error) {
      toast({ title: 'Unable to send notification', description: error.message, variant: 'destructive' });
    } finally {
      setSendingNotification(false);
    }
  };

  const handleProgramDelete = async () => {
    try {
      await api.entities.Program.delete(program.id);
      toast({ title: 'Program deleted' });
      navigate('/programs');
    } catch (error) {
      toast({ title: 'Unable to delete program', description: error.message, variant: 'destructive' });
    }
  };

  if (loading) {
    return (
      <div className="flex justify-center py-20"><div className="w-9 h-9 border-4 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
    );
  }

  if (!program) {
    return <EmptyState title="Program not found" message="This program may have been removed or does not exist." />;
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={program.program_name}
        subtitle={`${program.program_type} • ${program.department}`}
        actions={isAdmin ? (
          <div className="flex flex-col sm:flex-row gap-2">
            <Button onClick={() => openParticipantDialog()} className="gap-2"><UserPlus className="w-4 h-4" /> Add Participant</Button>
            <Button variant="secondary" onClick={() => setNotificationDialog(true)} className="gap-2"><Bell className="w-4 h-4" /> Send Notification</Button>
            <Button variant="outline" onClick={() => setDeleteDialogOpen(true)} className="gap-2"><Trash2 className="w-4 h-4" /> Delete</Button>
          </div>
        ) : null}
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="lg:col-span-2 bg-card rounded-xl border border-border p-5 space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[
              ['Organizer', program.organizer],
              ['Coordinator', program.faculty_coordinator],
              ['Venue', program.venue],
              ['Status', program.status],
              ['Dates', `${new Date(program.start_date).toISOString().slice(0, 10)} - ${new Date(program.end_date).toISOString().slice(0, 10)}`],
              ['Registration Deadline', new Date(program.registration_deadline).toISOString().slice(0, 10)],
              ['Department', program.department],
              ['Participants', String(program.participants?.length || 0)],
            ].map(([label, value]) => (
              <div key={label} className="space-y-1">
                <p className="text-xs text-muted-foreground">{label}</p>
                <p className="text-sm font-medium">{value}</p>
              </div>
            ))}
          </div>
          <div className="space-y-2">
            <h3 className="text-sm font-semibold">Description</h3>
            <p className="text-sm text-muted-foreground whitespace-pre-wrap">{program.description}</p>
          </div>
        </div>

        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <div>
            <h3 className="text-sm font-semibold">Program Summary</h3>
            <p className="text-sm text-muted-foreground mt-1">{program.program_type} for {program.department} organized by {program.organizer}.</p>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-muted/50 rounded-xl p-3">
              <p className="text-xs text-muted-foreground">Total Participants</p>
              <p className="text-xl font-semibold">{program.participants?.length || 0}</p>
            </div>
            <div className="bg-muted/50 rounded-xl p-3">
              <p className="text-xs text-muted-foreground">Max Capacity</p>
              <p className="text-xl font-semibold">{program.max_participants}</p>
            </div>
          </div>
        </div>
      </div>

      <div className="bg-card rounded-xl border border-border p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-semibold">Participants</h3>
            <p className="text-xs text-muted-foreground">Manage registered students for this program.</p>
          </div>
          {isAdmin && (
            <div className="flex items-center gap-2">
              <Input
                value={participantSearch}
                onChange={e => setParticipantSearch(e.target.value)}
                placeholder="Search participants..."
                className="w-full max-w-sm"
              />
            </div>
          )}
        </div>

        {program.participants?.length === 0 ? (
          <EmptyState title="No participants" message="Add students to this program using the button above." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 border-b border-border">
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Student</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden lg:table-cell">Register Number</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden xl:table-cell">Department</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Status</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden xl:table-cell">Role</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden 2xl:table-cell">Contact</th>
                  {isAdmin && <th className="text-right py-3 px-4 font-medium text-muted-foreground">Actions</th>}
                </tr>
              </thead>
              <tbody>
                {participants.map(part => (
                  <tr key={part.id} className="border-b border-border/50 hover:bg-accent/30 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-medium">{part.student?.name || 'Unknown'}</div>
                      <div className="text-xs text-muted-foreground lg:hidden">{part.student?.department || ''}</div>
                    </td>
                    <td className="py-3 px-4 hidden lg:table-cell font-mono text-xs">{part.student?.student_id}</td>
                    <td className="py-3 px-4 hidden xl:table-cell">{part.student?.department}</td>
                    <td className="py-3 px-4">{part.participation_status}</td>
                    <td className="py-3 px-4 hidden xl:table-cell">{part.role}</td>
                    <td className="py-3 px-4 hidden 2xl:table-cell">
                      <div>{part.student?.phone || '—'}</div>
                      <div className="text-xs text-muted-foreground">{part.student?.email || '—'}</div>
                    </td>
                    {isAdmin && (
                      <td className="py-3 px-4 text-right space-x-1">
                        <Button size="icon" variant="ghost" onClick={() => openParticipantDialog(part)}><Edit3 className="w-4 h-4" /></Button>
                        <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" onClick={() => handleRemoveParticipant(part)}><Trash2 className="w-4 h-4" /></Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <Dialog open={participantDialog} onOpenChange={setParticipantDialog}>
        <DialogContent className="max-w-2xl">
          <DialogHeader>
            <DialogTitle>{participantEditing ? 'Edit Participant' : 'Add Participant'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleParticipantSave} className="space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Student *</Label>
                  <Select value={participantForm.student_id} onValueChange={v => setParticipantForm(f => ({ ...f, student_id: v }))}>
                    <SelectTrigger disabled={!!participantEditing}><SelectValue placeholder="Select a student" /></SelectTrigger>
                    <SelectContent>
                      <div className="px-2 py-2">
                        <input
                          className="w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm placeholder:text-muted-foreground"
                          placeholder="Search students..."
                          value={studentQuery}
                          onChange={e => setStudentQuery(e.target.value)}
                          onKeyDown={e => { if (e.key === 'Escape') setStudentQuery(''); }}
                        />
                      </div>
                      <SelectItem value="">Select a student</SelectItem>
                      {students
                        .filter(s => {
                          const q = studentQuery.trim().toLowerCase();
                          if (!q) return true;
                          return [s.name, s.student_id, s.email].filter(Boolean).some(v => v.toLowerCase().includes(q));
                        })
                        .map(student => (
                          <SelectItem key={student.id} value={student.student_id}>{student.student_id} — {student.name}</SelectItem>
                        ))}
                    </SelectContent>
                  </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Status *</Label>
                <Select value={participantForm.participation_status} onValueChange={v => setParticipantForm(f => ({ ...f, participation_status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {PARTICIPATION_STATUS.map(status => <SelectItem key={status} value={status}>{status}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Role</Label>
                <Input value={participantForm.role} onChange={e => setParticipantForm(f => ({ ...f, role: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Remarks</Label>
                <Input value={participantForm.remarks} onChange={e => setParticipantForm(f => ({ ...f, remarks: e.target.value }))} />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setParticipantDialog(false)}>Cancel</Button>
              <Button type="submit" disabled={savingParticipant}>{savingParticipant ? 'Saving...' : participantEditing ? 'Update' : 'Add Participant'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={notificationDialog} onOpenChange={setNotificationDialog}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Send Program Notification</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSendNotification} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input required value={notificationForm.title} onChange={e => setNotificationForm(f => ({ ...f, title: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Message *</Label>
              <Textarea required rows={4} value={notificationForm.message} onChange={e => setNotificationForm(f => ({ ...f, message: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Type</Label>
              <Select value={notificationForm.type} onValueChange={v => setNotificationForm(f => ({ ...f, type: v }))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {notificationTypes.map(type => <SelectItem key={type.value} value={type.value}>{type.label}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setNotificationDialog(false)}>Cancel</Button>
              <Button type="submit" disabled={sendingNotification}>{sendingNotification ? 'Sending...' : 'Send Notification'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Program</AlertDialogTitle>
            <AlertDialogDescription>Are you sure you want to permanently delete this program? This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleProgramDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

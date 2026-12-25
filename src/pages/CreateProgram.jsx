import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { api } from '@/api/apiClient';
import PageHeader from '@/components/common/PageHeader';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';

const STATUS_OPTIONS = ['Upcoming', 'Registration Open', 'Ongoing', 'Completed', 'Cancelled'];

const initialForm = {
  program_name: '',
  program_type: '',
  description: '',
  department: '',
  organizer: '',
  faculty_coordinator: '',
  venue: '',
  start_date: '',
  end_date: '',
  registration_deadline: '',
  max_participants: 1,
  status: 'Upcoming',
};

export default function CreateProgram() {
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();
  const navigate = useNavigate();

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.entities.Program.create({
        ...form,
        max_participants: Number(form.max_participants),
      });
      toast({ title: 'Program created successfully' });
      navigate('/programs');
    } catch (err) {
      toast({ title: 'Unable to create program', description: err.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader title="Create Program" subtitle="Add a new program" />

      <div className="max-w-3xl mx-auto space-y-4">
        <form onSubmit={handleSave} className="space-y-4">
          <div className="bg-card rounded-xl border border-border p-4 space-y-4">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Program Name *</Label>
                <Input required value={form.program_name} onChange={e => setForm(f => ({ ...f, program_name: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Program Type *</Label>
                <Input required value={form.program_type} onChange={e => setForm(f => ({ ...f, program_type: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Department *</Label>
                <Input required value={form.department} onChange={e => setForm(f => ({ ...f, department: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Organizer *</Label>
                <Input required value={form.organizer} onChange={e => setForm(f => ({ ...f, organizer: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Faculty Coordinator *</Label>
                <Input required value={form.faculty_coordinator} onChange={e => setForm(f => ({ ...f, faculty_coordinator: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Venue *</Label>
                <Input required value={form.venue} onChange={e => setForm(f => ({ ...f, venue: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Start Date *</Label>
                <Input type="date" required value={form.start_date} onChange={e => setForm(f => ({ ...f, start_date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>End Date *</Label>
                <Input type="date" required value={form.end_date} onChange={e => setForm(f => ({ ...f, end_date: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Registration Deadline *</Label>
                <Input type="date" required value={form.registration_deadline} onChange={e => setForm(f => ({ ...f, registration_deadline: e.target.value }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Max Participants *</Label>
                <Input type="number" min={1} required value={form.max_participants} onChange={e => setForm(f => ({ ...f, max_participants: Number(e.target.value) }))} />
              </div>
              <div className="space-y-1.5">
                <Label>Status *</Label>
                <Select value={form.status} onValueChange={v => setForm(f => ({ ...f, status: v }))}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    {STATUS_OPTIONS.map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description *</Label>
              <Textarea required rows={4} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <Button type="button" variant="outline" onClick={() => navigate('/programs')}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Creating...' : 'Create Program'}</Button>
          </div>
        </form>
      </div>
    </div>
  );
}

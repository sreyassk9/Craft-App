import { api } from '@/api/apiClient';
import React, { useState, useEffect } from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';

import { useToast } from '@/components/ui/use-toast';

const DEPARTMENTS = ['MBA', 'MCA', 'BBA', 'BCA', 'B.Com', 'M.Com'];

const emptyForm = {
  student_id: '', name: '', email: '', phone: '', department: '',
  semester: 1, batch: '', address: '', guardian_name: '', guardian_phone: '',
  photo_url: '', user_id: '', status: 'active',
};

export default function StudentFormDialog({ open, onClose, student, onSaved }) {
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  useEffect(() => {
    if (student) {
      setForm({ ...emptyForm, ...student });
    } else {
      setForm(emptyForm);
    }
  }, [student, open]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (student) {
        await api.entities.Student.update(student.id, form);
        toast({ title: 'Student updated successfully' });
      } else {
        await api.entities.Student.create(form);
        toast({ title: 'Student created successfully' });
      }
      onSaved();
      onClose();
    } catch (err) {
      toast({ title: 'Error', description: err.message, variant: 'destructive' });
    }
    setSaving(false);
  };

  const set = (field, value) => setForm(f => ({ ...f, [field]: value }));

  return (
    <Dialog open={open} onOpenChange={onClose}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{student ? 'Edit Student' : 'Add New Student'}</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label>Student ID *</Label>
              <Input value={form.student_id} onChange={e => set('student_id', e.target.value)} required placeholder="SIM2024001" />
            </div>
            <div className="space-y-1.5">
              <Label>Full Name *</Label>
              <Input value={form.name} onChange={e => set('name', e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Email *</Label>
              <Input type="email" value={form.email} onChange={e => set('email', e.target.value)} required />
            </div>
            <div className="space-y-1.5">
              <Label>Phone</Label>
              <Input value={form.phone} onChange={e => set('phone', e.target.value)} placeholder="+91..." />
            </div>
            <div className="space-y-1.5">
              <Label>Department *</Label>
              <Select value={form.department} onValueChange={v => set('department', v)}>
                <SelectTrigger><SelectValue placeholder="Select department" /></SelectTrigger>
                <SelectContent>
                  {DEPARTMENTS.map(d => <SelectItem key={d} value={d}>{d}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Semester *</Label>
              <Select value={String(form.semester)} onValueChange={v => set('semester', Number(v))}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {[1,2,3,4,5,6,7,8].map(s => <SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Batch *</Label>
              <Input value={form.batch} onChange={e => set('batch', e.target.value)} required placeholder="2024-2026" />
            </div>
            <div className="space-y-1.5">
              <Label>Status</Label>
              <Select value={form.status} onValueChange={v => set('status', v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {['active', 'inactive', 'graduated', 'suspended'].map(s => (
                    <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Guardian Name</Label>
              <Input value={form.guardian_name} onChange={e => set('guardian_name', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Guardian Phone</Label>
              <Input value={form.guardian_phone} onChange={e => set('guardian_phone', e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>User ID (for login link)</Label>
              <Input value={form.user_id} onChange={e => set('user_id', e.target.value)} placeholder="Link to a user account" />
            </div>
            <div className="space-y-1.5">
              <Label>Photo URL</Label>
              <Input value={form.photo_url} onChange={e => set('photo_url', e.target.value)} placeholder="https://..." />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Address</Label>
            <Textarea value={form.address} onChange={e => set('address', e.target.value)} rows={2} />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={saving}>
              {saving ? 'Saving...' : student ? 'Update Student' : 'Create Student'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
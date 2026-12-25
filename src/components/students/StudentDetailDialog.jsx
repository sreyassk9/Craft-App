import React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';

export default function StudentDetailDialog({ student, onClose }) {
  if (!student) return null;
  const initials = student.name?.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase();

  const fields = [
    ['Student ID', student.student_id],
    ['Email', student.email],
    ['Phone', student.phone || '—'],
    ['Department', student.department],
    ['Semester', student.semester],
    ['Batch', student.batch],
    ['Address', student.address || '—'],
    ['Guardian', student.guardian_name || '—'],
    ['Guardian Phone', student.guardian_phone || '—'],
    ['Status', student.status || 'active'],
  ];

  return (
    <Dialog open={!!student} onOpenChange={onClose}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Student Details</DialogTitle>
        </DialogHeader>
        <div className="flex items-center gap-4 mb-4">
          <Avatar className="h-16 w-16">
            {student.photo_url && <AvatarImage src={student.photo_url} alt={student.name} />}
            <AvatarFallback className="bg-primary text-primary-foreground text-lg font-bold">{initials}</AvatarFallback>
          </Avatar>
          <div>
            <h3 className="text-lg font-bold">{student.name}</h3>
            <p className="text-sm text-muted-foreground">{student.department} • Semester {student.semester}</p>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          {fields.map(([label, val]) => (
            <div key={label} className="space-y-0.5">
              <p className="text-xs text-muted-foreground">{label}</p>
              <p className="text-sm font-medium capitalize">{val}</p>
            </div>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
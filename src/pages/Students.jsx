import { api } from '@/api/apiClient';
import React, { useState, useEffect, useMemo } from 'react';
import useCurrentUser from '@/hooks/useCurrentUser';

import { Plus, Search, Edit, Trash2, Eye, Download, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from '@/components/ui/alert-dialog';
import { useToast } from '@/components/ui/use-toast';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import ImportDialog from '@/components/common/ImportDialog';
import StudentFormDialog from '@/components/students/StudentFormDialog';
import StudentDetailDialog from '@/components/students/StudentDetailDialog';
import { csvToObjects, downloadCsvFile } from '@/utils';

const DEPARTMENTS = ['All', 'MBA', 'MCA', 'BBA', 'BCA', 'B.Com', 'M.Com'];

export default function Students() {
  const { isAdmin } = useCurrentUser();
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [deptFilter, setDeptFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [formOpen, setFormOpen] = useState(false);
  const [editStudent, setEditStudent] = useState(null);
  const [viewStudent, setViewStudent] = useState(null);
  const [deleteId, setDeleteId] = useState(null);
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [importing, setImporting] = useState(false);
  const { toast } = useToast();

  const loadStudents = async () => {
    setLoading(true);
    const data = await api.entities.Student.list('-created_date', 200);
    setStudents(data);
    setLoading(false);
  };

  useEffect(() => {
    if (isAdmin) {
      loadStudents();
    } else {
      setLoading(false);
    }
  }, [isAdmin]);

  const downloadStudentTemplate = () => {
    downloadCsvFile('students-template.csv', [
      ['student_id', 'name', 'email', 'phone', 'department', 'semester', 'batch', 'address', 'guardian_name', 'guardian_phone', 'photo_url', 'user_id', 'status'],
      ['SIM2024001', 'Arjun Menon', 'arjun.menon@example.com', '+911234567890', 'MBA', '1', '2024-2026', '123 Main St', 'Sunita Menon', '+919876543210', 'https://example.com/photo.jpg', '', 'active'],
    ]);
  };

  const downloadStudentsCsv = () => {
    const rows = [
      ['student_id', 'name', 'email', 'phone', 'department', 'semester', 'batch', 'address', 'guardian_name', 'guardian_phone', 'photo_url', 'user_id', 'status'],
      ...filtered.map(s => [
        s.student_id,
        s.name,
        s.email,
        s.phone || '',
        s.department,
        s.semester,
        s.batch,
        s.address || '',
        s.guardian_name || '',
        s.guardian_phone || '',
        s.photo_url || '',
        s.user_id || '',
        s.status || 'active',
      ]),
    ];
    downloadCsvFile('students.csv', rows);
  };

  const handleStudentsFileChange = async (file) => {
    setImportDialogOpen(false);
    if (!file) return;
    setImporting(true);

    try {
      const text = await file.text();
      const rows = csvToObjects(text);
      if (!rows.length) {
        throw new Error('Uploaded file is empty or invalid. Please use the template and make sure the header row matches exactly.');
      }

      const missingHeaders = ['student_id', 'name', 'email', 'department', 'semester', 'batch'].filter(header => !Object.keys(rows[0]).includes(header));
      if (missingHeaders.length) {
        throw new Error(`Missing required headers: ${missingHeaders.join(', ')}. Please download the template and try again.`);
      }

      const payload = rows.map(row => ({
        student_id: row.student_id,
        name: row.name,
        email: row.email,
        phone: row.phone || null,
        department: row.department,
        semester: Number(row.semester),
        batch: row.batch,
        address: row.address || null,
        guardian_name: row.guardian_name || null,
        guardian_phone: row.guardian_phone || null,
        photo_url: row.photo_url || null,
        user_id: row.user_id || null,
        status: row.status || 'active',
      }));

      await api.entities.Student.bulkCreate(payload);
      toast({ title: 'Students imported successfully' });
      loadStudents();
    } catch (err) {
      toast({ title: 'Unable to import students', description: err.message, variant: 'destructive' });
    } finally {
      setImporting(false);
    }
  };


  const filtered = useMemo(() => {
    return students.filter(s => {
      const matchSearch = !search || 
        s.name?.toLowerCase().includes(search.toLowerCase()) ||
        s.student_id?.toLowerCase().includes(search.toLowerCase()) ||
        s.email?.toLowerCase().includes(search.toLowerCase());
      const matchDept = deptFilter === 'All' || s.department === deptFilter;
      const matchStatus = statusFilter === 'All' || (s.status || 'active') === statusFilter;
      return matchSearch && matchDept && matchStatus;
    });
  }, [students, search, deptFilter, statusFilter]);

  const handleDelete = async () => {
    if (!deleteId) return;
    await api.entities.Student.delete(deleteId);
    toast({ title: 'Student deleted' });
    setDeleteId(null);
    loadStudents();
  };

  if (!isAdmin) {
    return (
      <div className="text-center py-20">
        <p className="text-xl font-semibold">Access Denied</p>
        <p className="text-sm text-muted-foreground mt-2">Only administrators can manage student profiles.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <PageHeader
        title="Students"
        subtitle={`${filtered.length} student${filtered.length !== 1 ? 's' : ''}`}
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={downloadStudentsCsv} className="gap-2">
              <Download className="w-4 h-4" /> Export Students
            </Button>
            <Button variant="outline" onClick={() => setImportDialogOpen(true)} className="gap-2">
              <Upload className="w-4 h-4" /> Import Students
            </Button>
            <Button onClick={() => { setEditStudent(null); setFormOpen(true); }} className="gap-2">
              <Plus className="w-4 h-4" /> Add Student
            </Button>
          </div>
        }
      />

      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search by name, ID, or email..."
            className="pl-10"
          />
        </div>
        <Select value={deptFilter} onValueChange={setDeptFilter}>
          <SelectTrigger className="w-full sm:w-40"><SelectValue /></SelectTrigger>
          <SelectContent>
            {DEPARTMENTS.map(d => <SelectItem key={d} value={d}>{d === 'All' ? 'All Departments' : d}</SelectItem>)}
          </SelectContent>
        </Select>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-full sm:w-36"><SelectValue /></SelectTrigger>
          <SelectContent>
            {['All', 'active', 'inactive', 'graduated', 'suspended'].map(s => (
              <SelectItem key={s} value={s} className="capitalize">{s === 'All' ? 'All Status' : s}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin" />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState title="No students found" message="Try adjusting your search or filters, or add a new student." />
      ) : (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-muted/50 border-b border-border">
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Student ID</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Name</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden md:table-cell">Department</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden lg:table-cell">Semester</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground hidden lg:table-cell">Batch</th>
                  <th className="text-left py-3 px-4 font-medium text-muted-foreground">Status</th>
                  <th className="text-right py-3 px-4 font-medium text-muted-foreground">Actions</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(s => (
                  <tr key={s.id} className="border-b border-border/50 hover:bg-accent/30 transition-colors">
                    <td className="py-3 px-4 font-mono text-xs">{s.student_id}</td>
                    <td className="py-3 px-4">
                      <p className="font-medium">{s.name}</p>
                      <p className="text-xs text-muted-foreground md:hidden">{s.department}</p>
                    </td>
                    <td className="py-3 px-4 hidden md:table-cell">{s.department}</td>
                    <td className="py-3 px-4 hidden lg:table-cell">{s.semester}</td>
                    <td className="py-3 px-4 hidden lg:table-cell">{s.batch}</td>
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium ${
                        (s.status || 'active') === 'active' ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400' :
                        s.status === 'graduated' ? 'bg-blue-500/10 text-blue-600' :
                        s.status === 'suspended' ? 'bg-red-500/10 text-red-600' :
                        'bg-gray-500/10 text-gray-600'
                      }`}>
                        {s.status || 'active'}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => setViewStudent(s)}>
                          <Eye className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8" onClick={() => { setEditStudent(s); setFormOpen(true); }}>
                          <Edit className="w-3.5 h-3.5" />
                        </Button>
                        <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => setDeleteId(s.id)}>
                          <Trash2 className="w-3.5 h-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <StudentFormDialog open={formOpen} onClose={() => setFormOpen(false)} student={editStudent} onSaved={loadStudents} />
      <ImportDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        title="Import Students"
        description="Upload a CSV file with student records. Use the downloadable template to ensure the correct column names and format."
        acceptedFileTypes=".csv"
        templateHeaders={['student_id', 'name', 'email', 'phone', 'department', 'semester', 'batch', 'address', 'guardian_name', 'guardian_phone', 'photo_url', 'user_id', 'status']}
        exampleRow={['SIM2024001', 'Arjun Menon', 'arjun.menon@example.com', '+911234567890', 'MBA', '1', '2024-2026', '123 Main St', 'Sunita Menon', '+919876543210', 'https://example.com/photo.jpg', '', 'active']}
        onFileSelected={handleStudentsFileChange}
        onDownloadTemplate={downloadStudentTemplate}
      />
      <StudentDetailDialog student={viewStudent} onClose={() => setViewStudent(null)} />

      <AlertDialog open={!!deleteId} onOpenChange={() => setDeleteId(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete Student</AlertDialogTitle>
            <AlertDialogDescription>Are you sure? This action cannot be undone.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDelete} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Delete</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
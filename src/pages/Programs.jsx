import { api } from '@/api/apiClient';
import React, { useState, useEffect, useMemo } from 'react';
import { Link, useOutletContext, useNavigate } from 'react-router-dom';
import { Plus, Search, Pencil, Eye, Trash2, Download, ChevronLeft, ChevronRight, MapPin, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { useToast } from '@/components/ui/use-toast';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import ImportDialog from '@/components/common/ImportDialog';
import { downloadCsvFile } from '@/utils';

const STATUS_OPTIONS = ['All', 'Upcoming', 'Registration Open', 'Ongoing', 'Completed', 'Cancelled'];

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

export default function Programs() {
  const { isAdmin } = useOutletContext();
  const navigate = useNavigate();
  const [programs, setPrograms] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortBy, setSortBy] = useState('-start_date');
  const [page, setPage] = useState(1);
  const [totalCount, setTotalCount] = useState(0);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [editingProgram, setEditingProgram] = useState(null);
  const [form, setForm] = useState(initialForm);
  const [saving, setSaving] = useState(false);
  const { toast } = useToast();

  const [selectedProgramId, setSelectedProgramId] = useState(null);
  const [importProgramsOpen, setImportProgramsOpen] = useState(false);
  const [importParticipantsOpen, setImportParticipantsOpen] = useState(false);
  const [importingPrograms, setImportingPrograms] = useState(false);
  const [importingParticipants, setImportingParticipants] = useState(false);

  const handleImportProgramsClick = () => setImportProgramsOpen(true);
  const handleProgramsFileChange = async (file) => {
    setImportProgramsOpen(false);
    if (!file) return;
    setImportingPrograms(true);

    try {
      await api.import.programs(file);
      toast({ title: 'Programs imported successfully' });
      loadPrograms();
    } catch (err) {
      toast({ title: 'Unable to import programs', description: err.message, variant: 'destructive' });
    } finally {
      setImportingPrograms(false);
    }
  };

  const handleImportParticipantsClick = (programId) => {
    setSelectedProgramId(programId);
    setImportParticipantsOpen(true);
  };
  const handleParticipantsFileChange = async (file) => {
    setImportParticipantsOpen(false);
    if (!file) return;
    const programId = selectedProgramId;
    setImportingParticipants(true);

    try {
      await api.import.programParticipants(programId, file);
      toast({ title: 'Participants imported successfully' });
      loadPrograms();
    } catch (err) {
      toast({ title: 'Unable to import participants', description: err.message, variant: 'destructive' });
    } finally {
      setSelectedProgramId(null);
      setImportingParticipants(false);
    }
  };

  const downloadProgramsTemplate = () => {
    downloadCsvFile('programs-template.csv', [
      ['program_name', 'program_type', 'description', 'department', 'organizer', 'faculty_coordinator', 'venue', 'start_date', 'end_date', 'registration_deadline', 'max_participants', 'status'],
      ['Summer Leadership Bootcamp', 'Workshop', 'A two-day leadership development program', 'MBA', 'Prof. K R Nair', 'Dr. Meera Thomas', 'Campus Auditorium', '2025-07-10', '2025-07-11', '2025-07-01', '50', 'Registration Open'],
    ]);
  };

  const downloadParticipantsTemplate = () => {
    downloadCsvFile('program-participants-template.csv', [
      ['student_id', 'role', 'participation_status', 'remarks'],
      ['SIM2024001', 'Participant', 'Registered', 'Excited to participate'],
    ]);
  };

  const limit = 10;

  const loadPrograms = async () => {
    setLoading(true);
    try {
      const response = await api.entities.Program.filter({
        search,
        department: departmentFilter,
        status: statusFilter,
        page,
        limit,
      }, sortBy);
      setPrograms(response.data || []);
      setTotalCount(response.count || 0);
    } catch (error) {
      toast({ title: 'Unable to load programs', description: error.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPrograms();
  }, [search, departmentFilter, statusFilter, sortBy, page]);

  const departmentOptions = useMemo(() => {
    return ['All', ...Array.from(new Set(programs.map(p => p.department).filter(Boolean)))];
  }, [programs]);

  const openForm = (program = null) => {
    setEditingProgram(program);
    if (program) {
      setForm({
        program_name: program.program_name,
        program_type: program.program_type,
        description: program.description,
        department: program.department,
        organizer: program.organizer,
        faculty_coordinator: program.faculty_coordinator,
        venue: program.venue,
        start_date: new Date(program.start_date).toISOString().slice(0, 10),
        end_date: new Date(program.end_date).toISOString().slice(0, 10),
        registration_deadline: new Date(program.registration_deadline).toISOString().slice(0, 10),
        max_participants: program.max_participants,
        status: program.status,
      });
    } else {
      setForm(initialForm);
    }
    setDialogOpen(true);
  };

  const resetForm = () => {
    setEditingProgram(null);
    setForm(initialForm);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingProgram) {
        await api.entities.Program.update(editingProgram.id, {
          ...form,
          max_participants: Number(form.max_participants),
        });
        toast({ title: 'Program updated successfully' });
      } else {
        await api.entities.Program.create({
          ...form,
          max_participants: Number(form.max_participants),
        });
        toast({ title: 'Program created successfully' });
      }
      setDialogOpen(false);
      resetForm();
      loadPrograms();
    } catch (error) {
      toast({ title: 'Unable to save program', description: error.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (program) => {
    if (!window.confirm(`Delete "${program.program_name}"? This cannot be undone.`)) return;
    try {
      await api.entities.Program.delete(program.id);
      toast({ title: 'Program deleted' });
      loadPrograms();
    } catch (error) {
      toast({ title: 'Unable to delete program', description: error.message, variant: 'destructive' });
    }
  };

  const downloadCsv = () => {
    const rows = [
      ['Program Name', 'Type', 'Department', 'Organizer', 'Venue', 'Start Date', 'End Date', 'Status', 'Participants'],
      ...programs.map(p => [
        p.program_name,
        p.program_type,
        p.department,
        p.organizer,
        p.venue,
        new Date(p.start_date).toISOString().slice(0, 10),
        new Date(p.end_date).toISOString().slice(0, 10),
        p.status,
        p._count?.participants || 0,
      ]),
    ];
    const csv = rows.map(row => row.map(cell => `"${String(cell || '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'programs.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const totalPages = Math.max(1, Math.ceil(totalCount / limit));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Program Management"
        subtitle="Create, edit, and track college programs and event participation"
        actions={
          <div className="flex flex-col sm:flex-row gap-2">
            <Button variant="secondary" onClick={downloadCsv} className="gap-2">
              <Download className="w-4 h-4" /> Export CSV
            </Button>
            <Button variant="outline" onClick={handleImportProgramsClick} className="gap-2">
              <Upload className="w-4 h-4" /> Import Programs
            </Button>
              {isAdmin && (
                <Button onClick={() => navigate('/programs/new')} className="gap-2">
                  <Plus className="w-4 h-4" /> New Program
                </Button>
              )}
            </div>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-[1fr_240px] gap-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                className="pl-10"
                placeholder="Search programs..."
                value={search}
                onChange={e => { setSearch(e.target.value); setPage(1); }}
              />
            </div>
            <div>
              <Label>Department</Label>
              <Select value={departmentFilter} onValueChange={v => { setDepartmentFilter(v); setPage(1); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {departmentOptions.map(dept => <SelectItem key={dept} value={dept}>{dept}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Status</Label>
              <Select value={statusFilter} onValueChange={v => { setStatusFilter(v); setPage(1); }}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map(status => <SelectItem key={status} value={status}>{status}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label>Sort</Label>
              <Select value={sortBy} onValueChange={v => setSortBy(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="-start_date">Newest start date</SelectItem>
                  <SelectItem value="start_date">Oldest start date</SelectItem>
                  <SelectItem value="program_name">Program name</SelectItem>
                  <SelectItem value="-program_name">Program name (desc)</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        <div className="bg-card rounded-xl border border-border p-4 space-y-3">
          <div>
            <p className="text-sm text-muted-foreground">Programs</p>
            <p className="text-2xl font-semibold">{totalCount}</p>
          </div>
          <div>
            <p className="text-sm text-muted-foreground">Page</p>
            <p className="text-xl font-semibold">{page} / {totalPages}</p>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="flex justify-center py-20"><div className="w-9 h-9 border-4 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
      ) : programs.length === 0 ? (
        <EmptyState title="No programs found" message="Use the button above to create a new program." />
      ) : (
        <div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {programs.map(program => (
                          <div
                            key={program.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => navigate(`/programs/${program.id}`)}
                            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') navigate(`/programs/${program.id}`); }}
                            className="bg-card rounded-xl border border-border p-4 shadow-sm hover:shadow-md transition-shadow cursor-pointer"
                          >
                            <div className="flex items-start justify-between gap-3">
                              <div>
                                <h4 className="text-lg font-semibold">{program.program_name}</h4>
                                <p className="text-sm text-muted-foreground mt-1 line-clamp-3">{program.description}</p>
                                <div className="mt-3 text-xs text-muted-foreground flex items-center gap-3">
                                  <span className="flex items-center gap-1"><MapPin className="w-3 h-3 opacity-60" /> {program.venue}</span>
                                  <span>•</span>
                                  <span>{new Date(program.start_date).toISOString().slice(0, 10)}</span>
                                </div>
                              </div>
                              <div className="flex flex-col items-end justify-between">
                                <div className="text-sm">
                                  <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium bg-muted/40 text-muted-foreground`}>{program.status}</span>
                                </div>
                                <div className="mt-4 flex items-center gap-2">
                                  <Link to={`/programs/${program.id}`} onClick={(e) => e.stopPropagation()}>
                                    <Button size="icon" variant="ghost"><Eye className="w-4 h-4" /></Button>
                                  </Link>
                                  {isAdmin && (
                                    <>
                                      <Button size="icon" variant="ghost" onClick={(e) => { e.stopPropagation(); openForm(program); }}><Pencil className="w-4 h-4" /></Button>
                                      <Button size="icon" variant="ghost" className="text-destructive hover:text-destructive" onClick={(e) => { e.stopPropagation(); handleDelete(program); }}><Trash2 className="w-4 h-4" /></Button>
                                      <Button size="icon" variant="ghost" onClick={(e) => { e.stopPropagation(); handleImportParticipantsClick(program.id); }} title="Import Participants"><Upload className="w-4 h-4" /></Button>
                                    </>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between gap-2">
        <Button disabled={page <= 1} variant="outline" onClick={() => setPage(p => Math.max(1, p - 1))}>
          <ChevronLeft className="w-4 h-4" /> Previous
        </Button>
        <Button disabled={page >= totalPages} variant="outline" onClick={() => setPage(p => Math.min(totalPages, p + 1))}>
          Next <ChevronRight className="w-4 h-4" />
        </Button>
      </div>

      <ImportDialog
        open={importProgramsOpen}
        onOpenChange={setImportProgramsOpen}
        title="Import Programs"
        description="Upload a CSV file with program records. Use the template to ensure the correct header names and file format."
        acceptedFileTypes=".csv"
        templateHeaders={['program_name', 'program_type', 'description', 'department', 'organizer', 'faculty_coordinator', 'venue', 'start_date', 'end_date', 'registration_deadline', 'max_participants', 'status']}
        exampleRow={['Summer Leadership Bootcamp', 'Workshop', 'A two-day leadership development program', 'MBA', 'Prof. K R Nair', 'Dr. Meera Thomas', 'Campus Auditorium', '2025-07-10', '2025-07-11', '2025-07-01', '50', 'Registration Open']}
        onFileSelected={handleProgramsFileChange}
        onDownloadTemplate={downloadProgramsTemplate}
      />

      <ImportDialog
        open={importParticipantsOpen}
        onOpenChange={(open) => { setImportParticipantsOpen(open); if (!open) setSelectedProgramId(null); }}
        title="Import Program Participants"
        description="Upload a CSV file to register participants for this program. Each row should include a student ID and optional status or remarks."
        acceptedFileTypes=".csv"
        templateHeaders={['student_id', 'role', 'participation_status', 'remarks']}
        exampleRow={['SIM2024001', 'Participant', 'Registered', 'Excited to participate']}
        onFileSelected={handleParticipantsFileChange}
        onDownloadTemplate={downloadParticipantsTemplate}
      />

      <Dialog open={dialogOpen} onOpenChange={(open) => { setDialogOpen(open); if (!open) resetForm(); }}>
        <DialogContent className="max-w-3xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingProgram ? 'Edit Program' : 'Create New Program'}</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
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
                    {STATUS_OPTIONS.filter(s => s !== 'All').map(s => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                  </SelectContent>
                </Select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Description *</Label>
              <Textarea required rows={4} value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))} />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
              <Button type="submit" disabled={saving}>{saving ? 'Saving...' : editingProgram ? 'Update Program' : 'Create Program'}</Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}

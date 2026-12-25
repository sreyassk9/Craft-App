import React, { useState, useEffect, useMemo } from 'react';
import { api } from '@/api/apiClient';
import { useOutletContext } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectTrigger, SelectContent, SelectItem, SelectValue } from '@/components/ui/select';
import { useToast } from '@/components/ui/use-toast';
import PageHeader from '@/components/common/PageHeader';
import EmptyState from '@/components/common/EmptyState';
import ImportDialog from '@/components/common/ImportDialog';
import { csvToObjects, downloadCsvFile } from '@/utils';
import { Users as UsersIcon, Edit, Trash2 } from 'lucide-react';

export default function Users() {
  const { isAdmin } = useOutletContext();
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [loading, setLoading] = useState(true);
  const [adminEmail, setAdminEmail] = useState('');
  const [adminName, setAdminName] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [creatingAdmin, setCreatingAdmin] = useState(false);
  const [editUser, setEditUser] = useState(null);
  const [roleValue, setRoleValue] = useState('admin');
  const [importDialogOpen, setImportDialogOpen] = useState(false);
  const [studentId, setStudentId] = useState('');
  const [studentDepartment, setStudentDepartment] = useState('MBA');
  const [studentSemester, setStudentSemester] = useState(1);
  const [studentBatch, setStudentBatch] = useState(`${new Date().getFullYear()}-${new Date().getFullYear() + 2}`);
  const [studentStatus, setStudentStatus] = useState('active');
  const [importingUsers, setImportingUsers] = useState(false);
  const { toast } = useToast();

  const downloadUsersTemplate = () => {
    downloadCsvFile('users-template.csv', [
      ['email', 'full_name', 'role', 'password'],
      ['arjun.menon@example.com', 'Arjun Menon', 'student', 'changeme123'],
      ['admin@example.com', 'Admin User', 'admin', 'changeme123'],
    ]);
  };

  const handleUsersFileChange = async (file) => {
    setImportDialogOpen(false);
    if (!file) return;
    setImportingUsers(true);

    try {
      const text = await file.text();
      const rows = csvToObjects(text);
      if (!rows.length) {
        throw new Error('Uploaded file is empty or invalid. Please use the template and make sure the header row matches exactly.');
      }

      const missingHeaders = ['email', 'full_name'].filter(header => !Object.keys(rows[0]).includes(header));
      if (missingHeaders.length) {
        throw new Error(`Missing required headers: ${missingHeaders.join(', ')}. Please download the template and try again.`);
      }

      const invalidRole = rows.find(row => row.role && !['student', 'admin'].includes(row.role.toLowerCase()));
      if (invalidRole) {
        throw new Error('Role values must be either student or admin. Please correct the file and try again.');
      }

      await api.import.users(file);
      toast({ title: 'Users imported successfully' });
      const updated = await api.entities.User.list('-created_date', 200);
      setUsers(updated || []);
    } catch (err) {
      toast({ title: 'Unable to import users', description: err.message, variant: 'destructive' });
    } finally {
      setImportingUsers(false);
    }
  };

  useEffect(() => {
    async function loadUsers() {
      setLoading(true);
      try {
        const data = await api.entities.User.list('-created_date', 200);
        setUsers(data || []);
      } catch (err) {
        toast({ title: 'Unable to load users', description: err.message, variant: 'destructive' });
      } finally {
        setLoading(false);
      }
    }
    if (isAdmin) loadUsers();
  }, [isAdmin]);

  const visibleUsers = useMemo(() => {
    return users.filter(user => {
      const query = search.toLowerCase();
      const roleMatch = roleFilter === 'All' || user.role === roleFilter.toLowerCase();
      const searchMatch = !query || [user.full_name, user.email, user.role].some(value => value?.toLowerCase().includes(query));
      return roleMatch && searchMatch;
    });
  }, [users, search, roleFilter]);

  const handleEditUser = (user) => {
    setEditUser(user);
    setAdminName(user.full_name || '');
    setAdminEmail(user.email || '');
    setRoleValue(user.role || 'admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteUser = async (id) => {
    if (!window.confirm('Delete this user? This cannot be undone.')) return;
    try {
      await api.entities.User.delete(id);
      toast({ title: 'User deleted' });
      const updated = await api.entities.User.list('-created_date', 200);
      setUsers(updated || []);
    } catch (err) {
      toast({ title: 'Unable to delete user', description: err.message, variant: 'destructive' });
    }
  };

  const handleCreateAdmin = async () => {
    if (!adminEmail.trim() || !adminName.trim()) {
      toast({ title: 'Please provide name and email', variant: 'destructive' });
      return;
    }

    const password = adminPassword.trim() || 'changeme123';
    if (password.length < 6) {
      toast({ title: 'Password too short', description: 'Password must be at least 6 characters long.', variant: 'destructive' });
      return;
    }

    setCreatingAdmin(true);
    try {
      if (editUser) {
        // Update existing user
        await api.entities.User.update(editUser.id, {
          full_name: adminName.trim(),
          email: adminEmail.trim(),
          role: roleValue,
        });
        toast({ title: 'User updated successfully' });
      } else {
        const requestData = {
          email: adminEmail.trim(),
          full_name: adminName.trim(),
          password,
          role: roleValue,
        };
        if (roleValue === 'student') {
          requestData.student_id = studentId.trim() || undefined;
          requestData.department = studentDepartment;
          requestData.semester = studentSemester;
          requestData.batch = studentBatch.trim();
          requestData.status = studentStatus;
        }

        await api.auth.registerAdmin(requestData);
        toast({ title: roleValue === 'student' ? 'Student created and linked successfully' : 'Administrator created successfully' });
      }

      // reset form
      setAdminEmail('');
      setAdminName('');
      setAdminPassword('');
      setStudentId('');
      setStudentDepartment('MBA');
      setStudentSemester(1);
      setStudentBatch(`${new Date().getFullYear()}-${new Date().getFullYear() + 2}`);
      setStudentStatus('active');
      setEditUser(null);
      setRoleValue('admin');

      const updatedUsers = await api.entities.User.list('-created_date', 200);
      setUsers(updatedUsers || []);
    } catch (err) {
      toast({ title: editUser ? 'Unable to update user' : `Unable to create ${roleValue === 'student' ? 'student' : 'administrator'}`, description: err.message, variant: 'destructive' });
    } finally {
      setCreatingAdmin(false);
    }
  };

  if (!isAdmin) {
    return (
      <div className="text-center py-20">
        <UsersIcon className="mx-auto mb-4 h-12 w-12 text-muted-foreground" />
        <h2 className="text-xl font-semibold">Access Denied</h2>
        <p className="text-sm text-muted-foreground mt-2">Only administrators can view and manage users.</p>
      </div>
    );
  }


  return (
    <div className="space-y-6">
      <PageHeader title="Users" subtitle="Manage administrator and student accounts" />

      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <Label>Search</Label>
              <Input
                placeholder="Search by name, email, or role"
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
            <div>
              <Label>Role</Label>
              <Select value={roleFilter} onValueChange={v => setRoleFilter(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="All">All</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="student">Student</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="flex items-end">
              <Button variant="secondary" onClick={() => setSearch('')}>Clear</Button>
            </div>
          </div>

          {loading ? (
            <div className="flex justify-center py-16"><div className="w-9 h-9 border-4 border-primary/30 border-t-primary rounded-full animate-spin" /></div>
          ) : visibleUsers.length === 0 ? (
            <EmptyState title="No users found" message="Add administrators or adjust your filters." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {visibleUsers.map(user => (
                <div key={user.id} className="bg-card rounded-xl border border-border p-4 flex items-start justify-between">
                  <div>
                    <p className="font-medium text-lg">{user.full_name}</p>
                    <p className="text-sm text-muted-foreground mt-1">{user.email}</p>
                    <p className="text-xs text-muted-foreground mt-2">Role: <span className="font-medium capitalize">{user.role}</span></p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <div className="flex flex-col gap-2">
                      <Button size="icon" variant="ghost" onClick={() => handleEditUser(user)} className="h-8 w-8">
                                              <Edit className="w-3.5 h-3.5" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive hover:text-destructive" onClick={() => handleDeleteUser(user.id)}>
                                              <Trash2 className="w-3.5 h-3.5" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <div className="flex items-start justify-between">
            <div>
              <h3 className="text-sm font-semibold">{roleValue === 'student' ? 'Create new student' : 'Create new administrator'}</h3>
              <p className="text-sm text-muted-foreground mt-1">{roleValue === 'student' ? 'Creates a student login and a linked student profile automatically.' : 'Only existing admins can add more administrators.'}</p>
            </div>
            <div className="flex items-center gap-2">
              <Button variant="secondary" size="sm" onClick={() => setImportDialogOpen(true)}>Import Users</Button>
            </div>
          </div>
          <div className="space-y-3">
            <div>
              <Label htmlFor="adminName">Full Name</Label>
              <Input id="adminName" value={adminName} onChange={e => setAdminName(e.target.value)} placeholder="Jane Doe" />
            </div>
            <div>
              <Label htmlFor="adminEmail">Email</Label>
              <Input id="adminEmail" type="email" value={adminEmail} onChange={e => setAdminEmail(e.target.value)} placeholder="admin@example.com" />
            </div>
            <div>
              <Label htmlFor="role">Role</Label>
              <Select value={roleValue} onValueChange={v => setRoleValue(v)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="student">Student</SelectItem>
                </SelectContent>
              </Select>
            </div>
            {roleValue === 'student' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label htmlFor="studentId">Student ID</Label>
                  <Input id="studentId" value={studentId} onChange={e => setStudentId(e.target.value)} placeholder="SIM2024001" />
                </div>
                <div>
                  <Label htmlFor="studentDepartment">Department</Label>
                  <Select value={studentDepartment} onValueChange={v => setStudentDepartment(v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['MBA', 'MCA', 'BBA', 'BCA', 'B.Com', 'M.Com'].map(d => (
                        <SelectItem key={d} value={d}>{d}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="studentSemester">Semester</Label>
                  <Select value={String(studentSemester)} onValueChange={v => setStudentSemester(Number(v))}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {[1,2,3,4,5,6,7,8].map(s => <SelectItem key={s} value={String(s)}>Semester {s}</SelectItem>)}
                    </SelectContent>
                  </Select>
                </div>
                <div>
                  <Label htmlFor="studentBatch">Batch</Label>
                  <Input id="studentBatch" value={studentBatch} onChange={e => setStudentBatch(e.target.value)} placeholder="2024-2026" />
                </div>
                <div>
                  <Label htmlFor="studentStatus">Status</Label>
                  <Select value={studentStatus} onValueChange={v => setStudentStatus(v)}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>
                      {['active', 'inactive', 'graduated', 'suspended'].map(s => (
                        <SelectItem key={s} value={s} className="capitalize">{s}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              </div>
            )}
            <div>
              <Label htmlFor="adminPassword">Password {editUser ? '(leave blank to keep current)' : ''}</Label>
              <Input id="adminPassword" type="password" value={adminPassword} onChange={e => setAdminPassword(e.target.value)} placeholder={editUser ? '••••••••' : '••••••••'} />
            </div>
          </div>
          <Button onClick={handleCreateAdmin} disabled={creatingAdmin}>
            {creatingAdmin ? (editUser ? 'Updating...' : 'Creating...') : (editUser ? 'Update User' : (roleValue === 'student' ? 'Create Student' : 'Create Administrator'))}
          </Button>
        </div>
      </div>
      <ImportDialog
        open={importDialogOpen}
        onOpenChange={setImportDialogOpen}
        title="Import Users"
        description="Upload a CSV file with user accounts. Use the template to ensure correct headers and formatting."
        acceptedFileTypes=".csv"
        templateHeaders={['email', 'full_name', 'role', 'password']}
        exampleRow={['arjun.menon@example.com', 'Arjun Menon', 'student', 'changeme123']}
        onFileSelected={handleUsersFileChange}
        onDownloadTemplate={downloadUsersTemplate}
      />
    </div>
  );
}

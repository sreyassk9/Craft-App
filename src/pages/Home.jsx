import React from 'react';
import { useOutletContext } from 'react-router-dom';
import AdminDashboard from '@/pages/AdminDashboard';
import StudentDashboard from '@/pages/StudentDashboard';

export default function Home() {
  const { isAdmin } = useOutletContext();
  return isAdmin ? <AdminDashboard /> : <StudentDashboard />;
}
import { useState, useEffect } from 'react';
import { useAuth } from '@/lib/AuthContext';

export default function useCurrentUser() {
  const { user, loading } = useAuth();
  return {
    user,
    loading,
    isAdmin: user?.role === 'admin',
    isStudent: user?.role === 'student',
  };
}
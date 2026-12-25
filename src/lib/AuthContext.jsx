import React, { createContext, useState, useContext, useEffect, useCallback } from 'react';
import { api } from '@/api/apiClient';

const AuthContext = createContext();

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [loading, setLoading] = useState(true);
  const [authChecked, setAuthChecked] = useState(false);

  const checkUserAuth = useCallback(async () => {
    setLoading(true);
    if (!api.auth.isAuthenticated()) {
      setUser(null);
      setIsAuthenticated(false);
      setLoading(false);
      setAuthChecked(true);
      return;
    }
    try {
      const currentUser = await api.auth.me();
      setUser(currentUser);
      setIsAuthenticated(true);
    } catch (error) {
      console.error('Auth check failed:', error);
      setUser(null);
      setIsAuthenticated(false);
    } finally {
      setLoading(false);
      setAuthChecked(true);
    }
  }, []);

  useEffect(() => {
    checkUserAuth();
  }, [checkUserAuth]);

  const login = async (email, password) => {
    const loggedInUser = await api.auth.login(email, password);
    setUser(loggedInUser);
    setIsAuthenticated(true);
    setAuthChecked(true);
    return loggedInUser;
  };

  const register = async (payload) => {
    const registeredUser = await api.auth.register(payload);
    setUser(registeredUser);
    setIsAuthenticated(true);
    setAuthChecked(true);
    return registeredUser;
  };

  const logout = () => {
    api.auth.logout();
    setUser(null);
    setIsAuthenticated(false);
    window.location.href = '/login';
  };

  return (
    <AuthContext.Provider value={{
      user,
      isAuthenticated,
      loading,
      isLoadingAuth: loading,
      authChecked,
      login,
      register,
      logout,
      checkUserAuth,
    }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

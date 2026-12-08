import React, { createContext, useContext, useState, useEffect } from 'react';
import apiClient from '../api/client';

export interface AdminPermissions {
  can_view_users: boolean;
  can_edit_users: boolean;
  can_manage_tests: boolean;
  can_delete_tests: boolean;
  can_manage_lessons: boolean;
  can_manage_videos: boolean;
  can_manage_road_signs: boolean;
  can_view_attendance: boolean;
  can_reply_support: boolean;
  can_view_reports: boolean;
  can_manage_tariffs: boolean;
}

export interface User {
  id: number;
  username: string;
  email: string;
  phone_number: string;
  first_name: string;
  last_name: string;
  role: 'SUPERADMIN' | 'ADMIN' | 'USER';
  is_active: boolean;
  profile?: {
    avatar: string | null;
    driving_category: string;
    study_center: string;
    preferred_language: string;
    is_blocked: boolean;
  };
  admin_permissions?: AdminPermissions;
  current_tariff?: {
    code: string;
    title: string;
    end_date: string | null;
  };
}

interface AuthContextType {
  user: User | null;
  loading: boolean;
  login: (userData: any, tokens: { access: string; refresh: string }) => void;
  logout: () => void;
  updateUser: (updatedUser: User) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = localStorage.getItem('fastprava_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState<boolean>(true);

  const refreshUser = async () => {
    try {
      const res = await apiClient.get('/auth/me/');
      setUser(res.data);
      localStorage.setItem('fastprava_user', JSON.stringify(res.data));
    } catch {
      // not logged in
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const token = localStorage.getItem('fastprava_access_token');
    if (token) {
      refreshUser();
    } else {
      setLoading(false);
    }
  }, []);

  // Real Attendance Heartbeat: Send ping every 60s when logged in
  useEffect(() => {
    if (!user) return;
    const interval = setInterval(() => {
      apiClient.post('/attendance/heartbeat/').catch(() => {});
    }, 60000);
    return () => clearInterval(interval);
  }, [user]);

  const login = (userData: User, tokens: { access: string; refresh: string }) => {
    localStorage.setItem('fastprava_access_token', tokens.access);
    localStorage.setItem('fastprava_refresh_token', tokens.refresh);
    localStorage.setItem('fastprava_user', JSON.stringify(userData));
    setUser(userData);
  };

  const logout = () => {
    localStorage.removeItem('fastprava_access_token');
    localStorage.removeItem('fastprava_refresh_token');
    localStorage.removeItem('fastprava_user');
    setUser(null);
  };

  const updateUser = (updatedUser: User) => {
    setUser(updatedUser);
    localStorage.setItem('fastprava_user', JSON.stringify(updatedUser));
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, updateUser, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used within an AuthProvider');
  return context;
};

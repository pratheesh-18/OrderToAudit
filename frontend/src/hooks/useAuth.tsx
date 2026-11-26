import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { User, UserRole, UpdateProfileData, ChangePasswordData } from '../types';
import { AuthService } from '../services/auth.service';

interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  updateProfile: (data: UpdateProfileData) => Promise<User>;
  changePassword: (data: ChangePasswordData) => Promise<void>;
  hasRole: (...roles: UserRole[]) => boolean;
  isAuthenticated: boolean;
  getRoleDefaultPath: (role?: UserRole) => string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function getRoleDefaultPath(role?: UserRole): string {
  switch (role) {
    case 'ADMIN':
      return '/admin/dashboard';
    case 'SALESMAN':
      return '/sales/dashboard';
    case 'PRODUCTION_SUPERVISOR':
      return '/production/dashboard';
    case 'AUDITOR':
      return '/auditor/dashboard';
    case 'OWNER':
      return '/owner/dashboard';
    default:
      return '/login';
  }
}

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  // Initialize session from localStorage & verify against backend
  const initAuth = useCallback(async () => {
    const savedToken = localStorage.getItem('ota_auth_token');
    const savedUser = localStorage.getItem('ota_user');

    if (savedToken) {
      setToken(savedToken);
      if (savedUser) {
        try {
          setUser(JSON.parse(savedUser));
        } catch {
          localStorage.removeItem('ota_user');
        }
      }

      // Re-validate token with backend
      try {
        const freshUser = await AuthService.getCurrentUser();
        setUser(freshUser);
        localStorage.setItem('ota_user', JSON.stringify(freshUser));
      } catch (err: any) {
        if (err?.response?.status === 401) {
          // Token expired or invalid
          setUser(null);
          setToken(null);
          localStorage.removeItem('ota_auth_token');
          localStorage.removeItem('ota_user');
        }
      }
    }
    setIsLoading(false);
  }, []);

  useEffect(() => {
    initAuth();
  }, [initAuth]);

  const login = async (email: string, password: string): Promise<User> => {
    setIsLoading(true);
    try {
      const data = await AuthService.login(email, password);
      setUser(data.user);
      setToken(data.token);
      localStorage.setItem('ota_auth_token', data.token);
      localStorage.setItem('ota_user', JSON.stringify(data.user));
      return data.user;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async () => {
    setIsLoading(true);
    try {
      await AuthService.logout();
    } finally {
      setUser(null);
      setToken(null);
      localStorage.removeItem('ota_auth_token');
      localStorage.removeItem('ota_user');
      setIsLoading(false);
    }
  };

  const updateProfile = async (data: UpdateProfileData): Promise<User> => {
    const updated = await AuthService.updateProfile(data);
    setUser(updated);
    localStorage.setItem('ota_user', JSON.stringify(updated));
    return updated;
  };

  const changePassword = async (data: ChangePasswordData): Promise<void> => {
    await AuthService.changePassword(data);
  };

  const hasRole = (...roles: UserRole[]): boolean => {
    if (!user) return false;
    return roles.includes(user.role);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isLoading,
        login,
        logout,
        updateProfile,
        changePassword,
        hasRole,
        isAuthenticated: !!user,
        getRoleDefaultPath,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

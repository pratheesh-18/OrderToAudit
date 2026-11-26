import React, { useState } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { Mail, Lock, AlertCircle, ArrowRight, ShieldCheck, KeyRound, UserCheck } from 'lucide-react';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '../components/ui/Card';
import { useAuth } from '../hooks/useAuth';

const roleQuickAccounts = [
  { role: 'Admin', email: 'admin@ordertoaudit.com', pass: 'admin123', label: 'Admin', color: 'border-brand-300 text-brand-700 bg-brand-50/50' },
  { role: 'Salesman', email: 'sales@ordertoaudit.com', pass: 'sales123', label: 'Sales', color: 'border-blue-300 text-blue-700 bg-blue-50/50' },
  { role: 'Production', email: 'supervisor@ordertoaudit.com', pass: 'supervisor123', label: 'Production', color: 'border-amber-300 text-amber-700 bg-amber-50/50' },
  { role: 'Auditor', email: 'auditor@ordertoaudit.com', pass: 'auditor123', label: 'Auditor', color: 'border-emerald-300 text-emerald-700 bg-emerald-50/50' },
  { role: 'Owner', email: 'owner@ordertoaudit.com', pass: 'owner123', label: 'Owner', color: 'border-purple-300 text-purple-700 bg-purple-50/50' },
];

export const LoginPage: React.FC = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const { login, getRoleDefaultPath } = useAuth();

  const [email, setEmail] = useState('admin@ordertoaudit.com');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!email || !password) {
      setError('Please provide both email and password.');
      return;
    }

    setIsLoading(true);
    try {
      const loggedInUser = await login(email, password);
      const fromPath = (location.state as any)?.from?.pathname;
      const targetPath = fromPath || getRoleDefaultPath(loggedInUser.role);
      navigate(targetPath, { replace: true });
    } catch (err: any) {
      setError(
        err?.response?.data?.message ||
        err?.response?.data?.error ||
        err?.message ||
        'Authentication failed. Please verify credentials.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const selectRoleAccount = (em: string, pw: string) => {
    setEmail(em);
    setPassword(pw);
    setError(null);
  };

  return (
    <div className="w-full">
      <Card accentTop className="border-slate-200/80 shadow-lg">
        <CardHeader className="space-y-1 pb-4">
          <div className="flex items-center gap-2 text-brand-600 mb-1">
            <ShieldCheck className="w-5 h-5" />
            <span className="text-xs font-bold uppercase tracking-wider">Enterprise RBAC Portal</span>
          </div>
          <CardTitle className="text-2xl font-bold text-slate-900">Sign in to your account</CardTitle>
          <CardDescription>
            Enter your credentials to access your role-specific dashboard.
          </CardDescription>
        </CardHeader>

        <CardContent>
          {error && (
            <div className="mb-4 p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2.5">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <Input
              label="Work Email Address"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@ordertoaudit.com"
              leftIcon={<Mail className="w-4 h-4" />}
              required
            />

            <Input
              label="Account Password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              leftIcon={<Lock className="w-4 h-4" />}
              required
            />

            <div className="flex items-center justify-between text-xs">
              <label className="flex items-center gap-2 cursor-pointer text-slate-600">
                <input
                  type="checkbox"
                  defaultChecked
                  className="rounded border-slate-300 text-brand-600 focus:ring-brand-500"
                />
                <span>Remember this workstation</span>
              </label>
              <button
                type="button"
                className="font-medium text-brand-600 hover:text-brand-700 hover:underline"
                onClick={() => alert('Password reset requests must be submitted to your system administrator.')}
              >
                Forgot password?
              </button>
            </div>

            <Button
              type="submit"
              variant="primary"
              size="lg"
              className="w-full mt-2"
              isLoading={isLoading}
              rightIcon={<ArrowRight className="w-4 h-4" />}
            >
              Sign In to System
            </Button>
          </form>

          {/* Quick RBAC Role Selectors for Testing */}
          <div className="mt-5 p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-1.5 font-bold text-slate-700">
                <KeyRound className="w-3.5 h-3.5 text-brand-600" />
                <span>Quick RBAC Demo Logins (5 Roles):</span>
              </div>
              <span className="text-[10px] text-slate-400 font-medium">Click to populate</span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5 mb-2">
              {roleQuickAccounts.map((item) => (
                <button
                  key={item.role}
                  type="button"
                  onClick={() => selectRoleAccount(item.email, item.pass)}
                  className={`text-left p-2 rounded-lg border text-xs transition-all hover:scale-[1.02] ${item.color} ${
                    email === item.email ? 'ring-2 ring-brand-500 font-bold' : ''
                  }`}
                >
                  <p className="font-semibold leading-tight">{item.label}</p>
                  <p className="text-[10px] opacity-75 font-mono truncate">{item.email}</p>
                </button>
              ))}

              {/* Deactivated user test button */}
              <button
                type="button"
                onClick={() => selectRoleAccount('deactivated@ordertoaudit.com', 'staff123')}
                className={`text-left p-2 rounded-lg border border-red-200 text-red-700 bg-red-50/50 text-xs transition-all hover:scale-[1.02] ${
                  email === 'deactivated@ordertoaudit.com' ? 'ring-2 ring-red-500 font-bold' : ''
                }`}
                title="Test deactivated user security rejection"
              >
                <p className="font-semibold leading-tight text-red-800">Deactivated</p>
                <p className="text-[10px] opacity-75 font-mono truncate">deactivated@...</p>
              </button>
            </div>
            <p className="text-[10px] text-slate-400">
              Active accounts password: <span className="font-mono text-slate-600">role123</span> (e.g. admin123, sales123, supervisor123, auditor123, owner123)
            </p>
          </div>
        </CardContent>

        <CardFooter className="justify-center text-xs text-slate-500">
          <div className="flex items-center gap-1.5">
            <UserCheck className="w-3.5 h-3.5 text-brand-600" />
            <span>Protected by PostgreSQL Session Verification & JWT</span>
          </div>
        </CardFooter>
      </Card>
    </div>
  );
};

import React, { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { DietaryPreference } from '../shared/types';
import type { AppRoute } from '../components/Navbar';

interface AuthPageProps {
  mode: 'login' | 'register' | 'forgot-password';
  onNavigate: (route: AppRoute) => void;
}

const PREFS: { id: DietaryPreference; label: string }[] = [
  { id: 'balanced', label: 'Balanced' },
  { id: 'high_protein', label: 'High Protein' },
  { id: 'low_sodium', label: 'Low Sodium' },
  { id: 'vegetarian', label: 'Vegetarian' },
  { id: 'vegan', label: 'Vegan' },
];

export function AuthPages({ mode, onNavigate }: AuthPageProps) {
  const { login, register } = useAuth();

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [prefs, setPrefs] = useState<DietaryPreference[]>(['balanced']);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (mode === 'login') {
        await login(email, password);
        onNavigate('dashboard');
      } else if (mode === 'register') {
        await register({ fullName, email, password, dietaryPreferences: prefs });
        onNavigate('dashboard');
      } else {
        const res = await api.forgotPassword(email);
        setNotice(res.message);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto px-4 py-14">
      <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-8 space-y-6">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#777B73]">NutriScan AI Account</p>
          <h1 className="font-editorial text-2xl sm:text-3xl font-medium text-[#34443A]">
            {mode === 'login'
              ? 'Welcome Back'
              : mode === 'register'
              ? 'Create Your Account'
              : 'Reset Password'}
          </h1>
          <p className="text-xs text-[#777B73] leading-relaxed">
            {mode === 'login'
              ? 'Sign in to view your saved scan history and personalized nutrition dashboard.'
              : mode === 'register'
              ? 'Save meal analyses, customize dietary preferences, and track trends over time.'
              : 'Enter the email associated with your NutriScan AI account.'}
          </p>
        </div>

        {error && (
          <div role="alert" className="p-3 rounded-lg bg-[#EAE6DC]/60 text-xs text-[#7A2721]">
            {error}
          </div>
        )}
        {notice && (
          <div role="status" className="p-3 rounded-lg bg-[#A3B18A]/20 text-xs text-[#34443A]">
            {notice}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <div className="space-y-1">
              <label htmlFor="auth-name" className="block text-xs font-medium text-[#34443A]">
                Full Name
              </label>
              <input
                id="auth-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Amara Okafor"
                className="w-full rounded-lg border border-[#34443A]/15 px-3.5 py-2.5 text-sm text-[#34443A]"
              />
            </div>
          )}

          <div className="space-y-1">
            <label htmlFor="auth-email" className="block text-xs font-medium text-[#34443A]">
              Email Address
            </label>
            <input
              id="auth-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className="w-full rounded-lg border border-[#34443A]/15 px-3.5 py-2.5 text-sm text-[#34443A]"
            />
          </div>

          {mode !== 'forgot-password' && (
            <div className="space-y-1">
              <label htmlFor="auth-password" className="block text-xs font-medium text-[#34443A]">
                Password
              </label>
              <input
                id="auth-password"
                type="password"
                required
                minLength={8}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-lg border border-[#34443A]/15 px-3.5 py-2.5 text-sm text-[#34443A]"
              />
            </div>
          )}

          {mode === 'register' && (
            <div className="space-y-2 pt-1">
              <p className="text-xs font-medium text-[#34443A]">Dietary Preferences</p>
              <div className="flex flex-wrap gap-1.5">
                {PREFS.map((p) => {
                  const active = prefs.includes(p.id);
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setPrefs((prev) => {
                          const next = prev.includes(p.id)
                            ? prev.filter((x) => x !== p.id)
                            : [...prev, p.id];
                          return next.length > 0 ? next : ['balanced'];
                        })
                      }
                      className={`px-3 py-1.5 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
                        active
                          ? 'bg-[#34443A] text-[#FFFFFF]'
                          : 'bg-[#F7F6F0] text-[#777B73] border border-[#34443A]/10'
                      }`}
                    >
                      {p.label}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 text-sm font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg transition-colors cursor-pointer disabled:opacity-50"
          >
            {loading && <Loader2 className="w-4 h-4 animate-spin" />}
            {mode === 'login'
              ? 'Sign In'
              : mode === 'register'
              ? 'Create Account'
              : 'Request Reset'}
          </button>
        </form>

        <div className="pt-4 border-t border-[#34443A]/10 space-y-2 text-xs text-[#777B73] text-center">
          {mode === 'login' && (
            <>
              <p>
                <button
                  type="button"
                  onClick={() => onNavigate('forgot-password')}
                  className="underline hover:text-[#34443A] cursor-pointer"
                >
                  Forgot password?
                </button>
              </p>
              <p>
                New to NutriScan AI?{' '}
                <button
                  type="button"
                  onClick={() => onNavigate('register')}
                  className="font-medium text-[#34443A] underline cursor-pointer"
                >
                  Create an account
                </button>
              </p>
            </>
          )}
          {mode === 'register' && (
            <p>
              Already have an account?{' '}
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="font-medium text-[#34443A] underline cursor-pointer"
              >
                Sign in
              </button>
            </p>
          )}
          {mode === 'forgot-password' && (
            <p>
              <button
                type="button"
                onClick={() => onNavigate('login')}
                className="font-medium text-[#34443A] underline cursor-pointer"
              >
                Return to Sign In
              </button>
            </p>
          )}
          <p className="pt-1">
            <button
              type="button"
              onClick={() => onNavigate('scanner')}
              className="hover:text-[#34443A] cursor-pointer"
            >
              Continue without signing in →
            </button>
          </p>
        </div>
      </div>
    </div>
  );
}

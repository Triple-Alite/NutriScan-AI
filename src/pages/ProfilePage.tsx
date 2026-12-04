import React, { useState } from 'react';
import { LogOut, Settings } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { api } from '../lib/api';
import type { AppRoute } from '../components/Navbar';

interface ProfilePageProps {
  onNavigate: (route: AppRoute) => void;
}

export function ProfilePage({ onNavigate }: ProfilePageProps) {
  const { user, isAuthenticated, refreshUser, logout } = useAuth();
  const [fullName, setFullName] = useState(user?.fullName || '');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!isAuthenticated || !user) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h1 className="font-editorial text-3xl text-[#34443A]">Your Profile</h1>
        <p className="text-sm text-[#777B73]">Sign in to view and manage your account details.</p>
        <button
          type="button"
          onClick={() => onNavigate('login')}
          className="px-5 py-2.5 text-sm font-medium text-[#FFFFFF] bg-[#34443A] rounded-lg cursor-pointer"
        >
          Sign In
        </button>
      </div>
    );
  }

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    try {
      const res = await api.updateProfile({ fullName });
      refreshUser(res.user);
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    onNavigate('landing');
  };

  return (
    <div className="max-w-3xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#777B73]">Account Overview</p>
          <h1 className="font-editorial text-3xl font-medium text-[#34443A]">User Profile</h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => onNavigate('settings')}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] hover:bg-[#A3B18A]/35 rounded-lg cursor-pointer"
          >
            <Settings className="w-3.5 h-3.5" />
            Preferences & Security
          </button>
          <button
            type="button"
            onClick={handleLogout}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#7A2721] bg-[#FFFFFF] border border-[#34443A]/15 hover:bg-[#EAE6DC]/40 rounded-lg cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 sm:p-8 space-y-6">
        {message && (
          <p className="text-xs text-[#34443A] bg-[#A3B18A]/20 p-3 rounded-lg">{message}</p>
        )}
        {error && (
          <p className="text-xs text-[#7A2721] bg-[#EAE6DC]/70 p-3 rounded-lg">{error}</p>
        )}

        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1">
              <label htmlFor="profile-name" className="block text-xs font-medium text-[#34443A]">
                Full Name
              </label>
              <input
                id="profile-name"
                type="text"
                required
                minLength={2}
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                className="w-full rounded-lg border border-[#34443A]/15 px-3.5 py-2.5 text-sm text-[#34443A]"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="profile-email" className="block text-xs font-medium text-[#777B73]">
                Email Address
              </label>
              <input
                id="profile-email"
                type="email"
                disabled
                value={user.email}
                className="w-full rounded-lg border border-[#34443A]/10 bg-[#F7F6F0] px-3.5 py-2.5 text-sm text-[#777B73]"
              />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between">
            <p className="text-xs text-[#777B73]">
              Member since {new Date(user.createdAt).toLocaleDateString()}
            </p>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2 text-xs font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg cursor-pointer"
            >
              {saving ? 'Saving...' : 'Save Name'}
            </button>
          </div>
        </form>

        <div className="pt-5 border-t border-[#34443A]/10 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
          <div>
            <p className="text-[#777B73]">Dietary Focus</p>
            <p className="font-medium text-[#34443A] mt-0.5 capitalize">
              {user.dietaryPreferences.join(', ').replaceAll('_', ' ')}
            </p>
          </div>
          <div>
            <p className="text-[#777B73]">Measurement System</p>
            <p className="font-medium text-[#34443A] mt-0.5 capitalize">{user.preferredUnits}</p>
          </div>
          <div>
            <p className="text-[#777B73]">Image Retention</p>
            <p className="font-medium text-[#34443A] mt-0.5">
              {user.retainScanImages ? 'Retain in private history' : 'Discard after analysis'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

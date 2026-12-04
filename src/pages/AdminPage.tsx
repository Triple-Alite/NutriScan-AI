import React, { useEffect, useState } from 'react';
import { Shield, RefreshCw } from 'lucide-react';
import { api, getAdminToken, setAdminToken } from '../lib/api';
import type { AdminOverview } from '../shared/types';

export function AdminPage() {
  const [needsSetup, setNeedsSetup] = useState(false);
  const [checkingStatus, setCheckingStatus] = useState(true);
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [health, setHealth] = useState<{ status: string; database: string; aiEngine: string } | null>(
    null
  );

  const loadDashboard = async () => {
    try {
      const [ov, hl] = await Promise.all([api.adminOverview(), api.health()]);
      setOverview(ov);
      setHealth(hl);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to load admin metrics.');
    }
  };

  useEffect(() => {
    let active = true;
    api
      .adminStatus()
      .then((res) => {
        if (!active) return;
        setNeedsSetup(res.needsFirstRunSetup);
        if (getAdminToken()) {
          loadDashboard();
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setCheckingStatus(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    try {
      const res = needsSetup
        ? await api.adminBootstrap(passcode)
        : await api.adminLogin(passcode);
      setAdminToken(res.token);
      setPasscode('');
      setNeedsSetup(false);
      await loadDashboard();
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Authentication failed.');
    }
  };

  if (checkingStatus) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center text-sm text-[#777B73]">
        Checking administration status...
      </div>
    );
  }

  if (!overview) {
    return (
      <div className="max-w-md mx-auto px-4 py-14">
        <div className="bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-8 space-y-6">
          <div className="space-y-1.5">
            <div className="w-10 h-10 rounded-lg bg-[#EAE6DC] flex items-center justify-center mb-2">
              <Shield className="w-5 h-5 text-[#34443A]" />
            </div>
            <h1 className="font-editorial text-2xl font-medium text-[#34443A]">
              {needsSetup ? 'Initialize Administrator Passcode' : 'System Administration'}
            </h1>
            <p className="text-xs text-[#777B73] leading-relaxed">
              {needsSetup
                ? 'Set a first-run administrator passcode (8+ characters) to protect user analytics, scan metrics, and API logs.'
                : 'Enter the administrator passcode to inspect system health, API latency, and scan metrics.'}
            </p>
          </div>

          {authError && (
            <div role="alert" className="p-3 rounded-lg bg-[#EAE6DC]/70 text-xs text-[#7A2721]">
              {authError}
            </div>
          )}

          <form onSubmit={handleAuthSubmit} className="space-y-4">
            <div className="space-y-1">
              <label htmlFor="admin-passcode" className="block text-xs font-medium text-[#34443A]">
                {needsSetup ? 'Choose Administrator Passcode' : 'Administrator Passcode'}
              </label>
              <input
                id="admin-passcode"
                type="password"
                required
                minLength={8}
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Minimum 8 characters"
                className="w-full rounded-lg border border-[#34443A]/15 px-3.5 py-2.5 text-sm text-[#34443A]"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 px-4 text-sm font-medium text-[#FFFFFF] bg-[#34443A] hover:bg-[#29362E] rounded-lg cursor-pointer"
            >
              {needsSetup ? 'Claim Admin Access' : 'Sign In to Console'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-8 py-10 space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-medium text-[#777B73]">Protected Administration Console</p>
          <h1 className="font-editorial text-3xl font-medium text-[#34443A]">
            System Operations & Analytics
          </h1>
        </div>
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-[#34443A] bg-[#EAE6DC] rounded-lg cursor-pointer"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => {
              setAdminToken(null);
              setOverview(null);
            }}
            className="px-4 py-2 text-xs font-medium text-[#777B73] hover:text-[#34443A] cursor-pointer"
          >
            Lock Console
          </button>
        </div>
      </div>

      {/* Metrics Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Registered Users</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {overview.totalUsers}
          </p>
        </div>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Total Saved Scans</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {overview.totalScans}
          </p>
        </div>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Scans Today</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {overview.scansToday}
          </p>
        </div>
        <div className="bg-[#FFFFFF] rounded-xl border border-[#34443A]/10 p-5">
          <p className="text-xs text-[#777B73]">Avg API Latency</p>
          <p className="text-2xl font-semibold text-[#34443A] font-mono tabular-nums mt-1">
            {overview.avgLatencyMs} ms
          </p>
        </div>
        <div className="bg-[#EAE6DC]/75 rounded-xl border border-[#34443A]/10 p-5 col-span-2 lg:col-span-1">
          <p className="text-xs text-[#777B73]">Service Health</p>
          <p className="text-sm font-semibold text-[#34443A] mt-2">
            DB: {health?.database || 'ok'} · AI: {health?.aiEngine || 'ok'}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Users Table */}
        <div className="lg:col-span-6 bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#34443A]">User Accounts</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#34443A]/10 text-[#777B73]">
                  <th className="py-2 pr-3 font-medium">Name</th>
                  <th className="py-2 px-3 font-medium">Email</th>
                  <th className="py-2 pl-3 font-medium text-right">Scans</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#34443A]/8">
                {overview.users.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="py-6 text-center text-[#777B73]">
                      No registered users yet.
                    </td>
                  </tr>
                ) : (
                  overview.users.map((u) => (
                    <tr key={u.id}>
                      <td className="py-2.5 pr-3 font-medium text-[#34443A]">{u.fullName}</td>
                      <td className="py-2.5 px-3 text-[#777B73]">{u.email}</td>
                      <td className="py-2.5 pl-3 text-right font-mono tabular-nums text-[#34443A]">
                        {u.scanCount}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent API & Error Logs */}
        <div className="lg:col-span-6 bg-[#FFFFFF] rounded-2xl border border-[#34443A]/10 p-6 space-y-4">
          <h2 className="text-base font-semibold text-[#34443A]">Recent API Usage & Error Logs</h2>
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-xs text-left">
              <thead>
                <tr className="border-b border-[#34443A]/10 text-[#777B73]">
                  <th className="py-2 pr-3 font-medium">Endpoint</th>
                  <th className="py-2 px-3 font-medium text-right">Status</th>
                  <th className="py-2 pl-3 font-medium text-right">Latency</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#34443A]/8">
                {overview.recentLogs.map((log) => (
                  <tr key={log.id}>
                    <td className="py-2 pr-3 font-mono text-[#34443A]">{log.endpoint}</td>
                    <td
                      className={`py-2 px-3 text-right font-mono tabular-nums ${
                        log.statusCode >= 400 ? 'text-[#7A2721] font-semibold' : 'text-[#34443A]'
                      }`}
                    >
                      {log.statusCode}
                    </td>
                    <td className="py-2 pl-3 text-right font-mono tabular-nums text-[#777B73]">
                      {log.latencyMs} ms
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}

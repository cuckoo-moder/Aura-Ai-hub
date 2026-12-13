import React, { useState } from 'react';
import { Lock, ShieldCheck, KeyRound, LogOut } from 'lucide-react';

interface VaultGateProps {
  mode: 'setup' | 'unlock';
  userEmail: string;
  onSetupPasscode: (passcode: string) => Promise<void>;
  onUnlock: (passcode: string) => Promise<boolean>;
  onSignOut: () => Promise<void>;
}

export const VaultGate: React.FC<VaultGateProps> = ({
  mode,
  userEmail,
  onSetupPasscode,
  onUnlock,
  onSignOut,
}) => {
  const [passcode, setPasscode] = useState('');
  const [confirmPasscode, setConfirmPasscode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (passcode.trim().length < 4) {
      setError('Passcode must be at least 4 characters.');
      return;
    }

    if (mode === 'setup' && passcode !== confirmPasscode) {
      setError('Passcodes do not match.');
      return;
    }

    setBusy(true);
    try {
      if (mode === 'setup') {
        await onSetupPasscode(passcode);
      } else {
        const ok = await onUnlock(passcode);
        if (!ok) {
          setError('Incorrect vault passcode. Please try again.');
        }
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="min-h-screen bg-[var(--md-surface)] text-[var(--md-on-surface)] flex items-center justify-center p-6">
      <div className="w-full max-w-md rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-8">
        <div className="w-12 h-12 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center mb-5">
          {mode === 'setup' ? <ShieldCheck className="w-6 h-6" /> : <Lock className="w-6 h-6" />}
        </div>

        <h1 className="font-display text-2xl font-bold mb-2">
          {mode === 'setup' ? 'Create your Vault Passcode' : 'Unlock Aura AI Hub'}
        </h1>
        <p className="text-sm text-[var(--md-on-surface-muted)] mb-6 leading-relaxed">
          {mode === 'setup'
            ? 'Set a personal password to lock your assistant across devices and derive your local AES-256 encryption key.'
            : `Signed in as ${userEmail}. Enter your Vault Passcode to open your workspace and decrypt synced history.`}
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-[var(--md-on-surface-muted)] mb-1.5">
              {mode === 'setup' ? 'New Vault Passcode' : 'Vault Passcode'}
            </label>
            <div className="relative">
              <KeyRound className="w-4 h-4 text-[var(--md-on-surface-muted)] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                value={passcode}
                onChange={(e) => setPasscode(e.target.value)}
                placeholder="Enter at least 4 characters"
                autoFocus
                className="w-full pl-10 pr-4 py-3 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]"
              />
            </div>
          </div>

          {mode === 'setup' && (
            <div>
              <label className="block text-xs font-medium text-[var(--md-on-surface-muted)] mb-1.5">
                Confirm Vault Passcode
              </label>
              <input
                type="password"
                value={confirmPasscode}
                onChange={(e) => setConfirmPasscode(e.target.value)}
                placeholder="Re-enter passcode"
                className="w-full px-4 py-3 rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-sm focus:outline-none focus:ring-2 focus:ring-[var(--md-primary)]"
              />
            </div>
          )}

          {error && (
            <p className="text-xs text-red-600 dark:text-red-400 font-medium">{error}</p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="w-full py-3 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-sm font-semibold hover:opacity-95 transition-opacity disabled:opacity-60 cursor-pointer"
          >
            {busy
              ? 'Verifying...'
              : mode === 'setup'
              ? 'Save Passcode & Enter Workspace'
              : 'Unlock Workspace'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-[var(--md-outline)] flex items-center justify-between text-xs text-[var(--md-on-surface-muted)]">
          <span className="truncate max-w-[210px]">{userEmail}</span>
          <button
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 hover:text-[var(--md-on-surface)] transition-colors cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            Switch account
          </button>
        </div>
      </div>
    </div>
  );
};

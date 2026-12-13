import React, { useState } from 'react';
import { ShieldAlert, Check, X, Loader2 } from 'lucide-react';
import type { PendingWorkspaceAction } from '../types/workspace';

interface WorkspaceConfirmModalProps {
  action: PendingWorkspaceAction;
  remainingCount: number;
  onConfirm: () => Promise<void>;
  onCancel: () => void;
}

const SERVICE_LABELS: Record<string, string> = {
  calendar: 'Google Calendar',
  gmail: 'Gmail',
  drive: 'Google Drive',
  docs: 'Google Docs',
  sheets: 'Google Sheets',
  slides: 'Google Slides',
  forms: 'Google Forms',
  tasks: 'Google Tasks',
  contacts: 'Google Contacts',
  meet: 'Google Meet',
  classroom: 'Google Classroom',
};

export const WorkspaceConfirmModal: React.FC<WorkspaceConfirmModalProps> = ({
  action,
  remainingCount,
  onConfirm,
  onCancel,
}) => {
  const [executing, setExecuting] = useState(false);

  const paramEntries = Object.entries(action.params || {}).filter(
    ([, v]) => v !== undefined && v !== null && String(v).trim() !== ''
  );

  const handleConfirm = async () => {
    setExecuting(true);
    try {
      await onConfirm();
    } finally {
      setExecuting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 backdrop-blur-sm p-4">
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="ws-confirm-title"
        className="w-full max-w-lg rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-6 space-y-4 shadow-2xl"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0">
              <ShieldAlert className="w-5 h-5" />
            </div>
            <div>
              <p className="text-xs font-semibold text-[var(--md-primary)]">
                {SERVICE_LABELS[action.service] || 'Google Workspace'} · Approval Required
              </p>
              <h3 id="ws-confirm-title" className="font-display text-lg font-bold mt-0.5">
                {action.title}
              </h3>
            </div>
          </div>
          {remainingCount > 1 && (
            <span className="text-xs text-[var(--md-on-surface-muted)] whitespace-nowrap">
              1 of {remainingCount}
            </span>
          )}
        </div>

        <p className="text-sm text-[var(--md-on-surface)] leading-relaxed">
          {action.summary}
        </p>

        {paramEntries.length > 0 && (
          <div className="rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] p-3.5 space-y-2 max-h-56 overflow-y-auto">
            {paramEntries.map(([key, value]) => (
              <div key={key} className="text-xs">
                <span className="font-semibold text-[var(--md-on-surface-muted)] capitalize">
                  {key.replace(/([A-Z])/g, ' $1')}:
                </span>{' '}
                <span className="text-[var(--md-on-surface)] whitespace-pre-wrap break-words">
                  {typeof value === 'object' ? JSON.stringify(value) : String(value)}
                </span>
              </div>
            ))}
          </div>
        )}

        <p className="text-xs text-[var(--md-on-surface-muted)]">
          Nothing is modified in your Google account unless you confirm this action below.
        </p>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            disabled={executing}
            onClick={onCancel}
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full border border-[var(--md-outline)] text-xs font-semibold hover:bg-[var(--md-surface-tonal)] cursor-pointer disabled:opacity-50"
          >
            <X className="w-3.5 h-3.5" />
            Cancel
          </button>
          <button
            type="button"
            disabled={executing}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold hover:opacity-95 cursor-pointer disabled:opacity-60"
          >
            {executing ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Check className="w-3.5 h-3.5" />
            )}
            {executing ? 'Executing...' : 'Confirm & Execute'}
          </button>
        </div>
      </div>
    </div>
  );
};

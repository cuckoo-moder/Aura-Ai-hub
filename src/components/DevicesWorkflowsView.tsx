import React, { useState } from 'react';
import {
  Lightbulb,
  Thermometer,
  Shield,
  Volume2,
  Sliders,
  Play,
  Plus,
  CheckCircle2,
} from 'lucide-react';
import type { SmartDevice, WorkflowRoutine } from '../types/workspace';

interface DevicesWorkflowsViewProps {
  devices: SmartDevice[];
  workflows: WorkflowRoutine[];
  onToggleDevice: (device: SmartDevice) => Promise<void>;
  onChangeDeviceValue: (device: SmartDevice, newValue: number) => Promise<void>;
  onAddDevice: (
    name: string,
    category: SmartDevice['category'],
    room: string,
    unit: string,
    value: number
  ) => Promise<void>;
  onRunWorkflow: (workflow: WorkflowRoutine) => Promise<void>;
  onAddWorkflow: (name: string, triggerPhrase: string, steps: string[]) => Promise<void>;
}

export const DevicesWorkflowsView: React.FC<DevicesWorkflowsViewProps> = ({
  devices,
  workflows,
  onToggleDevice,
  onChangeDeviceValue,
  onAddDevice,
  onRunWorkflow,
  onAddWorkflow,
}) => {
  const [newDevName, setNewDevName] = useState('');
  const [newDevCat, setNewDevCat] = useState<SmartDevice['category']>('light');
  const [newDevRoom, setNewDevRoom] = useState('Living Room');

  const [wfName, setWfName] = useState('');
  const [wfTrigger, setWfTrigger] = useState('');
  const [wfSteps, setWfSteps] = useState('');
  const [lastRunBanner, setLastRunBanner] = useState<string | null>(null);

  const categoryIcon = (cat: SmartDevice['category']) => {
    switch (cat) {
      case 'light':
        return <Lightbulb className="w-4 h-4" />;
      case 'climate':
        return <Thermometer className="w-4 h-4" />;
      case 'security':
        return <Shield className="w-4 h-4" />;
      case 'media':
        return <Volume2 className="w-4 h-4" />;
      default:
        return <Sliders className="w-4 h-4" />;
    }
  };

  return (
    <div className="grid lg:grid-cols-12 gap-6">
      {/* Smart Home & Device Settings */}
      <div className="lg:col-span-7 space-y-4">
        <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-5 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold">
              Smart Home & Synced Device Settings
            </h2>
            <p className="text-xs text-[var(--md-on-surface-muted)]">
              Synced across your devices and controllable via voice commands (e.g., "Turn off Living Room Lights").
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-3">
            {devices.map((dev) => {
              const isActive =
                dev.state === 'on' || dev.state === 'active' || dev.state === 'locked';
              return (
                <div
                  key={dev.id}
                  className="rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] p-4 space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] flex items-center justify-center shrink-0">
                        {categoryIcon(dev.category)}
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold truncate">{dev.name}</p>
                        <p className="text-xs text-[var(--md-on-surface-muted)] truncate">
                          {dev.room} · {dev.state}
                        </p>
                      </div>
                    </div>
                    <button
                      onClick={() => onToggleDevice(dev)}
                      className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors cursor-pointer shrink-0 ${
                        isActive
                          ? 'bg-[var(--md-primary)] text-[var(--md-on-primary)]'
                          : 'bg-[var(--md-surface-container)] border border-[var(--md-outline)]'
                      }`}
                    >
                      {dev.category === 'security'
                        ? dev.state === 'locked'
                          ? 'Locked'
                          : 'Unlocked'
                        : isActive
                        ? 'On'
                        : 'Off'}
                    </button>
                  </div>

                  {dev.unit && (
                    <div className="flex items-center gap-3">
                      <input
                        type="range"
                        min={dev.category === 'climate' ? 16 : 0}
                        max={dev.category === 'climate' ? 30 : 100}
                        value={dev.value}
                        onChange={(e) => onChangeDeviceValue(dev, Number(e.target.value))}
                        className="flex-1 accent-[var(--md-primary)]"
                      />
                      <span className="text-xs font-mono tabular-nums w-12 text-right">
                        {dev.value}
                        {dev.unit}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!newDevName.trim()) return;
              const unit =
                newDevCat === 'climate' ? '°C' : newDevCat === 'security' ? '' : '%';
              const val = newDevCat === 'climate' ? 22 : 80;
              await onAddDevice(newDevName.trim(), newDevCat, newDevRoom.trim() || 'Home', unit, val);
              setNewDevName('');
            }}
            className="pt-3 border-t border-[var(--md-outline)] flex flex-wrap gap-2"
          >
            <input
              type="text"
              value={newDevName}
              onChange={(e) => setNewDevName(e.target.value)}
              placeholder="Add appliance or setting..."
              className="flex-1 min-w-[160px] px-3.5 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
            />
            <select
              value={newDevCat}
              onChange={(e) => setNewDevCat(e.target.value as SmartDevice['category'])}
              className="px-3 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
            >
              <option value="light">Light</option>
              <option value="climate">Climate</option>
              <option value="security">Security</option>
              <option value="media">Media</option>
              <option value="device_setting">Device Setting</option>
            </select>
            <input
              type="text"
              value={newDevRoom}
              onChange={(e) => setNewDevRoom(e.target.value)}
              placeholder="Room / Device"
              className="w-32 px-3.5 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
            />
            <button
              type="submit"
              className="inline-flex items-center gap-1 px-4 py-2 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add
            </button>
          </form>
        </div>
      </div>

      {/* Routine Workflows */}
      <div className="lg:col-span-5 space-y-4">
        <div className="rounded-3xl bg-[var(--md-surface-container)] border border-[var(--md-outline)] p-5 space-y-4">
          <div>
            <h2 className="font-display text-lg font-bold">Automated Workflows</h2>
            <p className="text-xs text-[var(--md-on-surface-muted)]">
              Automate multi-step daily routines via tap or voice trigger phrase.
            </p>
          </div>

          {lastRunBanner && (
            <div className="rounded-2xl bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] px-4 py-2.5 text-xs font-medium flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {lastRunBanner}
            </div>
          )}

          <div className="space-y-3">
            {workflows.map((wf) => (
              <div
                key={wf.id}
                className="rounded-2xl bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">{wf.name}</p>
                    <p className="text-xs text-[var(--md-on-surface-muted)]">
                      Say "{wf.triggerPhrase}" · Ran <span className="tabular-nums">{wf.runCount}</span> times
                    </p>
                  </div>
                  <button
                    onClick={async () => {
                      await onRunWorkflow(wf);
                      setLastRunBanner(`Executed "${wf.name}" (${wf.steps.length} steps)`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[var(--md-primary)] text-[var(--md-on-primary)] text-xs font-semibold cursor-pointer shrink-0"
                  >
                    <Play className="w-3 h-3" />
                    Run
                  </button>
                </div>
                <ul className="space-y-1 text-xs text-[var(--md-on-surface-muted)]">
                  {wf.steps.map((s, idx) => (
                    <li key={idx}>
                      {idx + 1}. {s}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!wfName.trim() || !wfTrigger.trim()) return;
              const steps = wfSteps
                .split(',')
                .map((s) => s.trim())
                .filter(Boolean);
              await onAddWorkflow(
                wfName.trim(),
                wfTrigger.trim(),
                steps.length > 0 ? steps : ['Run daily context briefing']
              );
              setWfName('');
              setWfTrigger('');
              setWfSteps('');
            }}
            className="pt-3 border-t border-[var(--md-outline)] space-y-2"
          >
            <input
              type="text"
              value={wfName}
              onChange={(e) => setWfName(e.target.value)}
              placeholder="New workflow name..."
              className="w-full px-3.5 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
            />
            <input
              type="text"
              value={wfTrigger}
              onChange={(e) => setWfTrigger(e.target.value)}
              placeholder='Voice trigger phrase (e.g., "Start focus mode")'
              className="w-full px-3.5 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
            />
            <input
              type="text"
              value={wfSteps}
              onChange={(e) => setWfSteps(e.target.value)}
              placeholder="Comma-separated actions..."
              className="w-full px-3.5 py-2 rounded-full bg-[var(--md-surface-tonal)] border border-[var(--md-outline)] text-xs"
            />
            <button
              type="submit"
              className="w-full py-2 rounded-full bg-[var(--md-primary-container)] text-[var(--md-on-primary-container)] text-xs font-semibold cursor-pointer"
            >
              Create Routine
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

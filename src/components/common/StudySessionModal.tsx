import React, { useEffect, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { PreparationLevel, StudySession, Subject, Topic } from '../../types/academic';
import { PREPARATION_LABELS } from './StatusHelpers';
import { Modal } from './Modal';

interface StudySessionModalProps {
  open: boolean;
  onClose: () => void;
  session: StudySession | null;
  subject?: Subject;
  topic?: Topic;
  onComplete: (
    sessionId: string,
    actualHours: number,
    notes: string,
    updatedPreparation: PreparationLevel
  ) => void;
}

export function StudySessionModal({
  open,
  onClose,
  session,
  subject,
  topic,
  onComplete,
}: StudySessionModalProps) {
  const [running, setRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [actualHoursInput, setActualHoursInput] = useState('1.5');
  const [prepStatus, setPrepStatus] = useState<PreparationLevel>('learning');
  const [notes, setNotes] = useState('');

  useEffect(() => {
    if (open && session) {
      setRunning(false);
      setElapsedSeconds(0);
      setActualHoursInput(String(session.durationHours));
      const suggestedPrep: PreparationLevel =
        topic && topic.completedHours + session.durationHours >= topic.estimatedHours
          ? 'completed'
          : topic?.preparation === 'not_started'
            ? 'learning'
            : topic?.preparation ?? 'learning';
      setPrepStatus(suggestedPrep);
      setNotes('');
    }
  }, [open, session, topic]);

  useEffect(() => {
    if (!running) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(interval);
  }, [running]);

  if (!session) return null;

  const formatTimer = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const applyTimerToHours = () => {
    if (elapsedSeconds >= 60) {
      const hrs = Math.max(0.25, Math.round((elapsedSeconds / 3600) * 4) / 4);
      setActualHoursInput(String(hrs));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = Math.max(0.25, Math.min(12, Number(actualHoursInput) || session.durationHours));
    onComplete(session.id, parsed, notes, prepStatus);
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Active Study Session"
      subtitle={`${subject?.code ?? ''} ${subject?.name ?? ''} · ${session.sessionType}`}
      maxWidthClass="max-w-lg"
    >
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
        <div className="text-xs font-medium text-slate-500">Focus Topic</div>
        <div className="mt-0.5 font-display text-base font-semibold text-slate-900">
          {topic?.name ?? 'Study Session'}
        </div>
        <div className="mt-1 text-xs text-slate-600">{session.reason}</div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 pt-4">
          <div>
            <div className="text-xs text-slate-500">Live Focus Timer</div>
            <div className="font-mono text-2xl font-semibold tabular-nums text-slate-900">
              {formatTimer(elapsedSeconds)}
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setRunning((r) => !r)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              {running ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
              {running ? 'Pause' : elapsedSeconds > 0 ? 'Resume' : 'Start Timer'}
            </button>
            <button
              type="button"
              onClick={() => {
                setRunning(false);
                setElapsedSeconds(0);
              }}
              aria-label="Reset timer"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            {elapsedSeconds >= 60 && (
              <button
                type="button"
                onClick={applyTimerToHours}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                Use Timer
              </button>
            )}
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700">
              Actual Time Spent (hours)
            </label>
            <input
              type="number"
              min={0.25}
              max={12}
              step={0.25}
              value={actualHoursInput}
              onChange={(e) => setActualHoursInput(e.target.value)}
              required
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">
              Update Topic Preparation
            </label>
            <select
              value={prepStatus}
              onChange={(e) => setPrepStatus(e.target.value as PreparationLevel)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {(Object.keys(PREPARATION_LABELS) as PreparationLevel[]).map((key) => (
                <option key={key} value={key}>
                  {PREPARATION_LABELS[key]}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700">
            Session Notes (key takeaways, formulas, pending doubts)
          </label>
          <textarea
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="e.g., Completed recurrence transitions and solved 4 previous university exam problems."
            className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            Close
          </button>
          <button
            type="submit"
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 whitespace-nowrap shrink-0"
          >
            Mark Session Completed
          </button>
        </div>
      </form>
    </Modal>
  );
}

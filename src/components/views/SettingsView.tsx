import React, { useState } from 'react';
import { Download, RotateCcw, Save, Trash2, Upload } from 'lucide-react';
import { AcademicState, UserSettings } from '../../types/academic';
import { DEFAULT_PRIORITY_WEIGHTS } from '../../engines/priorityEngine';
import { ConfirmDialog } from '../common/Modal';

interface SettingsViewProps {
  state: AcademicState;
  onSaveSettings: (settings: UserSettings) => void;
  onResetSampleData: () => void;
  onClearAllData: () => void;
  onImportState: (imported: AcademicState) => void;
}

export function SettingsView({
  state,
  onSaveSettings,
  onResetSampleData,
  onClearAllData,
  onImportState,
}: SettingsViewProps) {
  const [studentName, setStudentName] = useState(state.settings.studentName);
  const [program, setProgram] = useState(state.settings.program);
  const [semester, setSemester] = useState(state.settings.semester);
  const [dailyStudyHours, setDailyStudyHours] = useState(
    String(state.settings.dailyStudyHours)
  );
  const [preferredStartTime, setPreferredStartTime] = useState(
    state.settings.preferredStartTime
  );
  const [planningHorizonDays, setPlanningHorizonDays] = useState(
    String(state.settings.planningHorizonDays)
  );

  // Percentage integers for intuitive weight editing
  const [wUrgency, setWUrgency] = useState(Math.round(state.settings.weights.urgency * 100));
  const [wWeightage, setWWeightage] = useState(
    Math.round(state.settings.weights.weightage * 100)
  );
  const [wWeakness, setWWeakness] = useState(
    Math.round(state.settings.weights.weakness * 100)
  );
  const [wDifficulty, setWDifficulty] = useState(
    Math.round(state.settings.weights.difficulty * 100)
  );

  const [error, setError] = useState('');
  const [importError, setImportError] = useState('');
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [clearConfirmOpen, setClearConfirmOpen] = useState(false);

  const weightTotal = wUrgency + wWeightage + wWeakness + wDifficulty;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const hours = Number(dailyStudyHours);
    if (!studentName.trim()) {
      setError('Student name cannot be empty.');
      return;
    }
    if (Number.isNaN(hours) || hours < 0.5 || hours > 14) {
      setError('Daily study target must be between 0.5 and 14 hours.');
      return;
    }
    if (weightTotal !== 100) {
      setError(`Priority engine weights must sum to 100% (currently ${weightTotal}%).`);
      return;
    }

    setError('');
    onSaveSettings({
      studentName: studentName.trim(),
      program: program.trim() || 'Undergraduate Program',
      semester: semester.trim() || 'Current Semester',
      dailyStudyHours: Math.round(hours * 2) / 2,
      preferredStartTime: preferredStartTime || '17:00',
      planningHorizonDays: Number(planningHorizonDays) === 14 ? 14 : 7,
      weights: {
        urgency: wUrgency / 100,
        weightage: wWeightage / 100,
        weakness: wWeakness / 100,
        difficulty: wDifficulty / 100,
      },
    });
  };

  const resetWeights = () => {
    setWUrgency(Math.round(DEFAULT_PRIORITY_WEIGHTS.urgency * 100));
    setWWeightage(Math.round(DEFAULT_PRIORITY_WEIGHTS.weightage * 100));
    setWWeakness(Math.round(DEFAULT_PRIORITY_WEIGHTS.weakness * 100));
    setWDifficulty(Math.round(DEFAULT_PRIORITY_WEIGHTS.difficulty * 100));
  };

  const handleExportJSON = () => {
    const blob = new Blob([JSON.stringify(state, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `unipilot-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AcademicState;
        if (
          !parsed.settings ||
          !Array.isArray(parsed.subjects) ||
          !Array.isArray(parsed.topics)
        ) {
          setImportError('Invalid  backup Acadence file structure.');
          return;
        }
        setImportError('');
        onImportState(parsed);
      } catch {
        setImportError('Could not parse JSON file.');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Settings & Decision Engine Configuration
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Customize your academic profile, daily study budget, transparent priority formula weights, and local data storage.
        </p>
      </div>

      <form onSubmit={handleSave} className="space-y-6">
        {error && (
          <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Profile & Capacity */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Student Profile & Study Capacity
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Student Name</label>
              <input
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Degree / Program</label>
              <input
                type="text"
                value={program}
                onChange={(e) => setProgram(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Semester / Term</label>
              <input
                type="text"
                value={semester}
                onChange={(e) => setSemester(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-4 grid gap-4 border-t border-slate-100 pt-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Daily Available Study Hours
              </label>
              <input
                type="number"
                min={0.5}
                max={14}
                step={0.5}
                value={dailyStudyHours}
                onChange={(e) => setDailyStudyHours(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Preferred Daily Start Time
              </label>
              <input
                type="time"
                value={preferredStartTime}
                onChange={(e) => setPreferredStartTime(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Default Planning Horizon
              </label>
              <select
                value={planningHorizonDays}
                onChange={(e) => setPlanningHorizonDays(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="7">7 Days</option>
                <option value="14">14 Days</option>
              </select>
            </div>
          </div>
        </section>

        {/* Priority Scoring Weights */}
        <section className="rounded-xl border border-slate-200 bg-white p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                Priority Engine Scoring Weights
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Must total 100%. Default model: Urgency 30%, Weightage 25%, Weakness 25%, Difficulty 20%.
              </p>
            </div>
            <button
              type="button"
              onClick={resetWeights}
              className="text-xs font-medium text-blue-600 hover:text-blue-800"
            >
              Reset Default (30/25/25/20)
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              { label: 'Exam Urgency (%)', val: wUrgency, set: setWUrgency },
              { label: 'Topic Weightage (%)', val: wWeightage, set: setWWeightage },
              { label: 'Prep Weakness (%)', val: wWeakness, set: setWWeakness },
              { label: 'Topic Difficulty (%)', val: wDifficulty, set: setWDifficulty },
            ].map((item) => (
              <div key={item.label}>
                <label className="block text-xs font-medium text-slate-700">{item.label}</label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  value={item.val}
                  onChange={(e) => item.set(Math.max(0, Math.min(100, Number(e.target.value) || 0)))}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
                />
              </div>
            ))}
          </div>

          <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-4">
            <div className="font-mono text-xs tabular-nums">
              Total Allocation:{' '}
              <span
                className={`font-semibold ${
                  weightTotal === 100 ? 'text-emerald-700' : 'text-red-600'
                }`}
              >
                {weightTotal}%
              </span>
            </div>

            <button
              type="submit"
              className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <Save className="h-4 w-4" />
              <span>Save & Recalculate Schedule</span>
            </button>
          </div>
        </section>
      </form>

      {/* Data Persistence & Sample Reset */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <h2 className="font-display text-base font-semibold text-slate-900">
          Local Data Management
        </h2>
        <p className="mt-1 text-xs text-slate-500">
          All academic data is stored locally in your browser’s localStorage with zero external server dependency.
        </p>

        {importError && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2 text-xs text-red-700">
            {importError}
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleExportJSON}
            className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export JSON Backup</span>
          </button>

          <label className="inline-flex cursor-pointer items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap">
            <Upload className="h-3.5 w-3.5" />
            <span>Import JSON Backup</span>
            <input
              type="file"
              accept="application/json"
              onChange={handleImportFile}
              className="hidden"
            />
          </label>

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-700 hover:bg-blue-100 whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset to Engineering Sample Profile</span>
          </button>

          <button
            type="button"
            onClick={() => setClearConfirmOpen(true)}
            className="inline-flex items-center gap-2 rounded-lg border border-red-200 bg-white px-4 py-2 text-xs font-medium text-red-600 hover:bg-red-50 whitespace-nowrap"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Clear All Data</span>
          </button>
        </div>
      </section>

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={onResetSampleData}
        title="Reset to Sample Engineering Profile?"
        description="This restores the default Semester 6 B.E. Computer Engineering dataset (5 subjects, 22 topics, mock tests, and study history), replacing your current changes."
        confirmLabel="Reset Sample Data"
      />

      <ConfirmDialog
        open={clearConfirmOpen}
        onClose={() => setClearConfirmOpen(false)}
        onConfirm={onClearAllData}
        title="Clear All Academic Data?"
        description="This removes all subjects, topics, mock tests, and session logs from localStorage so you can start completely from scratch."
        confirmLabel="Clear Everything"
        destructive
      />
    </div>
  );
}

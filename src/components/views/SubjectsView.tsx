import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2 } from 'lucide-react';
import { AcademicState, Subject } from '../../types/academic';
import { DashboardAnalytics } from '../../engines/analyticsEngine';
import { addDaysISO, formatShortDate, getTodayISO } from '../../utils/dateUtils';
import { getRiskBarColor, getRiskTextColor } from '../common/StatusHelpers';
import { ConfirmDialog, Modal } from '../common/Modal';

const SUBJECT_PALETTE = [
  '#2563EB',
  '#7C3AED',
  '#0891B2',
  '#059669',
  '#4F46E5',
  '#D97706',
  '#DC2626',
];

interface SubjectsViewProps {
  state: AcademicState;
  analytics: DashboardAnalytics;
  onAddSubject: (subject: Omit<Subject, 'id'>) => void;
  onUpdateSubject: (subject: Subject) => void;
  onDeleteSubject: (subjectId: string) => void;
  onOpenSyllabusForSubject: (subjectId: string) => void;
  onOpenMockTest: (subjectId: string) => void;
}

export function SubjectsView({
  state,
  analytics,
  onAddSubject,
  onUpdateSubject,
  onDeleteSubject,
  onOpenSyllabusForSubject,
  onOpenMockTest,
}: SubjectsViewProps) {
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'exam' | 'risk' | 'completion'>('exam');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Subject | null>(null);

  // Form fields
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [examDate, setExamDate] = useState(addDaysISO(getTodayISO(), 14));
  const [importance, setImportance] = useState('4');
  const [credits, setCredits] = useState('4');
  const [targetScore, setTargetScore] = useState('80');
  const [color, setColor] = useState(SUBJECT_PALETTE[0]);
  const [error, setError] = useState('');

  const summaryMap = useMemo(
    () => new Map(analytics.riskReport.subjectSummaries.map((s) => [s.subjectId, s])),
    [analytics.riskReport.subjectSummaries]
  );

  const filteredSubjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = state.subjects.filter(
      (s) =>
        !q ||
        s.code.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q)
    );

    return list.sort((a, b) => {
      const sa = summaryMap.get(a.id);
      const sb = summaryMap.get(b.id);
      if (sortBy === 'risk') return (sb?.riskScore ?? 0) - (sa?.riskScore ?? 0);
      if (sortBy === 'completion')
        return (sa?.completionPercent ?? 0) - (sb?.completionPercent ?? 0);
      return a.examDate.localeCompare(b.examDate);
    });
  }, [state.subjects, search, sortBy, summaryMap]);

  const openAddModal = () => {
    setEditingSubject(null);
    setCode('');
    setName('');
    setExamDate(addDaysISO(getTodayISO(), 15));
    setImportance('4');
    setCredits('4');
    setTargetScore('80');
    setColor(SUBJECT_PALETTE[state.subjects.length % SUBJECT_PALETTE.length]);
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (sub: Subject) => {
    setEditingSubject(sub);
    setCode(sub.code);
    setName(sub.name);
    setExamDate(sub.examDate);
    setImportance(String(sub.importance));
    setCredits(String(sub.credits));
    setTargetScore(String(sub.targetScore));
    setColor(sub.color);
    setError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !name.trim()) {
      setError('Both subject code and subject name are required.');
      return;
    }
    if (!examDate) {
      setError('Please select an examination date.');
      return;
    }
    const payload = {
      code: code.trim().toUpperCase(),
      name: name.trim(),
      examDate,
      importance: Math.max(1, Math.min(5, Number(importance) || 3)),
      credits: Math.max(1, Math.min(10, Number(credits) || 3)),
      targetScore: Math.max(40, Math.min(100, Number(targetScore) || 80)),
      color,
    };

    if (editingSubject) {
      onUpdateSubject({ ...payload, id: editingSubject.id });
    } else {
      onAddSubject(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            My Subjects
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage semester subjects, examination dates, credit importance, and target readiness.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Subject</span>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by course code or subject title..."
            className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'exam', label: 'Exam Date' },
              { id: 'risk', label: 'Highest Risk' },
              { id: 'completion', label: 'Lowest Progress' },
            ] as const
          ).map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => setSortBy(opt.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                sortBy === opt.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Subjects Grid */}
      {filteredSubjects.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="font-display text-base font-semibold text-slate-900">
            {state.subjects.length === 0 ? 'No subjects added yet' : 'No matching subjects found'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {state.subjects.length === 0
              ? 'Add your first course with an exam date so Acadence can track syllabus completion and risk.'
              : 'Try adjusting your search query.'}
          </p>
          {state.subjects.length === 0 && (
            <button
              type="button"
              onClick={openAddModal}
              className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              <Plus className="h-4 w-4" />
              <span>Add First Subject</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 md:grid-cols-2">
          {filteredSubjects.map((sub) => {
            const summary = summaryMap.get(sub.id);
            const subTopics = state.topics.filter((t) => t.subjectId === sub.id);
            const completedCount = subTopics.filter((t) => t.preparation === 'completed').length;

            return (
              <article
                key={sub.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6"
              >
                <div>
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-800">{sub.code}</span>
                        <span aria-hidden="true">·</span>
                        <span>{sub.credits} Credits</span>
                        <span aria-hidden="true">·</span>
                        <span>Importance {sub.importance}/5</span>
                      </div>
                      <h2 className="mt-1 font-display text-lg font-semibold text-slate-900">
                        {sub.name}
                      </h2>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(sub)}
                        aria-label={`Edit ${sub.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(sub)}
                        aria-label={`Delete ${sub.name}`}
                        className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-5">
                    <div className="flex items-baseline justify-between text-xs">
                      <span className="text-slate-500">
                        Syllabus Progress ({completedCount}/{subTopics.length} topics)
                      </span>
                      <span className="font-mono font-semibold tabular-nums text-slate-900">
                        {summary?.completionPercent ?? 0}%
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100">
                      <div
                        className={`h-full rounded-full ${
                          summary ? getRiskBarColor(summary.riskLevel) : 'bg-blue-600'
                        }`}
                        style={{ width: `${summary?.completionPercent ?? 0}%` }}
                      />
                    </div>
                  </div>

                  {/* Key Metrics Table */}
                  <dl className="mt-5 grid grid-cols-3 gap-3 border-t border-slate-100 pt-4 text-xs">
                    <div>
                      <dt className="text-slate-500">Examination</dt>
                      <dd className="mt-0.5 font-mono font-medium tabular-nums text-slate-900">
                        {formatShortDate(sub.examDate)}
                      </dd>
                      <dd className="text-[11px] text-slate-500 tabular-nums">
                        {summary && summary.daysToExam > 0
                          ? `${summary.daysToExam} days left`
                          : 'Exam reached'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Workload Left</dt>
                      <dd className="mt-0.5 font-mono font-medium tabular-nums text-slate-900">
                        {summary?.remainingHours ?? 0}h
                      </dd>
                      <dd className="text-[11px] text-slate-500 tabular-nums">
                        Readiness: {summary?.readinessEstimate ?? 0}%
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Academic Risk</dt>
                      <dd
                        className={`mt-0.5 font-semibold ${
                          summary ? getRiskTextColor(summary.riskLevel) : 'text-slate-700'
                        }`}
                      >
                        {summary?.riskLevel ?? 'Low'} Risk
                      </dd>
                      <dd className="text-[11px] text-slate-500 tabular-nums">
                        {summary?.mockAverage !== null && summary?.mockAverage !== undefined
                          ? `Mock avg: ${summary.mockAverage}%`
                          : 'No mocks yet'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                  <button
                    type="button"
                    onClick={() => onOpenSyllabusForSubject(sub.id)}
                    className="text-xs font-medium text-blue-600 hover:text-blue-800 whitespace-nowrap"
                  >
                    Inspect Syllabus ({subTopics.length} topics)
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenMockTest(sub.id)}
                    className="text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
                  >
                    Log Mock Score
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add / Edit Subject Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingSubject ? 'Edit Subject' : 'Add Subject'}
        subtitle="Changes automatically recalculate priority scores, schedules, and academic risk."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Course Code</label>
              <input
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="CS306"
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm uppercase text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-700">Subject Name</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Software Engineering"
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Examination Date</label>
              <input
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Subject Importance (1–5)
              </label>
              <select
                value={importance}
                onChange={(e) => setImportance(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                <option value="5">5 — Core High-Credit Exam</option>
                <option value="4">4 — High Importance</option>
                <option value="3">3 — Standard</option>
                <option value="2">2 — Moderate</option>
                <option value="1">1 — Elective / Low</option>
              </select>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Credits</label>
              <input
                type="number"
                min={1}
                max={10}
                value={credits}
                onChange={(e) => setCredits(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Target Score (%)
              </label>
              <input
                type="number"
                min={40}
                max={100}
                value={targetScore}
                onChange={(e) => setTargetScore(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Chart Color Accent</label>
            <div className="mt-2 flex items-center gap-2.5">
              {SUBJECT_PALETTE.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() => setColor(hex)}
                  aria-label={`Select color ${hex}`}
                  className={`h-7 w-7 rounded-full transition-transform ${
                    color === hex ? 'scale-110 ring-2 ring-slate-900 ring-offset-2' : ''
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
            >
              {editingSubject ? 'Save Changes' : 'Create Subject'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteSubject(deleteTarget.id);
        }}
        title={`Delete ${deleteTarget?.code ?? 'Subject'}?`}
        description={`This will permanently remove "${deleteTarget?.name ?? ''}" along with all of its syllabus topics, mock tests, and scheduled study sessions.`}
        confirmLabel="Delete Subject"
        destructive
      />
    </div>
  );
}

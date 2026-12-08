import React, { useMemo, useState } from 'react';
import { ChevronDown, ChevronUp, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import {
  AcademicState,
  PreparationLevel,
  PriorityBreakdown,
  Topic,
} from '../../types/academic';
import {
  getDifficultyLabel,
  getPrepTextColor,
  getPriorityTextColor,
  PREPARATION_LABELS,
} from '../common/StatusHelpers';
import { ConfirmDialog, Modal } from '../common/Modal';

interface SyllabusViewProps {
  state: AcademicState;
  priorities: PriorityBreakdown[];
  initialSubjectFilter?: string;
  onAddTopic: (topic: Omit<Topic, 'id' | 'missedCount' | 'mockWeaknessBoost' | 'lastStudiedAt'>) => void;
  onUpdateTopic: (topic: Topic) => void;
  onDeleteTopic: (topicId: string) => void;
  onQuickPrepChange: (topicId: string, preparation: PreparationLevel) => void;
}

export function SyllabusView({
  state,
  priorities,
  initialSubjectFilter = 'all',
  onAddTopic,
  onUpdateTopic,
  onDeleteTopic,
  onQuickPrepChange,
}: SyllabusViewProps) {
  const [subjectFilter, setSubjectFilter] = useState<string>(initialSubjectFilter);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingTopic, setEditingTopic] = useState<Topic | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Topic | null>(null);

  // Form state
  const [subjectId, setSubjectId] = useState(state.subjects[0]?.id ?? '');
  const [unitName, setUnitName] = useState('');
  const [name, setName] = useState('');
  const [weightage, setWeightage] = useState('8');
  const [difficulty, setDifficulty] = useState('3');
  const [estimatedHours, setEstimatedHours] = useState('3');
  const [completedHours, setCompletedHours] = useState('0');
  const [preparation, setPreparation] = useState<PreparationLevel>('not_started');
  const [error, setError] = useState('');

  const subjectMap = useMemo(
    () => new Map(state.subjects.map((s) => [s.id, s])),
    [state.subjects]
  );
  const priorityMap = useMemo(
    () => new Map(priorities.map((p) => [p.topicId, p])),
    [priorities]
  );

  const filteredTopics = useMemo(() => {
    const q = search.trim().toLowerCase();
    return state.topics
      .filter((t) => {
        if (subjectFilter !== 'all' && t.subjectId !== subjectFilter) return false;
        if (statusFilter !== 'all' && t.preparation !== statusFilter) return false;
        if (q) {
          const sub = subjectMap.get(t.subjectId);
          const hay = `${t.name} ${t.unitName} ${sub?.code ?? ''} ${sub?.name ?? ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => (priorityMap.get(b.id)?.score ?? 0) - (priorityMap.get(a.id)?.score ?? 0));
  }, [state.topics, subjectFilter, statusFilter, search, subjectMap, priorityMap]);

  const openAddModal = () => {
    setEditingTopic(null);
    setSubjectId(
      subjectFilter !== 'all' ? subjectFilter : state.subjects[0]?.id ?? ''
    );
    setUnitName('');
    setName('');
    setWeightage('8');
    setDifficulty('3');
    setEstimatedHours('3');
    setCompletedHours('0');
    setPreparation('not_started');
    setError('');
    setModalOpen(true);
  };

  const openEditModal = (topic: Topic) => {
    setEditingTopic(topic);
    setSubjectId(topic.subjectId);
    setUnitName(topic.unitName);
    setName(topic.name);
    setWeightage(String(topic.weightage));
    setDifficulty(String(topic.difficulty));
    setEstimatedHours(String(topic.estimatedHours));
    setCompletedHours(String(topic.completedHours));
    setPreparation(topic.preparation);
    setError('');
    setModalOpen(true);
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) {
      setError('Please select a subject first.');
      return;
    }
    if (!unitName.trim() || !name.trim()) {
      setError('Both unit name and topic title are required.');
      return;
    }
    const est = Number(estimatedHours);
    const comp = Number(completedHours);
    if (Number.isNaN(est) || est <= 0 || est > 40) {
      setError('Estimated hours must be between 0.5 and 40.');
      return;
    }
    if (Number.isNaN(comp) || comp < 0) {
      setError('Completed hours cannot be negative.');
      return;
    }

    const normalizedComp = preparation === 'completed' ? Math.max(est, comp) : Math.min(est, comp);

    if (editingTopic) {
      onUpdateTopic({
        ...editingTopic,
        subjectId,
        unitName: unitName.trim(),
        name: name.trim(),
        weightage: Math.max(1, Math.min(10, Number(weightage) || 5)),
        difficulty: Math.max(1, Math.min(5, Number(difficulty) || 3)),
        estimatedHours: est,
        completedHours: normalizedComp,
        preparation,
      });
    } else {
      onAddTopic({
        subjectId,
        unitName: unitName.trim(),
        name: name.trim(),
        weightage: Math.max(1, Math.min(10, Number(weightage) || 5)),
        difficulty: Math.max(1, Math.min(5, Number(difficulty) || 3)),
        estimatedHours: est,
        completedHours: normalizedComp,
        preparation,
      });
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Syllabus Tracker
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Track units, preparation states, difficulty, and inspect transparent multi-factor priority scores.
          </p>
        </div>
        <button
          type="button"
          onClick={openAddModal}
          disabled={state.subjects.length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Add Topic</span>
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 max-w-sm">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search topics or units..."
              className="w-full rounded-lg border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter by subject"
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">All Subjects ({state.subjects.length})</option>
            {state.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'all', label: 'All' },
              { id: 'not_started', label: 'Not Started' },
              { id: 'learning', label: 'Learning' },
              { id: 'needs_revision', label: 'Revision' },
              { id: 'completed', label: 'Completed' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                statusFilter === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* High-Density Data Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {filteredTopics.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="font-display text-base font-semibold text-slate-900">
              No syllabus topics match these filters
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Adjust your search or status filter, or add a new topic to start tracking preparation.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 pr-3 pl-5">Topic & Unit</th>
                  <th className="px-3 py-3 text-right">Weight</th>
                  <th className="px-3 py-3 text-right">Difficulty</th>
                  <th className="px-3 py-3 text-right">Hours</th>
                  <th className="px-3 py-3">Preparation</th>
                  <th className="px-3 py-3 text-right">Priority Score</th>
                  <th className="py-3 pr-5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {filteredTopics.map((topic) => {
                  const sub = subjectMap.get(topic.subjectId);
                  const prio = priorityMap.get(topic.id);
                  const isExpanded = expandedId === topic.id;

                  return (
                    <React.Fragment key={topic.id}>
                      <tr className="transition-colors hover:bg-slate-50/70">
                        <td className="py-3 pr-3 pl-5 align-top">
                          <div className="font-medium text-slate-900">{topic.name}</div>
                          <div className="mt-0.5 text-xs text-slate-500">
                            <span className="font-mono font-medium text-slate-700">
                              {sub?.code}
                            </span>
                            <span className="mx-1.5" aria-hidden="true">
                              ·
                            </span>
                            <span>{topic.unitName}</span>
                            {topic.missedCount > 0 && (
                              <>
                                <span className="mx-1.5" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-red-600">
                                  {topic.missedCount} missed
                                </span>
                              </>
                            )}
                            {topic.mockWeaknessBoost > 0 && (
                              <>
                                <span className="mx-1.5" aria-hidden="true">
                                  ·
                                </span>
                                <span className="text-violet-700">Mock weakness flagged</span>
                              </>
                            )}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right align-top font-mono text-xs tabular-nums text-slate-700">
                          {topic.weightage}/10
                        </td>
                        <td className="px-3 py-3 text-right align-top font-mono text-xs tabular-nums text-slate-700">
                          {topic.difficulty}/5
                        </td>
                        <td className="px-3 py-3 text-right align-top font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                          {topic.completedHours}/{topic.estimatedHours}h
                        </td>
                        <td className="px-3 py-3 align-top">
                          <select
                            value={topic.preparation}
                            onChange={(e) =>
                              onQuickPrepChange(topic.id, e.target.value as PreparationLevel)
                            }
                            aria-label={`Preparation status for ${topic.name}`}
                            className={`rounded-md border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium focus:border-blue-600 focus:outline-none ${getPrepTextColor(
                              topic.preparation
                            )}`}
                          >
                            {(Object.keys(PREPARATION_LABELS) as PreparationLevel[]).map((key) => (
                              <option key={key} value={key} className="text-slate-900">
                                {PREPARATION_LABELS[key]}
                              </option>
                            ))}
                          </select>
                        </td>
                        <td className="px-3 py-3 text-right align-top">
                          <button
                            type="button"
                            onClick={() => setExpandedId(isExpanded ? null : topic.id)}
                            className="inline-flex items-center gap-1 font-mono text-xs font-semibold tabular-nums text-slate-900 hover:text-blue-700"
                            title="Inspect priority formula breakdown"
                          >
                            <span>{prio?.score ?? 0}</span>
                            <span
                              className={`font-sans font-medium ${
                                prio ? getPriorityTextColor(prio.tier) : 'text-slate-500'
                              }`}
                            >
                              · {prio?.tier ?? 'Low'}
                            </span>
                            {isExpanded ? (
                              <ChevronUp className="h-3.5 w-3.5 text-slate-400" />
                            ) : (
                              <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                            )}
                          </button>
                        </td>
                        <td className="py-3 pr-5 pl-3 text-right align-top">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditModal(topic)}
                              aria-label={`Edit ${topic.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(topic)}
                              aria-label={`Delete ${topic.name}`}
                              className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {isExpanded && prio && (
                        <tr className="bg-slate-50/80">
                          <td colSpan={7} className="px-5 py-3.5">
                            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                              <p className="text-xs leading-relaxed text-slate-700">
                                <span className="font-semibold text-slate-900">
                                  Decision rationale:
                                </span>{' '}
                                {prio.explanation}
                              </p>
                              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono text-xs tabular-nums text-slate-600 shrink-0">
                                <span>Urgency: +{prio.weighted.urgency}</span>
                                <span>Weightage: +{prio.weighted.weightage}</span>
                                <span>Weakness: +{prio.weighted.weakness}</span>
                                <span>Difficulty: +{prio.weighted.difficulty}</span>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Add / Edit Topic Modal */}
      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingTopic ? 'Edit Syllabus Topic' : 'Add Syllabus Topic'}
        subtitle="Priorities and upcoming schedules update immediately upon saving."
      >
        <form onSubmit={handleSave} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-slate-700">Subject</label>
            <select
              value={subjectId}
              onChange={(e) => setSubjectId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            >
              {state.subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Unit / Module Name</label>
              <input
                type="text"
                value={unitName}
                onChange={(e) => setUnitName(e.target.value)}
                placeholder="Unit 3: Graph Algorithms"
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Topic Title</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Floyd-Warshall All-Pairs Shortest Path"
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Exam Weightage (1–10)
              </label>
              <input
                type="number"
                min={1}
                max={10}
                value={weightage}
                onChange={(e) => setWeightage(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Difficulty (1–5)</label>
              <select
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {[1, 2, 3, 4, 5].map((d) => (
                  <option key={d} value={d}>
                    {getDifficultyLabel(d)}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">Preparation Level</label>
              <select
                value={preparation}
                onChange={(e) => setPreparation(e.target.value as PreparationLevel)}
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

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Estimated Total Hours
              </label>
              <input
                type="number"
                min={0.5}
                max={40}
                step={0.5}
                value={estimatedHours}
                onChange={(e) => setEstimatedHours(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700">
                Hours Completed So Far
              </label>
              <input
                type="number"
                min={0}
                max={40}
                step={0.5}
                value={completedHours}
                onChange={(e) => setCompletedHours(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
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
              {editingTopic ? 'Save Topic' : 'Add Topic'}
            </button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => {
          if (deleteTarget) onDeleteTopic(deleteTarget.id);
        }}
        title="Delete Syllabus Topic?"
        description={`Remove "${deleteTarget?.name ?? ''}" from your syllabus? Scheduled sessions linked to this topic will also be removed.`}
        confirmLabel="Delete Topic"
        destructive
      />
    </div>
  );
}

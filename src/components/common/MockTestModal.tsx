import React, { useEffect, useState } from 'react';
import { Subject, Topic } from '../../types/academic';
import { MockTestInput } from '../../engines/adaptiveEngine';
import { getTodayISO } from '../../utils/dateUtils';
import { Modal } from './Modal';

interface MockTestModalProps {
  open: boolean;
  onClose: () => void;
  subjects: Subject[];
  topics: Topic[];
  defaultSubjectId?: string;
  onSubmit: (input: MockTestInput) => void;
}

export function MockTestModal({
  open,
  onClose,
  subjects,
  topics,
  defaultSubjectId,
  onSubmit,
}: MockTestModalProps) {
  const [subjectId, setSubjectId] = useState(defaultSubjectId || subjects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(getTodayISO());
  const [score, setScore] = useState('44');
  const [maxScore, setMaxScore] = useState('100');
  const [weakTopicIds, setWeakTopicIds] = useState<string[]>([]);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      const targetSub = defaultSubjectId || subjects[0]?.id || '';
      setSubjectId(targetSub);
      const subObj = subjects.find((s) => s.id === targetSub);
      setTitle(subObj ? `${subObj.code} Mock Assessment` : 'Mock Assessment');
      setDate(getTodayISO());
      setScore('44');
      setMaxScore('100');
      setWeakTopicIds([]);
      setNotes('');
      setError('');
    }
  }, [open, defaultSubjectId, subjects]);

  const subjectTopics = topics.filter((t) => t.subjectId === subjectId);

  const toggleWeakTopic = (id: string) => {
    setWeakTopicIds((prev) =>
      prev.includes(id) ? prev.filter((t) => t !== id) : [...prev, id]
    );
  };

  const numScore = Number(score);
  const numMax = Number(maxScore);
  const previewPercent =
    !Number.isNaN(numScore) && !Number.isNaN(numMax) && numMax > 0
      ? Math.round((Math.max(0, Math.min(numMax, numScore)) / numMax) * 100)
      : 0;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subjectId) {
      setError('Please add at least one subject before logging a mock test.');
      return;
    }
    if (!title.trim()) {
      setError('Please enter a title for the mock test.');
      return;
    }
    if (Number.isNaN(numScore) || Number.isNaN(numMax) || numMax <= 0) {
      setError('Maximum score must be greater than zero.');
      return;
    }
    if (numScore < 0 || numScore > numMax) {
      setError(`Score must be between 0 and ${numMax}.`);
      return;
    }

    onSubmit({
      subjectId,
      title: title.trim(),
      date,
      score: numScore,
      maxScore: numMax,
      weakTopicIds,
      notes: notes.trim(),
    });
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Log Mock Test Result"
      subtitle="Scores below 70% automatically boost topic revision priorities and recalculate your study schedule."
      maxWidthClass="max-w-xl"
    >
      {subjects.length === 0 ? (
        <p className="text-sm text-slate-600">
          Add at least one subject in My Subjects before recording a mock test.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-700">
              {error}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-700">Subject</label>
              <select
                value={subjectId}
                onChange={(e) => {
                  const nextId = e.target.value;
                  setSubjectId(nextId);
                  setWeakTopicIds([]);
                  const sub = subjects.find((s) => s.id === nextId);
                  if (sub) setTitle(`${sub.code} Mock Assessment`);
                }}
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              >
                {subjects.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.code} — {s.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Test Date</label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Assessment Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., CS301 Full-Length Practice Exam"
              required
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-700">Score Obtained</label>
              <input
                type="number"
                min={0}
                max={numMax || 1000}
                step="0.5"
                value={score}
                onChange={(e) => setScore(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700">Maximum Marks</label>
              <input
                type="number"
                min={1}
                step="1"
                value={maxScore}
                onChange={(e) => setMaxScore(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-600 focus:outline-none"
              />
            </div>

            <div className="flex flex-col justify-end">
              <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2">
                <div className="text-xs text-slate-500">Calculated %</div>
                <div
                  className={`font-mono text-base font-semibold tabular-nums ${
                    previewPercent < 55
                      ? 'text-red-600'
                      : previewPercent < 70
                        ? 'text-amber-600'
                        : 'text-emerald-700'
                  }`}
                >
                  {previewPercent}%{' '}
                  <span className="font-sans text-xs font-normal text-slate-500">
                    {previewPercent < 70 ? '· Triggers recovery' : '· On track'}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-medium text-slate-700">
                Weak Topics Observed (optional — auto-targets high-weightage topics if blank)
              </label>
              {weakTopicIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setWeakTopicIds([])}
                  className="text-xs font-medium text-blue-600 hover:text-blue-800"
                >
                  Clear selection
                </button>
              )}
            </div>
            <div className="mt-2 max-h-40 space-y-1.5 overflow-y-auto rounded-lg border border-slate-200 bg-slate-50 p-2.5">
              {subjectTopics.length === 0 ? (
                <p className="text-xs text-slate-500">No topics found for this subject.</p>
              ) : (
                subjectTopics.map((topic) => (
                  <label
                    key={topic.id}
                    className="flex cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-1.5 text-sm hover:bg-white"
                  >
                    <span className="flex items-center gap-2.5 min-w-0">
                      <input
                        type="checkbox"
                        checked={weakTopicIds.includes(topic.id)}
                        onChange={() => toggleWeakTopic(topic.id)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-600"
                      />
                      <span className="truncate text-slate-800">{topic.name}</span>
                    </span>
                    <span className="shrink-0 font-mono text-xs tabular-nums text-slate-500">
                      W:{topic.weightage}/10
                    </span>
                  </label>
                ))
              )}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700">Notes / Mistakes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g., Lost marks on boundary cases and time complexity proofs."
              className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
            >
              Record & Recalculate Plan
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}

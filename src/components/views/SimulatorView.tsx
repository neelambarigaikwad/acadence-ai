import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, FlaskConical } from 'lucide-react';
import {
  AcademicState,
  SimulationParams,
  SimulationScenarioType,
} from '../../types/academic';
import { runWhatIfSimulation } from '../../engines/simulationEngine';
import { formatDayLabel, formatTimeRange, getTodayISO } from '../../utils/dateUtils';
import { getRiskTextColor } from '../common/StatusHelpers';
import { ConfirmDialog } from '../common/Modal';

interface SimulatorViewProps {
  state: AcademicState;
  onApplySimulation: (simulatedState: AcademicState, scenarioTitle: string) => void;
}

const SCENARIOS: Array<{
  id: SimulationScenarioType;
  label: string;
  shortDesc: string;
}> = [
  {
    id: 'miss_days',
    label: 'Miss Study Days',
    shortDesc: 'What happens if I miss 2 upcoming study days?',
  },
  {
    id: 'exam_closer',
    label: 'Exam Moved Closer',
    shortDesc: 'What happens if an examination is shifted earlier?',
  },
  {
    id: 'low_mock',
    label: 'Low Mock Score',
    shortDesc: 'What happens if I score poorly in a mock test?',
  },
  {
    id: 'change_daily_hours',
    label: 'Change Daily Hours',
    shortDesc: 'What happens if I increase my daily study capacity?',
  },
];

export function SimulatorView({ state, onApplySimulation }: SimulatorViewProps) {
  const [scenarioType, setScenarioType] = useState<SimulationScenarioType>('miss_days');
  const [missedDays, setMissedDays] = useState<number>(2);
  const [selectedSubjectId, setSelectedSubjectId] = useState<string>(
    state.subjects[0]?.id ?? ''
  );
  const [daysCloser, setDaysCloser] = useState<number>(5);
  const [mockScorePercent, setMockScorePercent] = useState<number>(42);
  const [newDailyHours, setNewDailyHours] = useState<number>(
    Math.min(10, state.settings.dailyStudyHours + 2)
  );
  const [confirmApplyOpen, setConfirmApplyOpen] = useState(false);

  const todayISO = getTodayISO();
  const subjectMap = useMemo(
    () => new Map(state.subjects.map((s) => [s.id, s])),
    [state.subjects]
  );
  const topicMap = useMemo(
    () => new Map(state.topics.map((t) => [t.id, t])),
    [state.topics]
  );

  const activeSubjectId =
    state.subjects.some((s) => s.id === selectedSubjectId)
      ? selectedSubjectId
      : state.subjects[0]?.id ?? '';

  const simParams: SimulationParams = useMemo(
    () => ({
      type: scenarioType,
      missedDays,
      subjectId: activeSubjectId,
      daysCloser,
      mockScorePercent,
      newDailyHours,
    }),
    [scenarioType, missedDays, activeSubjectId, daysCloser, mockScorePercent, newDailyHours]
  );

  const comparison = useMemo(
    () => runWhatIfSimulation(state, simParams, todayISO),
    [state, simParams, todayISO]
  );

  const scheduledHoursDelta =
    Math.round(
      (comparison.simulatedPlan.totalScheduledHours -
        comparison.originalPlan.totalScheduledHours) *
        100
    ) / 100;

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            What-If Academic Simulator
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Stress-test your study strategy against disruptions or capacity boosts. Simulations run in a sandbox and never overwrite live data unless you confirm.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setConfirmApplyOpen(true)}
          disabled={state.subjects.length === 0}
          className="inline-flex items-center gap-2 rounded-lg bg-violet-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-violet-800 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <CheckCircle2 className="h-3.5 w-3.5" />
          <span>Apply Simulated Scenario to Live Plan</span>
        </button>
      </div>

      {/* Scenario Selector + Live Parameters */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {SCENARIOS.map((sc) => {
            const active = scenarioType === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => setScenarioType(sc.id)}
                className={`rounded-xl border p-4 text-left transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50/50'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/60'
                }`}
              >
                <div
                  className={`font-display text-sm font-semibold ${
                    active ? 'text-blue-700' : 'text-slate-900'
                  }`}
                >
                  {sc.label}
                </div>
                <p className="mt-1 text-xs leading-relaxed text-slate-600">{sc.shortDesc}</p>
              </button>
            );
          })}
        </div>

        {/* Dynamic Parameter Controls */}
        <div className="mt-5 border-t border-slate-200 pt-5">
          {scenarioType === 'miss_days' && (
            <div className="max-w-md">
              <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                <span>Number of consecutive study days missed</span>
                <span className="font-mono font-semibold tabular-nums text-blue-700">
                  {missedDays} day{missedDays > 1 ? 's' : ''} (
                  {Math.round(missedDays * state.settings.dailyStudyHours * 10) / 10}h lost)
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={5}
                step={1}
                value={missedDays}
                onChange={(e) => setMissedDays(Number(e.target.value))}
                className="mt-2.5 w-full accent-blue-600"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
                <span>1 day</span>
                <span>2 days</span>
                <span>3 days</span>
                <span>4 days</span>
                <span>5 days</span>
              </div>
            </div>
          )}

          {scenarioType === 'exam_closer' && (
            <div className="grid gap-5 sm:grid-cols-2 max-w-2xl">
              <div>
                <label className="block text-xs font-medium text-slate-700">Target Subject</label>
                <select
                  value={activeSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {state.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name} (Current: {s.examDate})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <span>Move examination earlier by</span>
                  <span className="font-mono font-semibold tabular-nums text-blue-700">
                    -{daysCloser} days
                  </span>
                </div>
                <input
                  type="range"
                  min={1}
                  max={14}
                  step={1}
                  value={daysCloser}
                  onChange={(e) => setDaysCloser(Number(e.target.value))}
                  className="mt-3 w-full accent-blue-600"
                />
              </div>
            </div>
          )}

          {scenarioType === 'low_mock' && (
            <div className="grid gap-5 sm:grid-cols-2 max-w-2xl">
              <div>
                <label className="block text-xs font-medium text-slate-700">Subject Tested</label>
                <select
                  value={activeSubjectId}
                  onChange={(e) => setSelectedSubjectId(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-600 focus:outline-none"
                >
                  {state.subjects.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.code} — {s.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                  <span>Simulated Mock Test Score</span>
                  <span className="font-mono font-semibold tabular-nums text-red-600">
                    {mockScorePercent}%
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={75}
                  step={1}
                  value={mockScorePercent}
                  onChange={(e) => setMockScorePercent(Number(e.target.value))}
                  className="mt-3 w-full accent-violet-600"
                />
              </div>
            </div>
          )}

          {scenarioType === 'change_daily_hours' && (
            <div className="max-w-md">
              <div className="flex items-center justify-between text-xs font-medium text-slate-700">
                <span>Simulated Daily Study Capacity</span>
                <span className="font-mono font-semibold tabular-nums text-blue-700">
                  {newDailyHours}h/day (Current: {state.settings.dailyStudyHours}h/day)
                </span>
              </div>
              <input
                type="range"
                min={1.5}
                max={10}
                step={0.5}
                value={newDailyHours}
                onChange={(e) => setNewDailyHours(Number(e.target.value))}
                className="mt-2.5 w-full accent-blue-600"
              />
              <div className="mt-1 flex justify-between font-mono text-[11px] text-slate-400">
                <span>1.5h</span>
                <span>4.5h</span>
                <span>7.0h</span>
                <span>10.0h</span>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Impact Summary KPI Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Estimated Readiness Impact</div>
          <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-sm text-slate-400">{comparison.originalReadiness}%</span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-2xl font-semibold text-slate-900">
              {comparison.simulatedReadiness}%
            </span>
          </div>
          <div
            className={`mt-1 font-mono text-xs font-medium tabular-nums ${
              comparison.readinessDelta < 0
                ? 'text-red-600'
                : comparison.readinessDelta > 0
                  ? 'text-emerald-700'
                  : 'text-slate-500'
            }`}
          >
            {comparison.readinessDelta >= 0
              ? `+${comparison.readinessDelta}`
              : comparison.readinessDelta}{' '}
            pts estimate delta
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Scheduled Study Coverage</div>
          <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-sm text-slate-400">
              {comparison.originalPlan.totalScheduledHours}h
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-2xl font-semibold text-slate-900">
              {comparison.simulatedPlan.totalScheduledHours}h
            </span>
          </div>
          <div
            className={`mt-1 font-mono text-xs font-medium tabular-nums ${
              scheduledHoursDelta < 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {scheduledHoursDelta >= 0 ? `+${scheduledHoursDelta}h` : `${scheduledHoursDelta}h`} in{' '}
            {state.settings.planningHorizonDays}d horizon
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Unallocated Backlog</div>
          <div className="mt-2 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-sm text-slate-400">
              {comparison.originalUnallocatedHours}h
            </span>
            <ArrowRight className="h-3.5 w-3.5 text-slate-400" />
            <span className="text-2xl font-semibold text-slate-900">
              {comparison.simulatedUnallocatedHours}h
            </span>
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums text-slate-500">
            Total remaining load: {comparison.remainingWorkloadHours}h
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Overall Risk Trajectory</div>
          <div className="mt-2 flex items-center gap-2 font-display text-lg font-bold">
            <span className={getRiskTextColor(comparison.originalRiskLevel)}>
              {comparison.originalRiskLevel}
            </span>
            <ArrowRight className="h-4 w-4 text-slate-400" />
            <span className={getRiskTextColor(comparison.simulatedRiskLevel)}>
              {comparison.simulatedRiskLevel}
            </span>
          </div>
          <div className="mt-1 text-xs text-slate-500">Sandbox preview only</div>
        </div>
      </section>

      {/* Recommended Strategic Action */}
      <section className="rounded-xl border border-violet-200 bg-violet-50/40 p-5">
        <div className="flex items-start gap-3">
          <FlaskConical className="mt-0.5 h-5 w-5 shrink-0 text-violet-700" />
          <div>
            <div className="text-xs font-semibold text-violet-700">
              Simulated Strategy Recommendation · {comparison.scenarioTitle}
            </div>
            <p className="mt-1 text-sm leading-relaxed text-slate-800">
              {comparison.recommendedAction}
            </p>
          </div>
        </div>
      </section>

      {/* Priority Shifts */}
      {comparison.priorityShifts.length > 0 && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="border-b border-slate-200 px-6 py-4">
            <h2 className="font-display text-base font-semibold text-slate-900">
              Topic Priority Score Shifts
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-2.5 pr-3 pl-6">Topic</th>
                  <th className="px-3 py-2.5 text-right">Original Priority</th>
                  <th className="px-3 py-2.5 text-right">Simulated Priority</th>
                  <th className="py-2.5 pr-6 pl-3 text-right">Change</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {comparison.priorityShifts.map((shift) => (
                  <tr key={shift.topicId}>
                    <td className="py-2.5 pr-3 pl-6 text-slate-800">
                      <span className="font-mono text-xs font-semibold text-slate-600">
                        {shift.subjectCode}
                      </span>{' '}
                      · {shift.topicName}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs tabular-nums text-slate-500">
                      {shift.beforePriority}
                    </td>
                    <td className="px-3 py-2.5 text-right font-mono text-xs font-semibold tabular-nums text-slate-900">
                      {shift.afterPriority}
                    </td>
                    <td
                      className={`py-2.5 pr-6 pl-3 text-right font-mono text-xs font-semibold tabular-nums ${
                        shift.delta > 0 ? 'text-violet-700' : 'text-emerald-700'
                      }`}
                    >
                      {shift.delta > 0 ? `+${shift.delta}` : shift.delta} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Side-by-Side Schedule Comparison */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Original Study Plan
            </h2>
            <span className="font-mono text-xs tabular-nums text-slate-600">
              {comparison.originalPlan.sessions.length} sessions ·{' '}
              {comparison.originalPlan.totalScheduledHours}h
            </span>
          </div>
          <div className="max-h-96 divide-y divide-slate-200 overflow-y-auto">
            {comparison.originalPlan.sessions.slice(0, 12).map((s) => {
              const sub = subjectMap.get(s.subjectId);
              const topic = topicMap.get(s.topicId);
              return (
                <div key={s.id} className="px-5 py-3">
                  <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                    <span className="font-medium text-slate-700">
                      {formatDayLabel(s.date, todayISO)}
                    </span>
                    <span className="font-mono tabular-nums">
                      {formatTimeRange(s.startTime, s.endTime)} ({s.durationHours}h)
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-medium text-slate-900">
                    <span className="font-mono text-xs text-blue-700">{sub?.code}</span> ·{' '}
                    {topic?.name}
                  </div>
                  <div className="mt-0.5 text-xs text-slate-500">
                    {s.sessionType} · Priority {s.priorityScore}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="overflow-hidden rounded-xl border border-violet-200 bg-white">
          <div className="flex items-center justify-between border-b border-violet-200 bg-violet-50/50 px-5 py-3.5">
            <h2 className="font-display text-sm font-semibold text-violet-950">
              Simulated Study Plan
            </h2>
            <span className="font-mono text-xs tabular-nums text-violet-800">
              {comparison.simulatedPlan.sessions.length} sessions ·{' '}
              {comparison.simulatedPlan.totalScheduledHours}h
            </span>
          </div>
          <div className="max-h-96 divide-y divide-slate-200 overflow-y-auto">
            {comparison.simulatedPlan.sessions.length === 0 ? (
              <div className="px-5 py-10 text-center text-sm text-slate-500">
                No study sessions fit inside the simulated horizon under these constraints.
              </div>
            ) : (
              comparison.simulatedPlan.sessions.slice(0, 12).map((s) => {
                const sub = subjectMap.get(s.subjectId);
                const topic = topicMap.get(s.topicId);
                return (
                  <div key={s.id} className="px-5 py-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-500">
                      <span className="font-medium text-slate-700">
                        {formatDayLabel(s.date, todayISO)}
                      </span>
                      <span className="font-mono tabular-nums">
                        {formatTimeRange(s.startTime, s.endTime)} ({s.durationHours}h)
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-medium text-slate-900">
                      <span className="font-mono text-xs text-violet-700">{sub?.code}</span> ·{' '}
                      {topic?.name}
                    </div>
                    <div className="mt-0.5 text-xs text-slate-500">
                      {s.sessionType} · Priority {s.priorityScore}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </section>
      </div>

      <ConfirmDialog
        open={confirmApplyOpen}
        onClose={() => setConfirmApplyOpen(false)}
        onConfirm={() =>
          onApplySimulation(comparison.simulatedState, comparison.scenarioTitle)
        }
        title="Apply Simulated Scenario to Live Plan?"
        description={`This will overwrite your current live academic data and schedule with "${comparison.scenarioTitle}". You can always reset to the sample profile in Settings.`}
        confirmLabel="Apply to Live Plan"
      />
    </div>
  );
}

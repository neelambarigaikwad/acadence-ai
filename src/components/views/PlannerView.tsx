import { useMemo, useState } from 'react';
import { Calendar, CheckCircle2, Clock, Play, PlusCircle, RefreshCw, XCircle } from 'lucide-react';
import {
  AcademicState,
  AdaptationReport,
  StudySession,
} from '../../types/academic';
import {
  formatDayLabel,
  formatShortDate,
  formatTimeRange,
  getTodayISO,
  roundHours,
} from '../../utils/dateUtils';
import { AdaptationBanner } from '../common/AdaptationBanner';

interface PlannerViewProps {
  state: AcademicState;
  latestAdaptation: AdaptationReport | null;
  onDismissAdaptation: () => void;
  onRegeneratePlan: (horizonDays?: number) => void;
  onStartSession: (session: StudySession) => void;
  onMarkMissed: (sessionId: string) => void;
  onOpenMockTest: () => void;
}

export function PlannerView({
  state,
  latestAdaptation,
  onDismissAdaptation,
  onRegeneratePlan,
  onStartSession,
  onMarkMissed,
  onOpenMockTest,
}: PlannerViewProps) {
  const [activeTab, setActiveTab] = useState<'schedule' | 'history' | 'mocks'>('schedule');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');

  const todayISO = getTodayISO();
  const subjectMap = useMemo(
    () => new Map(state.subjects.map((s) => [s.id, s])),
    [state.subjects]
  );
  const topicMap = useMemo(
    () => new Map(state.topics.map((t) => [t.id, t])),
    [state.topics]
  );

  const upcomingSessions = useMemo(() => {
    return state.sessions
      .filter((s) => s.status === 'scheduled')
      .filter((s) => subjectFilter === 'all' || s.subjectId === subjectFilter)
      .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`));
  }, [state.sessions, subjectFilter]);

  const groupedByDate = useMemo(() => {
    const groups = new Map<string, StudySession[]>();
    for (const s of upcomingSessions) {
      const list = groups.get(s.date) ?? [];
      list.push(s);
      groups.set(s.date, list);
    }
    return Array.from(groups.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  }, [upcomingSessions]);

  const historySessions = useMemo(() => {
    return state.sessions
      .filter((s) => s.status === 'completed' || s.status === 'missed')
      .filter((s) => subjectFilter === 'all' || s.subjectId === subjectFilter)
      .sort((a, b) => `${b.date}${b.startTime}`.localeCompare(`${a.date}${a.startTime}`));
  }, [state.sessions, subjectFilter]);

  const totalPlannedHours = roundHours(
    upcomingSessions.reduce((sum, s) => sum + s.durationHours, 0)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Smart Study Planner
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Constraint-aware schedule generated from weighted priorities ({state.settings.dailyStudyHours}h/day cap · non-overlapping slots).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {[7, 14].map((days) => (
              <button
                key={days}
                type="button"
                onClick={() => onRegeneratePlan(days)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  state.settings.planningHorizonDays === days
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {days}-Day Horizon
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={onOpenMockTest}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <PlusCircle className="h-3.5 w-3.5 text-violet-600" />
            <span>Log Mock Test</span>
          </button>

          <button
            type="button"
            onClick={() => onRegeneratePlan()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>Recalculate Plan</span>
          </button>
        </div>
      </div>

      {latestAdaptation && (
        <AdaptationBanner report={latestAdaptation} onDismiss={onDismissAdaptation} />
      )}

      {/* Sub-navigation tabs & subject filter */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
          {(
            [
              { id: 'schedule', label: `Upcoming Plan (${upcomingSessions.length})` },
              { id: 'history', label: `Session History (${historySessions.length})` },
              { id: 'mocks', label: `Mock Tests (${state.mockTests.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === tab.id
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <span className="hidden font-mono text-xs tabular-nums text-slate-500 md:inline">
            Planned: {totalPlannedHours}h across {groupedByDate.length} day
            {groupedByDate.length === 1 ? '' : 's'}
          </span>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter planner by subject"
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-blue-600 focus:outline-none"
          >
            <option value="all">All Subjects</option>
            {state.subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* TAB 1: Upcoming Day-by-Day Schedule */}
      {activeTab === 'schedule' && (
        <div className="space-y-5">
          {groupedByDate.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
              <Calendar className="mx-auto h-8 w-8 text-slate-400" />
              <p className="mt-3 font-display text-base font-semibold text-slate-900">
                No upcoming study sessions scheduled
              </p>
              <p className="mt-1 text-sm text-slate-500">
                Either all syllabus topics are completed or your subject filter has no remaining unfinished topics before exam dates.
              </p>
              <button
                type="button"
                onClick={() => onRegeneratePlan()}
                className="mt-4 inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Generate Study Schedule</span>
              </button>
            </div>
          ) : (
            groupedByDate.map(([date, daySessions]) => {
              const dayHours = roundHours(
                daySessions.reduce((sum, s) => sum + s.durationHours, 0)
              );
              return (
                <section
                  key={date}
                  className="overflow-hidden rounded-xl border border-slate-200 bg-white"
                >
                  <div className="flex items-center justify-between gap-4 border-b border-slate-200 bg-slate-50/70 px-6 py-3">
                    <div className="flex items-center gap-2">
                      <h2 className="font-display text-sm font-semibold text-slate-900">
                        {formatDayLabel(date, todayISO)}
                      </h2>
                      <span className="text-xs text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-xs text-slate-500">
                        {daySessions.length} session{daySessions.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <span className="font-mono text-xs font-medium tabular-nums text-slate-600">
                      {dayHours}h / {state.settings.dailyStudyHours}h daily cap
                    </span>
                  </div>

                  <div className="divide-y divide-slate-200">
                    {daySessions.map((session) => {
                      const sub = subjectMap.get(session.subjectId);
                      const topic = topicMap.get(session.topicId);
                      return (
                        <div
                          key={session.id}
                          className="flex flex-col gap-4 px-6 py-4 lg:flex-row lg:items-center lg:justify-between"
                        >
                          <div className="flex items-start gap-4 min-w-0 flex-1">
                            <div className="w-28 shrink-0 pt-0.5">
                              <div className="font-mono text-xs font-semibold tabular-nums text-slate-900">
                                {formatTimeRange(session.startTime, session.endTime)}
                              </div>
                              <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                                {session.durationHours}h block
                              </div>
                            </div>

                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                                <span
                                  className="font-mono font-semibold"
                                  style={{ color: sub?.color ?? '#2563EB' }}
                                >
                                  {sub?.code ?? 'SUB'}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{sub?.name}</span>
                                <span aria-hidden="true">·</span>
                                <span
                                  className={
                                    session.sessionType === 'Mock Recovery' ||
                                    session.sessionType === 'Catch-up Recovery'
                                      ? 'font-semibold text-violet-700'
                                      : 'font-medium text-slate-700'
                                  }
                                >
                                  {session.sessionType}
                                </span>
                              </div>
                              <div className="mt-1 font-medium text-slate-900">
                                {topic?.name ?? 'Topic'}
                              </div>
                              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                                <span className="font-medium text-slate-700">Why selected:</span>{' '}
                                {session.reason}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => onStartSession(session)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
                            >
                              <Play className="h-3.5 w-3.5" />
                              <span>Start / Complete</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => onMarkMissed(session.id)}
                              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-700 whitespace-nowrap shrink-0"
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              <span>Mark Missed</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: Study History */}
      {activeTab === 'history' && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          {historySessions.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              No completed or missed study sessions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="py-3 pr-3 pl-5">Date & Slot</th>
                    <th className="px-3 py-3">Subject & Topic</th>
                    <th className="px-3 py-3">Outcome</th>
                    <th className="px-3 py-3 text-right">Time</th>
                    <th className="py-3 pr-5 pl-3">Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {historySessions.map((s) => {
                    const sub = subjectMap.get(s.subjectId);
                    const topic = topicMap.get(s.topicId);
                    return (
                      <tr key={s.id} className="hover:bg-slate-50/70">
                        <td className="py-3 pr-3 pl-5 font-mono text-xs tabular-nums text-slate-600 whitespace-nowrap">
                          <div>{formatShortDate(s.date)}</div>
                          <div className="text-[11px] text-slate-400">
                            {formatTimeRange(s.startTime, s.endTime)}
                          </div>
                        </td>
                        <td className="px-3 py-3">
                          <div className="font-medium text-slate-900">
                            {topic?.name ?? 'Topic'}
                          </div>
                          <div className="text-xs text-slate-500">
                            {sub?.code} · {s.sessionType}
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs font-semibold whitespace-nowrap">
                          {s.status === 'completed' ? (
                            <span className="inline-flex items-center gap-1 text-emerald-700">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Completed
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 text-red-600">
                              <XCircle className="h-3.5 w-3.5" />
                              Missed
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                          {s.status === 'completed'
                            ? `${s.actualHours ?? s.durationHours}h`
                            : `${s.durationHours}h missed`}
                        </td>
                        <td className="py-3 pr-5 pl-3 text-xs text-slate-600 max-w-xs">
                          {s.notes || '—'}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: Mock Tests Log */}
      {activeTab === 'mocks' && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
            <div className="text-sm font-medium text-slate-900">
              Recorded Mock Tests & Adaptive Feedback
            </div>
            <button
              type="button"
              onClick={onOpenMockTest}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
            >
              <PlusCircle className="h-3.5 w-3.5" />
              <span>Record New Mock Test</span>
            </button>
          </div>
          {state.mockTests.length === 0 ? (
            <div className="px-6 py-12 text-center text-sm text-slate-500">
              No mock tests logged yet. Record a practice exam to let Acadence calibrate weak-topic revision priorities.
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {state.mockTests.map((m) => {
                const sub = subjectMap.get(m.subjectId);
                const weakNames = m.weakTopicIds
                  .map((id) => topicMap.get(id)?.name)
                  .filter(Boolean);
                return (
                  <div
                    key={m.id}
                    className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-slate-800">{sub?.code}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{formatShortDate(m.date)}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {m.percentage < 70
                            ? 'Triggered Mock Recovery boosts'
                            : 'Met readiness benchmark'}
                        </span>
                      </div>
                      <div className="mt-1 font-medium text-slate-900">{m.title}</div>
                      {weakNames.length > 0 && (
                        <div className="mt-1 text-xs text-slate-600">
                          Weak topics flagged: {weakNames.join(', ')}
                        </div>
                      )}
                      {m.notes && <div className="mt-0.5 text-xs text-slate-500">{m.notes}</div>}
                    </div>
                    <div className="text-right shrink-0">
                      <div
                        className={`font-mono text-xl font-semibold tabular-nums ${
                          m.percentage < 55
                            ? 'text-red-600'
                            : m.percentage < 70
                              ? 'text-amber-600'
                              : 'text-emerald-700'
                        }`}
                      >
                        {m.percentage}%
                      </div>
                      <div className="font-mono text-xs tabular-nums text-slate-500">
                        {m.score}/{m.maxScore} marks
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      )}

      {/* Recent Adaptation Audit Trail */}
      {state.adaptationHistory.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center gap-2 border-b border-slate-200 px-6 py-3.5">
            <Clock className="h-4 w-4 text-violet-600" />
            <h2 className="font-display text-sm font-semibold text-slate-900">
              Recent Adaptive Rescheduling Events
            </h2>
          </div>
          <div className="divide-y divide-slate-200">
            {state.adaptationHistory.slice(0, 4).map((ev) => (
              <div key={ev.id} className="px-6 py-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-medium text-slate-900">{ev.headline}</span>
                  <span className="font-mono text-xs tabular-nums text-slate-500">
                    Readiness: {ev.readinessBefore}% → {ev.readinessAfter}%
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-600">{ev.summary}</p>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

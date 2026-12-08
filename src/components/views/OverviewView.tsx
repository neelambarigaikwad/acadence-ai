import { ArrowRight, CheckCircle2, Play, XCircle } from 'lucide-react';
import {
  AcademicState,
  AdaptationReport,
  StudySession,
} from '../../types/academic';
import { DashboardAnalytics } from '../../engines/analyticsEngine';
import {
  formatShortDate,
  formatTimeRange,
  getTodayISO,
} from '../../utils/dateUtils';
import {
  getReadinessTone,
  getRiskBarColor,
  getRiskTextColor,
} from '../common/StatusHelpers';
import { AdaptationBanner } from '../common/AdaptationBanner';
import { NavSection } from '../layout/Sidebar';

interface OverviewViewProps {
  state: AcademicState;
  analytics: DashboardAnalytics;
  latestAdaptation: AdaptationReport | null;
  onDismissAdaptation: () => void;
  onStartSession: (session: StudySession) => void;
  onMarkMissed: (sessionId: string) => void;
  onNavigate: (section: NavSection) => void;
  onOpenMockTest: (subjectId?: string) => void;
}

export function OverviewView({
  state,
  analytics,
  latestAdaptation,
  onDismissAdaptation,
  onStartSession,
  onMarkMissed,
  onNavigate,
  onOpenMockTest,
}: OverviewViewProps) {
  const todayISO = getTodayISO();
  const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));
  const topicMap = new Map(state.topics.map((t) => [t.id, t]));

  const todaysSessions = state.sessions
    .filter((s) => s.date === todayISO && s.status === 'scheduled')
    .sort((a, b) => a.startTime.localeCompare(b.startTime));

  const nextUpcomingSessions =
    todaysSessions.length > 0
      ? todaysSessions
      : state.sessions
          .filter((s) => s.status === 'scheduled')
          .sort((a, b) => `${a.date}${a.startTime}`.localeCompare(`${b.date}${b.startTime}`))
          .slice(0, 4);

  const upcomingExams = [...analytics.riskReport.subjectSummaries].sort(
    (a, b) => a.daysToExam - b.daysToExam
  );

  const atRiskSubjects = analytics.riskReport.subjectSummaries.filter(
    (s) => s.riskLevel === 'Critical' || s.riskLevel === 'High'
  );

  const readinessTone = getReadinessTone(analytics.estimatedReadiness);

  return (
    <div className="space-y-6">
      {/* Personalized Welcome & Academic Readiness Anchor */}
      <section className="rounded-xl border border-slate-200 bg-white p-6">
        <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
              <span>{state.settings.program}</span>
              <span aria-hidden="true">·</span>
              <span>{state.settings.semester}</span>
              <span aria-hidden="true">·</span>
              <span>Your syllabus. Your strategy. Your success.</span>
            </div>
            <h1 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-slate-900 text-balance">
              Welcome back, {state.settings.studentName}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">
              {atRiskSubjects.length > 0
                ? `${atRiskSubjects.length} subject${atRiskSubjects.length > 1 ? 's are' : ' is'} currently flagged at elevated academic risk. Focus today’s ${state.settings.dailyStudyHours}h budget on your highest-priority sessions below.`
                : 'Your syllabus pace is aligned with upcoming examination dates. Maintain daily consistency and test recall with periodic mocks.'}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigate('planner')}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#0B1324] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <span>Open Smart Study Planner</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigate('simulator')}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <span>Run What-If Simulation</span>
              </button>
            </div>
          </div>

          <div className="border-t border-slate-200 pt-5 lg:col-span-5 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-medium text-slate-500">
                Estimated Academic Readiness
              </span>
              <span className={`text-xs font-semibold ${readinessTone.colorClass}`}>
                {readinessTone.label}
              </span>
            </div>
            <div className="mt-2 flex items-baseline gap-3">
              <span className="font-mono text-4xl font-semibold tabular-nums text-slate-900">
                {analytics.estimatedReadiness}%
              </span>
              <span className="text-xs text-slate-500">
                Overall Risk:{' '}
                <span
                  className={`font-semibold ${getRiskTextColor(
                    analytics.riskReport.overallRiskLevel
                  )}`}
                >
                  {analytics.riskReport.overallRiskLevel}
                </span>
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100">
              <div
                className={`h-full rounded-full transition-all duration-300 ${readinessTone.barClass}`}
                style={{ width: `${analytics.estimatedReadiness}%` }}
              />
            </div>
            <p className="mt-2.5 text-[11px] leading-normal text-slate-500">
              Estimate derived from weighted syllabus progress, mock-test history, session adherence, and pre-exam capacity. Not a mark prediction.
            </p>
          </div>
        </div>
      </section>

      {latestAdaptation && (
        <AdaptationBanner report={latestAdaptation} onDismiss={onDismissAdaptation} />
      )}

      {/* Primary KPI Grid — Flat single-elevation strip with tabular figures */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4" aria-label="Key academic metrics">
        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Overall Syllabus Completion</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {analytics.overallCompletionPercent}%
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {analytics.completedTopics} of {analytics.totalTopics} topics completed
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Remaining Topics & Load</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {analytics.remainingTopics}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {analytics.totalRemainingHours}h estimated across {analytics.totalSubjects} subjects
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">Study Hours Logged</div>
          <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-slate-900">
            {analytics.studyHoursCompletedTotal}h
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            Today: {analytics.studyHoursToday}h / {analytics.dailyStudyTarget}h · Streak:{' '}
            {analytics.studyStreakDays}d
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5">
          <div className="text-xs font-medium text-slate-500">At-Risk Subjects</div>
          <div
            className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${
              analytics.atRiskSubjectsCount > 0 ? 'text-red-600' : 'text-emerald-700'
            }`}
          >
            {analytics.atRiskSubjectsCount}
          </div>
          <div className="mt-1 text-xs text-slate-500 tabular-nums">
            {analytics.riskReport.alerts.length} active diagnostic alert
            {analytics.riskReport.alerts.length === 1 ? '' : 's'}
          </div>
        </div>
      </section>

      {/* Main Split: Today's Recommended Study Sessions + Upcoming Examinations & At-Risk Subjects */}
      <div className="grid gap-6 xl:grid-cols-12">
        {/* Today's Recommended Sessions */}
        <section className="rounded-xl border border-slate-200 bg-white xl:col-span-7">
          <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900">
                {todaysSessions.length > 0
                  ? 'Today’s Recommended Study Sessions'
                  : 'Next Scheduled Study Sessions'}
              </h2>
              <p className="mt-0.5 text-xs text-slate-500">
                Mark a session missed to see UniPilot’s Adaptive Rescheduling Engine rebalance your plan live.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('planner')}
              className="text-xs font-medium text-blue-600 hover:text-blue-800 whitespace-nowrap shrink-0"
            >
              Full Schedule
            </button>
          </div>

          {nextUpcomingSessions.length === 0 ? (
            <div className="px-6 py-10 text-center">
              <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600" />
              <p className="mt-3 text-sm font-medium text-slate-900">
                No pending study sessions scheduled
              </p>
              <p className="mt-1 text-xs text-slate-500">
                Add unfinished topics or click Generate Plan in the top bar to schedule upcoming study blocks.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-slate-200">
              {nextUpcomingSessions.map((session) => {
                const sub = subjectMap.get(session.subjectId);
                const topic = topicMap.get(session.topicId);
                return (
                  <div
                    key={session.id}
                    className="flex flex-col gap-3 px-6 py-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-x-2 text-xs text-slate-500">
                        <span className="font-mono font-medium tabular-nums text-slate-700">
                          {formatTimeRange(session.startTime, session.endTime)}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-medium text-slate-700">
                          {sub?.code ?? 'SUB'}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            session.sessionType === 'Mock Recovery' ||
                            session.sessionType === 'Catch-up Recovery'
                              ? 'font-medium text-violet-700'
                              : 'text-slate-600'
                          }
                        >
                          {session.sessionType}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums text-slate-600">
                          Priority {session.priorityScore}
                        </span>
                      </div>
                      <div className="mt-1 font-medium text-slate-900">
                        {topic?.name ?? 'Scheduled Topic'}
                      </div>
                      <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                        {session.reason}
                      </p>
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
                        <span>Missed</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Right Column: Upcoming Exams & Risk Summary */}
        <div className="space-y-6 xl:col-span-5">
          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Upcoming Examinations
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('subjects')}
                className="text-xs font-medium text-blue-600 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                Manage Subjects
              </button>
            </div>

            {upcomingExams.length === 0 ? (
              <div className="px-6 py-8 text-center text-sm text-slate-500">
                No subjects configured yet. Add your semester subjects to track exam countdowns.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {upcomingExams.map((sub) => {
                  const subObj = subjectMap.get(sub.subjectId);
                  return (
                    <div key={sub.subjectId} className="px-6 py-3.5">
                      <div className="flex items-center justify-between gap-3">
                        <div className="min-w-0">
                          <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                            <span className="truncate">
                              {sub.subjectCode} · {sub.subjectName}
                            </span>
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-slate-500 tabular-nums">
                            <span>
                              {subObj ? formatShortDate(subObj.examDate) : ''} (
                              {sub.daysToExam <= 0 ? 'Today / Past' : `${sub.daysToExam}d left`})
                            </span>
                            <span aria-hidden="true">·</span>
                            <span>{sub.remainingHours}h remaining</span>
                            <span aria-hidden="true">·</span>
                            <span className={`font-medium ${getRiskTextColor(sub.riskLevel)}`}>
                              {sub.riskLevel} Risk
                            </span>
                          </div>
                        </div>
                        <span className="font-mono text-sm font-semibold tabular-nums text-slate-900 shrink-0">
                          {sub.completionPercent}%
                        </span>
                      </div>
                      <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-slate-100">
                        <div
                          className={`h-full rounded-full ${getRiskBarColor(sub.riskLevel)}`}
                          style={{ width: `${sub.completionPercent}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-xl border border-slate-200 bg-white">
            <div className="flex items-center justify-between gap-4 border-b border-slate-200 px-6 py-4">
              <h2 className="font-display text-base font-semibold text-slate-900">
                Priority Risk Diagnostics
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('risk')}
                className="text-xs font-medium text-blue-600 hover:text-blue-800 whitespace-nowrap shrink-0"
              >
                All Alerts ({analytics.riskReport.alerts.length})
              </button>
            </div>

            {analytics.riskReport.alerts.length === 0 ? (
              <div className="px-6 py-8 text-sm text-slate-500">
                No elevated academic risks detected based on your current data.
              </div>
            ) : (
              <div className="divide-y divide-slate-200">
                {analytics.riskReport.alerts.slice(0, 3).map((alert) => (
                  <div key={alert.id} className="px-6 py-4">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-semibold ${getRiskTextColor(alert.level)}`}>
                        {alert.level} Risk
                      </span>
                      <span className="text-slate-400 truncate">
                        {alert.affectedSubjectNames[0]}
                      </span>
                    </div>
                    <div className="mt-1 text-sm font-medium text-slate-900">{alert.title}</div>
                    <p className="mt-1 text-xs leading-relaxed text-slate-600">
                      {alert.recommendedAction}
                    </p>
                    {alert.affectedSubjectIds[0] && (
                      <div className="mt-2.5 flex items-center gap-4 text-xs">
                        <button
                          type="button"
                          onClick={() => onNavigate('risk')}
                          className="font-medium text-blue-600 hover:text-blue-800"
                        >
                          Inspect Evidence
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenMockTest(alert.affectedSubjectIds[0])}
                          className="font-medium text-slate-600 hover:text-slate-900"
                        >
                          Log Mock Score
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

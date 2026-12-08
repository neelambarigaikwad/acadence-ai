import { useState } from 'react';
import { AlertTriangle, ArrowRight, Info, ShieldCheck } from 'lucide-react';
import { AcademicState, RiskLevel } from '../../types/academic';
import { DashboardAnalytics } from '../../engines/analyticsEngine';
import { getRiskBarColor, getRiskTextColor } from '../common/StatusHelpers';
import { NavSection } from '../layout/Sidebar';

interface RiskViewProps {
  state: AcademicState;
  analytics: DashboardAnalytics;
  onNavigate: (section: NavSection) => void;
  onOpenMockTest: (subjectId?: string) => void;
}

export function RiskView({ analytics, onNavigate, onOpenMockTest }: RiskViewProps) {
  const [levelFilter, setLevelFilter] = useState<'all' | RiskLevel>('all');
  const { riskReport } = analytics;

  const filteredAlerts =
    levelFilter === 'all'
      ? riskReport.alerts
      : riskReport.alerts.filter((a) => a.level === levelFilter);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Academic Risk Engine
        </h1>
        <p className="mt-1 text-sm text-slate-600">
          Continuous diagnostic analysis detecting time deficits, neglected subjects, exam proximity hazards, missed sessions, and mock performance drops.
        </p>
      </div>

      {/* Explicit Transparency Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 text-xs text-slate-600">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-blue-600" />
        <p>{riskReport.disclaimer}</p>
      </div>

      {/* Risk Summary Strip */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-5">
        <div className="col-span-2 rounded-xl border border-slate-200 bg-white p-5 lg:col-span-1">
          <div className="text-xs font-medium text-slate-500">Overall Risk Estimate</div>
          <div
            className={`mt-2 font-display text-2xl font-bold ${getRiskTextColor(
              riskReport.overallRiskLevel
            )}`}
          >
            {riskReport.overallRiskLevel}
          </div>
          <div className="mt-1 font-mono text-xs tabular-nums text-slate-500">
            Index {riskReport.overallRiskScore}/100
          </div>
        </div>

        {(['Critical', 'High', 'Moderate', 'Low'] as RiskLevel[]).map((level) => (
          <div key={level} className="rounded-xl border border-slate-200 bg-white p-5">
            <div className="text-xs font-medium text-slate-500">{level} Risk Subjects</div>
            <div
              className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${getRiskTextColor(
                level
              )}`}
            >
              {riskReport.distribution[level]}
            </div>
            <div className="mt-1 text-xs text-slate-500">
              of {analytics.totalSubjects} total subjects
            </div>
          </div>
        ))}
      </section>

      {/* Subject-by-Subject Risk & Capacity Matrix */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Subject-Wise Risk & Capacity Exposure
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            Compares remaining syllabus hours against your realistic subject time share before each examination.
          </p>
        </div>

        {riskReport.subjectSummaries.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No subjects configured yet. Add subjects to analyze academic risk exposure.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 pr-3 pl-6">Subject</th>
                  <th className="px-3 py-3 text-right">Exam In</th>
                  <th className="px-3 py-3 text-right">Completion</th>
                  <th className="px-3 py-3 text-right">Remaining vs Cap</th>
                  <th className="px-3 py-3 text-right">Mock Avg</th>
                  <th className="px-3 py-3 text-right">Readiness Est.</th>
                  <th className="py-3 pr-6 pl-3 text-right">Risk Level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {riskReport.subjectSummaries.map((sub) => {
                  const hasDeficit = sub.remainingHours > sub.availableShareHours;
                  return (
                    <tr key={sub.subjectId} className="hover:bg-slate-50/70">
                      <td className="py-3.5 pr-3 pl-6">
                        <div className="font-medium text-slate-900">
                          <span className="font-mono text-xs font-semibold text-slate-600">
                            {sub.subjectCode}
                          </span>{' '}
                          · {sub.subjectName}
                        </div>
                        <div className="mt-1.5 h-1.5 w-36 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className={`h-full rounded-full ${getRiskBarColor(sub.riskLevel)}`}
                            style={{ width: `${sub.completionPercent}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700 whitespace-nowrap">
                        {sub.daysToExam <= 0 ? 'Reached' : `${sub.daysToExam}d`}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-slate-900">
                        {sub.completionPercent}%
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums whitespace-nowrap">
                        <span className={hasDeficit ? 'font-semibold text-red-600' : 'text-slate-700'}>
                          {sub.remainingHours}h
                        </span>
                        <span className="text-slate-400"> / {sub.availableShareHours}h</span>
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-xs tabular-nums text-slate-700">
                        {sub.mockAverage !== null ? `${sub.mockAverage}%` : '—'}
                      </td>
                      <td className="px-3 py-3.5 text-right font-mono text-xs font-medium tabular-nums text-slate-900">
                        {sub.readinessEstimate}%
                      </td>
                      <td className="py-3.5 pr-6 pl-3 text-right whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${getRiskTextColor(sub.riskLevel)}`}
                        >
                          {sub.riskLevel} ({sub.riskScore})
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Detailed Diagnostic Risk Alerts Feed */}
      <section className="space-y-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-display text-lg font-semibold text-slate-900">
            Detected Risk Conditions ({filteredAlerts.length})
          </h2>

          <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1">
            {(['all', 'Critical', 'High', 'Moderate'] as const).map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setLevelFilter(lvl)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  levelFilter === lvl
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {lvl === 'all' ? 'All Severities' : lvl}
              </button>
            ))}
          </div>
        </div>

        {filteredAlerts.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white px-6 py-12 text-center">
            <ShieldCheck className="mx-auto h-8 w-8 text-emerald-600" />
            <p className="mt-3 font-display text-base font-semibold text-slate-900">
              No risk alerts in this category
            </p>
            <p className="mt-1 text-sm text-slate-500">
              Your syllabus progress, study consistency, and mock-test scores do not trigger this risk threshold.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAlerts.map((alert) => (
              <article
                key={alert.id}
                className="rounded-xl border border-slate-200 bg-white p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <AlertTriangle
                      className={`mt-0.5 h-5 w-5 shrink-0 ${getRiskTextColor(alert.level)}`}
                    />
                    <div>
                      <div className="flex flex-wrap items-center gap-x-2 text-xs">
                        <span className={`font-semibold ${getRiskTextColor(alert.level)}`}>
                          {alert.level} Risk
                        </span>
                        <span className="text-slate-300" aria-hidden="true">
                          ·
                        </span>
                        <span className="text-slate-500">
                          {alert.affectedSubjectNames.join(', ')}
                        </span>
                      </div>
                      <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
                        {alert.title}
                      </h3>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => onNavigate('planner')}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                    >
                      <span>Adjust Plan</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                    {alert.category === 'time_deficit' && (
                      <button
                        type="button"
                        onClick={() => onNavigate('simulator')}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                      >
                        Simulate Recovery
                      </button>
                    )}
                    {alert.category === 'low_mock_score' && alert.affectedSubjectIds[0] && (
                      <button
                        type="button"
                        onClick={() => onOpenMockTest(alert.affectedSubjectIds[0])}
                        className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap"
                      >
                        Log Retest
                      </button>
                    )}
                  </div>
                </div>

                <dl className="mt-4 grid gap-4 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">1. What the problem is</dt>
                    <dd className="mt-1 text-slate-700">{alert.problem}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">
                      2. Why Acadence detected it
                    </dt>
                    <dd className="mt-1 text-slate-700">{alert.evidence}</dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-slate-500">
                      3. Affected subjects & topics
                    </dt>
                    <dd className="mt-1 text-slate-700">
                      {alert.affectedTopics.length > 0
                        ? alert.affectedTopics.join(' · ')
                        : alert.affectedSubjectNames.join(' · ')}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs font-semibold text-blue-700">4. Recommended action</dt>
                    <dd className="mt-1 font-medium text-slate-900">{alert.recommendedAction}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

import { ArrowRight, RefreshCw, X } from 'lucide-react';
import { AdaptationReport } from '../../types/academic';

interface AdaptationBannerProps {
  report: AdaptationReport;
  onDismiss: () => void;
}

export function AdaptationBanner({ report, onDismiss }: AdaptationBannerProps) {
  const readinessDiff = report.readinessAfter - report.readinessBefore;

  return (
    <section
      aria-label="Adaptive Schedule Update"
      className="rounded-xl border border-violet-200 bg-violet-50/50 p-5"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-100 text-violet-700">
            <RefreshCw className="h-4 w-4" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 text-xs font-medium text-violet-700">
              <span>Adaptive Rescheduling Engine</span>
              <span aria-hidden="true">·</span>
              <span>
                {report.triggerType === 'missed_session'
                  ? 'Missed Session Trigger'
                  : report.triggerType === 'low_mock_test'
                    ? 'Mock Test Feedback'
                    : 'Schedule Recalculated'}
              </span>
              {report.catchUpSlot && (
                <>
                  <span aria-hidden="true">·</span>
                  <span>Catch-up: {report.catchUpSlot}</span>
                </>
              )}
            </div>
            <h3 className="mt-1 font-display text-base font-semibold text-slate-900">
              {report.headline}
            </h3>
            <p className="mt-1 text-sm text-slate-600">{report.summary}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss adaptation report"
          className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-violet-100 hover:text-slate-700"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="mt-4 grid gap-4 border-t border-violet-200/70 pt-4 lg:grid-cols-2">
        <div>
          <p className="text-xs font-semibold text-slate-700">What changed and why</p>
          <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
            {report.details.map((line, idx) => (
              <li key={idx} className="flex items-start gap-2">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-violet-600" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <p className="text-xs font-semibold text-slate-700">Priority score shifts</p>
            <span className="font-mono text-xs tabular-nums text-slate-600">
              Readiness: {report.readinessBefore}% → {report.readinessAfter}% (
              {readinessDiff >= 0 ? `+${readinessDiff}` : readinessDiff} pts)
            </span>
          </div>

          {report.priorityChanges.length > 0 ? (
            <div className="mt-2 divide-y divide-violet-200/60 border-t border-violet-200/60">
              {report.priorityChanges.slice(0, 4).map((chg) => (
                <div
                  key={chg.topicId}
                  className="flex items-center justify-between gap-3 py-1.5 text-xs"
                >
                  <span className="truncate text-slate-700">
                    <span className="font-medium text-slate-900">{chg.subjectCode}</span>{' '}
                    {chg.topicName}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5 font-mono tabular-nums">
                    <span className="text-slate-500">{chg.beforePriority}</span>
                    <ArrowRight className="h-3 w-3 text-slate-400" />
                    <span className="font-semibold text-slate-900">{chg.afterPriority}</span>
                    <span
                      className={
                        chg.delta > 0 ? 'font-medium text-violet-700' : 'text-emerald-700'
                      }
                    >
                      ({chg.delta > 0 ? `+${chg.delta}` : chg.delta})
                    </span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-2 text-xs text-slate-500">
              Schedule timings were rebalanced while existing topic priority tiers remained steady.
            </p>
          )}
        </div>
      </div>
    </section>
  );
}

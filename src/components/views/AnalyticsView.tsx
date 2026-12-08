import { useEffect, useRef } from 'react';
import { Chart, ChartConfiguration, ChartType, registerables } from 'chart.js';
import { PlusCircle } from 'lucide-react';
import { AcademicState } from '../../types/academic';
import { DashboardAnalytics } from '../../engines/analyticsEngine';
import { formatShortDate } from '../../utils/dateUtils';

Chart.register(...registerables);

interface ChartCardProps<T extends ChartType = ChartType> {
  title: string;
  subtitle: string;
  config: ChartConfiguration<T>;
  heightClass?: string;
}

function ChartCard<T extends ChartType>({
  title,
  subtitle,
  config,
  heightClass = 'h-64',
}: ChartCardProps<T>) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const chartRef = useRef<Chart<T> | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    if (chartRef.current) {
      chartRef.current.destroy();
    }
    chartRef.current = new Chart<T>(canvas, config);
    return () => {
      chartRef.current?.destroy();
      chartRef.current = null;
    };
  }, [config]);

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-6">
      <div className="mb-4">
        <h2 className="font-display text-base font-semibold text-slate-900">{title}</h2>
        <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>
      </div>
      <div className={`relative w-full ${heightClass}`}>
        <canvas ref={canvasRef} />
      </div>
    </section>
  );
}

interface AnalyticsViewProps {
  state: AcademicState;
  analytics: DashboardAnalytics;
  onOpenMockTest: () => void;
}

export function AnalyticsView({ state, analytics, onOpenMockTest }: AnalyticsViewProps) {
  const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));

  // 1. Subject-wise Syllabus Completion
  const completionConfig: ChartConfiguration = {
    type: 'bar',
    data: {
      labels: analytics.subjectBreakdown.map((s) => s.code),
      datasets: [
        {
          label: 'Syllabus Completed (%)',
          data: analytics.subjectBreakdown.map((s) => s.completionPercent),
          backgroundColor: analytics.subjectBreakdown.map((s) => s.color),
          borderRadius: 6,
          barThickness: 22,
        },
      ],
    },
    options: {
      indexAxis: 'y',
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => `${ctx.parsed.x}% weighted completion`,
          },
        },
      },
      scales: {
        x: {
          min: 0,
          max: 100,
          grid: { color: '#F1F5F9' },
          ticks: { callback: (v) => `${v}%`, font: { family: 'JetBrains Mono', size: 11 } },
        },
        y: {
          grid: { display: false },
          ticks: { font: { family: 'JetBrains Mono', size: 11, weight: 'bold' } },
        },
      },
    },
  };

  // 2. Study Hours by Day vs Daily Target
  const dailyHoursConfig: ChartConfiguration = {
    type: 'bar',
    data: {
      labels: analytics.dailyHoursSeries.map((d) => d.label),
      datasets: [
        {
          type: 'bar',
          label: 'Completed Hours',
          data: analytics.dailyHoursSeries.map((d) => d.completedHours),
          backgroundColor: '#2563EB',
          borderRadius: 5,
        },
        {
          type: 'bar',
          label: 'Missed Hours',
          data: analytics.dailyHoursSeries.map((d) => d.missedHours),
          backgroundColor: '#EF4444',
          borderRadius: 5,
        },
        {
          type: 'line',
          label: 'Daily Target',
          data: analytics.dailyHoursSeries.map((d) => d.targetHours),
          borderColor: '#0F172A',
          borderDash: [5, 4],
          borderWidth: 1.5,
          pointRadius: 0,
          fill: false,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 10, font: { size: 11 } },
        },
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { size: 11 } },
        },
        y: {
          beginAtZero: true,
          suggestedMax: Math.max(6, state.settings.dailyStudyHours + 1),
          grid: { color: '#F1F5F9' },
          ticks: {
            callback: (v) => `${v}h`,
            font: { family: 'JetBrains Mono', size: 11 },
          },
        },
      },
    },
  };

  // 3. Completed vs Missed vs Scheduled Sessions
  const sessionsConfig: ChartConfiguration<'doughnut'> = {
    type: 'doughnut',
    data: {
      labels: ['Completed', 'Missed', 'Scheduled'],
      datasets: [
        {
          data: [
            analytics.sessionBreakdown.completed,
            analytics.sessionBreakdown.missed,
            analytics.sessionBreakdown.scheduled,
          ],
          backgroundColor: ['#059669', '#DC2626', '#2563EB'],
          borderWidth: 2,
          borderColor: '#FFFFFF',
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: '64%',
      plugins: {
        legend: {
          position: 'bottom',
          labels: { boxWidth: 10, padding: 14, font: { size: 12 } },
        },
      },
    },
  };

  // 4. Mock-Test Performance Trend
  const mockTrendConfig: ChartConfiguration = {
    type: 'line',
    data: {
      labels:
        analytics.mockTestTrend.length > 0
          ? analytics.mockTestTrend.map((m) => m.label)
          : ['No mock tests'],
      datasets: [
        {
          label: 'Score (%)',
          data:
            analytics.mockTestTrend.length > 0
              ? analytics.mockTestTrend.map((m) => m.percentage)
              : [0],
          borderColor: '#7C3AED',
          backgroundColor: 'rgba(124, 58, 237, 0.10)',
          fill: true,
          tension: 0.25,
          pointRadius: 5,
          pointBackgroundColor: '#7C3AED',
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
      },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 } } },
        y: {
          min: 0,
          max: 100,
          grid: { color: '#F1F5F9' },
          ticks: {
            callback: (v) => `${v}%`,
            font: { family: 'JetBrains Mono', size: 11 },
          },
        },
      },
    },
  };

  // 5. Subject-Wise Estimated Readiness
  const readinessConfig: ChartConfiguration = {
    type: 'bar',
    data: {
      labels: analytics.subjectBreakdown.map((s) => s.code),
      datasets: [
        {
          label: 'Estimated Readiness (%)',
          data: analytics.subjectBreakdown.map((s) => s.readinessEstimate),
          backgroundColor: analytics.subjectBreakdown.map((s) =>
            s.readinessEstimate >= 75
              ? '#059669'
              : s.readinessEstimate >= 55
                ? '#2563EB'
                : s.readinessEstimate >= 40
                  ? '#D97706'
                  : '#DC2626'
          ),
          borderRadius: 6,
          barThickness: 28,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          grid: { display: false },
          ticks: { font: { family: 'JetBrains Mono', size: 11, weight: 'bold' } },
        },
        y: {
          min: 0,
          max: 100,
          grid: { color: '#F1F5F9' },
          ticks: {
            callback: (v) => `${v}%`,
            font: { family: 'JetBrains Mono', size: 11 },
          },
        },
      },
    },
  };

  // 6. Academic Risk Distribution
  const riskDistConfig: ChartConfiguration = {
    type: 'bar',
    data: {
      labels: ['Low Risk', 'Moderate Risk', 'High Risk', 'Critical Risk'],
      datasets: [
        {
          label: 'Subjects',
          data: [
            analytics.riskReport.distribution.Low,
            analytics.riskReport.distribution.Moderate,
            analytics.riskReport.distribution.High,
            analytics.riskReport.distribution.Critical,
          ],
          backgroundColor: ['#059669', '#D97706', '#EA580C', '#DC2626'],
          borderRadius: 6,
          barThickness: 32,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: { grid: { display: false }, ticks: { font: { size: 11 } } },
        y: {
          beginAtZero: true,
          ticks: { stepSize: 1, font: { family: 'JetBrains Mono', size: 11 } },
          grid: { color: '#F1F5F9' },
        },
      },
    },
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Performance Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Interactive Chart.js diagnostics dynamically synchronized with your syllabus, study logs, and mock assessments.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenMockTest}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <PlusCircle className="h-3.5 w-3.5" />
          <span>Log Mock Test</span>
        </button>
      </div>

      {/* 6 Charts in Balanced 2-Column Grid */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard
          title="Subject-Wise Syllabus Completion"
          subtitle="Weighted completion percentage across active semester subjects"
          config={completionConfig}
        />
        <ChartCard
          title="Study Hours by Day (10-Day Window)"
          subtitle={`Completed vs. missed study hours relative to ${state.settings.dailyStudyHours}h/day target`}
          config={dailyHoursConfig}
        />
        <ChartCard
          title="Completed vs. Missed vs. Scheduled Sessions"
          subtitle="Execution consistency across logged history and upcoming plan"
          config={sessionsConfig}
        />
        <ChartCard
          title="Mock-Test Performance Trend"
          subtitle="Chronological mock exam percentages (scores below 70% trigger recovery)"
          config={mockTrendConfig}
        />
        <ChartCard
          title="Subject-Wise Estimated Readiness"
          subtitle="Composite estimate from syllabus progress, mocks, adherence, and pre-exam time"
          config={readinessConfig}
        />
        <ChartCard
          title="Academic Risk Distribution"
          subtitle="Count of subjects currently categorized in each risk severity tier"
          config={riskDistConfig}
        />
      </div>

      {/* Mock Test Summary Table */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-6 py-4">
          <h2 className="font-display text-base font-semibold text-slate-900">
            Assessment History Ledger
          </h2>
        </div>
        {state.mockTests.length === 0 ? (
          <div className="px-6 py-10 text-center text-sm text-slate-500">
            No mock tests recorded yet. Click Log Mock Test to begin tracking assessment scores.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="py-3 pr-3 pl-6">Date</th>
                  <th className="px-3 py-3">Subject</th>
                  <th className="px-3 py-3">Assessment Title</th>
                  <th className="px-3 py-3 text-right">Score</th>
                  <th className="py-3 pr-6 pl-3 text-right">Percentage</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {state.mockTests.map((m) => {
                  const sub = subjectMap.get(m.subjectId);
                  return (
                    <tr key={m.id} className="hover:bg-slate-50/70">
                      <td className="py-3 pr-3 pl-6 font-mono text-xs tabular-nums text-slate-600">
                        {formatShortDate(m.date)}
                      </td>
                      <td className="px-3 py-3 text-xs font-medium text-slate-800">
                        {sub?.code} · {sub?.name}
                      </td>
                      <td className="px-3 py-3 text-slate-900">{m.title}</td>
                      <td className="px-3 py-3 text-right font-mono text-xs tabular-nums text-slate-700">
                        {m.score}/{m.maxScore}
                      </td>
                      <td
                        className={`py-3 pr-6 pl-3 text-right font-mono text-xs font-semibold tabular-nums ${
                          m.percentage < 55
                            ? 'text-red-600'
                            : m.percentage < 70
                              ? 'text-amber-600'
                              : 'text-emerald-700'
                        }`}
                      >
                        {m.percentage}%
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

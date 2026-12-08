import {
  AcademicState,
  MockTest,
  RiskReport,
  StudySession,
  Subject,
  Topic,
} from '../types/academic';
import { addDaysISO, diffDaysISO, formatShortDate, getTodayISO, roundHours } from '../utils/dateUtils';
import { getTopicRemainingHours } from './priorityEngine';
import { analyzeAcademicRisk } from './riskEngine';

export interface DailyHoursPoint {
  date: string;
  label: string;
  completedHours: number;
  missedHours: number;
  targetHours: number;
}

export interface SubjectCompletionPoint {
  subjectId: string;
  code: string;
  name: string;
  color: string;
  completionPercent: number;
  completedTopics: number;
  totalTopics: number;
  remainingHours: number;
  readinessEstimate: number;
  daysToExam: number;
}

export interface DashboardAnalytics {
  overallCompletionPercent: number;
  totalSubjects: number;
  totalTopics: number;
  completedTopics: number;
  remainingTopics: number;
  totalRemainingHours: number;
  studyHoursCompletedTotal: number;
  studyHoursToday: number;
  dailyStudyTarget: number;
  studyStreakDays: number;
  estimatedReadiness: number;
  atRiskSubjectsCount: number;
  sessionBreakdown: {
    completed: number;
    missed: number;
    scheduled: number;
  };
  dailyHoursSeries: DailyHoursPoint[];
  subjectBreakdown: SubjectCompletionPoint[];
  mockTestTrend: Array<{
    id: string;
    date: string;
    label: string;
    subjectCode: string;
    title: string;
    percentage: number;
    color: string;
  }>;
  riskReport: RiskReport;
}

export function calculateStudyStreak(
  sessions: StudySession[],
  referenceDateISO: string = getTodayISO()
): number {
  const completedDates = new Set(
    sessions.filter((s) => s.status === 'completed').map((s) => s.date)
  );
  if (completedDates.size === 0) return 0;

  let streak = 0;
  let cursor = referenceDateISO;

  // If user hasn't studied yet today, check streak ending yesterday
  if (!completedDates.has(cursor)) {
    cursor = addDaysISO(cursor, -1);
  }

  while (completedDates.has(cursor)) {
    streak++;
    cursor = addDaysISO(cursor, -1);
  }
  return streak;
}

export function computeOverallCompletion(topics: Topic[]): number {
  if (topics.length === 0) return 0;
  const totalWeight = topics.reduce((sum, t) => sum + Math.max(1, t.weightage), 0);
  const earnedWeight = topics.reduce((sum, t) => {
    const w = Math.max(1, t.weightage);
    if (t.preparation === 'completed') return sum + w;
    if (t.preparation === 'needs_revision') return sum + w * 0.72;
    if (t.preparation === 'learning') return sum + w * 0.35;
    return sum;
  }, 0);
  return totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 0;
}

export function computeAcademicAnalytics(
  state: AcademicState,
  referenceDateISO: string = getTodayISO()
): DashboardAnalytics {
  const { subjects, topics, sessions, mockTests, settings } = state;
  const riskReport = analyzeAcademicRisk(
    subjects,
    topics,
    sessions,
    mockTests,
    settings,
    referenceDateISO
  );

  const overallCompletionPercent = computeOverallCompletion(topics);
  const completedTopics = topics.filter((t) => t.preparation === 'completed').length;
  const remainingTopics = topics.length - completedTopics;
  const totalRemainingHours = roundHours(
    topics.reduce((sum, t) => sum + getTopicRemainingHours(t), 0)
  );

  const completedSessions = sessions.filter((s) => s.status === 'completed');
  const missedSessions = sessions.filter((s) => s.status === 'missed');
  const scheduledSessions = sessions.filter((s) => s.status === 'scheduled');

  const studyHoursCompletedTotal = roundHours(
    completedSessions.reduce((sum, s) => sum + (s.actualHours ?? s.durationHours), 0)
  );

  const studyHoursToday = roundHours(
    completedSessions
      .filter((s) => s.date === referenceDateISO)
      .reduce((sum, s) => sum + (s.actualHours ?? s.durationHours), 0)
  );

  const studyStreakDays = calculateStudyStreak(sessions, referenceDateISO);

  // Build 10-day daily hours chart series (last 9 days + today)
  const dailyHoursSeries: DailyHoursPoint[] = [];
  for (let offset = -9; offset <= 0; offset++) {
    const d = addDaysISO(referenceDateISO, offset);
    const dayCompleted = roundHours(
      completedSessions
        .filter((s) => s.date === d)
        .reduce((sum, s) => sum + (s.actualHours ?? s.durationHours), 0)
    );
    const dayMissed = roundHours(
      missedSessions
        .filter((s) => s.date === d)
        .reduce((sum, s) => sum + s.durationHours, 0)
    );
    dailyHoursSeries.push({
      date: d,
      label: formatShortDate(d),
      completedHours: dayCompleted,
      missedHours: dayMissed,
      targetHours: settings.dailyStudyHours,
    });
  }

  // Subject-wise completion & readiness breakdown
  const riskBySub = new Map(riskReport.subjectSummaries.map((s) => [s.subjectId, s]));
  const subjectBreakdown: SubjectCompletionPoint[] = subjects
    .map((sub: Subject) => {
      const subTopics = topics.filter((t) => t.subjectId === sub.id);
      const subSummary = riskBySub.get(sub.id);
      const subCompletedCount = subTopics.filter((t) => t.preparation === 'completed').length;
      return {
        subjectId: sub.id,
        code: sub.code,
        name: sub.name,
        color: sub.color,
        completionPercent: subSummary?.completionPercent ?? computeOverallCompletion(subTopics),
        completedTopics: subCompletedCount,
        totalTopics: subTopics.length,
        remainingHours: subSummary?.remainingHours ?? 0,
        readinessEstimate: subSummary?.readinessEstimate ?? 0,
        daysToExam: diffDaysISO(referenceDateISO, sub.examDate),
      };
    })
    .sort((a, b) => a.daysToExam - b.daysToExam);

  // Portfolio estimated readiness: weighted average of subject readiness estimates
  const estimatedReadiness =
    subjectBreakdown.length > 0
      ? Math.round(
          subjectBreakdown.reduce((sum, s) => sum + s.readinessEstimate, 0) /
            subjectBreakdown.length
        )
      : 0;

  const atRiskSubjectsCount = riskReport.subjectSummaries.filter(
    (s) => s.riskLevel === 'High' || s.riskLevel === 'Critical'
  ).length;

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const mockTestTrend = [...mockTests]
    .sort((a: MockTest, b: MockTest) => a.date.localeCompare(b.date))
    .map((m) => {
      const sub = subjectMap.get(m.subjectId);
      return {
        id: m.id,
        date: m.date,
        label: `${formatShortDate(m.date)} · ${sub?.code ?? 'SUB'}`,
        subjectCode: sub?.code ?? 'SUB',
        title: m.title,
        percentage: m.percentage,
        color: sub?.color ?? '#2563EB',
      };
    });

  return {
    overallCompletionPercent,
    totalSubjects: subjects.length,
    totalTopics: topics.length,
    completedTopics,
    remainingTopics,
    totalRemainingHours,
    studyHoursCompletedTotal,
    studyHoursToday,
    dailyStudyTarget: settings.dailyStudyHours,
    studyStreakDays,
    estimatedReadiness,
    atRiskSubjectsCount,
    sessionBreakdown: {
      completed: completedSessions.length,
      missed: missedSessions.length,
      scheduled: scheduledSessions.length,
    },
    dailyHoursSeries,
    subjectBreakdown,
    mockTestTrend,
    riskReport,
  };
}

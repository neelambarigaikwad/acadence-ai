import {
  MockTest,
  RiskAlert,
  RiskLevel,
  RiskReport,
  StudySession,
  Subject,
  SubjectRiskSummary,
  Topic,
  UserSettings,
} from '../types/academic';
import { diffDaysISO, getTodayISO, roundHours } from '../utils/dateUtils';
import { getTopicRemainingHours } from './priorityEngine';

export const RISK_DISCLAIMER =
  'Readiness and risk scores are transparent estimates calculated solely from your entered syllabus progress, exam dates, session logs, and mock tests—not predictions of actual examination marks.';

export function scoreToRiskLevel(score: number): RiskLevel {
  if (score >= 72) return 'Critical';
  if (score >= 52) return 'High';
  if (score >= 30) return 'Moderate';
  return 'Low';
}

export function analyzeAcademicRisk(
  subjects: Subject[],
  topics: Topic[],
  sessions: StudySession[],
  mockTests: MockTest[],
  settings: UserSettings,
  referenceDateISO: string = getTodayISO()
): RiskReport {
  const alerts: RiskAlert[] = [];
  const subjectSummaries: SubjectRiskSummary[] = [];

  const totalImportance = Math.max(
    1,
    subjects.reduce((acc, s) => acc + Math.max(1, s.importance), 0)
  );

  // Global session history stats (past 14 days)
  const historySessions = sessions.filter((s) => s.status === 'completed' || s.status === 'missed');
  const recentHistory = historySessions.filter(
    (s) => diffDaysISO(s.date, referenceDateISO) >= 0 && diffDaysISO(s.date, referenceDateISO) <= 14
  );
  const recentMissed = recentHistory.filter((s) => s.status === 'missed');
  const globalMissRate =
    recentHistory.length > 0 ? recentMissed.length / recentHistory.length : 0;

  for (const subject of subjects) {
    const subTopics = topics.filter((t) => t.subjectId === subject.id);
    const daysToExam = diffDaysISO(referenceDateISO, subject.examDate);

    // Weighted syllabus completion %
    const totalWeight = subTopics.reduce((sum, t) => sum + Math.max(1, t.weightage), 0);
    const earnedWeight = subTopics.reduce((sum, t) => {
      const w = Math.max(1, t.weightage);
      if (t.preparation === 'completed') return sum + w;
      if (t.preparation === 'needs_revision') return sum + w * 0.72;
      if (t.preparation === 'learning') return sum + w * 0.35;
      return sum;
    }, 0);
    const completionPercent =
      totalWeight > 0 ? Math.round((earnedWeight / totalWeight) * 100) : 100;

    const remainingHours = roundHours(
      subTopics.reduce((sum, t) => sum + getTopicRemainingHours(t), 0)
    );

    // Estimate realistic study hours share available for this subject before exam
    const effectiveDays = Math.max(0, daysToExam);
    const importanceShare = Math.max(0.15, (subject.importance / totalImportance) * 1.25);
    const availableShareHours = roundHours(
      effectiveDays * settings.dailyStudyHours * Math.min(0.65, importanceShare)
    );

    const subMocks = mockTests
      .filter((m) => m.subjectId === subject.id)
      .sort((a, b) => b.date.localeCompare(a.date));
    const mockAverage =
      subMocks.length > 0
        ? Math.round(subMocks.reduce((acc, m) => acc + m.percentage, 0) / subMocks.length)
        : null;
    const latestMock = subMocks[0] ?? null;

    const subHistory = historySessions.filter((s) => s.subjectId === subject.id);
    const subMissedCount = subHistory.filter((s) => s.status === 'missed').length;
    const subCompleted = subHistory
      .filter((s) => s.status === 'completed')
      .sort((a, b) => b.date.localeCompare(a.date));
    const lastStudiedDate = subCompleted[0]?.date ?? null;
    const daysSinceLastStudy = lastStudiedDate
      ? diffDaysISO(lastStudiedDate, referenceDateISO)
      : 999;

    // Compute Subject Risk Score (0..100)
    let riskScore = 0;

    // 1. Proximity vs completion risk
    if (daysToExam > 0 && daysToExam <= 7 && completionPercent < 75) {
      riskScore += 36 + (75 - completionPercent) * 0.5;
    } else if (daysToExam > 0 && daysToExam <= 14 && completionPercent < 60) {
      riskScore += 24 + (60 - completionPercent) * 0.45;
    } else if (daysToExam > 0 && completionPercent < 40) {
      riskScore += 18;
    }

    // 2. Time deficit risk
    const timeDeficit = roundHours(remainingHours - availableShareHours);
    if (daysToExam > 0 && timeDeficit > 0) {
      riskScore += Math.min(30, 12 + timeDeficit * 2.5);
    }

    // 3. Low mock performance risk
    if (latestMock && latestMock.percentage < 65) {
      riskScore += latestMock.percentage < 50 ? 28 : 16;
    }

    // 4. Missed sessions risk
    if (subMissedCount >= 2) {
      riskScore += Math.min(18, subMissedCount * 7);
    } else if (subMissedCount === 1) {
      riskScore += 6;
    }

    // 5. Neglected subject risk
    if (daysToExam > 0 && daysToExam <= 25 && completionPercent < 75 && daysSinceLastStudy >= 6) {
      riskScore += 12;
    }

    riskScore = Math.round(Math.max(0, Math.min(100, riskScore)));
    const riskLevel = scoreToRiskLevel(riskScore);

    // Subject readiness estimate (0..100)
    const mockFactor = mockAverage !== null ? mockAverage : completionPercent;
    const timeBufferFactor =
      remainingHours <= 0
        ? 100
        : availableShareHours <= 0
          ? 15
          : Math.min(100, Math.round((availableShareHours / remainingHours) * 85));
    const adherenceFactor =
      subHistory.length > 0
        ? Math.round(((subHistory.length - subMissedCount) / subHistory.length) * 100)
        : 80;

    const readinessEstimate = Math.round(
      Math.max(
        5,
        Math.min(
          100,
          completionPercent * 0.5 +
            mockFactor * 0.25 +
            timeBufferFactor * 0.15 +
            adherenceFactor * 0.1
        )
      )
    );

    subjectSummaries.push({
      subjectId: subject.id,
      subjectCode: subject.code,
      subjectName: subject.name,
      daysToExam,
      completionPercent,
      remainingHours,
      availableShareHours,
      mockAverage,
      missedSessions: subMissedCount,
      riskScore,
      riskLevel,
      readinessEstimate,
    });

    // Generate Explicit Structured Risk Alerts
    const unfinishedTopics = subTopics.filter((t) => t.preparation !== 'completed');
    const unfinishedHighWeight = unfinishedTopics.filter((t) => t.weightage >= 7);

    // Alert A: Exam Approaching with Low Syllabus Completion
    if (daysToExam > 0 && ((daysToExam <= 8 && completionPercent < 70) || (daysToExam <= 14 && completionPercent < 55))) {
      alerts.push({
        id: `risk-exam-prox-${subject.id}`,
        level: daysToExam <= 7 && completionPercent < 55 ? 'Critical' : 'High',
        category: 'exam_proximity',
        title: `Imminent ${subject.code} exam with ${completionPercent}% completion`,
        problem: `${subject.name} examination is in ${daysToExam} day${daysToExam === 1 ? '' : 's'}, yet ${unfinishedTopics.length} topic${unfinishedTopics.length === 1 ? '' : 's'} remain incomplete.`,
        evidence: `Weighted syllabus progress is ${completionPercent}% (${remainingHours}h of estimated study left before ${subject.examDate}).`,
        affectedSubjectIds: [subject.id],
        affectedSubjectNames: [`${subject.code} ${subject.name}`],
        affectedTopics: unfinishedTopics.slice(0, 4).map((t) => t.name),
        recommendedAction: `Allocate at least ${Math.min(settings.dailyStudyHours, roundHours(remainingHours / Math.max(1, daysToExam)))}h/day to ${subject.code} high-weightage topics and postpone low-urgency subjects until after ${subject.examDate}.`,
      });
    }

    // Alert B: Insufficient Available Study Time
    if (daysToExam > 0 && timeDeficit > 1.5) {
      alerts.push({
        id: `risk-time-deficit-${subject.id}`,
        level: timeDeficit >= 6 || daysToExam <= 7 ? 'Critical' : 'High',
        category: 'time_deficit',
        title: `Study time deficit detected in ${subject.code}`,
        problem: `Remaining estimated syllabus workload (${remainingHours}h) exceeds this subject's realistic pre-exam time share (${availableShareHours}h).`,
        evidence: `Shortfall of ${timeDeficit}h over the next ${daysToExam} days at your current ${settings.dailyStudyHours}h/day study budget.`,
        affectedSubjectIds: [subject.id],
        affectedSubjectNames: [`${subject.code} ${subject.name}`],
        affectedTopics: unfinishedHighWeight.slice(0, 3).map((t) => t.name),
        recommendedAction: `Test increasing daily study time by +1.5h in the What-If Simulator, or triage lower-weightage topics in ${subject.code}.`,
      });
    }

    // Alert C: Low Mock Test Performance
    if (latestMock && latestMock.percentage < 65) {
      const weakTopicNames = latestMock.weakTopicIds
        .map((id) => subTopics.find((t) => t.id === id)?.name)
        .filter((n): n is string => Boolean(n));
      alerts.push({
        id: `risk-mock-${subject.id}`,
        level: latestMock.percentage < 50 ? 'Critical' : 'High',
        category: 'low_mock_score',
        title: `Weak mock test performance in ${subject.code} (${latestMock.percentage}%)`,
        problem: `Recent assessment "${latestMock.title}" scored ${latestMock.score}/${latestMock.maxScore} (${latestMock.percentage}%), below the 65% target threshold.`,
        evidence: `Logged on ${latestMock.date}; mock-recovery priority boosts are active on flagged topics.`,
        affectedSubjectIds: [subject.id],
        affectedSubjectNames: [`${subject.code} ${subject.name}`],
        affectedTopics:
          weakTopicNames.length > 0
            ? weakTopicNames
            : unfinishedTopics.slice(0, 3).map((t) => t.name),
        recommendedAction: `Prioritize Mock Recovery revision sessions for flagged ${subject.code} topics and take a follow-up mock test after completing targeted revision.`,
      });
    }

    // Alert D: Too Many Unfinished High-Weightage Topics
    if (unfinishedHighWeight.length >= 3 && daysToExam > 0) {
      alerts.push({
        id: `risk-high-weight-${subject.id}`,
        level: daysToExam <= 12 ? 'High' : 'Moderate',
        category: 'unfinished_high_weight',
        title: `${unfinishedHighWeight.length} high-weightage topics unfinished in ${subject.code}`,
        problem: `Multiple exam-critical topics (weightage 7/10 or above) are not yet completed.`,
        evidence: `${unfinishedHighWeight.length} topics totaling ${roundHours(unfinishedHighWeight.reduce((s, t) => s + getTopicRemainingHours(t), 0))}h remain in Not Started / Learning / Revision states.`,
        affectedSubjectIds: [subject.id],
        affectedSubjectNames: [`${subject.code} ${subject.name}`],
        affectedTopics: unfinishedHighWeight.map((t) => t.name),
        recommendedAction: `Sequence the highest-weightage topics first in your Smart Study Planner before moving to peripheral units.`,
      });
    }

    // Alert E: Neglected Subject
    if (daysToExam > 0 && daysToExam <= 25 && completionPercent < 75 && daysSinceLastStudy >= 6) {
      alerts.push({
        id: `risk-neglected-${subject.id}`,
        level: daysToExam <= 14 ? 'High' : 'Moderate',
        category: 'neglected_subject',
        title: `${subject.code} has been neglected recently`,
        problem: `No completed study session recorded for ${subject.name} in the past ${daysSinceLastStudy > 100 ? 'week+' : `${daysSinceLastStudy} days`}.`,
        evidence: `Syllabus stands at ${completionPercent}% with ${daysToExam} days left until examination.`,
        affectedSubjectIds: [subject.id],
        affectedSubjectNames: [`${subject.code} ${subject.name}`],
        affectedTopics: unfinishedTopics.slice(0, 3).map((t) => t.name),
        recommendedAction: `Schedule at least one 1.0h–1.5h anchor session for ${subject.code} within the next 48 hours to prevent last-minute cramming.`,
      });
    }
  }

  // Alert F: Repeatedly Missed Study Sessions (Portfolio-wide)
  if (recentMissed.length >= 2 || globalMissRate >= 0.25) {
    const affectedSubIds = Array.from(new Set(recentMissed.map((s) => s.subjectId)));
    const affectedSubNames = affectedSubIds
      .map((id) => subjects.find((s) => s.id === id))
      .filter((s): s is Subject => Boolean(s))
      .map((s) => `${s.code} ${s.name}`);
    const affectedTopicNames = Array.from(
      new Set(
        recentMissed
          .map((s) => topics.find((t) => t.id === s.topicId)?.name)
          .filter((n): n is string => Boolean(n))
      )
    );

    alerts.push({
      id: 'risk-missed-sessions-global',
      level: recentMissed.length >= 4 || globalMissRate >= 0.4 ? 'Critical' : 'High',
      category: 'missed_sessions',
      title: `Repeated missed study sessions (${recentMissed.length} in 14 days)`,
      problem: `Consistent session skips are eroding your available pre-exam preparation buffer.`,
      evidence: `${recentMissed.length} of ${recentHistory.length} recent sessions (${Math.round(globalMissRate * 100)}%) were marked missed.`,
      affectedSubjectIds: affectedSubIds,
      affectedSubjectNames: affectedSubNames,
      affectedTopics: affectedTopicNames.slice(0, 4),
      recommendedAction: `Lower your daily target slightly if ${settings.dailyStudyHours}h/day is unrealistic, or shift your preferred study start time in Settings to protect consistency.`,
    });
  }

  // Sort alerts by severity
  const severityRank: Record<RiskLevel, number> = {
    Critical: 4,
    High: 3,
    Moderate: 2,
    Low: 1,
  };
  alerts.sort((a, b) => severityRank[b.level] - severityRank[a.level]);

  const distribution: Record<RiskLevel, number> = {
    Low: 0,
    Moderate: 0,
    High: 0,
    Critical: 0,
  };
  for (const s of subjectSummaries) {
    distribution[s.riskLevel]++;
  }

  const maxSubjectRisk =
    subjectSummaries.length > 0 ? Math.max(...subjectSummaries.map((s) => s.riskScore)) : 0;
  const avgSubjectRisk =
    subjectSummaries.length > 0
      ? subjectSummaries.reduce((sum, s) => sum + s.riskScore, 0) / subjectSummaries.length
      : 0;
  const overallRiskScore = Math.round(maxSubjectRisk * 0.6 + avgSubjectRisk * 0.4);
  const overallRiskLevel = scoreToRiskLevel(overallRiskScore);

  return {
    overallRiskLevel,
    overallRiskScore,
    alerts,
    subjectSummaries: subjectSummaries.sort((a, b) => b.riskScore - a.riskScore),
    distribution,
    disclaimer: RISK_DISCLAIMER,
  };
}

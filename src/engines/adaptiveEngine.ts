import {
  AcademicState,
  AdaptationChange,
  AdaptationReport,
  MockTest,
  PreparationLevel,
  StudySession,
} from '../types/academic';
import { formatDayLabel, formatTimeRange, getTodayISO, roundHours } from '../utils/dateUtils';
import { computeAcademicAnalytics } from './analyticsEngine';
import { calculateTopicPriorities } from './priorityEngine';
import { generateStudySchedule } from './schedulingEngine';

function getTodayLoggedHours(sessions: StudySession[], todayISO: string): number {
  return roundHours(
    sessions
      .filter((s) => s.date === todayISO && (s.status === 'completed' || s.status === 'missed'))
      .reduce((sum, s) => sum + (s.actualHours ?? s.durationHours), 0)
  );
}

function computePriorityDiffs(
  state: AcademicState,
  beforeScores: Map<string, number>,
  afterScores: Map<string, number>
): AdaptationChange[] {
  const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));
  const diffs: AdaptationChange[] = [];

  for (const topic of state.topics) {
    const before = beforeScores.get(topic.id) ?? 0;
    const after = afterScores.get(topic.id) ?? 0;
    const delta = Math.round((after - before) * 10) / 10;
    if (Math.abs(delta) >= 0.5) {
      const sub = subjectMap.get(topic.subjectId);
      diffs.push({
        topicId: topic.id,
        topicName: topic.name,
        subjectCode: sub?.code ?? 'SUB',
        beforePriority: before,
        afterPriority: after,
        delta,
      });
    }
  }

  return diffs.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta)).slice(0, 6);
}

/**
 * Regenerates all upcoming scheduled sessions while preserving historical completed/missed logs.
 */
export function replanUpcomingSchedule(
  state: AcademicState,
  referenceDateISO: string = getTodayISO()
): AcademicState {
  const history = state.sessions.filter((s) => s.status !== 'scheduled');
  const todayLogged = getTodayLoggedHours(history, referenceDateISO);

  const schedule = generateStudySchedule(
    state.subjects,
    state.topics,
    state.mockTests,
    state.settings,
    {
      startDateISO: referenceDateISO,
      horizonDays: state.settings.planningHorizonDays,
      todayAlreadyLoggedHours: todayLogged,
    }
  );

  return {
    ...state,
    sessions: [...history, ...schedule.sessions],
    lastPlanGeneratedAt: new Date().toISOString(),
  };
}

/**
 * SIGNATURE ADAPTIVE FLOW 1: Missed Session Rescheduling
 * Marks the session missed, raises topic urgency/weakness via missedCount,
 * recalculates available daily budget, and generates an updated schedule with a full diff report.
 */
export function handleMissedSession(
  state: AcademicState,
  sessionId: string,
  note: string = '',
  referenceDateISO: string = getTodayISO()
): { nextState: AcademicState; report: AdaptationReport } {
  const targetSession = state.sessions.find((s) => s.id === sessionId);
  if (!targetSession) {
    throw new Error('Study session not found.');
  }

  const beforePriorities = calculateTopicPriorities(
    state.subjects,
    state.topics,
    state.mockTests,
    state.settings.weights,
    referenceDateISO
  );
  const beforeMap = new Map(beforePriorities.map((p) => [p.topicId, p.score]));
  const beforeReadiness = computeAcademicAnalytics(state, referenceDateISO).estimatedReadiness;

  // 1. Mark target session as missed and preserve all non-scheduled history
  const updatedHistory: StudySession[] = state.sessions
    .filter((s) => s.status !== 'scheduled' || s.id === sessionId)
    .map((s) =>
      s.id === sessionId
        ? {
            ...s,
            status: 'missed' as const,
            notes: note.trim() || 'Marked missed — automatically rescheduled by UniPilot.',
            completedAt: new Date().toISOString(),
          }
        : s
    );

  // 2. Increment missedCount on the unfinished topic
  const updatedTopics = state.topics.map((t) =>
    t.id === targetSession.topicId
      ? {
          ...t,
          missedCount: t.missedCount + 1,
        }
      : t
  );

  const intermediateState: AcademicState = {
    ...state,
    topics: updatedTopics,
    sessions: updatedHistory,
  };

  // 3. Recalculate remaining available hours today & regenerate schedule
  const todayLogged = getTodayLoggedHours(updatedHistory, referenceDateISO);
  const newSchedule = generateStudySchedule(
    intermediateState.subjects,
    intermediateState.topics,
    intermediateState.mockTests,
    intermediateState.settings,
    {
      startDateISO: referenceDateISO,
      horizonDays: intermediateState.settings.planningHorizonDays,
      todayAlreadyLoggedHours: todayLogged,
    }
  );

  const afterPriorities = calculateTopicPriorities(
    intermediateState.subjects,
    intermediateState.topics,
    intermediateState.mockTests,
    intermediateState.settings.weights,
    referenceDateISO
  );
  const afterMap = new Map(afterPriorities.map((p) => [p.topicId, p.score]));

  const nextStateBase: AcademicState = {
    ...intermediateState,
    sessions: [...updatedHistory, ...newSchedule.sessions],
    lastPlanGeneratedAt: new Date().toISOString(),
  };

  const afterReadiness = computeAcademicAnalytics(nextStateBase, referenceDateISO).estimatedReadiness;

  const missedTopic = updatedTopics.find((t) => t.id === targetSession.topicId);
  const missedSubject = state.subjects.find((s) => s.id === targetSession.subjectId);
  const catchUpSession = newSchedule.sessions.find((s) => s.topicId === targetSession.topicId);

  const catchUpSlot = catchUpSession
    ? `${formatDayLabel(catchUpSession.date, referenceDateISO)} (${formatTimeRange(
        catchUpSession.startTime,
        catchUpSession.endTime
      )})`
    : undefined;

  const priorityChanges = computePriorityDiffs(nextStateBase, beforeMap, afterMap);
  const topicBefore = beforeMap.get(targetSession.topicId) ?? 0;
  const topicAfter = afterMap.get(targetSession.topicId) ?? topicBefore;

  const details: string[] = [
    `Logged ${targetSession.durationHours}h session for "${missedTopic?.name ?? 'Topic'}" (${missedSubject?.code ?? ''}) as missed.`,
    `Topic priority recalculated from ${topicBefore} to ${topicAfter} (+${Math.round((topicAfter - topicBefore) * 10) / 10} pts) due to missed-session penalty.`,
    catchUpSlot
      ? `Catch-up Recovery block automatically scheduled for ${catchUpSlot}.`
      : `Could not fit a catch-up slot inside the ${state.settings.planningHorizonDays}-day horizon — consider expanding daily study hours.`,
    `Updated plan schedules ${newSchedule.sessions.length} upcoming sessions (${newSchedule.totalScheduledHours}h total) while respecting your ${state.settings.dailyStudyHours}h/day limit.`,
  ];

  const report: AdaptationReport = {
    id: `adapt-${Date.now()}`,
    timestamp: new Date().toISOString(),
    triggerType: 'missed_session',
    headline: `Rescheduled "${missedTopic?.name ?? 'Topic'}" after missed session`,
    summary: catchUpSlot
      ? `Acadence elevated ${missedSubject?.code ?? ''} topic priority to ${topicAfter}/100 and rebalanced your schedule with a Catch-up Recovery slot on ${catchUpSlot}.`
      : `Acadence elevated ${missedSubject?.code ?? ''} topic priority to ${topicAfter}/100 and rebalanced remaining sessions across available study capacity.`,
    details,
    priorityChanges,
    readinessBefore: beforeReadiness,
    readinessAfter: afterReadiness,
    catchUpSlot,
  };

  return {
    nextState: {
      ...nextStateBase,
      adaptationHistory: [report, ...state.adaptationHistory].slice(0, 15),
    },
    report,
  };
}

export interface MockTestInput {
  subjectId: string;
  title: string;
  date: string;
  score: number;
  maxScore: number;
  weakTopicIds: string[];
  notes?: string;
}

/**
 * SIGNATURE ADAPTIVE FLOW 2: Mock Test Performance Adaptation
 * Records mock test, boosts weakness priority of flagged/subject topics if score is weak,
 * shifts completed weak topics back to revision if severely low, and recalculates the study plan.
 */
export function handleMockTestResult(
  state: AcademicState,
  input: MockTestInput,
  referenceDateISO: string = getTodayISO()
): { nextState: AcademicState; report: AdaptationReport; mockTest: MockTest } {
  const safeMax = Math.max(1, input.maxScore);
  const safeScore = Math.max(0, Math.min(safeMax, input.score));
  const percentage = Math.round((safeScore / safeMax) * 100);

  const beforePriorities = calculateTopicPriorities(
    state.subjects,
    state.topics,
    state.mockTests,
    state.settings.weights,
    referenceDateISO
  );
  const beforeMap = new Map(beforePriorities.map((p) => [p.topicId, p.score]));
  const beforeReadiness = computeAcademicAnalytics(state, referenceDateISO).estimatedReadiness;

  const subject = state.subjects.find((s) => s.id === input.subjectId);
  const subjectTopics = state.topics.filter((t) => t.subjectId === input.subjectId);

  // If no explicit weak topics selected and score < 70%, target top high-weightage unfinished or all topics
  let effectiveWeakIds = input.weakTopicIds;
  if (effectiveWeakIds.length === 0 && percentage < 70) {
    const unfinished = subjectTopics
      .filter((t) => t.preparation !== 'completed')
      .sort((a, b) => b.weightage - a.weightage);
    effectiveWeakIds = (unfinished.length > 0 ? unfinished : subjectTopics)
      .slice(0, 3)
      .map((t) => t.id);
  }

  const mockTest: MockTest = {
    id: `mock-${Date.now()}`,
    subjectId: input.subjectId,
    title: input.title.trim() || `${subject?.code ?? 'Subject'} Mock Assessment`,
    date: input.date || referenceDateISO,
    score: safeScore,
    maxScore: safeMax,
    percentage,
    weakTopicIds: effectiveWeakIds,
    notes: input.notes?.trim() || undefined,
  };

  const weakSet = new Set(effectiveWeakIds);
  const isLowScore = percentage < 70;
  const boostAmount = percentage < 50 ? 0.28 : percentage < 60 ? 0.2 : percentage < 70 ? 0.14 : 0;

  const updatedTopics = state.topics.map((t) => {
    if (t.subjectId !== input.subjectId) return t;
    if (!isLowScore) {
      // Good mock score eases previous mock weakness boost slightly
      return {
        ...t,
        mockWeaknessBoost: Math.max(0, Math.round((t.mockWeaknessBoost - 0.1) * 100) / 100),
      };
    }
    const isTarget = weakSet.has(t.id);
    const addedBoost = isTarget ? boostAmount : boostAmount * 0.45;
    const nextBoost = Math.min(0.35, Math.round((t.mockWeaknessBoost + addedBoost) * 100) / 100);
    // If score < 60% and a flagged topic was marked completed, reopen it for targeted revision
    const nextPrep: PreparationLevel =
      isTarget && percentage < 60 && t.preparation === 'completed'
        ? 'needs_revision'
        : t.preparation;

    return {
      ...t,
      preparation: nextPrep,
      mockWeaknessBoost: nextBoost,
    };
  });

  const updatedMocks = [mockTest, ...state.mockTests];
  const history = state.sessions.filter((s) => s.status !== 'scheduled');
  const todayLogged = getTodayLoggedHours(history, referenceDateISO);

  const newSchedule = generateStudySchedule(
    state.subjects,
    updatedTopics,
    updatedMocks,
    state.settings,
    {
      startDateISO: referenceDateISO,
      horizonDays: state.settings.planningHorizonDays,
      todayAlreadyLoggedHours: todayLogged,
    }
  );

  const nextStateBase: AcademicState = {
    ...state,
    topics: updatedTopics,
    mockTests: updatedMocks,
    sessions: [...history, ...newSchedule.sessions],
    lastPlanGeneratedAt: new Date().toISOString(),
  };

  const afterPriorities = calculateTopicPriorities(
    nextStateBase.subjects,
    nextStateBase.topics,
    nextStateBase.mockTests,
    nextStateBase.settings.weights,
    referenceDateISO
  );
  const afterMap = new Map(afterPriorities.map((p) => [p.topicId, p.score]));
  const afterReadiness = computeAcademicAnalytics(nextStateBase, referenceDateISO).estimatedReadiness;
  const priorityChanges = computePriorityDiffs(nextStateBase, beforeMap, afterMap);

  const recoverySessionsCount = newSchedule.sessions.filter(
    (s) => s.subjectId === input.subjectId && s.sessionType === 'Mock Recovery'
  ).length;

  const details: string[] = isLowScore
    ? [
        `Recorded "${mockTest.title}" at ${percentage}% (${safeScore}/${safeMax}) for ${subject?.code ?? ''} ${subject?.name ?? ''}.`,
        `Applied weakness priority boosts to ${effectiveWeakIds.length} weak topic${effectiveWeakIds.length === 1 ? '' : 's'} and recalculated all scores.`,
        `Inserted ${recoverySessionsCount} Mock Recovery session${recoverySessionsCount === 1 ? '' : 's'} into the upcoming ${state.settings.planningHorizonDays}-day plan.`,
        `Estimated academic readiness updated from ${beforeReadiness}% to ${afterReadiness}%.`,
      ]
    : [
        `Recorded strong mock score of ${percentage}% (${safeScore}/${safeMax}) in ${subject?.code ?? ''}.`,
        `Reduced mock-recovery penalties on ${subject?.code ?? ''} topics and rebalanced study hours toward weaker subjects.`,
        `Estimated academic readiness updated from ${beforeReadiness}% to ${afterReadiness}%.`,
      ];

  const report: AdaptationReport = {
    id: `adapt-${Date.now()}`,
    timestamp: new Date().toISOString(),
    triggerType: 'low_mock_test',
    headline: isLowScore
      ? `Adapted plan after ${percentage}% mock score in ${subject?.code ?? ''}`
      : `Updated readiness after ${percentage}% mock score in ${subject?.code ?? ''}`,
    summary: isLowScore
      ? `Weak areas in ${subject?.name ?? ''} received automatic priority elevation and ${recoverySessionsCount} Mock Recovery session${recoverySessionsCount === 1 ? '' : 's'} were scheduled.`
      : `Strong mock performance in ${subject?.name ?? ''} confirmed preparation progress and freed study focus for higher-risk subjects.`,
    details,
    priorityChanges,
    readinessBefore: beforeReadiness,
    readinessAfter: afterReadiness,
  };

  return {
    nextState: {
      ...nextStateBase,
      adaptationHistory: [report, ...state.adaptationHistory].slice(0, 15),
    },
    report,
    mockTest,
  };
}

/**
 * Completes a study session, updates topic hours & preparation level, and refreshes remaining schedule.
 */
export function handleCompleteSession(
  state: AcademicState,
  sessionId: string,
  actualHours: number,
  notes: string,
  updatedPreparation?: PreparationLevel,
  referenceDateISO: string = getTodayISO()
): AcademicState {
  const target = state.sessions.find((s) => s.id === sessionId);
  if (!target) return state;

  const loggedHrs = roundHours(Math.max(0.25, actualHours));

  const updatedHistory: StudySession[] = state.sessions
    .filter((s) => s.status !== 'scheduled' || s.id === sessionId)
    .map((s) =>
      s.id === sessionId
        ? {
            ...s,
            status: 'completed' as const,
            actualHours: loggedHrs,
            notes: notes.trim() || s.notes,
            completedAt: new Date().toISOString(),
          }
        : s
    );

  const updatedTopics = state.topics.map((t) => {
    if (t.id !== target.topicId) return t;
    const nextCompletedHours = roundHours(t.completedHours + loggedHrs);
    let nextPrep: PreparationLevel = updatedPreparation ?? t.preparation;
    if (!updatedPreparation) {
      if (nextCompletedHours >= t.estimatedHours) {
        nextPrep = 'completed';
      } else if (t.preparation === 'not_started') {
        nextPrep = 'learning';
      }
    }
    const reducedBoost = Math.max(0, Math.round((t.mockWeaknessBoost - 0.15) * 100) / 100);
    return {
      ...t,
      completedHours: nextCompletedHours,
      preparation: nextPrep,
      mockWeaknessBoost: reducedBoost,
      lastStudiedAt: target.date,
    };
  });

  const todayLogged = getTodayLoggedHours(updatedHistory, referenceDateISO);
  const newSchedule = generateStudySchedule(
    state.subjects,
    updatedTopics,
    state.mockTests,
    state.settings,
    {
      startDateISO: referenceDateISO,
      horizonDays: state.settings.planningHorizonDays,
      todayAlreadyLoggedHours: todayLogged,
    }
  );

  return {
    ...state,
    topics: updatedTopics,
    sessions: [...updatedHistory, ...newSchedule.sessions],
    lastPlanGeneratedAt: new Date().toISOString(),
  };
}

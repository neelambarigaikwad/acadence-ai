import {
  AcademicState,
  AdaptationChange,
  MockTest,
  SimulationComparison,
  SimulationParams,
} from '../types/academic';
import { addDaysISO, getTodayISO, roundHours } from '../utils/dateUtils';
import { computeAcademicAnalytics } from './analyticsEngine';
import { calculateTopicPriorities, getTopicRemainingHours } from './priorityEngine';
import { generateStudySchedule } from './schedulingEngine';

function cloneState(state: AcademicState): AcademicState {
  return JSON.parse(JSON.stringify(state)) as AcademicState;
}

/**
 * Side-effect-free What-If Academic Simulator.
 * Never mutates the original state; returns a complete before-vs-after comparison
 * plus the candidate `simulatedState` should the user confirm applying it.
 */
export function runWhatIfSimulation(
  originalState: AcademicState,
  params: SimulationParams,
  referenceDateISO: string = getTodayISO()
): SimulationComparison {
  const originalAnalytics = computeAcademicAnalytics(originalState, referenceDateISO);
  const originalPriorities = calculateTopicPriorities(
    originalState.subjects,
    originalState.topics,
    originalState.mockTests,
    originalState.settings.weights,
    referenceDateISO
  );
  const originalPriorityMap = new Map(originalPriorities.map((p) => [p.topicId, p.score]));

  const originalPlan = generateStudySchedule(
    originalState.subjects,
    originalState.topics,
    originalState.mockTests,
    originalState.settings,
    {
      startDateISO: referenceDateISO,
      horizonDays: originalState.settings.planningHorizonDays,
    }
  );

  const simState = cloneState(originalState);
  let blockedDates: string[] = [];
  let scenarioTitle = '';
  let scenarioDescription = '';
  let recommendedAction = '';

  const targetSubject =
    simState.subjects.find((s) => s.id === params.subjectId) ?? simState.subjects[0];

  if (params.type === 'miss_days') {
    const missedDays = Math.max(1, Math.min(5, Math.round(params.missedDays ?? 2)));
    scenarioTitle = `Miss ${missedDays} Upcoming Study Day${missedDays > 1 ? 's' : ''}`;
    scenarioDescription = `Simulates losing all study capacity for the next ${missedDays} day${missedDays > 1 ? 's' : ''} (${roundHours(
      missedDays * simState.settings.dailyStudyHours
    )}h lost capacity) and absorbing missed sessions into your risk model.`;

    for (let i = 0; i < missedDays; i++) {
      blockedDates.push(addDaysISO(referenceDateISO, i));
    }

    // Mark the sessions that would have occurred on those days as missed in the simulated state
    const affectedPlanSessions = originalPlan.sessions.filter((s) =>
      blockedDates.includes(s.date)
    );
    const missedTopicIds = new Set(affectedPlanSessions.map((s) => s.topicId));

    for (const s of affectedPlanSessions) {
      simState.sessions.push({
        ...s,
        id: `sim-missed-${s.id}`,
        status: 'missed',
        notes: 'Simulated missed day',
      });
    }

    simState.topics = simState.topics.map((t) =>
      missedTopicIds.has(t.id) ? { ...t, missedCount: t.missedCount + 1 } : t
    );
  } else if (params.type === 'exam_closer' && targetSubject) {
    const daysCloser = Math.max(1, Math.min(14, Math.round(params.daysCloser ?? 5)));
    const newExamDate = addDaysISO(targetSubject.examDate, -daysCloser);
    const minValidDate = addDaysISO(referenceDateISO, 1);
    const clampedExamDate = newExamDate < minValidDate ? minValidDate : newExamDate;

    scenarioTitle = `${targetSubject.code} Exam Moved ${daysCloser} Day${daysCloser > 1 ? 's' : ''} Closer`;
    scenarioDescription = `Simulates ${targetSubject.name} examination shifting earlier from ${targetSubject.examDate} to ${clampedExamDate}, compressing pre-exam capacity.`;

    simState.subjects = simState.subjects.map((s) =>
      s.id === targetSubject.id ? { ...s, examDate: clampedExamDate } : s
    );
  } else if (params.type === 'low_mock' && targetSubject) {
    const scorePct = Math.max(10, Math.min(75, Math.round(params.mockScorePercent ?? 42)));
    scenarioTitle = `Score ${scorePct}% in ${targetSubject.code} Mock Test`;
    scenarioDescription = `Simulates recording a ${scorePct}% mock assessment in ${targetSubject.name}, triggering weakness priority boosts and Mock Recovery sessions.`;

    const subjectTopics = simState.topics
      .filter((t) => t.subjectId === targetSubject.id)
      .sort((a, b) => b.weightage - a.weightage);
    const weakIds = subjectTopics
      .filter((t) => t.preparation !== 'completed')
      .slice(0, 3)
      .map((t) => t.id);
    const finalWeakIds = weakIds.length > 0 ? weakIds : subjectTopics.slice(0, 2).map((t) => t.id);

    const simMock: MockTest = {
      id: `sim-mock-${Date.now()}`,
      subjectId: targetSubject.id,
      title: `Simulated ${targetSubject.code} Mock (${scorePct}%)`,
      date: referenceDateISO,
      score: scorePct,
      maxScore: 100,
      percentage: scorePct,
      weakTopicIds: finalWeakIds,
    };

    simState.mockTests = [simMock, ...simState.mockTests];
    const boost = scorePct < 50 ? 0.28 : scorePct < 60 ? 0.2 : 0.14;
    const weakSet = new Set(finalWeakIds);

    simState.topics = simState.topics.map((t) => {
      if (t.subjectId !== targetSubject.id) return t;
      const isWeak = weakSet.has(t.id);
      return {
        ...t,
        preparation:
          isWeak && scorePct < 60 && t.preparation === 'completed'
            ? 'needs_revision'
            : t.preparation,
        mockWeaknessBoost: Math.min(
          0.35,
          Math.round((t.mockWeaknessBoost + (isWeak ? boost : boost * 0.4)) * 100) / 100
        ),
      };
    });
  } else {
    const newDailyHours = roundHours(
      Math.max(1, Math.min(12, params.newDailyHours ?? originalState.settings.dailyStudyHours + 2))
    );
    const delta = roundHours(newDailyHours - originalState.settings.dailyStudyHours);
    scenarioTitle = `Adjust Daily Study Target to ${newDailyHours}h/day`;
    scenarioDescription = `Simulates ${delta >= 0 ? `increasing` : `reducing`} daily study availability by ${delta >= 0 ? '+' : ''}${delta}h/day (from ${originalState.settings.dailyStudyHours}h to ${newDailyHours}h).`;
    simState.settings = {
      ...simState.settings,
      dailyStudyHours: newDailyHours,
    };
  }

  // Generate simulated schedule
  const simulatedPlan = generateStudySchedule(
    simState.subjects,
    simState.topics,
    simState.mockTests,
    simState.settings,
    {
      startDateISO: referenceDateISO,
      horizonDays: simState.settings.planningHorizonDays,
      blockedDates,
    }
  );

  // Merge history + simulated scheduled sessions into simState so readiness & risk reflect reality
  const simHistory = simState.sessions.filter((s) => s.status !== 'scheduled');
  simState.sessions = [...simHistory, ...simulatedPlan.sessions];

  const simAnalytics = computeAcademicAnalytics(simState, referenceDateISO);
  const simPriorities = calculateTopicPriorities(
    simState.subjects,
    simState.topics,
    simState.mockTests,
    simState.settings.weights,
    referenceDateISO
  );

  // If missing study days, also account for lost capacity in readiness estimate transparently
  let simulatedReadiness = simAnalytics.estimatedReadiness;
  if (params.type === 'miss_days') {
    const lostHours = roundHours(
      Math.max(0, originalPlan.totalScheduledHours - simulatedPlan.totalScheduledHours)
    );
    const capacityPenalty = Math.min(12, Math.round(lostHours * 0.9));
    simulatedReadiness = Math.max(5, simulatedReadiness - capacityPenalty);
  }

  const readinessDelta = simulatedReadiness - originalAnalytics.estimatedReadiness;
  const remainingWorkloadHours = roundHours(
    simState.topics.reduce((sum, t) => sum + getTopicRemainingHours(t), 0)
  );

  // Compute priority shifts
  const subjectMap = new Map(simState.subjects.map((s) => [s.id, s]));
  const topicMap = new Map(simState.topics.map((t) => [t.id, t]));
  const priorityShifts: AdaptationChange[] = [];

  for (const sp of simPriorities) {
    const before = originalPriorityMap.get(sp.topicId) ?? 0;
    const delta = Math.round((sp.score - before) * 10) / 10;
    if (Math.abs(delta) >= 0.5) {
      const topic = topicMap.get(sp.topicId);
      const sub = subjectMap.get(sp.subjectId);
      priorityShifts.push({
        topicId: sp.topicId,
        topicName: topic?.name ?? 'Topic',
        subjectCode: sub?.code ?? 'SUB',
        beforePriority: before,
        afterPriority: sp.score,
        delta,
      });
    }
  }
  priorityShifts.sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta));

  // Build transparent recommendation
  if (params.type === 'miss_days') {
    const hoursLost = roundHours(
      Math.max(0, originalPlan.totalScheduledHours - simulatedPlan.totalScheduledHours)
    );
    const suggestedBoost = roundHours(
      Math.min(2.5, hoursLost / Math.max(1, simState.settings.planningHorizonDays - (params.missedDays ?? 2)))
    );
    recommendedAction = `Losing ${params.missedDays ?? 2} days reduces scheduled coverage by ${hoursLost}h and increases unallocated backlog to ${simulatedPlan.unallocatedHours}h. To recover safely, raise daily study time by +${Math.max(0.5, suggestedBoost)}h/day on returning days and focus exclusively on Critical/High priority topics.`;
  } else if (params.type === 'exam_closer' && targetSubject) {
    recommendedAction = `Moving ${targetSubject.code} earlier shifts ${priorityShifts.length} topic priorities upward. Immediately protect daily deep-study blocks for ${targetSubject.code} and defer lower-urgency subjects with >20 days remaining.`;
  } else if (params.type === 'low_mock' && targetSubject) {
    const recoveryCount = simulatedPlan.sessions.filter(
      (s) => s.subjectId === targetSubject.id && s.sessionType === 'Mock Recovery'
    ).length;
    recommendedAction = `A ${params.mockScorePercent ?? 42}% mock score lowers estimated readiness by ${Math.abs(
      readinessDelta
    )} pts. Applying this scenario adds ${recoveryCount} targeted Mock Recovery sessions for ${targetSubject.code} before the exam.`;
  } else {
    const extraHours = roundHours(
      simulatedPlan.totalScheduledHours - originalPlan.totalScheduledHours
    );
    recommendedAction =
      extraHours >= 0
        ? `Expanding your daily target adds +${extraHours}h of covered syllabus across the ${simState.settings.planningHorizonDays}-day horizon and reduces unallocated backlog from ${originalPlan.unallocatedHours}h to ${simulatedPlan.unallocatedHours}h.`
        : `Reducing daily hours removes ${Math.abs(extraHours)}h of scheduled study and raises unallocated backlog to ${simulatedPlan.unallocatedHours}h. Ensure urgent exams still fit inside your reduced budget.`;
  }

  return {
    params,
    scenarioTitle,
    scenarioDescription,
    originalPlan,
    simulatedPlan,
    originalReadiness: originalAnalytics.estimatedReadiness,
    simulatedReadiness,
    readinessDelta,
    originalRiskLevel: originalAnalytics.riskReport.overallRiskLevel,
    simulatedRiskLevel: simAnalytics.riskReport.overallRiskLevel,
    originalUnallocatedHours: originalPlan.unallocatedHours,
    simulatedUnallocatedHours: simulatedPlan.unallocatedHours,
    remainingWorkloadHours,
    priorityShifts: priorityShifts.slice(0, 8),
    recommendedAction,
    simulatedState: simState,
  };
}

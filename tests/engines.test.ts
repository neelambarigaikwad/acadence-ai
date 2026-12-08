import assert from 'node:assert/strict';
import { createSampleAcademicState } from '../src/data/sampleData';
import { calculateTopicPriorities } from '../src/engines/priorityEngine';
import { generateStudySchedule } from '../src/engines/schedulingEngine';
import { handleMissedSession, handleMockTestResult } from '../src/engines/adaptiveEngine';
import { analyzeAcademicRisk } from '../src/engines/riskEngine';
import { runWhatIfSimulation } from '../src/engines/simulationEngine';
import { diffDaysISO, timeToMinutes } from '../src/utils/dateUtils';

const REFERENCE_DATE = '2026-05-01';
let passed = 0;

function test(name: string, fn: () => void) {
  try {
    fn();
    passed++;
    console.log(`PASS  ${name}`);
  } catch (err) {
    console.error(`FAIL  ${name}`);
    console.error(err);
    process.exitCode = 1;
  }
}

test('1. Priority engine ranks urgent, high-weightage, unstarted topics above completed far-exam topics', () => {
  const state = createSampleAcademicState(REFERENCE_DATE);
  const priorities = calculateTopicPriorities(
    state.subjects,
    state.topics,
    state.mockTests,
    state.settings.weights,
    REFERENCE_DATE
  );

  const dpTopic = priorities.find((p) => p.topicId === 'top-dsa-4'); // exam in 6d, weight 10, not_started
  const completedMath = priorities.find((p) => p.topicId === 'top-math-1'); // exam in 27d, completed

  assert.ok(dpTopic && completedMath, 'Expected sample topics to exist');
  assert.ok(
    dpTopic.score > completedMath.score + 40,
    `Expected urgent unstarted topic (${dpTopic.score}) to strongly outrank completed far topic (${completedMath.score})`
  );
  assert.ok(dpTopic.explanation.length > 10, 'Priority must include human-readable explanation');
});

test('2. Study schedule strictly respects daily available study hours on every day', () => {
  const state = createSampleAcademicState(REFERENCE_DATE);
  const result = generateStudySchedule(
    state.subjects,
    state.topics,
    state.mockTests,
    state.settings,
    { startDateISO: REFERENCE_DATE, horizonDays: 14 }
  );

  const hoursPerDay = new Map<string, number>();
  for (const s of result.sessions) {
    hoursPerDay.set(s.date, (hoursPerDay.get(s.date) ?? 0) + s.durationHours);
  }

  for (const [date, totalHours] of hoursPerDay.entries()) {
    assert.ok(
      totalHours <= state.settings.dailyStudyHours + 0.001,
      `Date ${date} scheduled ${totalHours}h, exceeding daily cap ${state.settings.dailyStudyHours}h`
    );
  }
});

test('3. Completed topics without mock weakness are not unnecessarily scheduled', () => {
  const state = createSampleAcademicState(REFERENCE_DATE);
  const result = generateStudySchedule(
    state.subjects,
    state.topics,
    state.mockTests,
    state.settings,
    { startDateISO: REFERENCE_DATE, horizonDays: 14 }
  );

  const completedTopicIds = new Set(
    state.topics
      .filter((t) => t.preparation === 'completed' && t.mockWeaknessBoost < 0.12)
      .map((t) => t.id)
  );

  for (const s of result.sessions) {
    assert.ok(
      !completedTopicIds.has(s.topicId),
      `Completed topic ${s.topicId} should not be unnecessarily scheduled`
    );
  }
});

test('4. No two scheduled sessions overlap on the same day', () => {
  const state = createSampleAcademicState(REFERENCE_DATE);
  const result = generateStudySchedule(
    state.subjects,
    state.topics,
    state.mockTests,
    state.settings,
    { startDateISO: REFERENCE_DATE, horizonDays: 14 }
  );

  const byDate = new Map<string, typeof result.sessions>();
  for (const s of result.sessions) {
    const arr = byDate.get(s.date) ?? [];
    arr.push(s);
    byDate.set(s.date, arr);
  }

  for (const [date, daySessions] of byDate.entries()) {
    const sorted = [...daySessions].sort(
      (a, b) => timeToMinutes(a.startTime) - timeToMinutes(b.startTime)
    );
    for (let i = 1; i < sorted.length; i++) {
      const prevEnd = timeToMinutes(sorted[i - 1].endTime);
      const currStart = timeToMinutes(sorted[i].startTime);
      assert.ok(
        currStart >= prevEnd,
        `Overlap detected on ${date}: ${sorted[i - 1].endTime} > ${sorted[i].startTime}`
      );
    }
  }
});

test('5. Examination dates are strictly respected (no topic scheduled on or after its exam date)', () => {
  const state = createSampleAcademicState(REFERENCE_DATE);
  const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));
  const result = generateStudySchedule(
    state.subjects,
    state.topics,
    state.mockTests,
    state.settings,
    { startDateISO: REFERENCE_DATE, horizonDays: 14 }
  );

  for (const s of result.sessions) {
    const sub = subjectMap.get(s.subjectId);
    assert.ok(sub, 'Session must reference a valid subject');
    const daysBeforeExam = diffDaysISO(s.date, sub.examDate);
    assert.ok(
      daysBeforeExam > 0,
      `Session ${s.id} scheduled on ${s.date}, which is not strictly before ${sub.code} exam date ${sub.examDate}`
    );
  }
});

test('6. Missed-session adaptive rescheduling increments missedCount, boosts priority, and produces a catch-up plan', () => {
  const state = createSampleAcademicState(REFERENCE_DATE);
  const firstScheduled = state.sessions.find((s) => s.status === 'scheduled');
  assert.ok(firstScheduled, 'Expected an upcoming scheduled session');

  const beforeTopic = state.topics.find((t) => t.id === firstScheduled.topicId)!;
  const { nextState, report } = handleMissedSession(
    state,
    firstScheduled.id,
    'Missed due to lab overrun',
    REFERENCE_DATE
  );

  const afterTopic = nextState.topics.find((t) => t.id === firstScheduled.topicId)!;
  const markedSession = nextState.sessions.find((s) => s.id === firstScheduled.id);

  assert.equal(markedSession?.status, 'missed');
  assert.equal(afterTopic.missedCount, beforeTopic.missedCount + 1);
  assert.ok(report.details.length >= 3, 'Adaptation report must explain changes');
  assert.ok(
    nextState.sessions.some((s) => s.status === 'scheduled' && s.topicId === firstScheduled.topicId),
    'Missed topic should be rescheduled in upcoming plan'
  );
});

test('7. Low mock-test score elevates affected topic priorities and creates Mock Recovery sessions', () => {
  const state = createSampleAcademicState(REFERENCE_DATE);
  const targetSubjectId = 'sub-os';
  const targetTopicId = 'top-os-3';

  const beforeScore = calculateTopicPriorities(
    state.subjects,
    state.topics,
    state.mockTests,
    state.settings.weights,
    REFERENCE_DATE
  ).find((p) => p.topicId === targetTopicId)!.score;

  const { nextState, report } = handleMockTestResult(
    state,
    {
      subjectId: targetSubjectId,
      title: 'CS302 Mock Test',
      date: REFERENCE_DATE,
      score: 38,
      maxScore: 100,
      weakTopicIds: [targetTopicId],
    },
    REFERENCE_DATE
  );

  const afterScore = calculateTopicPriorities(
    nextState.subjects,
    nextState.topics,
    nextState.mockTests,
    nextState.settings.weights,
    REFERENCE_DATE
  ).find((p) => p.topicId === targetTopicId)!.score;

  assert.ok(
    afterScore > beforeScore,
    `Expected weak mock topic priority to increase (${beforeScore} -> ${afterScore})`
  );
  assert.ok(
    nextState.sessions.some(
      (s) => s.status === 'scheduled' && s.subjectId === targetSubjectId && s.sessionType === 'Mock Recovery'
    ),
    'Expected Mock Recovery sessions to be scheduled'
  );
  assert.ok(report.summary.includes('Mock Recovery'));
});

test('8. Academic Risk Engine dynamically updates risk level when syllabus progress improves', () => {
  const state = createSampleAcademicState(REFERENCE_DATE);
  const initialRisk = analyzeAcademicRisk(
    state.subjects,
    state.topics,
    state.sessions,
    state.mockTests,
    state.settings,
    REFERENCE_DATE
  );

  const initialDsa = initialRisk.subjectSummaries.find((s) => s.subjectId === 'sub-dsa')!;
  assert.ok(
    initialDsa.riskLevel === 'Critical' || initialDsa.riskLevel === 'High',
    `Expected CS301 sample subject to start at High/Critical risk, got ${initialDsa.riskLevel}`
  );

  // Mark all CS301 topics completed and remove low mock
  const improvedTopics = state.topics.map((t) =>
    t.subjectId === 'sub-dsa'
      ? { ...t, preparation: 'completed' as const, completedHours: t.estimatedHours, mockWeaknessBoost: 0 }
      : t
  );
  const improvedMocks = state.mockTests.map((m) =>
    m.subjectId === 'sub-dsa' ? { ...m, score: 88, percentage: 88 } : m
  );

  const improvedRisk = analyzeAcademicRisk(
    state.subjects,
    improvedTopics,
    state.sessions,
    improvedMocks,
    state.settings,
    REFERENCE_DATE
  );
  const improvedDsa = improvedRisk.subjectSummaries.find((s) => s.subjectId === 'sub-dsa')!;

  assert.ok(
    improvedDsa.riskScore < initialDsa.riskScore,
    `Expected CS301 risk score to drop (${initialDsa.riskScore} -> ${improvedDsa.riskScore})`
  );
});

test('9. What-If Simulation is strictly side-effect-free and never mutates original live state', () => {
  const state = createSampleAcademicState(REFERENCE_DATE);
  const snapshotBefore = JSON.stringify(state);

  const sim = runWhatIfSimulation(
    state,
    { type: 'miss_days', missedDays: 2 },
    REFERENCE_DATE
  );

  const snapshotAfter = JSON.stringify(state);
  assert.equal(snapshotBefore, snapshotAfter, 'Original state must remain untouched by simulation');
  assert.ok(
    sim.simulatedPlan.totalScheduledHours < sim.originalPlan.totalScheduledHours,
    'Missing 2 days should reduce scheduled hours within the same horizon'
  );
  assert.ok(
    sim.simulatedReadiness <= sim.originalReadiness,
    'Missing 2 study days should not improve estimated readiness'
  );
});

console.log(`\nAll ${passed} Acadence AI decision-engine tests completed.`);

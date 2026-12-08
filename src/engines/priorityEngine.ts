import {
  MockTest,
  PreparationLevel,
  PriorityBreakdown,
  PriorityTier,
  PriorityWeights,
  Subject,
  Topic,
} from '../types/academic';
import { diffDaysISO, getTodayISO, roundHours } from '../utils/dateUtils';

export const DEFAULT_PRIORITY_WEIGHTS: PriorityWeights = {
  urgency: 0.3,
  weightage: 0.25,
  weakness: 0.25,
  difficulty: 0.2,
};

const PREPARATION_WEAKNESS_BASE: Record<PreparationLevel, number> = {
  not_started: 1.0,
  learning: 0.68,
  needs_revision: 0.55,
  completed: 0.08,
};

function clamp01(val: number): number {
  return Math.max(0, Math.min(1, val));
}

/**
 * Normalizes exam urgency based on days remaining before examination and subject importance.
 * Closer exams decay exponentially toward 1.0; exams > 45 days away stay low.
 */
export function normalizeUrgency(daysToExam: number, subjectImportance: number): number {
  let baseUrgency: number;
  if (daysToExam <= 0) {
    baseUrgency = 1.0;
  } else if (daysToExam <= 2) {
    baseUrgency = 0.98;
  } else if (daysToExam <= 5) {
    baseUrgency = 0.92 - (daysToExam - 2) * 0.025;
  } else if (daysToExam <= 14) {
    baseUrgency = 0.84 - ((daysToExam - 5) / 9) * 0.26;
  } else if (daysToExam <= 30) {
    baseUrgency = 0.58 - ((daysToExam - 14) / 16) * 0.28;
  } else {
    baseUrgency = Math.max(0.1, 0.3 - ((daysToExam - 30) / 45) * 0.2);
  }

  // Subject importance (1..5) applies a modest +/- 8% urgency tilt
  const importanceShift = ((Math.max(1, Math.min(5, subjectImportance)) - 3) / 2) * 0.08;
  return clamp01(baseUrgency + importanceShift);
}

/**
 * Normalizes topic exam weightage (1..10) blended with subject importance (1..5).
 */
export function normalizeWeightage(weightage: number, subjectImportance: number): number {
  const topicW = clamp01(weightage / 10);
  const subjectW = clamp01(subjectImportance / 5);
  return clamp01(topicW * 0.82 + subjectW * 0.18);
}

/**
 * Normalizes preparation weakness incorporating:
 * - Current preparation state
 * - Previously missed sessions on this topic
 * - Topic-level mock-test weakness boost
 * - Recent low mock-test scores on the parent subject
 */
export function normalizeWeakness(
  topic: Topic,
  subjectMockTests: MockTest[]
): number {
  const base = PREPARATION_WEAKNESS_BASE[topic.preparation] ?? 0.7;

  // Missed session boost (capped at +0.25)
  const missedBoost = Math.min(0.25, Math.max(0, topic.missedCount) * 0.12);

  // Recent subject mock penalty if latest mock test was below 70%
  let subjectMockBoost = 0;
  if (subjectMockTests.length > 0) {
    const sorted = [...subjectMockTests].sort((a, b) => b.date.localeCompare(a.date));
    const latest = sorted[0];
    if (latest.percentage < 70) {
      const deficit = (70 - latest.percentage) / 70; // 0..1
      const isExplicitWeakTopic = latest.weakTopicIds.includes(topic.id);
      subjectMockBoost = isExplicitWeakTopic ? deficit * 0.35 : deficit * 0.14;
    }
  }

  // Completed topics without mock weakness remain low priority
  if (topic.preparation === 'completed' && topic.mockWeaknessBoost === 0 && subjectMockBoost < 0.18) {
    return clamp01(base + missedBoost * 0.25);
  }

  return clamp01(base + missedBoost + topic.mockWeaknessBoost + subjectMockBoost);
}

/**
 * Normalizes topic difficulty (1..5) into [0.2, 1.0].
 */
export function normalizeDifficulty(difficulty: number): number {
  return clamp01(Math.max(1, Math.min(5, difficulty)) / 5);
}

export function getPriorityTier(score: number): PriorityTier {
  if (score >= 76) return 'Critical';
  if (score >= 58) return 'High';
  if (score >= 38) return 'Medium';
  return 'Low';
}

export function getTopicRemainingHours(topic: Topic): number {
  if (topic.preparation === 'completed') {
    // Only needs short revision if explicitly flagged by weak mock test
    return topic.mockWeaknessBoost >= 0.12 ? 1.0 : 0;
  }
  if (topic.preparation === 'needs_revision') {
    const revisionBase = Math.max(1.0, roundHours(topic.estimatedHours * 0.4));
    const rawDiff = roundHours(topic.estimatedHours - topic.completedHours);
    return Math.max(1.0, Math.min(revisionBase, rawDiff > 0 ? rawDiff : revisionBase));
  }
  const diff = roundHours(topic.estimatedHours - topic.completedHours);
  return Math.max(0.5, diff);
}

function normalizeWeightConfig(weights?: PriorityWeights): PriorityWeights {
  const w = weights ?? DEFAULT_PRIORITY_WEIGHTS;
  const sum = w.urgency + w.weightage + w.weakness + w.difficulty;
  if (sum <= 0) return DEFAULT_PRIORITY_WEIGHTS;
  return {
    urgency: w.urgency / sum,
    weightage: w.weightage / sum,
    weakness: w.weakness / sum,
    difficulty: w.difficulty / sum,
  };
}

function buildPriorityExplanation(
  topic: Topic,
  subject: Subject,
  daysToExam: number,
  normalized: { urgency: number; weightage: number; weakness: number; difficulty: number },
  latestLowMock?: MockTest
): string {
  const factors: string[] = [];

  if (daysToExam <= 0) {
    factors.push(`${subject.code} exam is today or passed`);
  } else if (daysToExam <= 7) {
    factors.push(`${subject.code} exam in ${daysToExam}d (urgent window)`);
  } else if (daysToExam <= 14) {
    factors.push(`exam in ${daysToExam} days`);
  } else {
    factors.push(`exam in ${daysToExam} days`);
  }

  if (topic.preparation === 'not_started') {
    factors.push('not started yet');
  } else if (topic.preparation === 'learning') {
    factors.push('currently in progress');
  } else if (topic.preparation === 'needs_revision') {
    factors.push('marked for revision');
  } else {
    factors.push('completed');
  }

  if (topic.weightage >= 8) {
    factors.push(`high exam weightage (${topic.weightage}/10)`);
  } else if (topic.weightage >= 6) {
    factors.push(`moderate weightage (${topic.weightage}/10)`);
  }

  if (topic.difficulty >= 4) {
    factors.push(`high difficulty (${topic.difficulty}/5)`);
  }

  if (topic.missedCount > 0) {
    factors.push(
      `${topic.missedCount} missed session${topic.missedCount > 1 ? 's' : ''} boosted priority`
    );
  }

  if (topic.mockWeaknessBoost > 0 || (latestLowMock && latestLowMock.percentage < 65)) {
    const scoreText = latestLowMock ? `${latestLowMock.percentage}% mock` : 'low mock score';
    factors.push(`weakness boost from ${scoreText}`);
  }

  if (normalized.urgency >= 0.85 && topic.preparation !== 'completed') {
    return `High urgency: ${factors.join(' · ')}.`;
  }
  return `${factors.join(' · ')}.`;
}

/**
 * Calculates deterministic, explainable priority scores for all topics.
 */
export function calculateTopicPriorities(
  subjects: Subject[],
  topics: Topic[],
  mockTests: MockTest[],
  weights: PriorityWeights = DEFAULT_PRIORITY_WEIGHTS,
  referenceDateISO: string = getTodayISO()
): PriorityBreakdown[] {
  const subjectMap = new Map<string, Subject>(subjects.map((s) => [s.id, s]));
  const w = normalizeWeightConfig(weights);

  const results: PriorityBreakdown[] = [];

  for (const topic of topics) {
    const subject = subjectMap.get(topic.subjectId);
    if (!subject) continue;

    const daysToExam = diffDaysISO(referenceDateISO, subject.examDate);
    const subjectMocks = mockTests.filter((m) => m.subjectId === subject.id);
    const sortedMocks = [...subjectMocks].sort((a, b) => b.date.localeCompare(a.date));
    const latestLowMock =
      sortedMocks.length > 0 && sortedMocks[0].percentage < 70 ? sortedMocks[0] : undefined;

    const urgency = normalizeUrgency(daysToExam, subject.importance);
    const weightage = normalizeWeightage(topic.weightage, subject.importance);
    const weakness = normalizeWeakness(topic, subjectMocks);
    const difficulty = normalizeDifficulty(topic.difficulty);

    const weightedUrgency = urgency * w.urgency * 100;
    const weightedWeightage = weightage * w.weightage * 100;
    const weightedWeakness = weakness * w.weakness * 100;
    const weightedDifficulty = difficulty * w.difficulty * 100;

    let rawScore =
      weightedUrgency + weightedWeightage + weightedWeakness + weightedDifficulty;

    // Completed topics without mock weakness are damped so unfinished topics always outrank them
    if (topic.preparation === 'completed' && topic.mockWeaknessBoost < 0.12) {
      rawScore = rawScore * 0.3;
    }

    const score = Math.round(Math.max(0, Math.min(100, rawScore)) * 10) / 10;
    const remainingHours = getTopicRemainingHours(topic);

    results.push({
      topicId: topic.id,
      subjectId: topic.subjectId,
      score,
      tier: getPriorityTier(score),
      daysToExam,
      remainingHours,
      normalized: {
        urgency: Math.round(urgency * 100) / 100,
        weightage: Math.round(weightage * 100) / 100,
        weakness: Math.round(weakness * 100) / 100,
        difficulty: Math.round(difficulty * 100) / 100,
      },
      weighted: {
        urgency: Math.round(weightedUrgency * 10) / 10,
        weightage: Math.round(weightedWeightage * 10) / 10,
        weakness: Math.round(weightedWeakness * 10) / 10,
        difficulty: Math.round(weightedDifficulty * 10) / 10,
      },
      explanation: buildPriorityExplanation(
        topic,
        subject,
        daysToExam,
        { urgency, weightage, weakness, difficulty },
        latestLowMock
      ),
    });
  }

  return results.sort((a, b) => b.score - a.score);
}

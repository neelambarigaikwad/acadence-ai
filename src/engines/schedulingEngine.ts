import {
  MockTest,
  PriorityBreakdown,
  ScheduleResult,
  SessionType,
  StudySession,
  Subject,
  Topic,
  UserSettings,
} from '../types/academic';
import {
  addDaysISO,
  diffDaysISO,
  getTodayISO,
  minutesToTime,
  roundHours,
  timeToMinutes,
} from '../utils/dateUtils';
import { calculateTopicPriorities } from './priorityEngine';

export interface ScheduleOptions {
  startDateISO?: string;
  horizonDays?: number;
  blockedDates?: string[]; // dates where 0 hours are available (e.g., simulated missed days)
  todayAlreadyLoggedHours?: number; // completed or missed hours already consumed today
}

const BREAK_MINUTES_BETWEEN_SESSIONS = 15;
const MAX_BLOCK_HOURS = 1.5;
const MIN_BLOCK_HOURS = 0.5;
const MAX_SAME_TOPIC_HOURS_PER_DAY = 2.0;

/**
 * Generates a constraint-aware, non-overlapping personalized study plan.
 *
 * Guarantees:
 * 1. Never exceeds daily available study hours on any day.
 * 2. Never schedules a topic on or after its subject's examination date.
 * 3. Never schedules completed topics unless explicitly flagged for mock recovery.
 * 4. Produces strictly non-overlapping time slots with 15-minute recovery breaks.
 * 5. Distributes sessions across subjects and prevents excessive single-topic repetition.
 */
export function generateStudySchedule(
  subjects: Subject[],
  topics: Topic[],
  mockTests: MockTest[],
  settings: UserSettings,
  options: ScheduleOptions = {}
): ScheduleResult {
  const startDateISO = options.startDateISO ?? getTodayISO();
  const horizonDays = Math.max(1, options.horizonDays ?? settings.planningHorizonDays ?? 7);
  const blockedSet = new Set(options.blockedDates ?? []);
  const dailyBudget = Math.max(0.5, settings.dailyStudyHours);
  const baseStartMinutes = timeToMinutes(settings.preferredStartTime || '17:00');

  const subjectMap = new Map<string, Subject>(subjects.map((s) => [s.id, s]));
  const topicMap = new Map<string, Topic>(topics.map((t) => [t.id, t]));

  // Initial priority calculation for remaining work tracking
  const initialPriorities = calculateTopicPriorities(
    subjects,
    topics,
    mockTests,
    settings.weights,
    startDateISO
  );

  // Remaining hours to schedule per eligible topic
  const remainingMap = new Map<string, number>();
  const topicHoursScheduled: Record<string, number> = {};

  for (const p of initialPriorities) {
    const topic = topicMap.get(p.topicId);
    const subject = subjectMap.get(p.subjectId);
    if (!topic || !subject) continue;

    // Skip topics whose exam date has already arrived or passed
    if (diffDaysISO(startDateISO, subject.examDate) <= 0) continue;

    // Skip completed topics unless explicitly flagged by weak mock test
    if (topic.preparation === 'completed' && topic.mockWeaknessBoost < 0.12) continue;

    if (p.remainingHours >= MIN_BLOCK_HOURS) {
      remainingMap.set(topic.id, p.remainingHours);
    }
  }

  const sessions: StudySession[] = [];
  let totalScheduledHours = 0;

  // Track which topic was scheduled yesterday so we avoid monotonous repetition
  let previousDayLastTopicId: string | null = null;
  let sessionCounter = 1;

  for (let dayOffset = 0; dayOffset < horizonDays; dayOffset++) {
    const currentDate = addDaysISO(startDateISO, dayOffset);
    if (blockedSet.has(currentDate)) continue;

    const alreadyUsedToday =
      dayOffset === 0 ? Math.max(0, options.todayAlreadyLoggedHours ?? 0) : 0;
    let remainingDayBudget = roundHours(Math.max(0, dailyBudget - alreadyUsedToday));

    if (remainingDayBudget < MIN_BLOCK_HOURS) continue;

    // Recompute priorities relative to currentDate so urgency scales naturally each day
    const dayPriorities = calculateTopicPriorities(
      subjects,
      topics,
      mockTests,
      settings.weights,
      currentDate
    );
    const priorityByTopic = new Map<string, PriorityBreakdown>(
      dayPriorities.map((p) => [p.topicId, p])
    );

    const topicHoursToday = new Map<string, number>();
    const subjectHoursToday = new Map<string, number>();
    let cursorMinutes = baseStartMinutes;
    let lastTopicToday: string | null = null;

    // Guard against infinite loops
    let slotGuard = 0;
    while (remainingDayBudget >= MIN_BLOCK_HOURS && slotGuard < 12) {
      slotGuard++;

      // Gather eligible candidates for this date & slot
      const candidates: Array<{
        topic: Topic;
        subject: Subject;
        priority: PriorityBreakdown;
        effectiveRankScore: number;
        remainingForTopic: number;
      }> = [];

      for (const [topicId, remHrs] of remainingMap.entries()) {
        if (remHrs < MIN_BLOCK_HOURS) continue;
        const topic = topicMap.get(topicId);
        const priority = priorityByTopic.get(topicId);
        if (!topic || !priority) continue;
        const subject = subjectMap.get(topic.subjectId);
        if (!subject) continue;

        // Strict Exam Date Constraint: NEVER schedule on or after examDate
        const daysLeft = diffDaysISO(currentDate, subject.examDate);
        if (daysLeft <= 0) continue;

        const usedForTopicToday = topicHoursToday.get(topicId) ?? 0;
        if (usedForTopicToday >= MAX_SAME_TOPIC_HOURS_PER_DAY) continue;

        // Distribution & anti-repetition adjustments (unless exam is <= 2 days away)
        let effectiveScore = priority.score;
        const usedForSubjectToday = subjectHoursToday.get(subject.id) ?? 0;

        if (daysLeft > 2) {
          // Encourage spreading study across subjects in the same day
          if (usedForSubjectToday >= 1.5) effectiveScore -= 14;
          if (usedForSubjectToday >= 3.0) effectiveScore -= 24;
          // Avoid back-to-back identical topic in consecutive slots
          if (lastTopicToday === topicId) effectiveScore -= 18;
          // Slight freshness nudge if it was the last topic yesterday
          if (previousDayLastTopicId === topicId && usedForTopicToday === 0) {
            effectiveScore -= 5;
          }
        } else {
          // Emergency exam crunch: still avoid repeating exact back-to-back slot if alternatives exist
          if (lastTopicToday === topicId) effectiveScore -= 8;
        }

        candidates.push({
          topic,
          subject,
          priority,
          effectiveRankScore: effectiveScore,
          remainingForTopic: remHrs,
        });
      }

      if (candidates.length === 0) break;

      candidates.sort((a, b) => b.effectiveRankScore - a.effectiveRankScore);
      const chosen = candidates[0];

      const usedForTopicToday = topicHoursToday.get(chosen.topic.id) ?? 0;
      const allowedForTopicToday = roundHours(MAX_SAME_TOPIC_HOURS_PER_DAY - usedForTopicToday);

      // Determine block size (prefer 1.0h or 1.5h blocks, snap to 0.5h increments)
      let rawDuration = Math.min(
        MAX_BLOCK_HOURS,
        remainingDayBudget,
        chosen.remainingForTopic,
        allowedForTopicToday
      );
      // Round down to nearest 0.5h (minimum 0.5h)
      let blockHours = Math.max(MIN_BLOCK_HOURS, Math.floor(rawDuration * 2) / 2);

      // Ensure we never exceed remainingDayBudget
      if (blockHours > remainingDayBudget) {
        blockHours = roundHours(remainingDayBudget);
      }
      if (blockHours < MIN_BLOCK_HOURS) break;

      const durationMinutes = Math.round(blockHours * 60);
      const startTime = minutesToTime(cursorMinutes);
      const endTime = minutesToTime(cursorMinutes + durationMinutes);

      // Ensure slot does not cross midnight in a way that confuses ordering
      if (cursorMinutes + durationMinutes > 23 * 60 + 45) {
        break;
      }

      const sessionType = determineSessionType(chosen.topic);
      const reason = buildSessionReason(chosen.topic, chosen.subject, chosen.priority, sessionType);

      sessions.push({
        id: `plan-${currentDate}-${sessionCounter++}`,
        date: currentDate,
        startTime,
        endTime,
        durationHours: blockHours,
        subjectId: chosen.subject.id,
        topicId: chosen.topic.id,
        sessionType,
        status: 'scheduled',
        priorityScore: chosen.priority.score,
        reason,
      });

      // Update trackers
      totalScheduledHours = roundHours(totalScheduledHours + blockHours);
      remainingDayBudget = roundHours(remainingDayBudget - blockHours);
      cursorMinutes += durationMinutes + BREAK_MINUTES_BETWEEN_SESSIONS;
      lastTopicToday = chosen.topic.id;

      topicHoursToday.set(chosen.topic.id, roundHours(usedForTopicToday + blockHours));
      subjectHoursToday.set(
        chosen.subject.id,
        roundHours((subjectHoursToday.get(chosen.subject.id) ?? 0) + blockHours)
      );
      topicHoursScheduled[chosen.topic.id] = roundHours(
        (topicHoursScheduled[chosen.topic.id] ?? 0) + blockHours
      );

      const newRemaining = roundHours(chosen.remainingForTopic - blockHours);
      if (newRemaining < MIN_BLOCK_HOURS) {
        remainingMap.delete(chosen.topic.id);
      } else {
        remainingMap.set(chosen.topic.id, newRemaining);
      }
    }

    if (lastTopicToday) {
      previousDayLastTopicId = lastTopicToday;
    }
  }

  let unallocatedHours = 0;
  for (const rem of remainingMap.values()) {
    unallocatedHours = roundHours(unallocatedHours + rem);
  }

  return {
    sessions,
    unallocatedHours,
    totalScheduledHours,
    daysPlanned: horizonDays,
    topicHoursScheduled,
  };
}

function determineSessionType(topic: Topic): SessionType {
  if (topic.mockWeaknessBoost >= 0.12) return 'Mock Recovery';
  if (topic.missedCount > 0) return 'Catch-up Recovery';
  if (topic.preparation === 'needs_revision') return 'Targeted Revision';
  return 'Deep Study';
}

function buildSessionReason(
  topic: Topic,
  subject: Subject,
  priority: PriorityBreakdown,
  sessionType: SessionType
): string {
  const daysText =
    priority.daysToExam === 1 ? '1 day' : `${Math.max(1, priority.daysToExam)} days`;
  if (sessionType === 'Mock Recovery') {
    return `Priority ${priority.score}/100 · Mock recovery for ${subject.code} (exam in ${daysText}, weight ${topic.weightage}/10).`;
  }
  if (sessionType === 'Catch-up Recovery') {
    return `Priority ${priority.score}/100 · Rescheduled after ${topic.missedCount} missed session${topic.missedCount > 1 ? 's' : ''} (${daysText} to ${subject.code} exam).`;
  }
  if (sessionType === 'Targeted Revision') {
    return `Priority ${priority.score}/100 · Targeted revision ahead of ${subject.code} exam in ${daysText} (difficulty ${topic.difficulty}/5).`;
  }
  return `Priority ${priority.score}/100 · ${topic.preparation === 'not_started' ? 'Unstarted' : 'In-progress'} high-impact topic (${topic.weightage}/10 weight, ${daysText} to exam).`;
}

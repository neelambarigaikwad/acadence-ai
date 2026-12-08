export type PreparationLevel =
  | 'not_started'
  | 'learning'
  | 'needs_revision'
  | 'completed';

export type RiskLevel = 'Low' | 'Moderate' | 'High' | 'Critical';

export type PriorityTier = 'Critical' | 'High' | 'Medium' | 'Low';

export type SessionStatus = 'scheduled' | 'completed' | 'missed';

export type SessionType =
  | 'Deep Study'
  | 'Targeted Revision'
  | 'Catch-up Recovery'
  | 'Mock Recovery';

export interface Subject {
  id: string;
  code: string;
  name: string;
  examDate: string; // YYYY-MM-DD
  importance: number; // 1 to 5
  credits: number;
  color: string; // Hex accent for charts & subtle indicators
  targetScore: number; // e.g. 80
}

export interface Topic {
  id: string;
  subjectId: string;
  unitName: string;
  name: string;
  weightage: number; // 1 to 10 (exam weightage / marks importance)
  difficulty: number; // 1 to 5 (1 = Easy, 5 = Very Hard)
  estimatedHours: number; // total estimated study hours
  completedHours: number; // hours logged so far
  preparation: PreparationLevel;
  missedCount: number; // number of missed sessions for this topic
  mockWeaknessBoost: number; // 0 to 0.35 boost added after poor mock test
  lastStudiedAt: string | null; // YYYY-MM-DD
}

export interface StudySession {
  id: string;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM (24h)
  endTime: string; // HH:MM (24h)
  durationHours: number;
  actualHours?: number;
  subjectId: string;
  topicId: string;
  sessionType: SessionType;
  status: SessionStatus;
  priorityScore: number;
  reason: string;
  notes?: string;
  completedAt?: string;
}

export interface MockTest {
  id: string;
  subjectId: string;
  title: string;
  date: string; // YYYY-MM-DD
  score: number;
  maxScore: number;
  percentage: number;
  weakTopicIds: string[];
  notes?: string;
}

export interface PriorityWeights {
  urgency: number; // default 0.30
  weightage: number; // default 0.25
  weakness: number; // default 0.25
  difficulty: number; // default 0.20
}

export interface UserSettings {
  studentName: string;
  program: string;
  semester: string;
  dailyStudyHours: number; // e.g., 4.5
  preferredStartTime: string; // HH:MM e.g. "17:00"
  planningHorizonDays: number; // 7 or 14
  weights: PriorityWeights;
}

export interface PriorityBreakdown {
  topicId: string;
  subjectId: string;
  score: number; // 0-100
  tier: PriorityTier;
  daysToExam: number;
  remainingHours: number;
  normalized: {
    urgency: number;
    weightage: number;
    weakness: number;
    difficulty: number;
  };
  weighted: {
    urgency: number;
    weightage: number;
    weakness: number;
    difficulty: number;
  };
  explanation: string;
}

export interface AdaptationChange {
  topicId: string;
  topicName: string;
  subjectCode: string;
  beforePriority: number;
  afterPriority: number;
  delta: number;
}

export interface AdaptationReport {
  id: string;
  timestamp: string;
  triggerType: 'missed_session' | 'low_mock_test' | 'manual_replan' | 'simulation_applied';
  headline: string;
  summary: string;
  details: string[];
  priorityChanges: AdaptationChange[];
  readinessBefore: number;
  readinessAfter: number;
  catchUpSlot?: string;
}

export interface ScheduleResult {
  sessions: StudySession[];
  unallocatedHours: number;
  totalScheduledHours: number;
  daysPlanned: number;
  topicHoursScheduled: Record<string, number>;
}

export interface RiskAlert {
  id: string;
  level: RiskLevel;
  category:
    | 'exam_proximity'
    | 'time_deficit'
    | 'unfinished_high_weight'
    | 'missed_sessions'
    | 'low_mock_score'
    | 'neglected_subject';
  title: string;
  problem: string;
  evidence: string;
  affectedSubjectIds: string[];
  affectedSubjectNames: string[];
  affectedTopics: string[];
  recommendedAction: string;
}

export interface SubjectRiskSummary {
  subjectId: string;
  subjectCode: string;
  subjectName: string;
  daysToExam: number;
  completionPercent: number;
  remainingHours: number;
  availableShareHours: number;
  mockAverage: number | null;
  missedSessions: number;
  riskScore: number; // 0-100 estimate
  riskLevel: RiskLevel;
  readinessEstimate: number; // 0-100 estimate
}

export interface RiskReport {
  overallRiskLevel: RiskLevel;
  overallRiskScore: number;
  alerts: RiskAlert[];
  subjectSummaries: SubjectRiskSummary[];
  distribution: Record<RiskLevel, number>;
  disclaimer: string;
}

export type SimulationScenarioType =
  | 'miss_days'
  | 'exam_closer'
  | 'low_mock'
  | 'change_daily_hours';

export interface SimulationParams {
  type: SimulationScenarioType;
  missedDays?: number;
  subjectId?: string;
  daysCloser?: number;
  mockScorePercent?: number;
  newDailyHours?: number;
}

export interface SimulationComparison {
  params: SimulationParams;
  scenarioTitle: string;
  scenarioDescription: string;
  originalPlan: ScheduleResult;
  simulatedPlan: ScheduleResult;
  originalReadiness: number;
  simulatedReadiness: number;
  readinessDelta: number;
  originalRiskLevel: RiskLevel;
  simulatedRiskLevel: RiskLevel;
  originalUnallocatedHours: number;
  simulatedUnallocatedHours: number;
  remainingWorkloadHours: number;
  priorityShifts: AdaptationChange[];
  recommendedAction: string;
  simulatedState: AcademicState;
}

export interface AcademicState {
  settings: UserSettings;
  subjects: Subject[];
  topics: Topic[];
  sessions: StudySession[]; // includes historical (completed/missed) + upcoming (scheduled)
  mockTests: MockTest[];
  adaptationHistory: AdaptationReport[];
  lastPlanGeneratedAt: string | null;
}

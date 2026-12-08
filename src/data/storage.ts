import { AcademicState } from '../types/academic';
import { createSampleAcademicState } from '../data/sampleData';

const STORAGE_KEY = 'unipilot_ai_state_v1';

export function loadAcademicState(): AcademicState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const initial = createSampleAcademicState();
      saveAcademicState(initial);
      return initial;
    }
    const parsed = JSON.parse(raw) as Partial<AcademicState>;
    if (
      !parsed ||
      !parsed.settings ||
      !Array.isArray(parsed.subjects) ||
      !Array.isArray(parsed.topics) ||
      !Array.isArray(parsed.sessions) ||
      !Array.isArray(parsed.mockTests)
    ) {
      const fallback = createSampleAcademicState();
      saveAcademicState(fallback);
      return fallback;
    }
    return {
      settings: parsed.settings,
      subjects: parsed.subjects,
      topics: parsed.topics,
      sessions: parsed.sessions,
      mockTests: parsed.mockTests,
      adaptationHistory: Array.isArray(parsed.adaptationHistory) ? parsed.adaptationHistory : [],
      lastPlanGeneratedAt: parsed.lastPlanGeneratedAt ?? null,
    };
  } catch {
    return createSampleAcademicState();
  }
}

export function saveAcademicState(state: AcademicState): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetToSampleState(): AcademicState {
  const fresh = createSampleAcademicState();
  saveAcademicState(fresh);
  return fresh;
}

export function createEmptyAcademicState(studentName: string = 'Student'): AcademicState {
  const sample = createSampleAcademicState();
  const empty: AcademicState = {
    settings: {
      ...sample.settings,
      studentName,
    },
    subjects: [],
    topics: [],
    sessions: [],
    mockTests: [],
    adaptationHistory: [],
    lastPlanGeneratedAt: null,
  };
  saveAcademicState(empty);
  return empty;
}

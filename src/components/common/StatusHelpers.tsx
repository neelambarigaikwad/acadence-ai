import { PreparationLevel, PriorityTier, RiskLevel } from '../../types/academic';

export const PREPARATION_LABELS: Record<PreparationLevel, string> = {
  not_started: 'Not Started',
  learning: 'Learning',
  needs_revision: 'Needs Revision',
  completed: 'Completed',
};

export function getRiskTextColor(level: RiskLevel): string {
  switch (level) {
    case 'Critical':
      return 'text-red-600';
    case 'High':
      return 'text-orange-600';
    case 'Moderate':
      return 'text-amber-600';
    case 'Low':
      return 'text-emerald-600';
  }
}

export function getRiskBarColor(level: RiskLevel): string {
  switch (level) {
    case 'Critical':
      return 'bg-red-600';
    case 'High':
      return 'bg-orange-500';
    case 'Moderate':
      return 'bg-amber-500';
    case 'Low':
      return 'bg-emerald-600';
  }
}

export function getPriorityTextColor(tier: PriorityTier): string {
  switch (tier) {
    case 'Critical':
      return 'text-red-600';
    case 'High':
      return 'text-blue-700';
    case 'Medium':
      return 'text-amber-600';
    case 'Low':
      return 'text-slate-500';
  }
}

export function getPrepTextColor(level: PreparationLevel): string {
  switch (level) {
    case 'completed':
      return 'text-emerald-700';
    case 'needs_revision':
      return 'text-amber-700';
    case 'learning':
      return 'text-blue-700';
    case 'not_started':
      return 'text-slate-600';
  }
}

export function getDifficultyLabel(difficulty: number): string {
  if (difficulty >= 5) return 'Very Hard (5/5)';
  if (difficulty === 4) return 'Hard (4/5)';
  if (difficulty === 3) return 'Moderate (3/5)';
  if (difficulty === 2) return 'Fair (2/5)';
  return 'Easy (1/5)';
}

export function getReadinessTone(score: number): { label: string; colorClass: string; barClass: string } {
  if (score >= 78) {
    return { label: 'Strong Readiness', colorClass: 'text-emerald-700', barClass: 'bg-emerald-600' };
  }
  if (score >= 60) {
    return { label: 'Developing Readiness', colorClass: 'text-blue-700', barClass: 'bg-blue-600' };
  }
  if (score >= 42) {
    return { label: 'At-Risk Readiness', colorClass: 'text-amber-700', barClass: 'bg-amber-500' };
  }
  return { label: 'Critical Readiness', colorClass: 'text-red-600', barClass: 'bg-red-600' };
}

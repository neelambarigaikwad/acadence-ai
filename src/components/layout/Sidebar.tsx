import React from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarClock,
  FlaskConical,
  LayoutDashboard,
  ListChecks,
  Settings,
  X,
} from 'lucide-react';
import { RiskLevel, UserSettings } from '../../types/academic';

export type NavSection =
  | 'overview'
  | 'subjects'
  | 'syllabus'
  | 'planner'
  | 'risk'
  | 'analytics'
  | 'simulator'
  | 'settings';

export const NAV_ITEMS: Array<{
  id: NavSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'subjects', label: 'My Subjects', icon: BookOpen },
  { id: 'syllabus', label: 'Syllabus Tracker', icon: ListChecks },
  { id: 'planner', label: 'Smart Study Planner', icon: CalendarClock },
  { id: 'risk', label: 'Academic Risk', icon: AlertTriangle },
  { id: 'analytics', label: 'Performance Analytics', icon: BarChart3 },
  { id: 'simulator', label: 'What-If Simulator', icon: FlaskConical },
  { id: 'settings', label: 'Settings', icon: Settings },
];

interface SidebarProps {
  activeSection: NavSection;
  onSelectSection: (section: NavSection) => void;
  settings: UserSettings;
  riskAlertCount: number;
  overallRiskLevel: RiskLevel;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export function Sidebar({
  activeSection,
  onSelectSection,
  settings,
  riskAlertCount,
  overallRiskLevel,
  mobileOpen,
  onCloseMobile,
}: SidebarProps) {
  const navContent = (
    <div className="flex h-full flex-col bg-[#0B1324] text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-4">
        <div className="flex items-center gap-3 min-w-0">
          <img
            src="/assets/logo.svg"
            alt="Acadence AI"
            className="h-8 w-8 shrink-0 rounded-lg"
            referrerPolicy="no-referrer"
          />
          <div className="min-w-0">
            <div className="font-display text-base font-bold tracking-tight text-white whitespace-nowrap">
              Acadence AI
            </div>
            <div className="truncate text-[11px] text-slate-400">
              Academic Decision Intelligence
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Close navigation menu"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Main navigation">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeSection === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectSection(item.id);
                onCloseMobile();
              }}
              aria-current={isActive ? 'page' : undefined}
              className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left text-sm font-medium transition-colors whitespace-nowrap ${
                isActive
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-3 min-w-0">
                <Icon className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </span>
              {item.id === 'risk' && riskAlertCount > 0 && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    isActive
                      ? 'text-blue-100'
                      : overallRiskLevel === 'Critical'
                        ? 'text-red-400'
                        : 'text-amber-400'
                  }`}
                >
                  {riskAlertCount}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800/80 px-5 py-4">
        <div className="text-sm font-medium text-white truncate">{settings.studentName}</div>
        <div className="mt-0.5 text-xs text-slate-400 truncate">
          {settings.program} · {settings.semester}
        </div>
        <div className="mt-2 font-mono text-xs tabular-nums text-slate-400">
          Daily target: {settings.dailyStudyHours}h · Start {settings.preferredStartTime}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <aside className="hidden w-64 shrink-0 border-r border-slate-800 lg:block">
        <div className="sticky top-0 h-screen">{navContent}</div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-68 max-w-[82vw] shadow-2xl">
            {navContent}
          </aside>
        </div>
      )}
    </>
  );
}

import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import {
  AcademicState,
  AdaptationReport,
  PreparationLevel,
  StudySession,
  Subject,
  Topic,
  UserSettings,
} from './types/academic';
import {
  createEmptyAcademicState,
  loadAcademicState,
  resetToSampleState,
  saveAcademicState,
} from './data/storage';
import { calculateTopicPriorities } from './engines/priorityEngine';
import { computeAcademicAnalytics } from './engines/analyticsEngine';
import {
  handleCompleteSession,
  handleMissedSession,
  handleMockTestResult,
  MockTestInput,
  replanUpcomingSchedule,
} from './engines/adaptiveEngine';
import { getTodayISO } from './utils/dateUtils';
import { NavSection, Sidebar } from './components/layout/Sidebar';
import { TopBar } from './components/layout/TopBar';
import { MockTestModal } from './components/common/MockTestModal';
import { StudySessionModal } from './components/common/StudySessionModal';
import { OverviewView } from './components/views/OverviewView';
import { SubjectsView } from './components/views/SubjectsView';
import { SyllabusView } from './components/views/SyllabusView';
import { PlannerView } from './components/views/PlannerView';
import { RiskView } from './components/views/RiskView';
import { AnalyticsView } from './components/views/AnalyticsView';
import { SimulatorView } from './components/views/SimulatorView';
import { SettingsView } from './components/views/SettingsView';

export default function App() {
  const [state, setState] = useState<AcademicState>(() => loadAcademicState());
  const [activeSection, setActiveSection] = useState<NavSection>('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Contextual navigation filter for Syllabus view
  const [syllabusSubjectFilter, setSyllabusSubjectFilter] = useState<string>('all');

  // Shared modals
  const [mockModalOpen, setMockModalOpen] = useState(false);
  const [mockDefaultSubjectId, setMockDefaultSubjectId] = useState<string | undefined>(
    undefined
  );
  const [activeSessionModal, setActiveSessionModal] = useState<StudySession | null>(null);

  // Latest live adaptation banner & toast feedback
  const [latestAdaptation, setLatestAdaptation] = useState<AdaptationReport | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Persist every state transition to localStorage
  useEffect(() => {
    saveAcademicState(state);
  }, [state]);

  // Auto-clear toast
  useEffect(() => {
    if (!toastMessage) return;
    const timer = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(timer);
  }, [toastMessage]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
  };

  const todayISO = getTodayISO();

  const priorities = useMemo(
    () =>
      calculateTopicPriorities(
        state.subjects,
        state.topics,
        state.mockTests,
        state.settings.weights,
        todayISO
      ),
    [state.subjects, state.topics, state.mockTests, state.settings.weights, todayISO]
  );

  const analytics = useMemo(
    () => computeAcademicAnalytics(state, todayISO),
    [state, todayISO]
  );

  // --- Core Interactive Handlers ---

  const handleRegeneratePlan = (horizonDays?: number) => {
    setState((prev) => {
      const nextSettings: UserSettings =
        horizonDays !== undefined
          ? { ...prev.settings, planningHorizonDays: horizonDays }
          : prev.settings;
      return replanUpcomingSchedule({ ...prev, settings: nextSettings }, todayISO);
    });
    showToast(
      horizonDays
        ? `Study plan recalculated for ${horizonDays}-day horizon.`
        : 'Personalized study plan recalculated from current priorities.'
    );
  };

  const handleSessionMissed = (sessionId: string) => {
    const { nextState, report } = handleMissedSession(state, sessionId, '', todayISO);
    setState(nextState);
    setLatestAdaptation(report);
    showToast('Missed session logged. Adaptive Rescheduling Engine updated your plan.');
  };

  const handleSessionComplete = (
    sessionId: string,
    actualHours: number,
    notes: string,
    updatedPreparation: PreparationLevel
  ) => {
    const nextState = handleCompleteSession(
      state,
      sessionId,
      actualHours,
      notes,
      updatedPreparation,
      todayISO
    );
    setState(nextState);
    showToast(`Logged ${actualHours}h study session and updated syllabus progress.`);
  };

  const handleSubmitMockTest = (input: MockTestInput) => {
    const { nextState, report, mockTest } = handleMockTestResult(state, input, todayISO);
    setState(nextState);
    setLatestAdaptation(report);
    showToast(
      `Recorded ${mockTest.percentage}% mock score and updated topic priorities.`
    );
  };

  const handleAddSubject = (subjectData: Omit<Subject, 'id'>) => {
    const newSub: Subject = {
      ...subjectData,
      id: `sub-${Date.now()}`,
    };
    setState((prev) =>
      replanUpcomingSchedule(
        {
          ...prev,
          subjects: [...prev.subjects, newSub],
        },
        todayISO
      )
    );
    showToast(`Added subject ${newSub.code} — ${newSub.name}.`);
  };

  const handleUpdateSubject = (updated: Subject) => {
    setState((prev) =>
      replanUpcomingSchedule(
        {
          ...prev,
          subjects: prev.subjects.map((s) => (s.id === updated.id ? updated : s)),
        },
        todayISO
      )
    );
    showToast(`Updated ${updated.code} and recalculated schedule.`);
  };

  const handleDeleteSubject = (subjectId: string) => {
    const target = state.subjects.find((s) => s.id === subjectId);
    setState((prev) =>
      replanUpcomingSchedule(
        {
          ...prev,
          subjects: prev.subjects.filter((s) => s.id !== subjectId),
          topics: prev.topics.filter((t) => t.subjectId !== subjectId),
          sessions: prev.sessions.filter((s) => s.subjectId !== subjectId),
          mockTests: prev.mockTests.filter((m) => m.subjectId !== subjectId),
        },
        todayISO
      )
    );
    showToast(`Deleted ${target?.code ?? 'subject'} and linked records.`);
  };

  const handleAddTopic = (
    topicData: Omit<Topic, 'id' | 'missedCount' | 'mockWeaknessBoost' | 'lastStudiedAt'>
  ) => {
    const newTopic: Topic = {
      ...topicData,
      id: `top-${Date.now()}`,
      missedCount: 0,
      mockWeaknessBoost: 0,
      lastStudiedAt: null,
    };
    setState((prev) =>
      replanUpcomingSchedule(
        {
          ...prev,
          topics: [...prev.topics, newTopic],
        },
        todayISO
      )
    );
    showToast(`Added topic "${newTopic.name}" and updated schedule.`);
  };

  const handleUpdateTopic = (updated: Topic) => {
    setState((prev) =>
      replanUpcomingSchedule(
        {
          ...prev,
          topics: prev.topics.map((t) => (t.id === updated.id ? updated : t)),
        },
        todayISO
      )
    );
    showToast(`Saved changes to "${updated.name}".`);
  };

  const handleDeleteTopic = (topicId: string) => {
    const target = state.topics.find((t) => t.id === topicId);
    setState((prev) =>
      replanUpcomingSchedule(
        {
          ...prev,
          topics: prev.topics.filter((t) => t.id !== topicId),
          sessions: prev.sessions.filter((s) => s.topicId !== topicId),
        },
        todayISO
      )
    );
    showToast(`Deleted topic "${target?.name ?? ''}".`);
  };

  const handleQuickPrepChange = (topicId: string, preparation: PreparationLevel) => {
    setState((prev) => {
      const updatedTopics = prev.topics.map((t) => {
        if (t.id !== topicId) return t;
        const completedHours =
          preparation === 'completed'
            ? Math.max(t.estimatedHours, t.completedHours)
            : preparation === 'not_started'
              ? 0
              : t.completedHours;
        return {
          ...t,
          preparation,
          completedHours,
          mockWeaknessBoost: preparation === 'completed' ? 0 : t.mockWeaknessBoost,
        };
      });
      return replanUpcomingSchedule({ ...prev, topics: updatedTopics }, todayISO);
    });
    showToast('Preparation level updated and schedule recalculated.');
  };

  const handleApplySimulation = (simulatedState: AcademicState, scenarioTitle: string) => {
    const report: AdaptationReport = {
      id: `adapt-sim-${Date.now()}`,
      timestamp: new Date().toISOString(),
      triggerType: 'simulation_applied',
      headline: `Applied simulated scenario: ${scenarioTitle}`,
      summary:
        'Your live schedule, subject parameters, and priority queue now reflect the confirmed simulation.',
      details: [
        `Scenario "${scenarioTitle}" committed to live localStorage data.`,
        'All dashboard metrics, risk diagnostics, and analytics charts updated.',
      ],
      priorityChanges: [],
      readinessBefore: analytics.estimatedReadiness,
      readinessAfter: computeAcademicAnalytics(simulatedState, todayISO).estimatedReadiness,
    };

    setState({
      ...simulatedState,
      adaptationHistory: [report, ...simulatedState.adaptationHistory].slice(0, 15),
      lastPlanGeneratedAt: new Date().toISOString(),
    });
    setLatestAdaptation(report);
    setActiveSection('planner');
    showToast(`Applied "${scenarioTitle}" to your live study plan.`);
  };

  const handleSaveSettings = (newSettings: UserSettings) => {
    setState((prev) => replanUpcomingSchedule({ ...prev, settings: newSettings }, todayISO));
    showToast('Settings saved and study plan recalculated.');
  };

  const handleResetSample = () => {
    const fresh = resetToSampleState();
    setState(fresh);
    setLatestAdaptation(null);
    showToast('Restored Semester 6 Computer Engineering sample profile.');
  };

  const handleClearAll = () => {
    const empty = createEmptyAcademicState(state.settings.studentName);
    setState(empty);
    setLatestAdaptation(null);
    showToast('Cleared all academic data.');
  };

  const handleImportState = (imported: AcademicState) => {
    setState(replanUpcomingSchedule(imported, todayISO));
    setLatestAdaptation(null);
    showToast('Imported academic backup successfully.');
  };

  const openMockModal = (subjectId?: string) => {
    setMockDefaultSubjectId(subjectId);
    setMockModalOpen(true);
  };

  const openSyllabusForSubject = (subjectId: string) => {
    setSyllabusSubjectFilter(subjectId);
    setActiveSection('syllabus');
  };

  const activeSessionSubject = activeSessionModal
    ? state.subjects.find((s) => s.id === activeSessionModal.subjectId)
    : undefined;
  const activeSessionTopic = activeSessionModal
    ? state.topics.find((t) => t.id === activeSessionModal.topicId)
    : undefined;

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900">
      <Sidebar
        activeSection={activeSection}
        onSelectSection={(sec) => {
          if (sec === 'syllabus') setSyllabusSubjectFilter('all');
          setActiveSection(sec);
        }}
        settings={state.settings}
        riskAlertCount={analytics.riskReport.alerts.length}
        overallRiskLevel={analytics.riskReport.overallRiskLevel}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />

      <div className="flex min-w-0 flex-1 flex-col">
        <TopBar
          activeSection={activeSection}
          onOpenMobileMenu={() => setMobileMenuOpen(true)}
          onOpenMockTest={() => openMockModal()}
          onRegeneratePlan={() => handleRegeneratePlan()}
        />

        <main className="mx-auto w-full max-w-[1360px] flex-1 px-4 py-6 sm:px-6 lg:px-8">
          {activeSection === 'overview' && (
            <OverviewView
              state={state}
              analytics={analytics}
              latestAdaptation={latestAdaptation}
              onDismissAdaptation={() => setLatestAdaptation(null)}
              onStartSession={(sess) => setActiveSessionModal(sess)}
              onMarkMissed={handleSessionMissed}
              onNavigate={(sec) => setActiveSection(sec)}
              onOpenMockTest={openMockModal}
            />
          )}

          {activeSection === 'subjects' && (
            <SubjectsView
              state={state}
              analytics={analytics}
              onAddSubject={handleAddSubject}
              onUpdateSubject={handleUpdateSubject}
              onDeleteSubject={handleDeleteSubject}
              onOpenSyllabusForSubject={openSyllabusForSubject}
              onOpenMockTest={openMockModal}
            />
          )}

          {activeSection === 'syllabus' && (
            <SyllabusView
              key={syllabusSubjectFilter}
              state={state}
              priorities={priorities}
              initialSubjectFilter={syllabusSubjectFilter}
              onAddTopic={handleAddTopic}
              onUpdateTopic={handleUpdateTopic}
              onDeleteTopic={handleDeleteTopic}
              onQuickPrepChange={handleQuickPrepChange}
            />
          )}

          {activeSection === 'planner' && (
            <PlannerView
              state={state}
              latestAdaptation={latestAdaptation}
              onDismissAdaptation={() => setLatestAdaptation(null)}
              onRegeneratePlan={handleRegeneratePlan}
              onStartSession={(sess) => setActiveSessionModal(sess)}
              onMarkMissed={handleSessionMissed}
              onOpenMockTest={() => openMockModal()}
            />
          )}

          {activeSection === 'risk' && (
            <RiskView
              state={state}
              analytics={analytics}
              onNavigate={(sec) => setActiveSection(sec)}
              onOpenMockTest={openMockModal}
            />
          )}

          {activeSection === 'analytics' && (
            <AnalyticsView
              state={state}
              analytics={analytics}
              onOpenMockTest={() => openMockModal()}
            />
          )}

          {activeSection === 'simulator' && (
            <SimulatorView
              state={state}
              onApplySimulation={handleApplySimulation}
            />
          )}

          {activeSection === 'settings' && (
            <SettingsView
              key={`${state.settings.studentName}-${state.settings.dailyStudyHours}-${state.settings.weights.urgency}`}
              state={state}
              onSaveSettings={handleSaveSettings}
              onResetSampleData={handleResetSample}
              onClearAllData={handleClearAll}
              onImportState={handleImportState}
            />
          )}
        </main>
      </div>

      {/* Global Interactive Modals */}
      <MockTestModal
        open={mockModalOpen}
        onClose={() => setMockModalOpen(false)}
        subjects={state.subjects}
        topics={state.topics}
        defaultSubjectId={mockDefaultSubjectId}
        onSubmit={handleSubmitMockTest}
      />

      <StudySessionModal
        open={Boolean(activeSessionModal)}
        onClose={() => setActiveSessionModal(null)}
        session={activeSessionModal}
        subject={activeSessionSubject}
        topic={activeSessionTopic}
        onComplete={handleSessionComplete}
      />

      {/* Non-intrusive Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed right-5 bottom-5 z-50 flex max-w-md items-center gap-3 rounded-xl border border-slate-700 bg-[#0B1324] px-4 py-3 text-sm text-white shadow-lg"
        >
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span className="leading-snug">{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
            aria-label="Dismiss notification"
            className="ml-1 text-slate-400 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      )}
    </div>
  );
}

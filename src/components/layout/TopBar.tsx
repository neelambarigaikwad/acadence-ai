import { Menu, PlusCircle, RefreshCw } from 'lucide-react';
import { NAV_ITEMS, NavSection } from './Sidebar';

interface TopBarProps {
  activeSection: NavSection;
  onOpenMobileMenu: () => void;
  onOpenMockTest: () => void;
  onRegeneratePlan: () => void;
}

export function TopBar({
  activeSection,
  onOpenMobileMenu,
  onOpenMockTest,
  onRegeneratePlan,
}: TopBarProps) {
  const currentLabel = NAV_ITEMS.find((item) => item.id === activeSection)?.label ?? 'Overview';

  return (
    <header className="sticky top-0 z-30 flex items-center justify-between gap-4 border-b border-slate-200 bg-white/95 px-4 py-3 backdrop-blur-sm sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Open navigation menu"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 lg:hidden"
        >
          <Menu className="h-5 w-5" />
        </button>

        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
          <span className="hidden font-medium text-slate-500 sm:inline whitespace-nowrap">
            Acadence AI
          </span>
          <span className="hidden text-slate-300 sm:inline" aria-hidden="true">
            /
          </span>
          <span className="font-display font-semibold text-slate-900 truncate whitespace-nowrap">
            {currentLabel}
          </span>
        </nav>
      </div>

      <div className="flex items-center gap-2.5 shrink-0">
        <button
          type="button"
          onClick={onOpenMockTest}
          className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap shrink-0"
        >
          <PlusCircle className="h-3.5 w-3.5 text-violet-600" />
          <span>Log Mock Test</span>
        </button>
        <button
          type="button"
          onClick={onRegeneratePlan}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>Generate Plan</span>
        </button>
      </div>
    </header>
  );
}

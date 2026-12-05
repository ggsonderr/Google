import {
  Calendar,
  CalendarClock,
  Clock,
  Compass,
  Loader2,
  Settings,
  Sparkles,
} from 'lucide-react';
import { addDays, formatDayMonth } from '../utils/dateUtils';

interface TopBarProps {
  demoDate: string;
  onDemoDateChange: (isoDate: string) => void;
  useCached: boolean;
  onToggleCached: (val: boolean) => void;
  isScanning: boolean;
  onScanCalendar: () => void;
  onOpenSettings: () => void;
  onOpenGoogleCalendar: () => void;
  hasApiKey: boolean;
  visaInterviewDate?: string;
  tomorrowEventCount: number;
  isTomorrowViewOpen: boolean;
  onToggleTomorrowView: () => void;
}

export function TopBar({
  demoDate,
  onDemoDateChange,
  useCached,
  onToggleCached,
  isScanning,
  onScanCalendar,
  onOpenSettings,
  onOpenGoogleCalendar,
  hasApiKey,
  visaInterviewDate,
  tomorrowEventCount,
  isTomorrowViewOpen,
  onToggleTomorrowView,
}: TopBarProps) {
  const dayBeforeInterview = visaInterviewDate ? addDays(visaInterviewDate, -1) : null;

  return (
    <header className="sticky top-0 z-30 border-b border-[#DCE2DF] bg-white">
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 sm:px-5">
        {/* Brand */}
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#14453D] text-white">
            <Compass className="h-4.5 w-4.5 stroke-[2]" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2.5">
              <h1 className="text-[15px] font-bold tracking-[-0.02em] text-[#131B1A]">
                Before You Go
              </h1>
              <span
                className={`hidden sm:inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  useCached
                    ? 'bg-[#EEF1EE] text-[#465451]'
                    : hasApiKey
                    ? 'bg-[#E7F1EE] text-[#14453D]'
                    : 'bg-[#FFFBF2] text-[#92400E]'
                }`}
              >
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    useCached
                      ? 'bg-[#667572]'
                      : hasApiKey
                      ? 'bg-[#14453D]'
                      : 'bg-[#B45309]'
                  }`}
                />
                {useCached ? 'Cached demo' : hasApiKey ? 'Live Gemini' : 'Live (no key)'}
              </span>
            </div>
            <p className="hidden 2xl:block truncate text-[12px] text-[#667572]">
              Your calendar tells you when and where to go. Before You Go tells you what needs to
              happen before you get there.
            </p>
          </div>
        </div>

        {/* Right Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Grouped Demo Controls */}
          <div className="flex flex-wrap items-center gap-2 rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] px-2.5 py-1">
            {/* Demo Clock */}
            <div className="flex flex-wrap items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-[#14453D] shrink-0" />
              <div className="flex flex-col leading-none">
                <span className="text-[9px] font-semibold uppercase tracking-wider text-[#667572]">
                  Demo clock
                </span>
                <span className="text-[11px] font-bold text-[#131B1A] whitespace-nowrap">
                  Today is:
                </span>
              </div>
              <input
                type="date"
                value={demoDate}
                onChange={(e) => {
                  if (e.target.value) onDemoDateChange(e.target.value);
                }}
                aria-label="Demo clock — Today is"
                className="tabular-nums rounded-md border border-[#DCE2DF] bg-white px-2 py-0.5 text-xs font-semibold text-[#131B1A] focus:border-[#14453D] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => onDemoDateChange(dayBeforeInterview || '2026-11-15')}
                title={`Set demo clock to ${formatDayMonth(dayBeforeInterview || '2026-11-15')} (night before interview)`}
                className="rounded-md border border-[#B8D3CC] bg-[#E7F1EE] px-2.5 py-1 text-[11px] font-semibold text-[#14453D] hover:bg-[#D7E8E3] transition-colors whitespace-nowrap cursor-pointer"
              >
                Jump to night before interview
              </button>
            </div>

            <span className="hidden sm:block h-4 w-px bg-[#DCE2DF]" aria-hidden="true" />

            {/* Use Cached Results Toggle */}
            <label className="flex cursor-pointer items-center gap-2 select-none">
              <span className="text-[11px] font-semibold text-[#465451] whitespace-nowrap">
                Use cached results
              </span>
              <button
                type="button"
                role="switch"
                aria-checked={useCached}
                onClick={() => onToggleCached(!useCached)}
                className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  useCached ? 'bg-[#14453D]' : 'bg-[#C2CDC8]'
                }`}
              >
                <span
                  className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white shadow-xs transition-transform ${
                    useCached ? 'translate-x-4.5' : 'translate-x-1'
                  }`}
                />
              </button>
            </label>
          </div>

          {/* Prominent Tomorrow's Events button */}
          <button
            type="button"
            onClick={onToggleTomorrowView}
            className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
              isTomorrowViewOpen
                ? 'border-[#14453D] bg-[#14453D] text-white shadow-xs'
                : tomorrowEventCount > 0
                ? 'border-[#14453D] bg-[#E7F1EE] text-[#14453D] hover:bg-[#D7E8E3]'
                : 'border-[#DCE2DF] bg-white text-[#465451] hover:border-[#C2CDC8] hover:bg-[#F6F7F5] hover:text-[#131B1A]'
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5 shrink-0" />
            <span className="whitespace-nowrap">Tomorrow&apos;s Events</span>
            <span
              className={`tabular-nums inline-flex min-w-[20px] items-center justify-center rounded-full px-1.5 py-0.5 text-[11px] font-bold leading-none ${
                isTomorrowViewOpen
                  ? 'bg-white text-[#14453D]'
                  : tomorrowEventCount > 0
                  ? 'bg-[#14453D] text-white'
                  : 'bg-[#EEF1EE] text-[#667572]'
              }`}
            >
              {tomorrowEventCount}
            </span>
          </button>

          {/* Secondary Utility Actions */}
          <button
            type="button"
            onClick={onOpenGoogleCalendar}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#465451] hover:border-[#C2CDC8] hover:bg-[#F6F7F5] hover:text-[#131B1A] transition-colors cursor-pointer"
          >
            <Calendar className="h-3.5 w-3.5 text-[#667572]" />
            <span className="hidden xl:inline">Connect Google Calendar</span>
            <span className="hidden sm:inline xl:hidden">Google Calendar</span>
          </button>

          <button
            type="button"
            onClick={onOpenSettings}
            title="User profile & settings"
            aria-label="User profile and settings"
            className="inline-flex h-8 w-8 items-center justify-center rounded-xl border border-[#DCE2DF] bg-white text-[#465451] hover:border-[#C2CDC8] hover:bg-[#F6F7F5] hover:text-[#131B1A] transition-colors cursor-pointer"
          >
            <Settings className="h-4 w-4" />
          </button>

          {/* Primary Scan CTA */}
          <button
            type="button"
            onClick={onScanCalendar}
            disabled={isScanning}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#14453D] px-3.5 py-1.5 text-xs font-semibold text-white shadow-xs hover:bg-[#0F3630] disabled:opacity-60 transition-colors cursor-pointer"
          >
            {isScanning ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Scanning...
              </>
            ) : (
              <>
                <Sparkles className="h-3.5 w-3.5" />
                Scan calendar
              </>
            )}
          </button>
        </div>
      </div>
    </header>
  );
}

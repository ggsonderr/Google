import { useEffect } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  Database,
  ExternalLink,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { JitChecklistItem, JitPrepBriefing, ManualNodeState } from '../types';

interface TomorrowModalProps {
  briefing: JitPrepBriefing | null;
  isLoading: boolean;
  manualStates: Record<string, ManualNodeState>;
  extraCheckedIds: Set<string>;
  onToggleItem: (item: JitChecklistItem) => void;
  onClose: () => void;
}

export function TomorrowModal({
  briefing,
  isLoading,
  manualStates,
  extraCheckedIds,
  onToggleItem,
  onClose,
}: TomorrowModalProps) {
  useEffect(() => {
    if (!briefing && !isLoading) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [briefing, isLoading, onClose]);

  if (!briefing && !isLoading) return null;

  const isItemCompleted = (item: JitChecklistItem) => {
    if (item.nodeId) {
      return manualStates[item.nodeId] === 'completed';
    }
    return extraCheckedIds.has(item.id);
  };

  const renderGroup = (
    heading: string,
    items: JitChecklistItem[],
    emptyText?: string
  ) => {
    if (items.length === 0 && !emptyText) return null;
    return (
      <div>
        <h4 className="text-xs font-bold text-[#465451]">{heading}</h4>
        <div className="mt-2 space-y-2">
          {items.map((item) => {
            const done = isItemCompleted(item);
            return (
              <div
                key={item.id}
                role="checkbox"
                aria-checked={done}
                tabIndex={0}
                onClick={() => onToggleItem(item)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onToggleItem(item);
                  }
                }}
                className={`flex items-start gap-3 rounded-xl border p-3.5 transition-all cursor-pointer ${
                  done
                    ? 'border-[#BBF7D0] bg-[#F0F9F4] text-[#465451]'
                    : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:border-[#FCA5A5]'
                }`}
              >
                <div className="mt-0.5 shrink-0">
                  {done ? (
                    <CheckCircle2 className="h-4.5 w-4.5 text-[#15803D]" />
                  ) : (
                    <AlertCircle className="h-4.5 w-4.5 text-[#DC2626]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-xs sm:text-[13px] font-bold ${
                        done ? 'text-[#465451] line-through decoration-[#15803D]/50' : 'text-[#7F1D1D]'
                      }`}
                    >
                      {item.title}
                    </span>
                    <span
                      className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                        done
                          ? 'bg-[#DCFCE7] text-[#166534]'
                          : 'bg-[#FEE2E2] text-[#991B1B]'
                      }`}
                    >
                      {done ? 'Ready' : 'Not yet completed'}
                    </span>
                  </div>
                  <p
                    className={`mt-1 text-xs leading-relaxed ${
                      done ? 'text-[#667572]' : 'text-[#991B1B]/90'
                    }`}
                  >
                    {item.originLine}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const allItems = briefing
    ? [
        ...briefing.checklist.required,
        ...briefing.checklist.ifApplicable,
        ...briefing.checklist.supporting,
      ]
    : [];
  const missingRequired = briefing
    ? briefing.checklist.required.filter((i) => !isItemCompleted(i)).length
    : 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#131B1A]/45 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="animate-toast-in relative flex max-h-[88vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-[#DCE2DF] bg-white shadow-2xl"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#0F3630] bg-[#14453D] px-6 py-5 text-white">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-bold tracking-wide uppercase">
                <CalendarClock className="h-3.5 w-3.5" />
                Tomorrow
              </span>
              {briefing?.fromCache && (
                <span className="inline-flex items-center gap-1 rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-medium text-[#D6E8E3]">
                  <Database className="h-3 w-3" />
                  cached
                </span>
              )}
              {briefing && missingRequired > 0 && (
                <span className="tabular-nums inline-flex items-center gap-1 rounded-md bg-[#DC2626] px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {missingRequired} required {missingRequired === 1 ? 'item' : 'items'} incomplete
                </span>
              )}
            </div>

            <h2 className="mt-2.5 text-lg font-bold tracking-[-0.01em]">
              {briefing ? briefing.eventName : 'Preparing your Tomorrow briefing...'}
            </h2>

            {briefing && (
              <div className="mt-1.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#D6E8E3]">
                <span className="tabular-nums flex items-center gap-1.5">
                  <CalendarClock className="h-3.5 w-3.5" />
                  {briefing.dateTime}
                </span>
                <span className="flex items-center gap-1.5">
                  <MapPin className="h-3.5 w-3.5" />
                  {briefing.location}
                </span>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close tomorrow briefing"
            className="rounded-lg bg-white/10 p-1.5 text-white/80 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
          {isLoading ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <Loader2 className="h-7 w-7 animate-spin text-[#14453D]" />
              <p className="mt-3 text-sm font-bold text-[#131B1A]">
                Checking official embassy instructions for tomorrow...
              </p>
              <p className="mt-1 text-xs text-[#667572]">
                Researching required documents and venue security rules via Google Search.
              </p>
            </div>
          ) : briefing ? (
            <>
              <p className="text-xs leading-relaxed text-[#465451]">
                Here is everything you need to pack tonight. Items highlighted in{' '}
                <span className="font-bold text-[#991B1B]">red</span> are not yet marked complete
                in your preparation journey — click any item to check it off.
              </p>

              {renderGroup('Required', briefing.checklist.required)}
              {renderGroup('If applicable', briefing.checklist.ifApplicable)}
              {renderGroup('Supporting', briefing.checklist.supporting)}

              {briefing.arrivalAndSecurity.length > 0 && (
                <div className="rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] p-4">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#131B1A]">
                    <ShieldAlert className="h-4 w-4 text-[#14453D]" />
                    Arrival &amp; Security Instructions (Official Site)
                  </div>
                  <ul className="mt-2.5 space-y-2">
                    {briefing.arrivalAndSecurity.map((rule, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-[#465451]">
                        <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#14453D]" />
                        <span>{rule}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          ) : null}
        </div>

        {/* Footer */}
        {briefing && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#EEF1EE] bg-[#F6F7F5] px-6 py-3.5">
            <a
              href={briefing.officialSourceUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#14453D] hover:underline"
            >
              <ShieldCheck className="h-4 w-4 text-[#14453D]" />
              {briefing.officialSourceTitle}
              <ExternalLink className="h-3 w-3" />
            </a>

            <div className="flex items-center gap-3">
              <span className="tabular-nums text-xs font-semibold text-[#465451]">
                {allItems.filter(isItemCompleted).length}/{allItems.length} packed
              </span>
              <button
                type="button"
                onClick={onClose}
                className="rounded-xl bg-[#14453D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3630] transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Link2,
  Loader2,
  MapPin,
  Pencil,
  Settings2,
  User,
  X,
} from 'lucide-react';
import type {
  CalendarEvent,
  EventGraphState,
  ManualNodeState,
  UserProfile,
} from '../types';
import {
  formatEventDateRange,
  formatMonthYear,
  parseTimeMinutes,
} from '../utils/dateUtils';
import { getUncompletedCount } from '../utils/graphUtils';

interface CalendarSidebarProps {
  isOpen: boolean;
  onClose: () => void;
  visibleEvents: CalendarEvent[];
  selectedEventId: string | null;
  onSelectEvent: (eventId: string) => void;
  onUpdateEventDate: (eventId: string, newStartDate: string) => void;
  graphs: Record<string, EventGraphState>;
  manualStates: Record<string, ManualNodeState>;
  userProfile: UserProfile;
  onOpenSettings: () => void;
}

export function CalendarSidebar({
  isOpen,
  onClose,
  visibleEvents,
  selectedEventId,
  onSelectEvent,
  onUpdateEventDate,
  graphs,
  manualStates,
  userProfile,
  onOpenSettings,
}: CalendarSidebarProps) {
  const [editingDateId, setEditingDateId] = useState<string | null>(null);

  const sortedEvents = useMemo(
    () =>
      [...visibleEvents].sort((a, b) => {
        const dateCmp = a.startDate.localeCompare(b.startDate);
        if (dateCmp !== 0) return dateCmp;
        return parseTimeMinutes(a.time) - parseTimeMinutes(b.time);
      }),
    [visibleEvents]
  );

  const groupedByMonth = useMemo(() => {
    const groups: Array<{ monthKey: string; label: string; events: CalendarEvent[] }> = [];
    const byKey = new Map<string, { monthKey: string; label: string; events: CalendarEvent[] }>();

    for (const ev of sortedEvents) {
      const monthKey = ev.startDate.slice(0, 7);
      let group = byKey.get(monthKey);
      if (!group) {
        group = {
          monthKey,
          label: formatMonthYear(ev.startDate),
          events: [],
        };
        byKey.set(monthKey, group);
        groups.push(group);
      }
      group.events.push(ev);
    }

    return groups;
  }, [sortedEvents]);

  const eventsById = useMemo(
    () => new Map(visibleEvents.map((e) => [e.id, e])),
    [visibleEvents]
  );

  const getParentLabel = (event: CalendarEvent): string | null => {
    if (!event.linkedToEventId) return null;
    const parent = eventsById.get(event.linkedToEventId);
    if (!parent) return 'Georgia Tech Exchange';
    return parent.title.replace(/\s*-\s*Spring\s*2027/i, '').trim();
  };

  const renderStatusBadge = (event: CalendarEvent) => {
    const effectiveGraph = event.linkedToEventId
      ? graphs[event.linkedToEventId]
      : graphs[event.id];

    if (!effectiveGraph || effectiveGraph.status === 'unscanned') {
      return (
        <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#667572]">
          <span className="h-1.5 w-1.5 rounded-full bg-[#B4C0BC]" />
          Ready to scan
        </span>
      );
    }

    if (effectiveGraph.status === 'analysing') {
      return (
        <span className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800 border border-blue-200/80">
          <Loader2 className="h-3 w-3 animate-spin" />
          Analysing...
        </span>
      );
    }

    if (effectiveGraph.status === 'no_prep') {
      return (
        <span className="inline-flex items-center rounded-md bg-[#E7ECE8] px-2 py-0.5 text-[11px] font-semibold text-[#667572]">
          No prep needed
        </span>
      );
    }

    const remaining = getUncompletedCount(effectiveGraph.nodes, manualStates);
    if (remaining === 0 && effectiveGraph.nodes.length > 1) {
      return (
        <span className="inline-flex items-center gap-1 rounded-md bg-[#F0F9F4] px-2 py-0.5 text-[11px] font-semibold text-[#166534]">
          <CheckCircle2 className="h-3 w-3" />
          All prepared
        </span>
      );
    }

    return (
      <span className="tabular-nums inline-flex items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-semibold text-blue-800">
        {remaining} {remaining === 1 ? 'step' : 'steps'} to prepare
      </span>
    );
  };

  return (
    <aside
      aria-label="Upcoming calendar events"
      aria-hidden={!isOpen}
      className={`shrink-0 flex flex-col bg-[#EEF1EE] overflow-hidden transition-[width,max-height,opacity] duration-300 ease-out ${
        isOpen
          ? 'w-full max-h-[55vh] lg:max-h-none lg:h-full lg:w-[330px] xl:w-[350px] border-t lg:border-t-0 lg:border-l border-[#DCE2DF] opacity-100'
          : 'w-full max-h-0 lg:max-h-none lg:h-full lg:w-0 border-0 opacity-0 pointer-events-none'
      }`}
    >
      <div className="flex h-full w-full lg:w-[330px] xl:w-[350px] flex-col">
        {/* Rail Header */}
        <div className="flex items-center justify-between gap-2 border-b border-[#DCE2DF] px-4 py-3">
          <div className="flex items-center gap-2 min-w-0">
            <CalendarDays className="h-4 w-4 text-[#14453D] shrink-0" />
            <h2 className="text-[13px] font-bold tracking-[-0.01em] text-[#131B1A]">Calendar</h2>
            <span className="tabular-nums rounded-md bg-white/80 border border-[#DCE2DF] px-1.5 py-0.5 text-[11px] font-semibold text-[#465451]">
              {sortedEvents.length}
            </span>
          </div>

          <button
            type="button"
            onClick={onClose}
            title="Hide calendar panel"
            aria-label="Close calendar panel"
            className="inline-flex h-7 w-7 items-center justify-center rounded-lg border border-[#DCE2DF] bg-white text-[#465451] hover:border-[#C2CDC8] hover:bg-[#F6F7F5] hover:text-[#131B1A] transition-colors cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Month-Grouped Agenda List */}
        <div className="flex-1 overflow-y-auto px-3 py-3 space-y-5">
          {groupedByMonth.map((group) => (
            <div key={group.monthKey} className="space-y-2">
              <div className="flex items-center justify-between px-1">
                <h3 className="tabular-nums text-[11px] font-bold uppercase tracking-wider text-[#667572]">
                  {group.label}
                </h3>
                <span className="h-px flex-1 ml-2.5 bg-[#DCE2DF]" aria-hidden="true" />
              </div>

              <div className="space-y-2">
                {group.events.map((event) => {
                  const effectiveSelected =
                    selectedEventId === event.id ||
                    (event.linkedToEventId && selectedEventId === event.linkedToEventId);
                  const isDirectlySelected = selectedEventId === event.id;
                  const isEditingThisDate = editingDateId === event.id;
                  const parentLabel = getParentLabel(event);

                  return (
                    <div
                      key={event.id}
                      role="button"
                      tabIndex={isOpen ? 0 : -1}
                      onClick={() => onSelectEvent(event.linkedToEventId || event.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          onSelectEvent(event.linkedToEventId || event.id);
                        }
                      }}
                      className={`group relative rounded-xl border p-3.5 transition-all cursor-pointer ${
                        isDirectlySelected
                          ? 'border-[#14453D] bg-white shadow-dossier'
                          : effectiveSelected
                          ? 'border-[#B8D3CC] bg-white/95'
                          : 'border-[#DCE2DF] bg-white/75 hover:border-[#C2CDC8] hover:bg-white'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-[11px]">
                        {isEditingThisDate ? (
                          <div
                            className="flex items-center gap-1.5"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <input
                              type="date"
                              value={event.startDate}
                              onChange={(e) => {
                                if (e.target.value) {
                                  onUpdateEventDate(event.id, e.target.value);
                                }
                              }}
                              className="tabular-nums rounded-md border border-[#14453D] bg-white px-1.5 py-0.5 text-[11px] font-semibold text-[#131B1A] focus:outline-none"
                            />
                            <button
                              type="button"
                              onClick={() => setEditingDateId(null)}
                              className="rounded-md bg-[#14453D] px-2 py-0.5 text-[11px] font-semibold text-white cursor-pointer"
                            >
                              Done
                            </button>
                          </div>
                        ) : (
                          <div className="flex items-center gap-1.5 min-w-0">
                            <span className="tabular-nums font-semibold text-[#14453D]">
                              {formatEventDateRange(event.startDate, event.endDate)}
                            </span>
                            {event.time && (
                              <span className="tabular-nums text-[#667572]">· {event.time}</span>
                            )}
                          </div>
                        )}

                        {!isEditingThisDate && (
                          <button
                            type="button"
                            title="Change event date"
                            aria-label={`Change date for ${event.title}`}
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingDateId(event.id);
                            }}
                            className="opacity-0 group-hover:opacity-100 focus:opacity-100 rounded p-1 text-[#667572] hover:bg-[#EEF1EE] hover:text-[#131B1A] transition-opacity cursor-pointer"
                          >
                            <Pencil className="h-3 w-3" />
                          </button>
                        )}
                      </div>

                      <h4 className="mt-1 text-[14px] font-bold leading-snug tracking-[-0.01em] text-[#131B1A]">
                        {event.title}
                      </h4>

                      <div className="mt-1 flex items-center gap-1 text-[11px] text-[#667572] truncate">
                        <MapPin className="h-3 w-3 shrink-0 text-[#899794]" />
                        <span className="truncate">{event.location}</span>
                      </div>

                      {parentLabel && (
                        <div className="mt-2">
                          <span className="inline-flex items-center gap-1 rounded-md border border-[#B8D3CC] bg-[#E7F1EE] px-2 py-0.5 text-[11px] font-semibold text-[#14453D]">
                            <Link2 className="h-3 w-3 shrink-0" />
                            Part of: {parentLabel}
                          </span>
                        </div>
                      )}

                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        {renderStatusBadge(event)}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>

        {/* Compact User Profile Footer (desktop) */}
        <div className="hidden lg:block border-t border-[#DCE2DF] bg-[#E7ECE8]/70 p-3">
          <button
            type="button"
            onClick={onOpenSettings}
            className="flex w-full items-center gap-2.5 rounded-xl p-2 text-left hover:bg-white/80 transition-colors cursor-pointer"
          >
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#14453D]/10 text-[#14453D]">
              <User className="h-4 w-4" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-[#131B1A] truncate">
                  {userProfile.citizenship}, {userProfile.age}
                </span>
                <Settings2 className="h-3.5 w-3.5 text-[#667572] shrink-0" />
              </div>
              <p className="text-[11px] text-[#465451] truncate">{userProfile.institution}</p>
            </div>
          </button>
        </div>
      </div>
    </aside>
  );
}

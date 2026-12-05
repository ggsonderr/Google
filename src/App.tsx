import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CalendarDays } from 'lucide-react';
import { DEFAULT_USER_PROFILE, DEMO_EVENTS } from './data/demoData';
import {
  getPreseededJitBriefing,
  PRESEEDED_CACHED_DISCOVERY,
} from './data/cachedGraphs';
import type {
  CalendarEvent,
  CelebrationState,
  EventGraphState,
  JitChecklistItem,
  JitPrepBriefing,
  ManualNodeState,
  PrepNodeData,
  ToastMessage,
  UserProfile,
} from './types';
import { addDays, getTodayIso } from './utils/dateUtils';
import { computeNodeStatus } from './utils/graphUtils';
import {
  clearAllCaches,
  loadDiscoveryCache,
  loadJitCache,
  loadNodeProgress,
  loadSavedProfile,
  saveDiscoveryCacheEntry,
  saveJitCacheEntry,
  saveNodeProgress,
  saveProfile,
} from './utils/storage';
import {
  apiDiscoverPrerequisites,
  apiGenerateJitPrep,
  apiLinkEvent,
  apiTriageEvent,
  fetchServerHealth,
  type ServerHealth,
} from './services/api';
import { TopBar } from './components/TopBar';
import { CalendarSidebar } from './components/CalendarSidebar';
import { JourneyView } from './components/JourneyView';
import { TomorrowView } from './components/TomorrowView';
import { GraphModal } from './components/GraphModal';
import { SettingsModal } from './components/SettingsModal';
import { GoogleCalendarModal } from './components/GoogleCalendarModal';
import { ToastContainer } from './components/Toast';

const delay = (ms: number) => new Promise((res) => setTimeout(res, ms));

export function App() {
  const [userProfile, setUserProfile] = useState<UserProfile>(() =>
    loadSavedProfile(DEFAULT_USER_PROFILE)
  );
  const [events, setEvents] = useState<CalendarEvent[]>(DEMO_EVENTS);
  const [visibleEventIds, setVisibleEventIds] = useState<string[]>(() =>
    DEMO_EVENTS.filter((e) => e.initialVisible).map((e) => e.id)
  );
  const [selectedEventId, setSelectedEventId] = useState<string | null>('evt-gatech');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const [graphs, setGraphs] = useState<Record<string, EventGraphState>>({});
  const [manualStates, setManualStates] = useState<Record<string, ManualNodeState>>(() =>
    loadNodeProgress()
  );
  const [newlyUnblockedIds, setNewlyUnblockedIds] = useState<Set<string>>(new Set());
  const [celebration, setCelebration] = useState<CelebrationState | null>(null);
  const celebrationTimerRef = useRef<number | null>(null);

  const [demoDate, setDemoDate] = useState<string>(() => getTodayIso());
  const [useCached, setUseCached] = useState<boolean>(true);
  const [serverHealth, setServerHealth] = useState<ServerHealth>({
    ok: false,
    hasApiKey: false,
    model: 'gemini-3.5-flash-lite',
  });

  const [isScanning, setIsScanning] = useState<boolean>(false);
  const [graphModalOpen, setGraphModalOpen] = useState<boolean>(false);
  const [settingsOpen, setSettingsOpen] = useState<boolean>(false);
  const [googleCalOpen, setGoogleCalOpen] = useState<boolean>(false);
  const [calendarOpen, setCalendarOpen] = useState<boolean>(true);
  const [activeView, setActiveView] = useState<'journey' | 'tomorrow'>('journey');

  // Dedicated Tomorrow's Events view state
  const [tomorrowBriefings, setTomorrowBriefings] = useState<Record<string, JitPrepBriefing>>({});
  const [tomorrowLoadingIds, setTomorrowLoadingIds] = useState<Set<string>>(new Set());
  const [extraJitChecked, setExtraJitChecked] = useState<Set<string>>(new Set());
  const fetchedBriefingKeysRef = useRef<Set<string>>(new Set());

  // Toasts
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const pushToast = useCallback(
    (title: string, subtitle?: string, variant: ToastMessage['variant'] = 'info') => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
      setToasts((prev) => [...prev, { id, title, subtitle, variant }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 4600);
    },
    []
  );

  // Check backend Gemini API availability on startup
  useEffect(() => {
    fetchServerHealth().then((health) => {
      setServerHealth(health);
      if (health.hasApiKey) {
        setUseCached(false);
      }
    });
  }, []);

  // Persist completion progress
  useEffect(() => {
    saveNodeProgress(manualStates);
  }, [manualStates]);

  const visibleEvents = useMemo(
    () => events.filter((e) => visibleEventIds.includes(e.id)),
    [events, visibleEventIds]
  );

  const selectedEvent = useMemo(
    () => visibleEvents.find((e) => e.id === selectedEventId) || null,
    [visibleEvents, selectedEventId]
  );

  const activeGraph = selectedEventId ? graphs[selectedEventId] || null : null;

  const linkedNodeIds = useMemo(() => {
    const ids = new Set<string>();
    for (const ev of visibleEvents) {
      if (ev.linkedNodeId) ids.add(ev.linkedNodeId);
    }
    return ids;
  }, [visibleEvents]);

  // Attach an appointment event (like Visa Interview) onto an existing node
  const attachEventToExistingGraph = useCallback(
    (
      newEvent: CalendarEvent,
      targetEventId: string,
      matchedNodeId: string,
      targetEventTitle: string
    ) => {
      setEvents((prev) =>
        prev.map((ev) =>
          ev.id === newEvent.id
            ? { ...ev, linkedToEventId: targetEventId, linkedNodeId: matchedNodeId }
            : ev
        )
      );

      setGraphs((prev) => {
        const target = prev[targetEventId];
        if (!target) return prev;
        const updatedNodes = target.nodes.map((node) =>
          node.id === matchedNodeId
            ? {
                ...node,
                scheduledDate: newEvent.startDate,
                scheduledTime: newEvent.time,
                scheduledLocation: newEvent.location,
              }
            : node
        );
        return {
          ...prev,
          [targetEventId]: {
            ...target,
            nodes: updatedNodes,
          },
        };
      });

      setSelectedEventId(targetEventId);
      setSelectedNodeId(matchedNodeId);

      const shortTarget = targetEventTitle.replace(/\s*-\s*Spring\s*2027/i, '').trim();
      pushToast(
        `Linked to your ${shortTarget}`,
        `"${newEvent.title}" was attached to your existing journey.`,
        'success'
      );
    },
    [pushToast]
  );

  // Discover prerequisites for a single event (cached or live recursive Gemini up to 3 levels)
  const discoverSingleEvent = useCallback(
    async (
      event: CalendarEvent,
      currentGraphsSnapshot: Record<string, EventGraphState>
    ): Promise<EventGraphState | null> => {
      const existingReadyGraphs = Object.entries(currentGraphsSnapshot)
        .filter(([id, g]) => id !== event.id && g.status === 'ready' && g.nodes.length > 1)
        .map(([eventId, g]) => ({
          eventId,
          eventTitle: events.find((e) => e.id === eventId)?.title || eventId,
          nodes: g.nodes,
        }));

      if (existingReadyGraphs.length > 0 && !event.linkedToEventId) {
        if (useCached) {
          const isVisaForGatech =
            event.id === 'evt-visa-interview' ||
            /j-1|visa interview|us embassy/i.test(event.title);
          const gtGraph = existingReadyGraphs.find((g) => g.eventId === 'evt-gatech');
          if (isVisaForGatech && gtGraph) {
            const matched =
              gtGraph.nodes.find((n) => n.id === 'j1-visa-interview') ||
              gtGraph.nodes.find((n) => /interview/i.test(n.title));
            if (matched) {
              attachEventToExistingGraph(event, gtGraph.eventId, matched.id, gtGraph.eventTitle);
              return null;
            }
          }
        } else {
          try {
            const linkRes = await apiLinkEvent({
              newEvent: event,
              existingGraphs: existingReadyGraphs,
              userProfile,
            });
            if (linkRes.linked && linkRes.targetEventId && linkRes.matchedNodeId) {
              const target = existingReadyGraphs.find((g) => g.eventId === linkRes.targetEventId);
              if (target) {
                attachEventToExistingGraph(
                  event,
                  linkRes.targetEventId,
                  linkRes.matchedNodeId,
                  target.eventTitle
                );
                return null;
              }
            }
          } catch {
            // Fall through to normal discovery if linking check fails
          }
        }
      }

      setGraphs((prev) => ({
        ...prev,
        [event.id]: {
          eventId: event.id,
          status: 'analysing',
          analysingDetail: 'Checking if preparation is needed...',
          nodes: [],
          visibleDepth: 0,
          fromCache: useCached,
        },
      }));

      // --- CACHED MODE ---
      if (useCached) {
        const localCache = loadDiscoveryCache();
        const cached = localCache[event.id] || PRESEEDED_CACHED_DISCOVERY[event.id];

        await delay(300);

        if (!cached) {
          const noPrep: EventGraphState = {
            eventId: event.id,
            status: 'no_prep',
            triageReason:
              'No cached steps for this custom event yet. Turn off "Use cached results" to research live with Gemini + Google Search.',
            nodes: [],
            visibleDepth: 0,
            fromCache: true,
          };
          setGraphs((prev) => ({ ...prev, [event.id]: noPrep }));
          return noPrep;
        }

        if (!cached.needsPrep) {
          const noPrep: EventGraphState = {
            eventId: event.id,
            status: 'no_prep',
            triageReason: cached.triageReason,
            nodes: [],
            visibleDepth: 0,
            fromCache: true,
          };
          setGraphs((prev) => ({ ...prev, [event.id]: noPrep }));
          return noPrep;
        }

        const maxDepth = Math.max(...cached.nodes.map((n) => n.depth), 1);
        for (let d = 0; d <= maxDepth; d++) {
          setGraphs((prev) => ({
            ...prev,
            [event.id]: {
              eventId: event.id,
              status: d < maxDepth ? 'analysing' : 'ready',
              analysingDetail:
                d === 0
                  ? 'Checking official sources...'
                  : `Discovering steps (layer ${d} of ${maxDepth})...`,
              triageReason: cached.triageReason,
              nodes: cached.nodes,
              visibleDepth: d,
              fromCache: true,
              updatedAt: new Date().toISOString(),
            },
          }));
          if (d < maxDepth) await delay(420);
        }

        return {
          eventId: event.id,
          status: 'ready',
          triageReason: cached.triageReason,
          nodes: cached.nodes,
          visibleDepth: maxDepth,
          fromCache: true,
          updatedAt: new Date().toISOString(),
        };
      }

      // --- LIVE GEMINI + GOOGLE SEARCH GROUNDING MODE ---
      try {
        const triage = await apiTriageEvent(event, userProfile);
        if (!triage.needsPrep) {
          saveDiscoveryCacheEntry(event.id, {
            needsPrep: false,
            triageReason: triage.reason,
            nodes: [],
          });
          const noPrep: EventGraphState = {
            eventId: event.id,
            status: 'no_prep',
            triageReason: triage.reason,
            nodes: [],
            visibleDepth: 0,
            fromCache: false,
          };
          setGraphs((prev) => ({ ...prev, [event.id]: noPrep }));
          return noPrep;
        }

        const rootNode: PrepNodeData = {
          id: `${event.id}-root`,
          title: event.title,
          type: 'event',
          description:
            event.description || `Upcoming event at ${event.location} on ${event.startDate}.`,
          dependsOn: [],
          outputs: [`Attend ${event.title}`],
          requirementLevel: 'required',
          condition: null,
          sourceUrl: 'https://travel.state.gov',
          sourceTitle: 'Official Event',
          notes: triage.reason,
          depth: 0,
          isActionable: false,
        };

        const nodesById = new Map<string, PrepNodeData>([[rootNode.id, rootNode]]);

        const publishProgress = (depth: number, detail: string, done = false) => {
          setGraphs((prev) => ({
            ...prev,
            [event.id]: {
              eventId: event.id,
              status: done ? 'ready' : 'analysing',
              analysingDetail: done ? undefined : detail,
              triageReason: triage.reason,
              nodes: Array.from(nodesById.values()),
              visibleDepth: depth,
              fromCache: false,
              updatedAt: new Date().toISOString(),
            },
          }));
        };

        publishProgress(0, 'Researching official sources via Google Search...');

        const lvl1 = await apiDiscoverPrerequisites({
          event,
          userProfile,
          existingNodes: Array.from(nodesById.values()),
          depth: 1,
        });

        rootNode.dependsOn = Array.from(new Set(lvl1.parentDependsOn));
        for (const n of lvl1.nodes) {
          if (!nodesById.has(n.id)) {
            nodesById.set(n.id, { ...n, depth: 1 });
          }
        }
        publishProgress(1, 'Checking what those steps depend on (layer 2 of 3)...');

        let frontier = lvl1.nodes.filter((n) => !n.isActionable).slice(0, 4);
        for (let depth = 2; depth <= 3 && frontier.length > 0; depth++) {
          const nextFrontier: PrepNodeData[] = [];
          for (const target of frontier) {
            publishProgress(
              depth - 1,
              `Researching layer ${depth}/3: ${target.title}...`
            );
            try {
              const res = await apiDiscoverPrerequisites({
                event,
                userProfile,
                targetNode: target,
                existingNodes: Array.from(nodesById.values()),
                depth,
              });
              const existingTarget = nodesById.get(target.id);
              if (existingTarget) {
                existingTarget.dependsOn = Array.from(
                  new Set([
                    ...existingTarget.dependsOn,
                    ...res.parentDependsOn.filter((id) => id !== existingTarget.id),
                  ])
                );
              }
              for (const child of res.nodes) {
                if (child.id === target.id) continue;
                if (!nodesById.has(child.id)) {
                  const normalizedChild: PrepNodeData = { ...child, depth };
                  nodesById.set(child.id, normalizedChild);
                  if (!child.isActionable && depth < 3) {
                    nextFrontier.push(normalizedChild);
                  }
                }
              }
            } catch (subErr) {
              console.warn(`Depth ${depth} expansion skipped for ${target.id}:`, subErr);
            }
          }
          publishProgress(depth, `Found layer ${depth} steps...`);
          frontier = nextFrontier.slice(0, 3);
        }

        const finalNodes = Array.from(nodesById.values());
        saveDiscoveryCacheEntry(event.id, {
          needsPrep: true,
          triageReason: triage.reason,
          nodes: finalNodes,
        });

        const finalState: EventGraphState = {
          eventId: event.id,
          status: 'ready',
          triageReason: triage.reason,
          nodes: finalNodes,
          visibleDepth: 3,
          fromCache: false,
          updatedAt: new Date().toISOString(),
        };
        setGraphs((prev) => ({ ...prev, [event.id]: finalState }));
        return finalState;
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Gemini discovery failed';
        pushToast(
          'Live Gemini request failed',
          `${message} — enable "Use cached results" to continue offline.`,
          'warning'
        );
        setGraphs((prev) => ({
          ...prev,
          [event.id]: {
            eventId: event.id,
            status: 'unscanned',
            nodes: [],
            visibleDepth: 0,
            fromCache: false,
          },
        }));
        return null;
      }
    },
    [attachEventToExistingGraph, events, pushToast, useCached, userProfile]
  );

  // Scan all visible events
  const handleScanCalendar = useCallback(async () => {
    if (isScanning) return;
    setIsScanning(true);
    try {
      const ordered = [...visibleEvents].sort((a, b) => {
        if (a.isAppointment && !b.isAppointment) return 1;
        if (!a.isAppointment && b.isAppointment) return -1;
        return 0;
      });

      const workingGraphs: Record<string, EventGraphState> = { ...graphs };

      for (const ev of ordered) {
        if (ev.linkedToEventId) continue;
        if (ev.id === 'evt-gatech') {
          setSelectedEventId(ev.id);
        }
        const result = await discoverSingleEvent(ev, workingGraphs);
        if (result) {
          workingGraphs[ev.id] = result;
        }
      }
    } finally {
      setIsScanning(false);
    }
  }, [discoverSingleEvent, graphs, isScanning, visibleEvents]);

  const handleUpdateEventDate = useCallback(
    (eventId: string, newStartDate: string) => {
      setEvents((prev) =>
        prev.map((ev) => (ev.id === eventId ? { ...ev, startDate: newStartDate } : ev))
      );

      const targetEvent = events.find((e) => e.id === eventId);
      if (targetEvent?.linkedToEventId && targetEvent.linkedNodeId) {
        setGraphs((prev) => {
          const parent = prev[targetEvent.linkedToEventId!];
          if (!parent) return prev;
          return {
            ...prev,
            [targetEvent.linkedToEventId!]: {
              ...parent,
              nodes: parent.nodes.map((n) =>
                n.id === targetEvent.linkedNodeId
                  ? { ...n, scheduledDate: newStartDate }
                  : n
              ),
            },
          };
        });
      }
    },
    [events]
  );

  // Node completion state change with automatic re-evaluation & celebration banner
  const handleSetNodeState = useCallback(
    (nodeId: string, nextState: ManualNodeState) => {
      setManualStates((prev) => {
        const updated = { ...prev, [nodeId]: nextState };

        if (activeGraph && nextState === 'completed' && prev[nodeId] !== 'completed') {
          const nodesById = new Map(activeGraph.nodes.map((n) => [n.id, n]));
          const completedNode = nodesById.get(nodeId);
          const newlyReadyIds: string[] = [];
          const newlyReadyTitles: string[] = [];

          for (const n of activeGraph.nodes) {
            if (n.id === nodeId || n.depth === 0) continue;
            const before = computeNodeStatus(n, nodesById, prev);
            const after = computeNodeStatus(n, nodesById, updated);
            if (before === 'blocked' && after === 'ready') {
              newlyReadyIds.push(n.id);
              newlyReadyTitles.push(n.title);
            }
          }

          if (newlyReadyIds.length > 0) {
            setNewlyUnblockedIds(new Set(newlyReadyIds));
            window.setTimeout(() => {
              setNewlyUnblockedIds(new Set());
            }, 3200);
          }

          setCelebration({
            id: Date.now(),
            completedTitle: completedNode?.title || 'Step',
            unlockedTitles: newlyReadyTitles,
          });
          if (celebrationTimerRef.current) {
            window.clearTimeout(celebrationTimerRef.current);
          }
          celebrationTimerRef.current = window.setTimeout(() => {
            setCelebration(null);
          }, 8000);
        }

        return updated;
      });
    },
    [activeGraph]
  );

  const handleQuickToggleNode = useCallback(
    (nodeId: string) => {
      const current = manualStates[nodeId];
      handleSetNodeState(nodeId, current === 'completed' ? 'idle' : 'completed');
    },
    [handleSetNodeState, manualStates]
  );

  // All visible events happening tomorrow relative to demoDate
  const tomorrowDateIso = useMemo(() => addDays(demoDate, 1), [demoDate]);

  const tomorrowsEvents = useMemo(() => {
    return visibleEvents.filter((ev) => ev.startDate === tomorrowDateIso);
  }, [tomorrowDateIso, visibleEvents]);

  const loadTomorrowBriefingFor = useCallback(
    async (appointment: CalendarEvent) => {
      if (useCached) {
        const jitCache = loadJitCache();
        const cached = jitCache[appointment.id];
        if (cached) {
          setTomorrowBriefings((prev) => ({
            ...prev,
            [appointment.id]: {
              ...cached,
              dateTime: `${appointment.startDate}${appointment.time ? ` at ${appointment.time}` : ''}`,
              fromCache: true,
            },
          }));
          return;
        }
        setTomorrowBriefings((prev) => ({
          ...prev,
          [appointment.id]: getPreseededJitBriefing(
            appointment.id,
            appointment.title,
            appointment.startDate,
            appointment.time,
            appointment.location
          ),
        }));
        return;
      }

      setTomorrowLoadingIds((prev) => new Set(prev).add(appointment.id));
      try {
        const relatedNodes = appointment.linkedToEventId
          ? graphs[appointment.linkedToEventId]?.nodes || []
          : graphs[appointment.id]?.nodes || [];
        const live = await apiGenerateJitPrep({
          event: appointment,
          graphNodes: relatedNodes,
          userProfile,
        });
        const isBloodTest =
          appointment.id === 'evt-blood-test' ||
          appointment.title.toLowerCase().includes('blood test');
        const full: JitPrepBriefing = {
          ...live,
          eventId: appointment.id,
          fromCache: false,
          ...(isBloodTest
            ? {
                highlightBanner: live.highlightBanner || 'Stop eating by 11:00 PM tonight',
                proactiveReminder:
                  live.proactiveReminder ||
                  '9:00 PM reminder (16 Nov): Blood test tomorrow at 9 AM. Stop eating by 11 PM tonight.',
              }
            : {}),
        };
        saveJitCacheEntry(appointment.id, full);
        setTomorrowBriefings((prev) => ({ ...prev, [appointment.id]: full }));
      } catch {
        setTomorrowBriefings((prev) => ({
          ...prev,
          [appointment.id]: getPreseededJitBriefing(
            appointment.id,
            appointment.title,
            appointment.startDate,
            appointment.time,
            appointment.location
          ),
        }));
      } finally {
        setTomorrowLoadingIds((prev) => {
          const next = new Set(prev);
          next.delete(appointment.id);
          return next;
        });
      }
    },
    [graphs, useCached, userProfile]
  );

  useEffect(() => {
    const appointmentsTomorrow = tomorrowsEvents.filter((ev) => ev.isAppointment);
    for (const appt of appointmentsTomorrow) {
      const key = `${appt.id}:${appt.startDate}:${useCached}`;
      if (fetchedBriefingKeysRef.current.has(key)) continue;
      fetchedBriefingKeysRef.current.add(key);
      loadTomorrowBriefingFor(appt);
    }
  }, [loadTomorrowBriefingFor, tomorrowsEvents, useCached]);

  const handleToggleJitItem = useCallback(
    (item: JitChecklistItem) => {
      if (item.nodeId) {
        handleQuickToggleNode(item.nodeId);
      } else {
        setExtraJitChecked((prev) => {
          const next = new Set(prev);
          if (next.has(item.id)) next.delete(item.id);
          else next.add(item.id);
          return next;
        });
      }
    },
    [handleQuickToggleNode]
  );

  const handleSaveProfile = useCallback(
    (profile: UserProfile) => {
      setUserProfile(profile);
      saveProfile(profile);
      pushToast('Profile updated', 'Future scans will use your updated profile.', 'success');
    },
    [pushToast]
  );

  const handleClearCache = useCallback(() => {
    clearAllCaches();
    pushToast('Local cache cleared', 'Pre-seeded demo fallback remains available.');
  }, [pushToast]);

  const handleResetDemo = useCallback(() => {
    setEvents(DEMO_EVENTS);
    setVisibleEventIds(DEMO_EVENTS.filter((e) => e.initialVisible).map((e) => e.id));
    setSelectedEventId('evt-gatech');
    setSelectedNodeId(null);
    setGraphs({});
    setManualStates({});
    setCelebration(null);
    setExtraJitChecked(new Set());
    setTomorrowBriefings({});
    fetchedBriefingKeysRef.current.clear();
    setActiveView('journey');
    setDemoDate(getTodayIso());
    saveNodeProgress({});
    pushToast('Demo reset', 'Calendar and progress restored to initial state.');
  }, [pushToast]);

  const visaInterviewEvent = visibleEvents.find((e) => e.id === 'evt-visa-interview');

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#F6F7F5] text-[#131B1A]">
      <TopBar
        demoDate={demoDate}
        onDemoDateChange={setDemoDate}
        useCached={useCached}
        onToggleCached={setUseCached}
        isScanning={isScanning}
        onScanCalendar={handleScanCalendar}
        onOpenSettings={() => setSettingsOpen(true)}
        onOpenGoogleCalendar={() => setGoogleCalOpen(true)}
        hasApiKey={serverHealth.hasApiKey}
        visaInterviewDate={visaInterviewEvent?.startDate}
        tomorrowEventCount={tomorrowsEvents.length}
        isTomorrowViewOpen={activeView === 'tomorrow'}
        onToggleTomorrowView={() =>
          setActiveView((prev) => (prev === 'tomorrow' ? 'journey' : 'tomorrow'))
        }
      />

      <div className="relative flex min-h-0 flex-1 flex-col lg:flex-row overflow-hidden">
        {activeView === 'tomorrow' ? (
          <TomorrowView
            tomorrowDateIso={tomorrowDateIso}
            events={tomorrowsEvents}
            briefingsByEventId={tomorrowBriefings}
            loadingEventIds={tomorrowLoadingIds}
            manualStates={manualStates}
            extraCheckedIds={extraJitChecked}
            onToggleItem={handleToggleJitItem}
            onBackToJourney={() => setActiveView('journey')}
            onJumpToNightBeforeInterview={() => {
              const target = visaInterviewEvent
                ? addDays(visaInterviewEvent.startDate, -1)
                : '2026-11-15';
              setDemoDate(target);
            }}
          />
        ) : (
          <JourneyView
            selectedEvent={selectedEvent}
            graphState={activeGraph}
            manualStates={manualStates}
            newlyUnblockedIds={newlyUnblockedIds}
            linkedNodeIds={linkedNodeIds}
            celebration={celebration}
            onDismissCelebration={() => setCelebration(null)}
            onSetNodeState={handleSetNodeState}
            onScanCalendar={handleScanCalendar}
            onOpenGraphModal={() => setGraphModalOpen(true)}
          />
        )}

        <CalendarSidebar
          isOpen={calendarOpen}
          onClose={() => setCalendarOpen(false)}
          visibleEvents={visibleEvents}
          selectedEventId={selectedEventId}
          onSelectEvent={(id) => {
            setSelectedEventId(id);
            setSelectedNodeId(null);
            setCelebration(null);
            setActiveView('journey');
          }}
          onUpdateEventDate={handleUpdateEventDate}
          graphs={graphs}
          manualStates={manualStates}
          userProfile={userProfile}
          onOpenSettings={() => setSettingsOpen(true)}
        />

        {/* Small "Show calendar" button pinned to the bottom-right edge when Calendar panel is closed */}
        {!calendarOpen && (
          <button
            type="button"
            onClick={() => setCalendarOpen(true)}
            aria-label="Show calendar panel"
            className="animate-toast-in absolute right-5 bottom-5 z-30 inline-flex items-center gap-1.5 rounded-xl border border-[#C2CDC8] bg-white px-3.5 py-2.5 text-xs font-bold text-[#14453D] shadow-dossier-hover hover:border-[#14453D] hover:bg-[#E7F1EE] transition-colors cursor-pointer"
          >
            <CalendarDays className="h-4 w-4" />
            <span>Show calendar</span>
          </button>
        )}
      </div>

      {/* Optional "See how it connects" dependency graph modal */}
      <GraphModal
        isOpen={graphModalOpen}
        selectedEvent={selectedEvent}
        graphState={activeGraph}
        manualStates={manualStates}
        selectedNodeId={selectedNodeId}
        newlyUnblockedIds={newlyUnblockedIds}
        linkedNodeIds={linkedNodeIds}
        onSelectNode={setSelectedNodeId}
        onQuickToggleNode={handleQuickToggleNode}
        onSetNodeState={handleSetNodeState}
        onScanCalendar={handleScanCalendar}
        onClose={() => setGraphModalOpen(false)}
      />

      <SettingsModal
        isOpen={settingsOpen}
        userProfile={userProfile}
        serverHealth={serverHealth}
        onSaveProfile={handleSaveProfile}
        onClearCache={handleClearCache}
        onResetDemo={handleResetDemo}
        onClose={() => setSettingsOpen(false)}
      />

      <GoogleCalendarModal
        isOpen={googleCalOpen}
        onClose={() => setGoogleCalOpen(false)}
      />

      <ToastContainer
        toasts={toasts}
        onDismiss={(id) => setToasts((prev) => prev.filter((t) => t.id !== id))}
      />
    </div>
  );
}

export default App;

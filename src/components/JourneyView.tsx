import { useMemo, useState } from 'react';
import {
  Calendar,
  CalendarClock,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileText,
  GitBranch,
  Hourglass,
  Link2,
  Loader2,
  Lock,
  PartyPopper,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import type {
  CalendarEvent,
  CelebrationState,
  EventGraphState,
  ManualNodeState,
  NodeType,
  PrepNodeData,
} from '../types';
import {
  computeNodeStatus,
  getMissingPrerequisites,
  getSourceDomain,
  getStagesForEvent,
  getWhyItMattersLine,
  inferNodeStageId,
} from '../utils/graphUtils';
import { formatDayMonth } from '../utils/dateUtils';

interface JourneyViewProps {
  selectedEvent: CalendarEvent | null;
  graphState: EventGraphState | null;
  manualStates: Record<string, ManualNodeState>;
  newlyUnblockedIds: Set<string>;
  linkedNodeIds: Set<string>;
  celebration: CelebrationState | null;
  onDismissCelebration: () => void;
  onSetNodeState: (nodeId: string, state: ManualNodeState) => void;
  onScanCalendar: () => void;
  onOpenGraphModal: () => void;
}

const FRIENDLY_TYPE_META: Record<
  NodeType,
  { label: string; icon: typeof FileText; chipClass: string }
> = {
  event: {
    label: 'Event',
    icon: Calendar,
    chipClass: 'bg-[#E7F1EE] text-[#14453D]',
  },
  document: {
    label: 'Document',
    icon: FileText,
    chipClass: 'bg-[#E7F1EE] text-[#14453D]',
  },
  application: {
    label: 'Form',
    icon: ClipboardList,
    chipClass: 'bg-[#EEF1EE] text-[#2D3B38]',
  },
  payment: {
    label: 'Payment',
    icon: CreditCard,
    chipClass: 'bg-[#EAF2F0] text-[#14453D]',
  },
  appointment: {
    label: 'Appointment',
    icon: CalendarClock,
    chipClass: 'bg-[#E7F1EE] text-[#14453D]',
  },
  external_processing: {
    label: 'Waiting on others',
    icon: Hourglass,
    chipClass: 'bg-[#FEF3C7] text-[#92400E]',
  },
};

export function JourneyView({
  selectedEvent,
  graphState,
  manualStates,
  newlyUnblockedIds,
  linkedNodeIds,
  celebration,
  onDismissCelebration,
  onSetNodeState,
  onScanCalendar,
  onOpenGraphModal,
}: JourneyViewProps) {
  const [doneExpanded, setDoneExpanded] = useState(false);
  const [showAllDoNow, setShowAllDoNow] = useState(false);

  const visibleSteps = useMemo(() => {
    if (!graphState) return [];
    return graphState.nodes.filter((n) => n.depth > 0 && n.depth <= graphState.visibleDepth);
  }, [graphState]);

  const allNodesById = useMemo(
    () => new Map((graphState?.nodes || []).map((n) => [n.id, n])),
    [graphState]
  );

  const stages = useMemo(
    () => (selectedEvent ? getStagesForEvent(selectedEvent.id, visibleSteps) : []),
    [selectedEvent, visibleSteps]
  );

  const stageOrderIndex = useMemo(() => {
    const map = new Map<string, number>();
    stages.forEach((s, i) => map.set(s.id, i));
    return map;
  }, [stages]);

  const sortedSteps = useMemo(() => {
    const levelRank = { required: 0, conditional: 1, recommended: 2 };
    return [...visibleSteps].sort((a, b) => {
      const sa = stageOrderIndex.get(inferNodeStageId(a, stages)) ?? 99;
      const sb = stageOrderIndex.get(inferNodeStageId(b, stages)) ?? 99;
      if (sa !== sb) return sa - sb;
      return levelRank[a.requirementLevel] - levelRank[b.requirementLevel];
    });
  }, [stages, stageOrderIndex, visibleSteps]);

  const { doNowAll, waitingOnOthers, upNext, doneSteps } = useMemo(() => {
    const doNow: PrepNodeData[] = [];
    const waiting: PrepNodeData[] = [];
    const locked: PrepNodeData[] = [];
    const completed: PrepNodeData[] = [];

    for (const step of sortedSteps) {
      const status = computeNodeStatus(step, allNodesById, manualStates);
      if (status === 'completed') {
        completed.push(step);
      } else if (status === 'blocked') {
        locked.push(step);
      } else if (step.type === 'external_processing') {
        waiting.push(step);
      } else {
        doNow.push(step);
      }
    }

    return {
      doNowAll: doNow,
      waitingOnOthers: waiting,
      upNext: locked,
      doneSteps: completed,
    };
  }, [allNodesById, manualStates, sortedSteps]);

  const stageStats = useMemo(() => {
    return stages.map((stage) => {
      const items = sortedSteps.filter((n) => inferNodeStageId(n, stages) === stage.id);
      const done = items.filter((n) => manualStates[n.id] === 'completed').length;
      return {
        ...stage,
        total: items.length,
        done,
        isComplete: items.length > 0 && done === items.length,
      };
    });
  }, [manualStates, sortedSteps, stages]);

  const currentStageIndex = useMemo(() => {
    const idx = stageStats.findIndex((s) => s.total > 0 && !s.isComplete);
    if (idx !== -1) return idx;
    return Math.max(stageStats.length - 1, 0);
  }, [stageStats]);

  const totalSteps = visibleSteps.length;
  const completedCount = doneSteps.length;
  const progressPct = totalSteps > 0 ? Math.round((completedCount / totalSteps) * 100) : 0;
  const allFinished = totalSteps > 0 && completedCount === totalSteps;

  const plainSummarySentence = useMemo(() => {
    if (allFinished) {
      return "You're all set. Every prerequisite step for this event is complete.";
    }
    if (waitingOnOthers.length > 0 && doNowAll.length === 0) {
      return (
        waitingOnOthers[0].waitingMessage ||
        `Waiting on an external step: ${waitingOnOthers[0].title}.`
      );
    }
    const activeStage = stageStats[currentStageIndex];
    if (activeStage) return activeStage.summaryLine;
    return 'Follow these steps one by one so nothing catches you off guard.';
  }, [allFinished, currentStageIndex, doNowAll.length, stageStats, waitingOnOthers]);

  const displayedDoNow = showAllDoNow ? doNowAll : doNowAll.slice(0, 3);
  const hiddenDoNowCount = Math.max(doNowAll.length - displayedDoNow.length, 0);

  if (!selectedEvent) {
    return (
      <main className="flex flex-1 flex-col items-center justify-center bg-[#F6F7F5] p-8 text-center">
        <p className="text-sm font-medium text-[#667572]">
          Pick an event from your calendar to see its preparation journey.
        </p>
      </main>
    );
  }

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[#F6F7F5] overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        {/* Unscanned state */}
        {(!graphState || graphState.status === 'unscanned') && (
          <div className="mx-auto flex min-h-full max-w-2xl flex-col items-center justify-center px-5 py-12">
            <div className="w-full rounded-2xl border border-[#DCE2DF] bg-white p-7 sm:p-9 shadow-dossier">
              <div className="flex items-start justify-between gap-4">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-[#E7F1EE] text-[#14453D]">
                  <Sparkles className="h-5 w-5" />
                </div>
                <span className="tabular-nums rounded-md border border-[#DCE2DF] bg-[#F6F7F5] px-2.5 py-1 text-xs font-semibold text-[#465451]">
                  {formatDayMonth(selectedEvent.startDate)} · {selectedEvent.location}
                </span>
              </div>

              <h2 className="mt-5 text-2xl font-bold tracking-[-0.02em] text-[#131B1A]">
                Prepare for {selectedEvent.title}
              </h2>
              <p className="mt-2.5 max-w-[62ch] text-[15px] leading-relaxed text-[#465451]">
                Your calendar tells you when and where to go. Before You Go researches official
                government, embassy, and university sources to lay out the exact steps you need
                beforehand — in plain English.
              </p>

              {/* Quiet hairline summary strip */}
              <div className="mt-6 grid grid-cols-1 sm:grid-cols-3 gap-4 border-y border-[#EEF1EE] py-4 text-left">
                <div>
                  <p className="text-xs font-bold text-[#131B1A]">Smart triage</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#667572]">
                    Skips routine meetings and focuses on milestones that require paperwork.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[#131B1A]">Official sources only</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#667572]">
                    Every step links directly to `.gov`, embassy, or university guidance.
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold text-[#131B1A]">Clear next actions</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#667572]">
                    Shows the 1–3 steps you can do today while hiding locked future steps.
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={onScanCalendar}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#14453D] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#0F3630] transition-colors cursor-pointer"
                >
                  <Sparkles className="h-4 w-4" />
                  Scan calendar
                </button>
                <span className="text-xs text-[#667572]">
                  Scans all visible calendar events at once
                </span>
              </div>
            </div>
          </div>
        )}

        {/* No prep needed state */}
        {graphState?.status === 'no_prep' && (
          <div className="mx-auto flex min-h-full max-w-xl flex-col items-center justify-center px-5 py-12">
            <div className="w-full rounded-2xl border border-[#DCE2DF] bg-white p-8 shadow-dossier text-center">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0F9F4] text-[#166534]">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h2 className="mt-4 text-xl font-bold tracking-[-0.02em] text-[#131B1A]">
                No prep needed
              </h2>
              <p className="mt-2 mx-auto max-w-[52ch] text-sm leading-relaxed text-[#465451]">
                {graphState.triageReason ||
                  `"${selectedEvent.title}" doesn't need any advance forms, documents, or applications.`}
              </p>
              <p className="mt-5 text-xs text-[#667572]">
                Select a trip or international milestone from your calendar (such as Georgia Tech
                Exchange) to view its step-by-step journey.
              </p>
            </div>
          </div>
        )}

        {/* Active / Analysing Journey View */}
        {graphState && (graphState.status === 'ready' || graphState.status === 'analysing') && (
          <div className="mx-auto max-w-[780px] px-4 py-6 sm:px-8 sm:py-8 space-y-8">
            {/* 1. TOP PROGRESS DOSSIER HEADER + HORIZONTAL STEPPER */}
            <section className="rounded-2xl border border-[#DCE2DF] bg-white p-6 sm:p-7 shadow-dossier">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="min-w-0 flex-1">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#131B1A]">
                    {selectedEvent.title.replace(/\s*-\s*Spring\s*2027/i, '')}
                  </h2>

                  <p className="mt-2 max-w-[64ch] text-[15px] leading-relaxed text-[#465451]">
                    {graphState.status === 'analysing' && totalSteps === 0
                      ? graphState.analysingDetail || 'Researching official requirements...'
                      : plainSummarySentence}
                  </p>
                </div>

                {totalSteps > 0 && (
                  <button
                    type="button"
                    onClick={onOpenGraphModal}
                    className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] px-3 py-1.5 text-xs font-semibold text-[#465451] hover:border-[#14453D] hover:bg-[#E7F1EE] hover:text-[#14453D] transition-colors cursor-pointer"
                  >
                    <GitBranch className="h-3.5 w-3.5" />
                    See how it connects
                  </button>
                )}
              </div>

              {/* Progress Bar */}
              <div className="mt-5">
                <div className="flex items-center justify-between text-xs mb-2">
                  <span className="tabular-nums font-semibold text-[#465451]">
                    {completedCount} of {totalSteps} steps completed
                  </span>
                  <span
                    className={`tabular-nums font-bold ${
                      allFinished ? 'text-[#166534]' : 'text-[#14453D]'
                    }`}
                  >
                    {progressPct}%
                  </span>
                </div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#EEF1EE]">
                  <div
                    className={`h-full rounded-full transition-all duration-400 ease-out ${
                      allFinished ? 'bg-[#15803D]' : 'bg-[#14453D]'
                    }`}
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {/* Analysing progress pill while discovering */}
              {graphState.status === 'analysing' && (
                <div className="mt-4 inline-flex items-center gap-2 rounded-xl border border-[#B8D3CC] bg-[#E7F1EE] px-3.5 py-2 text-xs font-semibold text-[#14453D]">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  <span>
                    {graphState.analysingDetail || 'Discovering steps from official sources...'}
                  </span>
                </div>
              )}

              {/* HORIZONTAL STEPPER */}
              {stageStats.length > 0 && totalSteps > 0 && (
                <div className="mt-6 border-t border-[#EEF1EE] pt-5 overflow-x-auto">
                  <ol className="flex items-center justify-between min-w-[500px] gap-2">
                    {stageStats.map((stage, idx) => {
                      const isCurrent = !allFinished && idx === currentStageIndex;
                      const isDone = stage.isComplete || allFinished;

                      return (
                        <li key={stage.id} className="flex flex-1 items-center">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`tabular-nums flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold transition-colors ${
                                isDone
                                  ? 'bg-[#15803D] text-white'
                                  : isCurrent
                                  ? 'bg-[#14453D] text-white ring-4 ring-[#E7F1EE]'
                                  : 'bg-[#EEF1EE] text-[#667572]'
                              }`}
                            >
                              {isDone ? <Check className="h-3.5 w-3.5 stroke-[2.75]" /> : idx + 1}
                            </span>
                            <div className="min-w-0">
                              <p
                                className={`text-xs font-bold leading-tight truncate ${
                                  isCurrent
                                    ? 'text-[#131B1A]'
                                    : isDone
                                    ? 'text-[#166534]'
                                    : 'text-[#667572]'
                                }`}
                              >
                                {stage.label}
                              </p>
                              <p className="tabular-nums text-[11px] text-[#667572]">
                                {stage.done}/{stage.total} done
                              </p>
                            </div>
                          </div>

                          {idx < stageStats.length - 1 && (
                            <div
                              className={`mx-3 h-[1.5px] flex-1 rounded-full ${
                                isDone ? 'bg-[#86EFAC]' : 'bg-[#DCE2DF]'
                              }`}
                            />
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              )}
            </section>

            {/* CELEBRATION BANNER */}
            {celebration && (
              <div
                key={celebration.id}
                className="animate-celebrate-pop flex items-start justify-between gap-3 rounded-2xl border border-[#B8D3CC] bg-[#E7F1EE] px-5 py-4"
              >
                <div className="flex items-start gap-3">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#14453D] text-white">
                    <PartyPopper className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-sm font-bold text-[#131B1A]">
                      {celebration.unlockedTitles.length > 0
                        ? `Unlocked ${celebration.unlockedTitles.length} new ${
                            celebration.unlockedTitles.length === 1 ? 'step' : 'steps'
                          }: ${celebration.unlockedTitles.join(', ')}`
                        : `"${celebration.completedTitle}" is checked off.`}
                    </p>
                    <p className="mt-0.5 text-xs text-[#465451]">
                      {celebration.unlockedTitles.length > 0
                        ? 'Your new steps have moved right up into "Do this now" below.'
                        : 'Finish the remaining steps in "Do this now" to unlock the next stage.'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onDismissCelebration}
                  aria-label="Dismiss notification"
                  className="rounded-lg p-1 text-[#465451] hover:bg-white/60 hover:text-[#131B1A] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            )}

            {/* 2. "DO THIS NOW" SECTION */}
            {!allFinished && (
              <section aria-labelledby="do-this-now-heading" className="space-y-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <h3
                      id="do-this-now-heading"
                      className="text-base font-bold tracking-[-0.01em] text-[#131B1A]"
                    >
                      Do this now
                    </h3>
                    <span className="tabular-nums rounded-md bg-[#E7F1EE] px-2 py-0.5 text-xs font-bold text-[#14453D]">
                      {doNowAll.length}
                    </span>
                  </div>
                  <span className="text-xs text-[#667572]">
                    Actionable right now — no waiting required
                  </span>
                </div>

                {displayedDoNow.length === 0 ? (
                  <div className="rounded-2xl border border-[#DCE2DF] bg-white p-6 text-center text-sm text-[#465451]">
                    {waitingOnOthers.length > 0
                      ? 'Nothing you need to do right now — check "Waiting on others" below.'
                      : 'Discovering your next steps...'}
                  </div>
                ) : (
                  <div className="space-y-4">
                    {displayedDoNow.map((step) => {
                      const typeInfo = FRIENDLY_TYPE_META[step.type] || FRIENDLY_TYPE_META.document;
                      const TypeIcon = typeInfo.icon;
                      const domain = getSourceDomain(step.sourceUrl);
                      const whyLine = getWhyItMattersLine(step, visibleSteps);
                      const isNewlyUnlocked = newlyUnblockedIds.has(step.id);
                      const isLinked = linkedNodeIds.has(step.id);

                      return (
                        <article
                          key={step.id}
                          className={`animate-node-reveal rounded-2xl border bg-white p-5 sm:p-6 transition-all ${
                            isNewlyUnlocked
                              ? 'border-[#14453D] ring-4 ring-[#E7F1EE] shadow-dossier-hover'
                              : 'border-[#DCE2DF] shadow-dossier hover:border-[#C2CDC8] hover:shadow-dossier-hover'
                          }`}
                        >
                          {/* Top metadata row */}
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-semibold ${typeInfo.chipClass}`}
                              >
                                <TypeIcon className="h-3.5 w-3.5" />
                                {typeInfo.label}
                              </span>

                              {step.requirementLevel === 'conditional' && (
                                <span className="inline-flex items-center rounded-md bg-[#FFFBF2] border border-[#E8D0A0] px-2 py-0.5 text-xs font-semibold text-[#92400E]">
                                  Only if...
                                </span>
                              )}

                              {isNewlyUnlocked && (
                                <span className="inline-flex items-center gap-1 rounded-md bg-[#14453D] px-2 py-0.5 text-xs font-semibold text-white">
                                  <Sparkles className="h-3 w-3" />
                                  Just unlocked
                                </span>
                              )}

                              {isLinked && step.scheduledDate && (
                                <span className="tabular-nums inline-flex items-center gap-1 rounded-md bg-[#E7F1EE] border border-[#B8D3CC] px-2 py-0.5 text-xs font-semibold text-[#14453D]">
                                  <Link2 className="h-3.5 w-3.5" />
                                  Booked: {formatDayMonth(step.scheduledDate)}
                                  {step.scheduledTime ? ` · ${step.scheduledTime}` : ''}
                                </span>
                              )}
                            </div>

                            <a
                              href={step.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#667572] hover:text-[#14453D] hover:underline transition-colors"
                            >
                              <ShieldCheck className="h-3.5 w-3.5 text-[#14453D]" />
                              Source: {domain}
                            </a>
                          </div>

                          {/* Plain-English title */}
                          <h4 className="mt-3.5 text-lg sm:text-[19px] font-bold tracking-[-0.015em] text-[#131B1A] leading-snug">
                            {step.title}
                          </h4>

                          {/* Description */}
                          <p className="mt-2 max-w-[66ch] text-sm sm:text-[15px] leading-relaxed text-[#465451]">
                            {step.description}
                          </p>

                          {/* Why it matters */}
                          <div className="mt-3.5 rounded-xl border border-[#E7ECE8] bg-[#F6F7F5] px-3.5 py-2.5 text-sm leading-relaxed text-[#465451]">
                            <span className="font-bold text-[#131B1A]">Why it matters: </span>
                            {whyLine}
                          </div>

                          {/* Conditional callout */}
                          {step.condition && (
                            <div className="mt-2.5 rounded-xl border border-[#E8D0A0] bg-[#FFFBF2] px-3.5 py-2.5 text-sm leading-relaxed text-[#92400E]">
                              <span className="font-bold">Only if: </span>
                              {step.condition}
                            </div>
                          )}

                          {/* Action Buttons */}
                          <div className="mt-5 flex flex-col sm:flex-row sm:items-center gap-2.5 pt-1">
                            <button
                              type="button"
                              onClick={() => onSetNodeState(step.id, 'completed')}
                              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#14453D] px-5 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#0F3630] transition-colors cursor-pointer"
                            >
                              <Check className="h-4 w-4 stroke-[2.5]" />
                              Mark as done
                            </button>

                            <a
                              href={step.sourceUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DCE2DF] bg-white px-4 py-2.5 text-sm font-semibold text-[#131B1A] hover:border-[#C2CDC8] hover:bg-[#F6F7F5] transition-colors"
                            >
                              Go to official site
                              <ExternalLink className="h-3.5 w-3.5 text-[#667572]" />
                            </a>
                          </div>
                        </article>
                      );
                    })}

                    {hiddenDoNowCount > 0 && (
                      <button
                        type="button"
                        onClick={() => setShowAllDoNow(true)}
                        className="w-full rounded-xl border border-dashed border-[#C2CDC8] bg-white/80 py-3 text-sm font-semibold text-[#14453D] hover:border-[#14453D] hover:bg-white transition-colors cursor-pointer"
                      >
                        Show {hiddenDoNowCount} more ready {hiddenDoNowCount === 1 ? 'step' : 'steps'}
                      </button>
                    )}
                    {showAllDoNow && doNowAll.length > 3 && (
                      <button
                        type="button"
                        onClick={() => setShowAllDoNow(false)}
                        className="w-full rounded-xl border border-[#DCE2DF] bg-white py-2.5 text-xs font-semibold text-[#667572] hover:bg-[#F6F7F5] hover:text-[#131B1A] transition-colors cursor-pointer"
                      >
                        Show top 3 focus steps only
                      </button>
                    )}
                  </div>
                )}
              </section>
            )}

            {/* 3. "WAITING ON OTHERS" SECTION */}
            {waitingOnOthers.length > 0 && (
              <section aria-labelledby="waiting-heading" className="space-y-3.5">
                <div className="flex items-center gap-2.5">
                  <Hourglass className="h-4 w-4 text-[#B45309]" />
                  <h3
                    id="waiting-heading"
                    className="text-base font-bold tracking-[-0.01em] text-[#131B1A]"
                  >
                    Waiting on others
                  </h3>
                  <span className="tabular-nums rounded-md bg-[#FEF3C7] px-2 py-0.5 text-xs font-bold text-[#92400E]">
                    {waitingOnOthers.length}
                  </span>
                </div>

                <div className="space-y-3">
                  {waitingOnOthers.map((step) => {
                    const domain = getSourceDomain(step.sourceUrl);
                    const isNewlyUnlocked = newlyUnblockedIds.has(step.id);

                    return (
                      <article
                        key={step.id}
                        className={`animate-node-reveal rounded-2xl border border-[#E8D0A0] bg-[#FFFBF2] p-5 sm:p-6 ${
                          isNewlyUnlocked ? 'ring-4 ring-[#FEF3C7]' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 rounded-md bg-[#FEF3C7] px-2 py-0.5 text-xs font-semibold text-[#92400E]">
                            <Hourglass className="h-3.5 w-3.5" />
                            External processing
                          </span>
                          <a
                            href={step.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-[#92400E] hover:underline"
                          >
                            <ShieldCheck className="h-3.5 w-3.5 text-[#B45309]" />
                            Source: {domain}
                          </a>
                        </div>

                        <h4 className="mt-3 text-base sm:text-lg font-bold text-[#78350F]">
                          {step.waitingMessage || step.title}
                        </h4>
                        <p className="mt-1.5 max-w-[66ch] text-sm text-[#92400E] leading-relaxed">
                          {step.description}
                        </p>
                        {step.whyItMatters && (
                          <p className="mt-2 max-w-[66ch] text-sm text-[#92400E]/90 leading-relaxed">
                            <span className="font-bold">Why it matters: </span>
                            {step.whyItMatters}
                          </p>
                        )}

                        <div className="mt-4 flex flex-col sm:flex-row sm:items-center gap-2.5">
                          <button
                            type="button"
                            onClick={() => onSetNodeState(step.id, 'completed')}
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#B45309] px-4 py-2 text-xs sm:text-sm font-semibold text-white hover:bg-[#92400E] transition-colors cursor-pointer"
                          >
                            <Check className="h-4 w-4 stroke-[2.5]" />
                            I&apos;ve received it — mark as done
                          </button>
                          <a
                            href={step.sourceUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#E8D0A0] bg-white px-4 py-2 text-xs sm:text-sm font-semibold text-[#78350F] hover:bg-[#FEF3C7]/40 transition-colors"
                          >
                            Check official site
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 4. "UP NEXT" SECTION — compact quiet ledger rows */}
            {upNext.length > 0 && (
              <section aria-labelledby="up-next-heading" className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <Lock className="h-4 w-4 text-[#667572]" />
                  <h3
                    id="up-next-heading"
                    className="text-base font-bold tracking-[-0.01em] text-[#465451]"
                  >
                    Up next
                  </h3>
                  <span className="tabular-nums rounded-md bg-[#E7ECE8] px-2 py-0.5 text-xs font-bold text-[#465451]">
                    {upNext.length}
                  </span>
                </div>

                <div className="overflow-hidden rounded-2xl border border-[#DCE2DF] bg-white/80 divide-y divide-[#EEF1EE]">
                  {upNext.map((step) => {
                    const typeInfo = FRIENDLY_TYPE_META[step.type] || FRIENDLY_TYPE_META.document;
                    const TypeIcon = typeInfo.icon;
                    const missing = getMissingPrerequisites(step, allNodesById, manualStates);
                    const unlocksAfterText = missing.map((m) => m.title).join(', ');
                    const domain = getSourceDomain(step.sourceUrl);
                    const isLinked = linkedNodeIds.has(step.id);

                    return (
                      <div
                        key={step.id}
                        className="flex items-start gap-3.5 px-4 py-4 sm:px-5 text-[#465451]"
                      >
                        <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-[#EEF1EE] text-[#667572]">
                          <Lock className="h-3.5 w-3.5" />
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className="text-sm sm:text-[15px] font-bold text-[#2D3B38] leading-snug">
                                {step.title}
                              </h4>
                              <span className="inline-flex items-center gap-1 rounded-md bg-[#F1F4F2] px-2 py-0.5 text-[11px] font-semibold text-[#667572]">
                                <TypeIcon className="h-3 w-3" />
                                {typeInfo.label}
                              </span>
                              {step.requirementLevel === 'conditional' && (
                                <span className="rounded-md bg-[#FFFBF2] border border-[#E8D0A0] px-1.5 py-0.5 text-[11px] font-semibold text-[#92400E]">
                                  Only if...
                                </span>
                              )}
                              {isLinked && step.scheduledDate && (
                                <span className="tabular-nums inline-flex items-center gap-1 rounded-md bg-[#E7F1EE] px-2 py-0.5 text-[11px] font-semibold text-[#14453D]">
                                  <Link2 className="h-3 w-3" />
                                  Booked: {formatDayMonth(step.scheduledDate)}
                                </span>
                              )}
                            </div>

                            <span className="text-[11px] text-[#667572]">
                              Source: {domain}
                            </span>
                          </div>

                          <p className="mt-1 text-xs sm:text-[13px] text-[#667572]">
                            <span className="font-semibold text-[#465451]">Unlocks after: </span>
                            {unlocksAfterText || 'Previous steps'}
                          </p>

                          {step.condition && (
                            <p className="mt-1 text-xs text-[#92400E]">
                              <span className="font-semibold">Only if: </span>
                              {step.condition}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* 5. "DONE" SECTION (collapsed by default) */}
            {doneSteps.length > 0 && (
              <section
                aria-labelledby="done-heading"
                className="rounded-2xl border border-[#DCE2DF] bg-white overflow-hidden"
              >
                <button
                  type="button"
                  onClick={() => setDoneExpanded((prev) => !prev)}
                  className="flex w-full items-center justify-between px-5 py-4 text-left hover:bg-[#F6F7F5] transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-5 w-5 text-[#15803D]" />
                    <h3
                      id="done-heading"
                      className="tabular-nums text-sm font-bold text-[#131B1A]"
                    >
                      Done ({doneSteps.length})
                    </h3>
                  </div>
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-[#667572]">
                    <span>{doneExpanded ? 'Hide' : 'Show'}</span>
                    {doneExpanded ? (
                      <ChevronDown className="h-4 w-4" />
                    ) : (
                      <ChevronRight className="h-4 w-4" />
                    )}
                  </div>
                </button>

                {doneExpanded && (
                  <div className="divide-y divide-[#EEF1EE] border-t border-[#EEF1EE]">
                    {doneSteps.map((step) => (
                      <div
                        key={step.id}
                        className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 bg-[#F0F9F4]/40"
                      >
                        <div className="flex items-start gap-3 min-w-0 flex-1">
                          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#15803D]" />
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-[#465451] line-through decoration-[#15803D]/50">
                              {step.title}
                            </p>
                            <p className="text-xs text-[#667572]">
                              Source: {getSourceDomain(step.sourceUrl)}
                            </p>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onSetNodeState(step.id, 'idle')}
                          className="inline-flex items-center gap-1 rounded-lg border border-[#DCE2DF] bg-white px-2.5 py-1 text-xs font-semibold text-[#465451] hover:border-[#C2CDC8] hover:text-[#131B1A] cursor-pointer"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Undo
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </div>
        )}
      </div>
    </main>
  );
}

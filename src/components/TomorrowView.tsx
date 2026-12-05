import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  Bell,
  CalendarClock,
  CheckCircle2,
  Clock,
  ExternalLink,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Square,
  Volume2,
} from 'lucide-react';
import type {
  CalendarEvent,
  JitChecklistItem,
  JitPrepBriefing,
  ManualNodeState,
} from '../types';
import { formatShortDate, parseTimeMinutes } from '../utils/dateUtils';
import { apiSynthesizeSpeech } from '../services/api';

type PlaybackSpeed = 1 | 1.3 | 1.5;
const SPEED_OPTIONS: PlaybackSpeed[] = [1, 1.3, 1.5];

interface TomorrowViewProps {
  tomorrowDateIso: string;
  events: CalendarEvent[];
  briefingsByEventId: Record<string, JitPrepBriefing>;
  loadingEventIds: Set<string>;
  manualStates: Record<string, ManualNodeState>;
  extraCheckedIds: Set<string>;
  onToggleItem: (item: JitChecklistItem) => void;
  onBackToJourney: () => void;
  onJumpToNightBeforeInterview: () => void;
}

export function TomorrowView({
  tomorrowDateIso,
  events,
  briefingsByEventId,
  loadingEventIds,
  manualStates,
  extraCheckedIds,
  onToggleItem,
  onBackToJourney,
  onJumpToNightBeforeInterview,
}: TomorrowViewProps) {
  const [playbackSpeed, setPlaybackSpeed] = useState<PlaybackSpeed>(1.3);
  const [viewMode, setViewMode] = useState<'full' | 'summary'>('full');
  const [audioStatus, setAudioStatus] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [audioSource, setAudioSource] = useState<'gemini' | 'browser' | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const sortedEvents = useMemo(
    () =>
      [...events].sort((a, b) => parseTimeMinutes(a.time) - parseTimeMinutes(b.time)),
    [events]
  );

  const stopAudio = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current = null;
    }
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    setAudioStatus('idle');
    setAudioSource(null);
  }, []);

  useEffect(() => {
    return () => {
      stopAudio();
    };
  }, [stopAudio, tomorrowDateIso]);

  const handleSpeedChange = (nextSpeed: PlaybackSpeed) => {
    setPlaybackSpeed(nextSpeed);
    if (audioRef.current) {
      audioRef.current.playbackRate = nextSpeed;
      const el = audioRef.current as HTMLAudioElement & {
        preservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
        mozPreservesPitch?: boolean;
      };
      el.preservesPitch = true;
      el.webkitPreservesPitch = true;
      el.mozPreservesPitch = true;
    }
  };

  const isItemCompleted = (item: JitChecklistItem) => {
    if (item.nodeId) {
      return manualStates[item.nodeId] === 'completed';
    }
    return extraCheckedIds.has(item.id);
  };

  const eventNeedsPrep = (ev: CalendarEvent) => {
    return Boolean(ev.isAppointment || briefingsByEventId[ev.id] || loadingEventIds.has(ev.id));
  };

  const prepCount = sortedEvents.filter(eventNeedsPrep).length;

  const summaryLine = useMemo(() => {
    const total = sortedEvents.length;
    if (total === 0) {
      return `You have no events scheduled for tomorrow (${formatShortDate(tomorrowDateIso)}).`;
    }
    const eventWord = total === 1 ? 'event' : 'events';
    if (prepCount === 0) {
      return `Tomorrow you have ${total} ${eventWord}. None need preparation.`;
    }
    return `Tomorrow you have ${total} ${eventWord}. ${prepCount} ${
      prepCount === 1 ? 'needs' : 'need'
    } preparation.`;
  }, [prepCount, sortedEvents.length, tomorrowDateIso]);

  const buildFullDayBriefingScript = (): string => {
    if (sortedEvents.length === 0) return '';

    const parts: string[] = [
      `Here is your briefing for tomorrow, ${formatShortDate(tomorrowDateIso)}. ${summaryLine}`,
    ];

    sortedEvents.forEach((ev, idx) => {
      const ordinal = idx === 0 ? 'First' : idx === sortedEvents.length - 1 ? 'Next' : 'Then';
      const timeLabel = ev.time ? `at ${ev.time}` : 'during the day';
      const briefing = briefingsByEventId[ev.id];

      if (!eventNeedsPrep(ev) || !briefing) {
        parts.push(
          `${ordinal}, ${timeLabel}, you have ${ev.title} at ${ev.location}. Nothing to prepare for this one.`
        );
        return;
      }

      const requiredTitles = briefing.checklist.required.map((i) => i.title);
      const missingTitles = briefing.checklist.required
        .filter((i) => !isItemCompleted(i))
        .map((i) => i.title);
      const topTip = briefing.arrivalAndSecurity[0] || '';

      parts.push(`${ordinal}, ${timeLabel}, you have ${ev.title} at ${ev.location}.`);
      if (briefing.highlightBanner) {
        parts.push(`Important: ${briefing.highlightBanner}.`);
      }
      if (requiredTitles.length > 0) {
        parts.push(`Make sure to pack: ${requiredTitles.join(', ')}.`);
      }
      if (missingTitles.length > 0) {
        parts.push(
          `Watch out: ${missingTitles.length} required ${
            missingTitles.length === 1 ? 'item is' : 'items are'
          } not done yet: ${missingTitles.join(', ')}.`
        );
      } else {
        parts.push('All required items are already checked off.');
      }
      if (topTip) {
        parts.push(`Official arrival tip: ${topTip}`);
      }
    });

    return parts.join(' ');
  };

  const handleListen = async () => {
    if (audioStatus === 'playing' || audioStatus === 'loading') {
      stopAudio();
      return;
    }

    const script = buildFullDayBriefingScript();
    if (!script) return;

    setAudioStatus('loading');
    try {
      const { audioBase64, mimeType } = await apiSynthesizeSpeech(script);
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`) as HTMLAudioElement & {
        preservesPitch?: boolean;
        webkitPreservesPitch?: boolean;
        mozPreservesPitch?: boolean;
      };
      audio.preservesPitch = true;
      audio.webkitPreservesPitch = true;
      audio.mozPreservesPitch = true;
      audio.playbackRate = playbackSpeed;

      audioRef.current = audio;
      setAudioSource('gemini');
      setAudioStatus('playing');

      audio.onended = () => {
        setAudioStatus('idle');
        setAudioSource(null);
        audioRef.current = null;
      };
      audio.onerror = () => {
        setAudioStatus('idle');
        setAudioSource(null);
        audioRef.current = null;
      };
      await audio.play();
    } catch {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(script);
        utterance.rate = playbackSpeed;
        utterance.onend = () => {
          setAudioStatus('idle');
          setAudioSource(null);
        };
        utterance.onerror = () => {
          setAudioStatus('idle');
          setAudioSource(null);
        };
        setAudioSource('browser');
        setAudioStatus('playing');
        window.speechSynthesis.speak(utterance);
      } else {
        setAudioStatus('idle');
        setAudioSource(null);
      }
    }
  };

  const renderChecklistGroup = (heading: string, items: JitChecklistItem[]) => {
    if (items.length === 0) return null;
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
                    <CheckCircle2 className="h-4 w-4 text-[#15803D]" />
                  ) : (
                    <AlertCircle className="h-4 w-4 text-[#DC2626]" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`text-xs sm:text-[13px] font-bold ${
                        done
                          ? 'text-[#465451] line-through decoration-[#15803D]/50'
                          : 'text-[#7F1D1D]'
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
                      {done ? 'Done' : 'Not done yet'}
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

  return (
    <main className="flex min-w-0 flex-1 flex-col bg-[#F6F7F5] overflow-hidden">
      <div className="flex-1 overflow-y-auto">
        <div className="mx-auto max-w-[780px] px-4 py-6 sm:px-8 sm:py-8 space-y-6">
          {/* Top Navigation & Summary Header */}
          <section className="rounded-2xl border border-[#DCE2DF] bg-white p-6 sm:p-7 shadow-dossier">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => {
                  stopAudio();
                  onBackToJourney();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] px-3 py-1.5 text-xs font-semibold text-[#465451] hover:border-[#14453D] hover:bg-[#E7F1EE] hover:text-[#14453D] transition-colors cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to journey
              </button>

              {sortedEvents.length > 0 && (
                <div className="flex flex-wrap items-center gap-2">
                  {/* Listen button */}
                  <button
                    type="button"
                    onClick={handleListen}
                    className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      audioStatus === 'playing'
                        ? 'bg-[#DC2626] text-white hover:bg-[#B91C1C]'
                        : 'bg-[#14453D] text-white hover:bg-[#0F3630]'
                    }`}
                  >
                    {audioStatus === 'loading' ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Preparing audio...
                      </>
                    ) : audioStatus === 'playing' ? (
                      <>
                        <Square className="h-3 w-3 fill-current" />
                        Stop{audioSource === 'gemini' ? ' (Gemini TTS)' : ''}
                      </>
                    ) : (
                      <>
                        <Volume2 className="h-3.5 w-3.5" />
                        Listen
                      </>
                    )}
                  </button>

                  {/* Speed toggle: 1x / 1.3x / 1.5x */}
                  <div
                    role="group"
                    aria-label="Speech playback speed"
                    className="inline-flex items-center rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] p-0.5"
                  >
                    {SPEED_OPTIONS.map((spd) => {
                      const active = playbackSpeed === spd;
                      return (
                        <button
                          key={spd}
                          type="button"
                          onClick={() => handleSpeedChange(spd)}
                          aria-pressed={active}
                          className={`tabular-nums rounded-lg px-2 py-1 text-[11px] font-bold transition-colors cursor-pointer ${
                            active
                              ? 'bg-white text-[#14453D] shadow-xs'
                              : 'text-[#667572] hover:text-[#131B1A]'
                          }`}
                        >
                          {spd}x
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h2 className="text-xl sm:text-2xl font-bold tracking-[-0.02em] text-[#131B1A]">
                    Tomorrow&apos;s Events
                  </h2>
                  <span className="tabular-nums rounded-md border border-[#DCE2DF] bg-[#F6F7F5] px-2.5 py-0.5 text-xs font-semibold text-[#465451]">
                    {formatShortDate(tomorrowDateIso)}
                  </span>
                </div>
                <p className="mt-1.5 text-[15px] leading-relaxed text-[#465451]">
                  {summaryLine}
                </p>
              </div>

              {/* View mode tabs right below the Listen / speed controls */}
              {sortedEvents.length > 0 && (
                <div
                  role="tablist"
                  aria-label="Tomorrow view detail level"
                  className="inline-flex items-center rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'full'}
                    onClick={() => setViewMode('full')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      viewMode === 'full'
                        ? 'bg-white text-[#14453D] shadow-xs'
                        : 'text-[#667572] hover:text-[#131B1A]'
                    }`}
                  >
                    Full details
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={viewMode === 'summary'}
                    onClick={() => setViewMode('summary')}
                    className={`rounded-lg px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                      viewMode === 'summary'
                        ? 'bg-white text-[#14453D] shadow-xs'
                        : 'text-[#667572] hover:text-[#131B1A]'
                    }`}
                  >
                    Summary (Required only)
                  </button>
                </div>
              )}
            </div>
          </section>

          {/* Empty state when no events tomorrow */}
          {sortedEvents.length === 0 ? (
            <section className="rounded-2xl border border-[#DCE2DF] bg-white p-8 text-center shadow-dossier">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#EEF1EE] text-[#465451]">
                <CalendarClock className="h-6 w-6" />
              </div>
              <h3 className="mt-4 text-base font-bold text-[#131B1A]">
                Nothing on your calendar tomorrow
              </h3>
              <p className="mt-1.5 mx-auto max-w-[48ch] text-sm text-[#667572]">
                Use the Demo clock in the top bar to preview the night before an upcoming
                appointment.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                <button
                  type="button"
                  onClick={onJumpToNightBeforeInterview}
                  className="rounded-xl bg-[#14453D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3630] transition-colors cursor-pointer"
                >
                  Jump to night before interview
                </button>
                <button
                  type="button"
                  onClick={onBackToJourney}
                  className="rounded-xl border border-[#DCE2DF] bg-white px-4 py-2 text-xs font-semibold text-[#465451] hover:bg-[#F6F7F5] transition-colors cursor-pointer"
                >
                  Back to journey
                </button>
              </div>
            </section>
          ) : (
            <div className="space-y-5">
              {sortedEvents.map((ev) => {
                const needsPrep = eventNeedsPrep(ev);
                const briefing = briefingsByEventId[ev.id];
                const isLoading = loadingEventIds.has(ev.id);

                const allItems = briefing
                  ? [
                      ...briefing.checklist.required,
                      ...briefing.checklist.ifApplicable,
                      ...briefing.checklist.supporting,
                    ]
                  : [];
                const completedCount = allItems.filter(isItemCompleted).length;
                const missingRequired = briefing
                  ? briefing.checklist.required.filter((i) => !isItemCompleted(i)).length
                  : 0;

                return (
                  <article
                    key={ev.id}
                    className="animate-node-reveal overflow-hidden rounded-2xl border border-[#DCE2DF] bg-white shadow-dossier"
                  >
                    {/* Card Header */}
                    <div
                      className={`px-5 py-4 sm:px-6 ${
                        needsPrep
                          ? 'bg-[#14453D] text-white'
                          : 'border-b border-[#EEF1EE] bg-[#F6F7F5] text-[#131B1A]'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`tabular-nums inline-flex items-center gap-1.5 rounded-md px-2 py-0.5 text-xs font-bold ${
                            needsPrep
                              ? 'bg-white/15 text-white'
                              : 'bg-white border border-[#DCE2DF] text-[#14453D]'
                          }`}
                        >
                          <CalendarClock className="h-3.5 w-3.5" />
                          {ev.time || 'All day'}
                        </span>

                        {needsPrep ? (
                          briefing && missingRequired > 0 ? (
                            <span className="tabular-nums rounded-md bg-[#DC2626] px-2.5 py-0.5 text-[11px] font-bold text-white">
                              {missingRequired} required{' '}
                              {missingRequired === 1 ? 'item' : 'items'} not done yet
                            </span>
                          ) : briefing ? (
                            <span className="rounded-md bg-[#15803D] px-2.5 py-0.5 text-[11px] font-bold text-white">
                              All required items ready
                            </span>
                          ) : null
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-md bg-[#E7ECE8] px-2.5 py-0.5 text-[11px] font-semibold text-[#465451]">
                            <CheckCircle2 className="h-3.5 w-3.5 text-[#15803D]" />
                            Nothing to prepare
                          </span>
                        )}
                      </div>

                      <h3 className="mt-2.5 text-lg font-bold tracking-[-0.015em] leading-snug">
                        {ev.title}
                      </h3>

                      <div
                        className={`mt-1 flex items-center gap-1.5 text-xs ${
                          needsPrep ? 'text-[#D6E8E3]' : 'text-[#667572]'
                        }`}
                      >
                        <MapPin className="h-3.5 w-3.5 shrink-0" />
                        <span>{ev.location}</span>
                      </div>
                    </div>

                    {/* Card Body */}
                    <div className="px-5 py-4 sm:px-6 sm:py-5">
                      {!needsPrep ? (
                        <p className="text-sm text-[#465451]">
                          <span className="font-bold text-[#131B1A]">Nothing to prepare. </span>
                          No advance forms, documents, or security steps required for this event.
                        </p>
                      ) : isLoading ? (
                        <div className="flex items-center gap-3 py-4">
                          <Loader2 className="h-5 w-5 animate-spin text-[#14453D]" />
                          <div>
                            <p className="text-sm font-bold text-[#131B1A]">
                              Checking official instructions for tomorrow...
                            </p>
                            <p className="text-xs text-[#667572]">
                              Loading required documents and arrival rules.
                            </p>
                          </div>
                        </div>
                      ) : briefing ? (
                        <div className="space-y-5">
                          {/* Prominent bold highlight banner (e.g. "Stop eating by 11:00 PM tonight") */}
                          {briefing.highlightBanner && (
                            <div className="rounded-xl border border-[#14453D]/30 bg-[#E7F1EE] px-4 py-3.5">
                              <div className="flex items-center gap-2 text-[#14453D]">
                                <Clock className="h-4.5 w-4.5 shrink-0" />
                                <p className="text-base font-extrabold tracking-[-0.01em] text-[#131B1A]">
                                  {briefing.highlightBanner}
                                </p>
                              </div>
                              {briefing.proactiveReminder && (
                                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-[#465451]">
                                  <Bell className="h-3.5 w-3.5 shrink-0 text-[#14453D]" />
                                  <span>{briefing.proactiveReminder}</span>
                                </p>
                              )}
                            </div>
                          )}

                          <div>
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                              <h4 className="text-sm font-bold text-[#131B1A]">
                                {viewMode === 'summary' ? 'Required to bring' : 'Bring these'}
                              </h4>
                              <span className="tabular-nums text-xs font-semibold text-[#465451]">
                                {viewMode === 'summary'
                                  ? `${
                                      briefing.checklist.required.filter(isItemCompleted).length
                                    }/${briefing.checklist.required.length} required ready · click to check off`
                                  : `${completedCount}/${allItems.length} packed · click any item to check off`}
                              </span>
                            </div>

                            {viewMode === 'summary' ? (
                              <div className="space-y-2">
                                {briefing.checklist.required.map((item) => {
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
                                      className={`flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 transition-all cursor-pointer ${
                                        done
                                          ? 'border-[#BBF7D0] bg-[#F0F9F4] text-[#465451]'
                                          : 'border-[#FECACA] bg-[#FEF2F2] text-[#991B1B] hover:border-[#FCA5A5]'
                                      }`}
                                    >
                                      <div className="flex items-center gap-2.5 min-w-0">
                                        {done ? (
                                          <CheckCircle2 className="h-4 w-4 shrink-0 text-[#15803D]" />
                                        ) : (
                                          <AlertCircle className="h-4 w-4 shrink-0 text-[#DC2626]" />
                                        )}
                                        <span
                                          className={`text-xs sm:text-[13px] font-bold truncate ${
                                            done
                                              ? 'text-[#465451] line-through decoration-[#15803D]/50'
                                              : 'text-[#7F1D1D]'
                                          }`}
                                        >
                                          {item.title}
                                        </span>
                                      </div>
                                      <span
                                        className={`shrink-0 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                                          done
                                            ? 'bg-[#DCFCE7] text-[#166534]'
                                            : 'bg-[#FEE2E2] text-[#991B1B]'
                                        }`}
                                      >
                                        {done ? 'Done' : 'Not done yet'}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            ) : (
                              <div className="space-y-4">
                                {renderChecklistGroup('Required', briefing.checklist.required)}
                                {renderChecklistGroup('Only if...', briefing.checklist.ifApplicable)}
                                {renderChecklistGroup('Supporting', briefing.checklist.supporting)}
                              </div>
                            )}
                          </div>

                          {viewMode === 'full' && briefing.arrivalAndSecurity.length > 0 && (
                            <div className="rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] p-4">
                              <div className="flex items-center gap-2 text-xs font-bold text-[#131B1A]">
                                <ShieldAlert className="h-4 w-4 text-[#14453D]" />
                                {briefing.officialSourceUrl.includes('healthhub') ||
                                briefing.officialSourceUrl.includes('healthiersg')
                                  ? 'Fasting & clinic tips (official HealthHub site)'
                                  : 'Arrival & security tips (official embassy site)'}
                              </div>
                              <ul className="mt-2.5 space-y-1.5">
                                {briefing.arrivalAndSecurity.map((rule, idx) => (
                                  <li
                                    key={idx}
                                    className="flex items-start gap-2 text-xs leading-relaxed text-[#465451]"
                                  >
                                    <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#14453D]" />
                                    <span>{rule}</span>
                                  </li>
                                ))}
                              </ul>
                            </div>
                          )}

                          {viewMode === 'full' && (
                            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF1EE] pt-3">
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
                            </div>
                          )}
                        </div>
                      ) : (
                        <p className="text-sm text-[#465451]">Nothing to prepare.</p>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </main>
  );
}

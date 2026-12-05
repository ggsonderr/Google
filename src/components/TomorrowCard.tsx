import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  Loader2,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Square,
  Volume2,
  X,
} from 'lucide-react';
import type { JitChecklistItem, JitPrepBriefing, ManualNodeState } from '../types';
import { apiSynthesizeSpeech } from '../services/api';

interface TomorrowCardProps {
  briefing: JitPrepBriefing | null;
  isLoading: boolean;
  manualStates: Record<string, ManualNodeState>;
  extraCheckedIds: Set<string>;
  onToggleItem: (item: JitChecklistItem) => void;
  onDismiss: () => void;
}

export function TomorrowCard({
  briefing,
  isLoading,
  manualStates,
  extraCheckedIds,
  onToggleItem,
  onDismiss,
}: TomorrowCardProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [audioStatus, setAudioStatus] = useState<'idle' | 'loading' | 'playing'>('idle');
  const [audioSource, setAudioSource] = useState<'gemini' | 'browser' | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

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
  }, [stopAudio, briefing?.eventId]);

  if (!briefing && !isLoading) return null;

  const isItemCompleted = (item: JitChecklistItem) => {
    if (item.nodeId) {
      return manualStates[item.nodeId] === 'completed';
    }
    return extraCheckedIds.has(item.id);
  };

  const allItems = briefing
    ? [
        ...briefing.checklist.required,
        ...briefing.checklist.ifApplicable,
        ...briefing.checklist.supporting,
      ]
    : [];

  const completedCount = allItems.filter(isItemCompleted).length;
  const missingRequired = briefing
    ? briefing.checklist.required.filter((i) => !isItemCompleted(i))
    : [];

  const buildBriefingScript = (): string => {
    if (!briefing) return '';
    const requiredTitles = briefing.checklist.required.map((i) => i.title);
    const missingTitles = missingRequired.map((i) => i.title);
    const topTip = briefing.arrivalAndSecurity[0] || '';

    const parts: string[] = [
      `Heads up for tomorrow. You have ${briefing.eventName} on ${briefing.dateTime} at ${briefing.location}.`,
    ];

    if (requiredTitles.length > 0) {
      parts.push(`Required documents to pack tonight: ${requiredTitles.join(', ')}.`);
    }

    if (missingTitles.length > 0) {
      parts.push(
        `Watch out: ${missingTitles.length} required ${
          missingTitles.length === 1 ? 'item is' : 'items are'
        } not done yet: ${missingTitles.join(', ')}.`
      );
    } else {
      parts.push('Great news: all of your required items are already checked off.');
    }

    if (topTip) {
      parts.push(`Official arrival tip: ${topTip}`);
    }

    return parts.join(' ');
  };

  const handleListen = async () => {
    if (audioStatus === 'playing' || audioStatus === 'loading') {
      stopAudio();
      return;
    }

    const script = buildBriefingScript();
    if (!script) return;

    setAudioStatus('loading');
    try {
      const { audioBase64, mimeType } = await apiSynthesizeSpeech(script);
      const audio = new Audio(`data:${mimeType};base64,${audioBase64}`);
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
      // Graceful fallback to browser speech synthesis so the Listen button always works offline / without an API key
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
        const utterance = new SpeechSynthesisUtterance(script);
        utterance.rate = 1.0;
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

  const renderGroup = (heading: string, items: JitChecklistItem[]) => {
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
                className={`flex items-start gap-3 rounded-xl border p-3 transition-all cursor-pointer ${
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
    <section
      aria-label="Tomorrow appointment briefing"
      className="animate-celebrate-pop border-b border-[#DCE2DF] bg-[#E7ECE8]/75 px-4 py-4 sm:px-8"
    >
      <div className="mx-auto max-w-[780px] overflow-hidden rounded-2xl border border-[#14453D]/30 bg-white shadow-dossier-hover">
        {/* Top Banner */}
        <div className="flex flex-wrap items-start justify-between gap-3 bg-[#14453D] px-5 py-4 text-white">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide">
                <CalendarClock className="h-3.5 w-3.5" />
                Tomorrow
              </span>
              {briefing && missingRequired.length > 0 && (
                <span className="tabular-nums inline-flex items-center gap-1 rounded-md bg-[#DC2626] px-2 py-0.5 text-[11px] font-bold text-white">
                  {missingRequired.length} required{' '}
                  {missingRequired.length === 1 ? 'item' : 'items'} not done yet
                </span>
              )}
              {briefing && missingRequired.length === 0 && (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#15803D] px-2 py-0.5 text-[11px] font-bold text-white">
                  All required items ready
                </span>
              )}
            </div>

            <h2 className="mt-2 text-base sm:text-lg font-bold tracking-[-0.01em]">
              {briefing ? briefing.eventName : 'Preparing your Tomorrow briefing...'}
            </h2>

            {briefing && (
              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#D6E8E3]">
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

          {/* Listen + Collapse + Dismiss */}
          <div className="flex items-center gap-2 shrink-0">
            {briefing && (
              <button
                type="button"
                onClick={handleListen}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-bold transition-colors cursor-pointer ${
                  audioStatus === 'playing'
                    ? 'bg-white text-[#14453D] hover:bg-[#E7F1EE]'
                    : 'bg-white/15 text-white hover:bg-white/25'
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
            )}

            <button
              type="button"
              onClick={() => setCollapsed((prev) => !prev)}
              aria-label={collapsed ? 'Expand tomorrow card' : 'Collapse tomorrow card'}
              className="rounded-lg bg-white/10 p-1.5 text-white/85 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
            >
              {collapsed ? (
                <ChevronDown className="h-4 w-4" />
              ) : (
                <ChevronUp className="h-4 w-4" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                stopAudio();
                onDismiss();
              }}
              aria-label="Dismiss tomorrow card"
              className="rounded-lg bg-white/10 p-1.5 text-white/85 hover:bg-white/20 hover:text-white transition-colors cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        {!collapsed && (
          <div className="px-5 py-4 sm:px-6 sm:py-5 space-y-5">
            {isLoading ? (
              <div className="flex items-center gap-3 py-4">
                <Loader2 className="h-5 w-5 animate-spin text-[#14453D]" />
                <div>
                  <p className="text-sm font-bold text-[#131B1A]">
                    Checking official embassy instructions for tomorrow...
                  </p>
                  <p className="text-xs text-[#667572]">
                    Pulling required documents and venue security rules.
                  </p>
                </div>
              </div>
            ) : briefing ? (
              <>
                <div>
                  <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                    <h3 className="text-sm font-bold text-[#131B1A]">Bring these</h3>
                    <span className="tabular-nums text-xs font-semibold text-[#465451]">
                      {completedCount}/{allItems.length} packed · click any item to check off
                    </span>
                  </div>

                  <div className="space-y-4">
                    {renderGroup('Required', briefing.checklist.required)}
                    {renderGroup('Only if...', briefing.checklist.ifApplicable)}
                    {renderGroup('Supporting', briefing.checklist.supporting)}
                  </div>
                </div>

                {/* Arrival & Security Tips */}
                {briefing.arrivalAndSecurity.length > 0 && (
                  <div className="rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] p-4">
                    <div className="flex items-center gap-2 text-xs font-bold text-[#131B1A]">
                      <ShieldAlert className="h-4 w-4 text-[#14453D]" />
                      Arrival &amp; security tips (official embassy site)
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

                {/* Footer */}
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
                  <span className="text-[11px] text-[#667572]">
                    Automatically surfaced because your appointment is tomorrow
                  </span>
                </div>
              </>
            ) : null}
          </div>
        )}
      </div>
    </section>
  );
}

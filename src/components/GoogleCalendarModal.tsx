import { useEffect } from 'react';
import { Calendar, CheckCircle2, Lock, X } from 'lucide-react';

interface GoogleCalendarModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function GoogleCalendarModal({ isOpen, onClose }: GoogleCalendarModalProps) {
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#131B1A]/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="animate-toast-in w-full max-w-md overflow-hidden rounded-2xl border border-[#DCE2DF] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#EEF1EE] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E7F1EE] text-[#14453D]">
              <Calendar className="h-4 w-4" />
            </div>
            <h2 className="text-sm font-bold text-[#131B1A]">Connect Google Calendar</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-[#667572] hover:bg-[#F1F4F2] hover:text-[#131B1A] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 px-6 py-5">
          <p className="text-xs leading-relaxed text-[#465451]">
            In production, Before You Go requests read-only Google Calendar access (
            <code className="rounded bg-[#EEF1EE] px-1 py-0.5 text-[11px] text-[#131B1A]">
              calendar.events.readonly
            </code>
            ) so upcoming flights, interviews, and exchange semesters are discovered automatically.
          </p>

          <div className="space-y-2.5 rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] p-3.5 text-xs text-[#465451]">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 text-[#15803D] shrink-0" />
              <span>Demo calendar is already preloaded — no sign-in required.</span>
            </div>
            <div className="flex items-center gap-2">
              <Lock className="h-4 w-4 text-[#14453D] shrink-0" />
              <span>Read-only sync: Before You Go never edits or deletes your events.</span>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl bg-[#14453D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3630] transition-colors cursor-pointer"
            >
              Continue with demo calendar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

import { useEffect, useState } from 'react';
import { CheckCircle2, RotateCcw, Server, Trash2, User, X } from 'lucide-react';
import type { UserProfile } from '../types';
import type { ServerHealth } from '../services/api';

interface SettingsModalProps {
  isOpen: boolean;
  userProfile: UserProfile;
  serverHealth: ServerHealth;
  onSaveProfile: (profile: UserProfile) => void;
  onClearCache: () => void;
  onResetDemo: () => void;
  onClose: () => void;
}

export function SettingsModal({
  isOpen,
  userProfile,
  serverHealth,
  onSaveProfile,
  onClearCache,
  onResetDemo,
  onClose,
}: SettingsModalProps) {
  const [draft, setDraft] = useState<UserProfile>(userProfile);

  useEffect(() => {
    if (isOpen) {
      setDraft(userProfile);
    }
  }, [isOpen, userProfile]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSaveProfile(draft);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#131B1A]/40 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="animate-toast-in w-full max-w-lg overflow-hidden rounded-2xl border border-[#DCE2DF] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#EEF1EE] px-6 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E7F1EE] text-[#14453D]">
              <User className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#131B1A]">User Profile &amp; Settings</h2>
              <p className="text-[11px] text-[#667572]">
                Gemini tailors official visa &amp; institutional prerequisites to your profile.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close settings"
            className="rounded-lg p-1.5 text-[#667572] hover:bg-[#F1F4F2] hover:text-[#131B1A] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 px-6 py-5">
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="block text-xs font-semibold text-[#465451]">Citizenship</label>
              <input
                type="text"
                value={draft.citizenship}
                onChange={(e) => setDraft({ ...draft, citizenship: e.target.value })}
                className="mt-1 w-full rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] px-3 py-2 text-xs text-[#131B1A] focus:border-[#14453D] focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#465451]">Age</label>
              <input
                type="number"
                min={16}
                max={99}
                value={draft.age}
                onChange={(e) => setDraft({ ...draft, age: Number(e.target.value) || 23 })}
                className="tabular-nums mt-1 w-full rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] px-3 py-2 text-xs text-[#131B1A] focus:border-[#14453D] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#465451]">
              Institution &amp; Programme
            </label>
            <input
              type="text"
              value={draft.institution}
              onChange={(e) => setDraft({ ...draft, institution: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] px-3 py-2 text-xs text-[#131B1A] focus:border-[#14453D] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#465451]">
              Current Context &amp; Goals
            </label>
            <textarea
              rows={3}
              value={draft.context}
              onChange={(e) => setDraft({ ...draft, context: e.target.value })}
              className="mt-1 w-full rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] px-3 py-2 text-xs leading-relaxed text-[#131B1A] focus:border-[#14453D] focus:bg-white focus:outline-none"
            />
          </div>

          {/* Server Status */}
          <div className="rounded-xl border border-[#DCE2DF] bg-[#F6F7F5] p-3.5">
            <div className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-xs font-bold text-[#131B1A]">
                <Server className="h-3.5 w-3.5 text-[#14453D]" />
                Backend Gemini API Status
              </span>
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-semibold ${
                  serverHealth.hasApiKey
                    ? 'bg-[#F0F9F4] text-[#166534]'
                    : 'bg-[#FFFBF2] text-[#92400E]'
                }`}
              >
                {serverHealth.hasApiKey ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" />
                    Connected ({serverHealth.model})
                  </>
                ) : (
                  'GEMINI_API_KEY not set in .env'
                )}
              </span>
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-[#667572]">
              API keys stay strictly server-side in{' '}
              <code className="rounded bg-[#E7ECE8] px-1 py-0.5 text-[#131B1A]">.env</code> and
              are never sent to the browser. Toggle &ldquo;Use cached results&rdquo; off to run live
              Google Search grounded queries.
            </p>
          </div>

          {/* Cache & Reset controls */}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EEF1EE] pt-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClearCache}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2DF] px-3 py-1.5 text-xs font-semibold text-[#465451] hover:border-[#C2CDC8] hover:bg-[#F6F7F5] hover:text-[#131B1A] cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Clear cache
              </button>
              <button
                type="button"
                onClick={() => {
                  onResetDemo();
                  onClose();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2DF] px-3 py-1.5 text-xs font-semibold text-[#465451] hover:border-[#C2CDC8] hover:bg-[#F6F7F5] hover:text-[#131B1A] cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset demo
              </button>
            </div>

            <button
              type="submit"
              className="rounded-xl bg-[#14453D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#0F3630] transition-colors cursor-pointer"
            >
              Save profile
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

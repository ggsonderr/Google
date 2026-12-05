import { useEffect } from 'react';
import { GitBranch, X } from 'lucide-react';
import type {
  CalendarEvent,
  EventGraphState,
  ManualNodeState,
} from '../types';
import { DependencyGraph } from './DependencyGraph';

interface GraphModalProps {
  isOpen: boolean;
  selectedEvent: CalendarEvent | null;
  graphState: EventGraphState | null;
  manualStates: Record<string, ManualNodeState>;
  selectedNodeId: string | null;
  newlyUnblockedIds: Set<string>;
  linkedNodeIds: Set<string>;
  onSelectNode: (nodeId: string | null) => void;
  onQuickToggleNode: (nodeId: string) => void;
  onSetNodeState: (nodeId: string, state: ManualNodeState) => void;
  onScanCalendar: () => void;
  onClose: () => void;
}

export function GraphModal({
  isOpen,
  selectedEvent,
  graphState,
  manualStates,
  selectedNodeId,
  newlyUnblockedIds,
  linkedNodeIds,
  onSelectNode,
  onQuickToggleNode,
  onSetNodeState,
  onScanCalendar,
  onClose,
}: GraphModalProps) {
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#131B1A]/45 p-3 sm:p-6 backdrop-blur-xs"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        onClick={(e) => e.stopPropagation()}
        className="animate-toast-in flex h-[88vh] w-full max-w-6xl flex-col overflow-hidden rounded-2xl border border-[#DCE2DF] bg-white shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-[#DCE2DF] px-5 py-3.5">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-[#E7F1EE] text-[#14453D]">
              <GitBranch className="h-4 w-4" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-[#131B1A]">
                How your steps connect
              </h2>
              <p className="text-xs text-[#667572]">
                Behind-the-scenes dependency map — arrows show which items depend on each other.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DCE2DF] bg-white px-3 py-1.5 text-xs font-semibold text-[#465451] hover:border-[#C2CDC8] hover:bg-[#F6F7F5] hover:text-[#131B1A] cursor-pointer"
          >
            <X className="h-4 w-4" />
            Close
          </button>
        </div>

        <div className="flex min-h-0 flex-1 overflow-hidden">
          <DependencyGraph
            selectedEvent={selectedEvent}
            graphState={graphState}
            manualStates={manualStates}
            selectedNodeId={selectedNodeId}
            newlyUnblockedIds={newlyUnblockedIds}
            linkedNodeIds={linkedNodeIds}
            onSelectNode={onSelectNode}
            onQuickToggleNode={onQuickToggleNode}
            onSetNodeState={onSetNodeState}
            onScanCalendar={onScanCalendar}
          />
        </div>
      </div>
    </div>
  );
}

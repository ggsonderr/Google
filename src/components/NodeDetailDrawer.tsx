import {
  CheckCircle2,
  Circle,
  Clock,
  ExternalLink,
  Info,
  ShieldCheck,
  X,
} from 'lucide-react';
import type { ManualNodeState, NodeStatus, PrepNodeData } from '../types';

interface NodeDetailDrawerProps {
  node: PrepNodeData | null;
  status: NodeStatus;
  allNodesById: Map<string, PrepNodeData>;
  manualStates: Record<string, ManualNodeState>;
  onClose: () => void;
  onSetNodeState: (nodeId: string, state: ManualNodeState) => void;
}

export function NodeDetailDrawer({
  node,
  status,
  allNodesById,
  manualStates,
  onClose,
  onSetNodeState,
}: NodeDetailDrawerProps) {
  if (!node) return null;

  const dependencies = node.dependsOn
    .map((id) => allNodesById.get(id))
    .filter((n): n is PrepNodeData => Boolean(n));

  return (
    <div className="absolute bottom-4 right-4 z-20 w-[360px] max-w-[calc(100%-2rem)] max-h-[calc(100%-5.5rem)] overflow-y-auto rounded-2xl border border-[#DCE2DF] bg-white p-4 shadow-xl animate-toast-in">
      <div className="flex items-start justify-between gap-2">
        <div>
          <span className="text-[11px] font-semibold capitalize text-[#14453D]">
            {node.type.replace('_', ' ')} · {node.requirementLevel}
          </span>
          <h3 className="mt-0.5 text-sm font-bold text-[#131B1A] leading-snug">
            {node.title}
          </h3>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close step details"
          className="rounded-lg p-1 text-[#667572] hover:bg-[#F1F4F2] hover:text-[#131B1A] cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <p className="mt-2 text-xs leading-relaxed text-[#465451]">{node.description}</p>

      {/* Status Action Buttons */}
      {node.depth > 0 && (
        <div className="mt-3.5 grid grid-cols-3 gap-1.5 rounded-xl bg-[#EEF1EE] p-1">
          <button
            type="button"
            onClick={() => onSetNodeState(node.id, 'idle')}
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
              status === 'blocked' || status === 'ready'
                ? 'bg-white text-[#131B1A] shadow-xs'
                : 'text-[#667572] hover:text-[#131B1A]'
            }`}
          >
            <Circle className="h-3 w-3" />
            Not done
          </button>
          <button
            type="button"
            onClick={() => onSetNodeState(node.id, 'in_progress')}
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
              status === 'in_progress'
                ? 'bg-[#D97706] text-white shadow-xs'
                : 'text-[#667572] hover:text-[#131B1A]'
            }`}
          >
            <Clock className="h-3 w-3" />
            In progress
          </button>
          <button
            type="button"
            onClick={() => onSetNodeState(node.id, 'completed')}
            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-semibold transition-all cursor-pointer ${
              status === 'completed'
                ? 'bg-[#15803D] text-white shadow-xs'
                : 'text-[#667572] hover:text-[#131B1A]'
            }`}
          >
            <CheckCircle2 className="h-3 w-3" />
            Completed
          </button>
        </div>
      )}

      {node.condition && (
        <div className="mt-3 rounded-xl border border-[#E8D0A0] bg-[#FFFBF2] p-2.5 text-[11px] text-[#92400E]">
          <span className="font-bold">Condition: </span>
          {node.condition}
        </div>
      )}

      {dependencies.length > 0 && (
        <div className="mt-3">
          <h4 className="text-[11px] font-bold text-[#465451]">
            Depends on ({dependencies.length})
          </h4>
          <ul className="mt-1.5 space-y-1">
            {dependencies.map((dep) => {
              const done = manualStates[dep.id] === 'completed';
              return (
                <li
                  key={dep.id}
                  className="flex items-center gap-2 rounded-lg bg-[#F6F7F5] px-2.5 py-1.5 text-xs"
                >
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      done ? 'bg-[#15803D]' : 'bg-[#C2CDC8]'
                    }`}
                  />
                  <span className={done ? 'text-[#667572] line-through' : 'text-[#131B1A]'}>
                    {dep.title}
                  </span>
                </li>
              );
            })}
          </ul>
        </div>
      )}

      {node.outputs.length > 0 && (
        <div className="mt-3">
          <h4 className="text-[11px] font-bold text-[#465451]">Produces</h4>
          <ul className="mt-1 space-y-1">
            {node.outputs.map((out, i) => (
              <li key={i} className="text-xs text-[#465451] flex items-start gap-1.5">
                <span className="text-[#14453D] mt-0.5">•</span>
                <span>{out}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      {node.notes && (
        <div className="mt-3 flex items-start gap-2 rounded-xl bg-[#F6F7F5] p-2.5 text-[11px] text-[#465451]">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#667572]" />
          <span>{node.notes}</span>
        </div>
      )}

      <a
        href={node.sourceUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-3.5 flex items-center justify-between gap-2 rounded-xl border border-[#B8D3CC] bg-[#E7F1EE] px-3 py-2 text-xs font-semibold text-[#14453D] hover:bg-[#D7E8E3] transition-colors"
      >
        <span className="flex items-center gap-1.5 truncate">
          <ShieldCheck className="h-4 w-4 shrink-0 text-[#14453D]" />
          <span className="truncate">{node.sourceTitle}</span>
        </span>
        <ExternalLink className="h-3.5 w-3.5 shrink-0" />
      </a>
    </div>
  );
}

import { Handle, Position, type NodeProps, type Node } from '@xyflow/react';
import {
  Building2,
  Calendar,
  CalendarClock,
  Check,
  ClipboardList,
  CreditCard,
  ExternalLink,
  FileText,
  Flag,
  Link2,
  ShieldCheck,
} from 'lucide-react';
import type { NodeStatus, NodeType } from '../types';
import type { PrepFlowNodeData } from '../utils/graphUtils';
import { formatDayMonth } from '../utils/dateUtils';

const TYPE_META: Record<
  NodeType,
  { label: string; icon: typeof FileText; pillClass: string }
> = {
  event: {
    label: 'Event',
    icon: Flag,
    pillClass: 'bg-[#14453D] text-white',
  },
  document: {
    label: 'Document',
    icon: FileText,
    pillClass: 'bg-[#EEF1EE] text-[#2D3B38]',
  },
  application: {
    label: 'Form',
    icon: ClipboardList,
    pillClass: 'bg-[#E7F1EE] text-[#14453D]',
  },
  payment: {
    label: 'Payment',
    icon: CreditCard,
    pillClass: 'bg-[#EAF2F0] text-[#14453D]',
  },
  appointment: {
    label: 'Appointment',
    icon: CalendarClock,
    pillClass: 'bg-[#E7F1EE] text-[#14453D]',
  },
  external_processing: {
    label: 'Waiting on others',
    icon: Building2,
    pillClass: 'bg-[#FEF3C7] text-[#92400E]',
  },
};

const STATUS_META: Record<
  NodeStatus,
  {
    label: string;
    cardClass: string;
    dotClass: string;
    textClass: string;
  }
> = {
  blocked: {
    label: 'Blocked',
    cardClass: 'border-[#DCE2DF] bg-[#F6F7F5] text-[#465451]',
    dotClass: 'bg-[#899794]',
    textClass: 'text-[#667572]',
  },
  ready: {
    label: 'Ready to start',
    cardClass: 'border-[#14453D] bg-white text-[#131B1A] shadow-dossier',
    dotClass: 'bg-[#14453D]',
    textClass: 'text-[#14453D]',
  },
  in_progress: {
    label: 'In progress',
    cardClass: 'border-[#D97706] bg-[#FFFBF2] text-[#131B1A] shadow-dossier',
    dotClass: 'bg-[#D97706]',
    textClass: 'text-[#92400E]',
  },
  completed: {
    label: 'Completed',
    cardClass: 'border-[#86EFAC] bg-[#F0F9F4] text-[#131B1A]',
    dotClass: 'bg-[#15803D]',
    textClass: 'text-[#166534]',
  },
};

export function PrepNode({ data }: NodeProps<Node<PrepFlowNodeData>>) {
  const {
    node,
    status,
    isSelected,
    isNewlyUnblocked,
    isLinkedEvent,
    onSelect,
    onQuickToggle,
  } = data;

  const typeInfo = TYPE_META[node.type] || TYPE_META.document;
  const statusInfo = STATUS_META[status];
  const TypeIcon = typeInfo.icon;
  const isCompleted = status === 'completed';

  return (
    <div
      onClick={() => onSelect(node.id)}
      className={`animate-node-reveal group relative w-[276px] rounded-xl border-[1.5px] p-3.5 transition-all cursor-pointer select-none ${
        statusInfo.cardClass
      } ${isSelected ? 'ring-2 ring-[#14453D] ring-offset-2' : 'hover:shadow-md'} ${
        isNewlyUnblocked ? 'animate-unblock-glow' : ''
      }`}
    >
      <Handle
        type="target"
        position={Position.Top}
        className="!h-2 !w-2 !border-white !bg-[#899794]"
      />

      <div className="flex items-center justify-between gap-1.5">
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold tracking-wide ${typeInfo.pillClass}`}
          >
            <TypeIcon className="h-3 w-3 shrink-0" />
            <span className="truncate">{typeInfo.label}</span>
          </span>
          {node.requirementLevel === 'conditional' && (
            <span className="rounded-md bg-[#FFFBF2] border border-[#E8D0A0] px-1.5 py-0.5 text-[10px] font-semibold text-[#92400E]">
              Conditional
            </span>
          )}
          {isLinkedEvent && (
            <span
              title="Linked to calendar event"
              className="inline-flex items-center gap-0.5 rounded-md bg-[#E7F1EE] px-1.5 py-0.5 text-[10px] font-bold text-[#14453D]"
            >
              <Link2 className="h-2.5 w-2.5" />
              Booked
            </span>
          )}
        </div>

        {node.depth > 0 && (
          <button
            type="button"
            title={isCompleted ? 'Mark incomplete' : 'Mark completed'}
            onClick={(e) => {
              e.stopPropagation();
              onQuickToggle(node.id);
            }}
            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-full border transition-colors cursor-pointer ${
              isCompleted
                ? 'border-[#15803D] bg-[#15803D] text-white'
                : 'border-[#C2CDC8] bg-white text-transparent hover:border-[#14453D] hover:text-[#14453D]'
            }`}
          >
            <Check className="h-3 w-3 stroke-[3]" />
          </button>
        )}
      </div>

      <h4
        className={`mt-2 text-[13px] font-bold leading-snug line-clamp-2 ${
          isCompleted ? 'text-[#465451] line-through decoration-[#15803D]/60' : 'text-[#131B1A]'
        }`}
      >
        {node.title}
      </h4>

      {node.scheduledDate && (
        <div className="tabular-nums mt-1.5 inline-flex items-center gap-1 rounded-md bg-[#E7F1EE] px-2 py-0.5 text-[10px] font-semibold text-[#14453D]">
          <Calendar className="h-3 w-3" />
          <span>
            {formatDayMonth(node.scheduledDate)}
            {node.scheduledTime ? ` · ${node.scheduledTime}` : ''}
          </span>
        </div>
      )}

      <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-[#EEF1EE] pt-2">
        <span className={`inline-flex items-center gap-1.5 text-[11px] font-semibold ${statusInfo.textClass}`}>
          <span className={`h-2 w-2 rounded-full ${statusInfo.dotClass}`} />
          {statusInfo.label}
        </span>

        <a
          href={node.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          onClick={(e) => e.stopPropagation()}
          title={node.sourceTitle}
          className="inline-flex items-center gap-1 rounded-md bg-[#F1F4F2] px-1.5 py-0.5 text-[10px] font-semibold text-[#465451] hover:bg-[#E7F1EE] hover:text-[#14453D] transition-colors"
        >
          <ShieldCheck className="h-3 w-3 text-[#14453D]" />
          <span>Verified</span>
          <ExternalLink className="h-2.5 w-2.5 opacity-60" />
        </a>
      </div>

      <Handle
        type="source"
        position={Position.Bottom}
        className="!h-2 !w-2 !border-white !bg-[#899794]"
      />
    </div>
  );
}

import { useEffect, useMemo } from 'react';
import {
  Background,
  BackgroundVariant,
  Controls,
  MiniMap,
  ReactFlow,
  ReactFlowProvider,
  useReactFlow,
} from '@xyflow/react';
import {
  CheckCircle2,
  Database,
  Loader2,
  Sparkles,
} from 'lucide-react';
import type {
  CalendarEvent,
  EventGraphState,
  ManualNodeState,
} from '../types';
import {
  buildLayoutedGraph,
  computeNodeStatus,
  type PrepFlowNodeData,
} from '../utils/graphUtils';
import { PrepNode } from './PrepNode';
import { NodeDetailDrawer } from './NodeDetailDrawer';

interface DependencyGraphProps {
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
}

const nodeTypes = { prepNode: PrepNode };

function GraphCanvasInner({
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
}: DependencyGraphProps) {
  const { fitView } = useReactFlow();

  const visibleNodes = useMemo(() => {
    if (!graphState) return [];
    return graphState.nodes.filter((n) => n.depth <= graphState.visibleDepth);
  }, [graphState]);

  const nodesById = useMemo(
    () => new Map((graphState?.nodes || []).map((n) => [n.id, n])),
    [graphState]
  );

  const { flowNodes, flowEdges } = useMemo(
    () =>
      buildLayoutedGraph(
        visibleNodes,
        manualStates,
        selectedNodeId,
        newlyUnblockedIds,
        linkedNodeIds,
        (id) => onSelectNode(id),
        onQuickToggleNode
      ),
    [
      visibleNodes,
      manualStates,
      selectedNodeId,
      newlyUnblockedIds,
      linkedNodeIds,
      onSelectNode,
      onQuickToggleNode,
    ]
  );

  useEffect(() => {
    if (flowNodes.length > 0) {
      const timer = setTimeout(() => {
        fitView({ padding: 0.16, duration: 420 });
      }, 60);
      return () => clearTimeout(timer);
    }
  }, [selectedEvent?.id, graphState?.visibleDepth, flowNodes.length, fitView]);

  const selectedNode = selectedNodeId ? nodesById.get(selectedNodeId) || null : null;
  const selectedNodeStatus = selectedNode
    ? computeNodeStatus(selectedNode, nodesById, manualStates)
    : 'blocked';

  if (!selectedEvent) {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
        <p className="text-sm text-[#667572]">Select an event from your calendar to begin.</p>
      </div>
    );
  }

  if (!graphState || graphState.status === 'unscanned') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center bg-[#F6F7F5]">
        <div className="max-w-md rounded-2xl border border-[#DCE2DF] bg-white p-7 shadow-dossier">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#E7F1EE] text-[#14453D]">
            <Sparkles className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-bold text-[#131B1A]">
            Discover hidden prerequisites for {selectedEvent.title}
          </h3>
          <p className="mt-2 text-xs leading-relaxed text-[#465451]">
            Your calendar tells you when and where to go. Before You Go researches official
            government, embassy, and university sources to uncover the chain of documents,
            applications, fees, and appointments required beforehand.
          </p>
          <button
            type="button"
            onClick={onScanCalendar}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#14453D] px-5 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#0F3630] transition-colors cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            Scan calendar now
          </button>
        </div>
      </div>
    );
  }

  if (graphState.status === 'no_prep') {
    return (
      <div className="flex flex-1 flex-col items-center justify-center p-8 text-center bg-[#F6F7F5]">
        <div className="max-w-md rounded-2xl border border-[#DCE2DF] bg-white p-7 shadow-dossier">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#F0F9F4] text-[#166534]">
            <CheckCircle2 className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-bold text-[#131B1A]">
            No preparation needed
          </h3>
          <p className="mt-1.5 text-xs leading-relaxed text-[#465451]">
            {graphState.triageReason ||
              `"${selectedEvent.title}" is a routine event with no hidden prerequisites.`}
          </p>
          <p className="mt-4 text-[11px] text-[#667572]">
            Select a meaningful event on the left (like Georgia Tech Exchange) to explore its
            prerequisite dependency graph.
          </p>
        </div>
      </div>
    );
  }

  const actionableTotal = Math.max(graphState.nodes.filter((n) => n.depth > 0).length, 0);
  const completedCount = graphState.nodes.filter(
    (n) => n.depth > 0 && manualStates[n.id] === 'completed'
  ).length;

  return (
    <div className="relative flex-1 bg-[#F6F7F5]">
      {/* Graph Sub-header */}
      <div className="pointer-events-none absolute left-4 right-4 top-3 z-10 flex flex-wrap items-center justify-between gap-2">
        <div className="pointer-events-auto flex items-center gap-2.5 rounded-xl border border-[#DCE2DF] bg-white/95 px-3.5 py-2 shadow-xs backdrop-blur-sm">
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xs font-bold text-[#131B1A]">{selectedEvent.title}</h2>
              {graphState.fromCache ? (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#EEF1EE] px-2 py-0.5 text-[10px] font-semibold text-[#465451]">
                  <Database className="h-2.5 w-2.5" />
                  cached
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded-md bg-[#E7F1EE] px-2 py-0.5 text-[10px] font-semibold text-[#14453D]">
                  Live Gemini Search
                </span>
              )}
            </div>
            <p className="tabular-nums text-[11px] text-[#667572]">
              {completedCount} of {actionableTotal} prerequisites completed · Click any node to
              update status
            </p>
          </div>
        </div>

        {/* Legend & Analysing Status */}
        <div className="pointer-events-auto flex flex-wrap items-center gap-2">
          {graphState.status === 'analysing' && (
            <div className="flex items-center gap-2 rounded-xl border border-[#B8D3CC] bg-[#E7F1EE] px-3 py-1.5 text-xs font-semibold text-[#14453D] shadow-xs">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              <span>{graphState.analysingDetail || 'Discovering prerequisites...'}</span>
            </div>
          )}

          <div className="hidden xl:flex items-center gap-3 rounded-xl border border-[#DCE2DF] bg-white/95 px-3 py-1.5 text-[11px] font-medium text-[#465451] shadow-xs backdrop-blur-sm">
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#899794]" />
              Blocked
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#14453D]" />
              Ready
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#D97706]" />
              In progress
            </span>
            <span className="flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#15803D]" />
              Completed
            </span>
          </div>
        </div>
      </div>

      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        onPaneClick={() => onSelectNode(null)}
        minZoom={0.35}
        maxZoom={1.5}
        proOptions={{ hideAttribution: true }}
        fitView
      >
        <Background
          variant={BackgroundVariant.Dots}
          gap={20}
          size={1}
          color="#C2CDC8"
        />
        <Controls position="bottom-left" showInteractive={false} />
        <MiniMap
          position="bottom-left"
          style={{ marginLeft: 48 }}
          pannable
          zoomable
          nodeColor={(n) => {
            const s = (n.data as PrepFlowNodeData | undefined)?.status;
            if (s === 'completed') return '#15803D';
            if (s === 'ready') return '#14453D';
            if (s === 'in_progress') return '#D97706';
            return '#899794';
          }}
        />
      </ReactFlow>

      <NodeDetailDrawer
        node={selectedNode}
        status={selectedNodeStatus}
        allNodesById={nodesById}
        manualStates={manualStates}
        onClose={() => onSelectNode(null)}
        onSetNodeState={onSetNodeState}
      />
    </div>
  );
}

export function DependencyGraph(props: DependencyGraphProps) {
  return (
    <main className="flex min-w-0 flex-1 flex-col bg-white overflow-hidden">
      <ReactFlowProvider>
        <GraphCanvasInner {...props} />
      </ReactFlowProvider>
    </main>
  );
}

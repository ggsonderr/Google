import dagre from 'dagre';
import type { Edge, Node } from '@xyflow/react';
import type {
  JourneyStage,
  ManualNodeState,
  NodeStatus,
  PrepNodeData,
} from '../types';

export const NODE_WIDTH = 276;
export const NODE_HEIGHT = 132;

export function getStagesForEvent(eventId: string, nodes: PrepNodeData[]): JourneyStage[] {
  if (eventId === 'evt-blood-test') {
    return [
      {
        id: 'night_before',
        label: 'Night before (16 Nov)',
        summaryLine: 'Finish dinner by 10:30 PM and stop eating by 11:00 PM on 16 Nov (plain water only).',
      },
      {
        id: 'morning',
        label: 'Morning of test',
        summaryLine: 'No breakfast, coffee, or tea on 17 Nov — plain water is fine.',
      },
      {
        id: 'clinic',
        label: 'At the clinic & after',
        summaryLine: 'Bring your NRIC and CHAS / Merdeka / Pioneer card ($5 or less), then add a follow-up visit.',
      },
    ];
  }

  const hasVisaOrInterview =
    eventId === 'evt-gatech' ||
    nodes.some((n) => /visa|interview|embassy/i.test(`${n.title} ${n.description}`));

  if (hasVisaOrInterview) {
    return [
      {
        id: 'documents',
        label: 'Get your documents',
        summaryLine: 'Start by gathering your core documents so Georgia Tech can prepare your exchange form.',
      },
      {
        id: 'apply',
        label: 'Apply and pay',
        summaryLine: 'Next, fill in your online visa form and pay the required fees.',
      },
      {
        id: 'interview',
        label: 'Visa interview',
        summaryLine: 'Next, you need to get your J-1 visa.',
      },
      {
        id: 'travel',
        label: 'Travel',
        summaryLine: 'Almost ready — finish your health clearance and Georgia Tech check-in before you fly.',
      },
    ];
  }

  return [
    {
      id: 'documents',
      label: 'Get your documents',
      summaryLine: 'Start by gathering the basic documents you need.',
    },
    {
      id: 'apply',
      label: 'Apply and pay',
      summaryLine: 'Next, complete your forms and payments.',
    },
    {
      id: 'travel',
      label: 'Final steps',
      summaryLine: 'Wrap up your final confirmations before your event.',
    },
  ];
}

export function inferNodeStageId(node: PrepNodeData, stages: JourneyStage[]): string {
  const validIds = new Set(stages.map((s) => s.id));
  if (node.stage && validIds.has(node.stage)) {
    return node.stage;
  }

  const text = `${node.title} ${node.description}`.toLowerCase();
  if (validIds.has('interview') && (/interview|embassy|stamp|biometric/.test(text) || node.type === 'external_processing')) {
    return 'interview';
  }
  if (validIds.has('apply') && (node.type === 'payment' || node.type === 'application' || /ds-160|fee|visa|apply/.test(text))) {
    return 'apply';
  }
  if (node.type === 'document' || node.depth >= 3) {
    return 'documents';
  }
  return stages[stages.length - 1]?.id || 'travel';
}

export function getSourceDomain(url: string): string {
  try {
    const parsed = new URL(url);
    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return 'official site';
  }
}

export function computeNodeStatus(
  node: PrepNodeData,
  allNodesById: Map<string, PrepNodeData>,
  manualStates: Record<string, ManualNodeState>
): NodeStatus {
  const manual = manualStates[node.id];
  if (manual === 'completed') return 'completed';

  const validDeps = node.dependsOn.filter((depId) => allNodesById.has(depId));
  const allDepsDone = validDeps.every((depId) => manualStates[depId] === 'completed');

  if (!allDepsDone) return 'blocked';
  if (manual === 'in_progress') return 'in_progress';
  return 'ready';
}

export function getMissingPrerequisites(
  node: PrepNodeData,
  allNodesById: Map<string, PrepNodeData>,
  manualStates: Record<string, ManualNodeState>
): PrepNodeData[] {
  return node.dependsOn
    .map((id) => allNodesById.get(id))
    .filter((n): n is PrepNodeData => Boolean(n && manualStates[n.id] !== 'completed'));
}

export function getWhyItMattersLine(
  node: PrepNodeData,
  allNodes: PrepNodeData[]
): string {
  if (node.whyItMatters && node.whyItMatters.trim()) {
    return node.whyItMatters.trim();
  }
  const dependents = allNodes.filter((other) => other.dependsOn.includes(node.id) && other.depth > 0);
  if (dependents.length === 1) {
    return `You need this before you can move on to "${dependents[0].title}".`;
  }
  if (dependents.length > 1) {
    return `Completing this unlocks ${dependents.length} upcoming steps, including "${dependents[0].title}".`;
  }
  if (node.outputs.length > 0) {
    return `This gives you: ${node.outputs[0]}.`;
  }
  return 'Required before your event takes place.';
}

export function getUncompletedCount(
  nodes: PrepNodeData[],
  manualStates: Record<string, ManualNodeState>
): number {
  return nodes.filter((n) => n.depth > 0 && manualStates[n.id] !== 'completed').length;
}

export interface PrepFlowNodeData extends Record<string, unknown> {
  node: PrepNodeData;
  status: NodeStatus;
  isSelected: boolean;
  isNewlyUnblocked: boolean;
  isLinkedEvent?: boolean;
  onSelect: (nodeId: string) => void;
  onQuickToggle: (nodeId: string) => void;
}

export function buildLayoutedGraph(
  visibleNodes: PrepNodeData[],
  manualStates: Record<string, ManualNodeState>,
  selectedNodeId: string | null,
  newlyUnblockedIds: Set<string>,
  linkedNodeIds: Set<string>,
  onSelect: (nodeId: string) => void,
  onQuickToggle: (nodeId: string) => void
): { flowNodes: Node<PrepFlowNodeData>[]; flowEdges: Edge[] } {
  const g = new dagre.graphlib.Graph();
  g.setDefaultEdgeLabel(() => ({}));
  g.setGraph({
    rankdir: 'TB',
    nodesep: 42,
    ranksep: 88,
    marginx: 32,
    marginy: 32,
  });

  const nodesById = new Map(visibleNodes.map((n) => [n.id, n]));

  for (const node of visibleNodes) {
    g.setNode(node.id, { width: NODE_WIDTH, height: NODE_HEIGHT });
  }

  const flowEdges: Edge[] = [];
  const seenEdges = new Set<string>();

  for (const node of visibleNodes) {
    for (const depId of node.dependsOn) {
      if (!nodesById.has(depId)) continue;
      const edgeId = `${node.id}__needs__${depId}`;
      if (seenEdges.has(edgeId)) continue;
      seenEdges.add(edgeId);

      g.setEdge(node.id, depId);

      const depCompleted = manualStates[depId] === 'completed';
      const parentStatus = computeNodeStatus(node, nodesById, manualStates);

      flowEdges.push({
        id: edgeId,
        source: node.id,
        target: depId,
        label: 'needs',
        type: 'smoothstep',
        animated: !depCompleted && parentStatus !== 'completed',
        style: {
          stroke: depCompleted ? '#15803d' : '#899794',
          strokeWidth: depCompleted ? 2 : 1.5,
        },
        labelStyle: {
          fill: depCompleted ? '#166534' : '#667572',
          fontSize: 10,
          fontWeight: 600,
        },
        labelBgStyle: {
          fill: '#ffffff',
          fillOpacity: 0.92,
        },
        labelBgPadding: [4, 2] as [number, number],
        labelBgBorderRadius: 4,
      });
    }
  }

  dagre.layout(g);

  const flowNodes: Node<PrepFlowNodeData>[] = visibleNodes.map((node) => {
    const pos = g.node(node.id) || { x: 0, y: 0 };
    const status = computeNodeStatus(node, nodesById, manualStates);
    return {
      id: node.id,
      type: 'prepNode',
      position: {
        x: pos.x - NODE_WIDTH / 2,
        y: pos.y - NODE_HEIGHT / 2,
      },
      data: {
        node,
        status,
        isSelected: selectedNodeId === node.id,
        isNewlyUnblocked: newlyUnblockedIds.has(node.id),
        isLinkedEvent: linkedNodeIds.has(node.id),
        onSelect,
        onQuickToggle,
      },
    };
  });

  return { flowNodes, flowEdges };
}

export type NodeType =
  | 'event'
  | 'document'
  | 'application'
  | 'payment'
  | 'appointment'
  | 'external_processing';

export type RequirementLevel = 'required' | 'conditional' | 'recommended';

export type NodeStatus = 'blocked' | 'ready' | 'in_progress' | 'completed';

export type ManualNodeState = 'idle' | 'in_progress' | 'completed';

export interface JourneyStage {
  id: string;
  label: string;
  summaryLine: string;
}

export interface UserProfile {
  citizenship: string;
  age: number;
  institution: string;
  context: string;
}

export interface CalendarEvent {
  id: string;
  title: string;
  startDate: string; // YYYY-MM-DD
  endDate?: string; // YYYY-MM-DD
  time?: string;
  location: string;
  description?: string;
  isAppointment?: boolean;
  initialVisible: boolean;
  linkedToEventId?: string;
  linkedNodeId?: string;
}

export interface PrepNodeData {
  id: string;
  title: string;
  type: NodeType;
  description: string; // Plain sentence on what it is
  whyItMatters?: string; // Plain sentence on why it matters
  waitingMessage?: string; // Plain sentence for external processing cards
  stage?: string; // Stage ID for horizontal stepper
  dependsOn: string[];
  outputs: string[];
  requirementLevel: RequirementLevel;
  condition: string | null;
  sourceUrl: string;
  sourceTitle: string;
  notes: string;
  depth: number; // 0 = root event, 1..3 = discovered prerequisite depth
  isActionable?: boolean;
  physicalResources?: string[];
  scheduledDate?: string;
  scheduledTime?: string;
  scheduledLocation?: string;
}

export type EventScanStatus =
  | 'unscanned'
  | 'analysing'
  | 'no_prep'
  | 'ready'
  | 'linked';

export interface EventGraphState {
  eventId: string;
  status: EventScanStatus;
  analysingDetail?: string;
  triageReason?: string;
  nodes: PrepNodeData[];
  visibleDepth: number; // used to animate levels appearing
  fromCache: boolean;
  updatedAt?: string;
}

export interface JitChecklistItem {
  id: string;
  nodeId: string | null;
  title: string;
  originLine: string;
}

export interface JitPrepBriefing {
  eventId: string;
  eventName: string;
  dateTime: string;
  location: string;
  checklist: {
    required: JitChecklistItem[];
    ifApplicable: JitChecklistItem[];
    supporting: JitChecklistItem[];
  };
  arrivalAndSecurity: string[];
  officialSourceUrl: string;
  officialSourceTitle: string;
  fromCache: boolean;
  highlightBanner?: string;
  proactiveReminder?: string;
}

export interface ToastMessage {
  id: string;
  title: string;
  subtitle?: string;
  variant?: 'info' | 'success' | 'warning';
}

export interface CelebrationState {
  id: number;
  completedTitle: string;
  unlockedTitles: string[];
}

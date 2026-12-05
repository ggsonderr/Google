import type { CalendarEvent, JitPrepBriefing, PrepNodeData, UserProfile } from '../types';

export interface ServerHealth {
  ok: boolean;
  hasApiKey: boolean;
  model: string;
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || `Request failed (${res.status})`);
  }
  return data as T;
}

export async function fetchServerHealth(): Promise<ServerHealth> {
  try {
    const res = await fetch('/api/health');
    if (!res.ok) throw new Error('Health check failed');
    return (await res.json()) as ServerHealth;
  } catch {
    return { ok: false, hasApiKey: false, model: 'gemini-3.5-flash-lite' };
  }
}

export async function apiTriageEvent(
  event: CalendarEvent,
  userProfile: UserProfile
): Promise<{ needsPrep: boolean; reason: string }> {
  return postJson('/api/triage', { event, userProfile });
}

export async function apiDiscoverPrerequisites(params: {
  event: CalendarEvent;
  userProfile: UserProfile;
  targetNode?: PrepNodeData | null;
  existingNodes: PrepNodeData[];
  depth: number;
}): Promise<{
  parentDependsOn: string[];
  nodes: PrepNodeData[];
}> {
  return postJson('/api/discover', params);
}

export async function apiLinkEvent(params: {
  newEvent: CalendarEvent;
  existingGraphs: Array<{
    eventId: string;
    eventTitle: string;
    nodes: PrepNodeData[];
  }>;
  userProfile: UserProfile;
}): Promise<{
  linked: boolean;
  targetEventId: string | null;
  matchedNodeId: string | null;
  reason: string;
}> {
  return postJson('/api/link-event', params);
}

export async function apiGenerateJitPrep(params: {
  event: CalendarEvent;
  graphNodes: PrepNodeData[];
  userProfile: UserProfile;
}): Promise<Omit<JitPrepBriefing, 'eventId' | 'fromCache'>> {
  return postJson('/api/jit-prep', params);
}

export async function apiSynthesizeSpeech(
  text: string
): Promise<{ audioBase64: string; mimeType: string }> {
  return postJson('/api/tts', { text });
}

import type { CachedEventDiscovery } from '../data/cachedGraphs';
import type { JitPrepBriefing, ManualNodeState, UserProfile } from '../types';

const CACHE_KEY = 'before-you-go:discovery-cache:v1';
const JIT_CACHE_KEY = 'before-you-go:jit-cache:v1';
const PROFILE_KEY = 'before-you-go:user-profile:v1';
const PROGRESS_KEY = 'before-you-go:node-progress:v1';

export function loadDiscoveryCache(): Record<string, CachedEventDiscovery> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveDiscoveryCacheEntry(eventId: string, entry: CachedEventDiscovery): void {
  try {
    const current = loadDiscoveryCache();
    current[eventId] = entry;
    localStorage.setItem(CACHE_KEY, JSON.stringify(current));
  } catch {
    // ignore storage quota issues
  }
}

export function loadJitCache(): Record<string, JitPrepBriefing> {
  try {
    const raw = localStorage.getItem(JIT_CACHE_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveJitCacheEntry(eventId: string, briefing: JitPrepBriefing): void {
  try {
    const current = loadJitCache();
    current[eventId] = briefing;
    localStorage.setItem(JIT_CACHE_KEY, JSON.stringify(current));
  } catch {
    // ignore
  }
}

export function loadSavedProfile(fallback: UserProfile): UserProfile {
  try {
    const raw = localStorage.getItem(PROFILE_KEY);
    return raw ? { ...fallback, ...JSON.parse(raw) } : fallback;
  } catch {
    return fallback;
  }
}

export function saveProfile(profile: UserProfile): void {
  try {
    localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export function loadNodeProgress(): Record<string, ManualNodeState> {
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function saveNodeProgress(progress: Record<string, ManualNodeState>): void {
  try {
    localStorage.setItem(PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // ignore
  }
}

export function clearAllCaches(): void {
  try {
    localStorage.removeItem(CACHE_KEY);
    localStorage.removeItem(JIT_CACHE_KEY);
  } catch {
    // ignore
  }
}

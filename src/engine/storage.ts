import { createLearnerProfile } from './fireEngine';
import type { LearnerProfile } from './types';

const STORAGE_KEY = 'tahtipolku_state_v2';

export interface AppStorageState {
  profiles: LearnerProfile[];
  activeProfileId: string;
}

export function loadAppState(): AppStorageState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppStorageState;
      if (Array.isArray(parsed.profiles) && parsed.profiles.length > 0) {
        const activeExists = parsed.profiles.some((p) => p.id === parsed.activeProfileId);
        return {
          profiles: parsed.profiles,
          activeProfileId: activeExists ? parsed.activeProfileId : parsed.profiles[0].id,
        };
      }
    }
  } catch {
    // Fallback to clean initial state
  }

  const starter = createLearnerProfile('Pelaaja', '🦊');
  return {
    profiles: [starter],
    activeProfileId: starter.id,
  };
}

export function saveAppState(state: AppStorageState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota issues in private browsing
  }
}

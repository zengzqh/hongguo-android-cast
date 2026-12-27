export const DEFAULT_PREFERENCES = { autoplay: true, speed: 1, resume: true, rememberSearch: true };
export const SPEEDS = [0.75, 1, 1.25, 1.5, 2];

export function normalizePreferences(value = {}) {
  const input = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return {
    autoplay: typeof input.autoplay === 'boolean' ? input.autoplay : DEFAULT_PREFERENCES.autoplay,
    speed: SPEEDS.includes(input.speed) ? input.speed : DEFAULT_PREFERENCES.speed,
    resume: typeof input.resume === 'boolean' ? input.resume : DEFAULT_PREFERENCES.resume,
    rememberSearch: typeof input.rememberSearch === 'boolean' ? input.rememberSearch : DEFAULT_PREFERENCES.rememberSearch,
  };
}

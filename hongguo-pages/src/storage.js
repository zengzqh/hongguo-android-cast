const PREFIX = 'hongguo-web-v1:';

export function readStore(key, fallback = []) {
  try { const raw = JSON.parse(localStorage.getItem(PREFIX + key)); return Array.isArray(raw) ? raw : fallback; } catch { return fallback; }
}

export function writeStore(key, value) {
  try { localStorage.setItem(PREFIX + key, JSON.stringify(value)); return true; } catch { return false; }
}

export function readPreferenceStore(fallback) {
  try { const value = JSON.parse(localStorage.getItem(PREFIX + 'preferences')); return value && typeof value === 'object' && !Array.isArray(value) ? value : fallback; } catch { return fallback; }
}

export function compact(item) {
  if (!item || !item.seriesId || !item.title) return null;
  return { seriesId: String(item.seriesId), title: String(item.title), coverUrl: item.coverUrl || '', episodeCount: item.episodeCount || 0,
    episodeLabel: item.episodeLabel || '', tags: Array.isArray(item.tags) ? item.tags.slice(0, 8) : [], description: item.description || '' };
}

export function saveFavorite(items, item) {
  const clean = compact(item);
  if (!clean) return items;
  return items.some(row => row.seriesId === clean.seriesId) ? items.filter(row => row.seriesId !== clean.seriesId) : [clean, ...items].slice(0, 200);
}

export function saveHistory(items, item, episode, position = 0) {
  const clean = compact(item);
  if (!clean || !episode?.vid) return items;
  return [{ ...clean, episodeId: String(episode.vid), episodeIndex: episode.index || 1, position: Math.max(0, position || 0), at: Date.now() },
    ...items.filter(row => row.seriesId !== clean.seriesId)].slice(0, 100);
}

export function timeText(value) {
  const seconds = Math.max(0, Math.floor(Number(value) || 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, '0')}`;
}

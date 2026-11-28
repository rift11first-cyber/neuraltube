const KEYS = {
  watchLater: 'neuraltube:watch-later',
  history: 'neuraltube:history',
  progress: 'neuraltube:playlist-progress',
  stats: 'neuraltube:stats',
};

const emptyStats = () => ({ seconds: 0, plays: 0, daily: {}, byChannel: {}, byGroup: {} });

const read = (key, fallback) => {
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const write = (key, value) => {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {}
};

const track = (video) => ({
  id: video.id,
  title: video.title || 'Video',
  channel: video.channel || '',
  group: video.group || '',
  duration: video.duration || 0,
  views: video.views || 0,
});

export const getWatchLater = () => {
  const list = read(KEYS.watchLater, []);
  return Array.isArray(list) ? list : [];
};

export const getHistory = () => {
  const list = read(KEYS.history, []);
  return Array.isArray(list) ? list : [];
};

export const getProgress = () => {
  const value = read(KEYS.progress, {});
  return value && typeof value === 'object' ? value : {};
};

export const getStats = () => {
  const value = read(KEYS.stats, null);
  return { ...emptyStats(), ...(value && typeof value === 'object' ? value : {}) };
};

export const toggleWatchLater = (video) => {
  const list = getWatchLater();
  const exists = list.some((v) => v.id === video.id);
  const next = exists
    ? list.filter((v) => v.id !== video.id)
    : [{ ...track(video), addedAt: Date.now() }, ...list];
  write(KEYS.watchLater, next);
  return next;
};

export const removeWatchLater = (id) => {
  const next = getWatchLater().filter((v) => v.id !== id);
  write(KEYS.watchLater, next);
  return next;
};

export const recordHistory = (video) => {
  const item = { ...track(video), at: Date.now() };
  const next = [item, ...getHistory().filter((v) => v.id !== video.id)].slice(0, 200);
  write(KEYS.history, next);

  const stats = getStats();
  const channel = item.channel || 'Unknown';
  const group = item.group || 'Other';
  write(KEYS.stats, {
    ...stats,
    plays: (stats.plays || 0) + 1,
    byChannel: { ...stats.byChannel, [channel]: (stats.byChannel?.[channel] || 0) + 1 },
    byGroup: { ...stats.byGroup, [group]: (stats.byGroup?.[group] || 0) + 1 },
  });
  return next;
};

export const removeHistory = (id) => {
  const next = getHistory().filter((v) => v.id !== id);
  write(KEYS.history, next);
  return next;
};

export const clearHistory = () => {
  write(KEYS.history, []);
  return [];
};

export const setPlaylistVideoWatched = (playlistId, videoId, watched) => {
  const all = getProgress();
  const entry = { ...(all[playlistId] || {}) };
  if (watched) entry[videoId] = Date.now();
  else delete entry[videoId];
  const next = { ...all, [playlistId]: entry };
  write(KEYS.progress, next);
  return next;
};

export const addWatchSeconds = (seconds) => {
  const stats = getStats();
  const day = new Date().toISOString().slice(0, 10);
  write(KEYS.stats, {
    ...stats,
    seconds: (stats.seconds || 0) + seconds,
    daily: { ...stats.daily, [day]: (stats.daily?.[day] || 0) + seconds },
  });
};

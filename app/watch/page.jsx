'use client';

import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  ArrowLeft,
  Bookmark,
  BookmarkCheck,
  Check,
  ListVideo,
  Sun,
  Moon,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import {
  addWatchSeconds,
  getProgress,
  getWatchLater,
  recordHistory,
  setPlaylistVideoWatched,
  toggleWatchLater,
} from '@/lib/storage';

const fmtViews = (v) => {
  if (!v) return '0 views';
  if (v >= 1e6) return (v / 1e6).toFixed(1).replace(/\.0$/, '') + 'M views';
  if (v >= 1e3) return (v / 1e3).toFixed(1).replace(/\.0$/, '') + 'K views';
  return v + ' views';
};

const fmtDur = (sec) => {
  const s = Math.round(sec || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const r = s % 60;
  const mm = h > 0 ? String(m).padStart(2, '0') : String(m);
  const ss = String(r).padStart(2, '0');
  return h > 0 ? h + ':' + mm + ':' + ss : mm + ':' + ss;
};

const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

function WatchInner() {
  const params = useSearchParams();
  const router = useRouter();
  const videoId = params.get('v') || '';
  const playlistId = params.get('list') || '';
  const { resolvedTheme, setTheme } = useTheme();

  const [videos, setVideos] = useState([]);
  const [playlist, setPlaylist] = useState(null);
  const [currentId, setCurrentId] = useState(videoId);
  const [videosLoading, setVideosLoading] = useState(true);
  const [playlistLoading, setPlaylistLoading] = useState(!!playlistId);
  const [playlistMissing, setPlaylistMissing] = useState(false);
  const [watchLater, setWatchLater] = useState([]);
  const [progress, setProgress] = useState({});
  const videoIdRef = useRef(videoId);
  const playerRef = useRef(null);

  useEffect(() => {
    videoIdRef.current = videoId;
  }, [videoId]);

  useEffect(() => {
    fetch('/data.json')
      .then((r) => r.json())
      .then((d) => setVideos(Array.isArray(d) ? d : []))
      .catch(() => {})
      .finally(() => setVideosLoading(false));
  }, []);

  useEffect(() => {
    if (!playlistId) {
      setPlaylist(null);
      setPlaylistLoading(false);
      setPlaylistMissing(false);
      return;
    }
    let alive = true;
    setPlaylistLoading(true);
    setPlaylistMissing(false);
    fetch('/playlist_videos/' + playlistId + '.json')
      .then((r) => {
        if (!r.ok) throw new Error('missing');
        return r.json();
      })
      .then((d) => {
        if (!alive) return;
        setPlaylist(d);
        if (!videoIdRef.current && d.videos && d.videos.length) {
          setCurrentId(d.videos[0].id);
          router.replace('/watch?v=' + d.videos[0].id + '&list=' + playlistId, { scroll: false });
        }
      })
      .catch(() => {
        if (alive) {
          setPlaylist(null);
          setPlaylistMissing(true);
        }
      })
      .finally(() => {
        if (alive) setPlaylistLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [playlistId, router]);

  useEffect(() => {
    if (videoId) setCurrentId(videoId);
  }, [videoId]);

  useEffect(() => {
    setWatchLater(getWatchLater());
    setProgress(getProgress());
  }, []);

  const current = useMemo(() => {
    const fromData = videos.find((v) => v.id === currentId);
    if (fromData) return fromData;
    if (playlist && playlist.videos) {
      const pv = playlist.videos.find((v) => v.id === currentId);
      if (pv) {
        return {
          id: pv.id,
          title: pv.title,
          channel: playlist.channel,
          duration: pv.duration,
          views: null,
          group: 'Playlist',
        };
      }
    }
    return { id: currentId, title: 'Video', channel: playlist ? playlist.channel : '', views: null, group: '' };
  }, [videos, playlist, currentId]);

  const suggested = useMemo(() => {
    if (!videos.length) return [];
    const others = videos.filter((v) => v.id !== currentId);
    const same = others.filter((v) => v.channel === current.channel || v.group === current.group);
    const sameIds = new Set(same.map((v) => v.id));
    const rest = others.filter((v) => !sameIds.has(v.id));
    return [...shuffle(same), ...shuffle(rest)].slice(0, 5);
  }, [videos, currentId, current.channel, current.group]);

  const queue = playlist ? playlist.videos || [] : [];
  const hasMeta = Boolean(
    videos.some((v) => v.id === currentId) || queue.some((v) => v.id === currentId)
  );
  const inWatchLater = watchLater.some((v) => v.id === currentId);
  const watched = Boolean(progress[playlistId]?.[currentId]);
  const watchedCount = Object.keys(progress[playlistId] || {}).length;

  useEffect(() => {
    if (!currentId || !hasMeta) return;
    recordHistory(current);
  }, [currentId, hasMeta, current]);

  useEffect(() => {
    if (!currentId) return;
    const timer = setInterval(() => {
      if (document.visibilityState === 'visible') addWatchSeconds(5);
    }, 5000);
    return () => clearInterval(timer);
  }, [currentId]);

  const src = currentId
    ? 'https://www.youtube.com/embed/' +
      currentId +
      (playlistId ? '?list=' + playlistId + '&autoplay=1' : '?autoplay=1')
    : playlistId
      ? 'https://www.youtube.com/embed/videoseries?list=' + playlistId + '&autoplay=1'
      : '';

  const playQueue = (id) => {
    setCurrentId(id);
    router.replace('/watch?v=' + id + (playlistId ? '&list=' + playlistId : ''), { scroll: false });
  };

  const playSuggested = (id) => {
    router.push('/watch?v=' + id);
  };

  const toggleSaved = () => setWatchLater(toggleWatchLater(current));

  const toggleWatched = () => {
    if (!playlistId || !currentId) return;
    setProgress(setPlaylistVideoWatched(playlistId, currentId, !watched));
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const el = e.target;
      if (
        el instanceof HTMLElement &&
        (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable)
      ) {
        return;
      }
      const key = e.key.toLowerCase();
      if (e.key === 'Escape') {
        if (document.fullscreenElement) return;
        router.push('/');
      } else if (key === 't') {
        setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
      } else if (key === 'l' && currentId) {
        toggleSaved();
      } else if (key === 'w' && playlistId && currentId) {
        toggleWatched();
      } else if (key === 'f' && playerRef.current) {
        if (document.fullscreenElement) document.exitFullscreen();
        else playerRef.current.requestFullscreen?.();
      } else if ((key === 'j' || key === 'k') && currentId) {
        const list = queue.length ? queue : suggested;
        const index = list.findIndex((v) => v.id === currentId);
        if (index < 0 || list.length < 2) return;
        const target = list[(index + (key === 'j' ? 1 : -1) + list.length) % list.length];
        if (queue.length) playQueue(target.id);
        else playSuggested(target.id);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [
    router,
    resolvedTheme,
    setTheme,
    currentId,
    playlistId,
    queue,
    suggested,
    toggleSaved,
    toggleWatched,
    playQueue,
    playSuggested,
  ]);

  return (
    <div className="flex h-[100dvh] flex-col overflow-hidden bg-background text-foreground">
      <header className="flex h-14 shrink-0 items-center gap-2 bg-background px-3">
        <Button variant="ghost" size="icon" onClick={() => router.push('/')} aria-label="Back">
          <ArrowLeft className="h-5 w-5" />
        </Button>
        <Link href="/" className="flex items-center gap-2 px-1">
          <span className="text-lg font-bold tracking-tight">
            Neural<span className="text-sky-600 dark:text-sky-400">Tube</span>
          </span>
        </Link>
        <div className="ml-auto flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon"
            aria-label="Toggle theme"
            onClick={() => setTheme(resolvedTheme === 'dark' ? 'light' : 'dark')}
          >
            <Sun className="hidden h-5 w-5 dark:block" />
            <Moon className="h-5 w-5 dark:hidden" />
          </Button>
          <a
            href="https://x.com/nicky_1020"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="Open nicky_1020 on X"
            className="shrink-0 rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
          >
            <Image
              src="/img.jpg"
              alt="nicky_1020"
              width={32}
              height={32}
              className="h-8 w-8 shrink-0 rounded-full object-cover"
            />
          </a>
        </div>
      </header>

      <main className="no-scrollbar mx-auto flex w-full min-h-0 flex-1 flex-col gap-6 overflow-y-auto px-3 py-4 lg:flex-row lg:gap-6 lg:overflow-hidden lg:px-6">
        <section className="flex min-w-0 shrink-0 flex-col items-center justify-center lg:flex-1">
          <div className="flex w-full flex-col">
            <div ref={playerRef} className="relative aspect-video w-full overflow-hidden rounded-xl bg-black">
              {currentId || playlistId ? (
                <iframe
                  key={src}
                  src={src}
                  title={current.title}
                  className="h-full w-full"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <Skeleton className="h-full w-full" />
              )}
            </div>

            {!currentId && !playlistId ? (
              <div className="flex flex-col items-center gap-2 py-24 text-center">
                <ListVideo className="h-8 w-8 text-muted-foreground" />
                <p className="text-sm font-medium">Video not found</p>
                <Button variant="secondary" size="sm" className="rounded-full" onClick={() => router.push('/')}>
                  Back to Home
                </Button>
              </div>
            ) : (
              <div className="mt-4 flex items-start gap-3">
                <h1 className="min-w-0 flex-1 text-xl font-semibold leading-snug">{current.title}</h1>
                <div className="flex shrink-0 items-center gap-1">
                  <Button
                    variant={inWatchLater ? 'secondary' : 'ghost'}
                    size="icon"
                    aria-label={inWatchLater ? 'Remove from Watch later' : 'Add to Watch later'}
                    title={inWatchLater ? 'Remove from Watch later' : 'Add to Watch later'}
                    onClick={toggleSaved}
                  >
                    {inWatchLater ? (
                      <BookmarkCheck className="h-5 w-5 text-sky-600 dark:text-sky-400" />
                    ) : (
                      <Bookmark className="h-5 w-5" />
                    )}
                  </Button>
                  {playlistId ? (
                    <Button
                      variant={watched ? 'secondary' : 'ghost'}
                      size="icon"
                      aria-label={watched ? 'Mark as unwatched' : 'Mark as watched'}
                      title={watched ? 'Mark as unwatched' : 'Mark as watched'}
                      onClick={toggleWatched}
                    >
                      <Check className={'h-5 w-5 ' + (watched ? 'text-emerald-600 dark:text-emerald-400' : '')} />
                    </Button>
                  ) : null}
                </div>
              </div>
            )}
          </div>
        </section>

        <aside className="no-scrollbar min-h-0 w-full shrink-0 lg:w-[400px] lg:overflow-y-auto">
          {playlistLoading ? (
            <div className="mb-6 space-y-3">
              <Skeleton className="h-4 w-40" />
              {Array.from({ length: 5 }).map((_, i) => (
                <div key={i} className="flex gap-2">
                  <Skeleton className="aspect-video w-32 rounded-md" />
                  <div className="flex-1 space-y-2">
                    <Skeleton className="h-3 w-full" />
                    <Skeleton className="h-3 w-2/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : playlist ? (
            <div className="mb-6">
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <h2 className="truncate text-sm font-semibold">Playlist · {playlist.title}</h2>
                <span className="shrink-0 text-xs text-muted-foreground">
                  {watchedCount}/{queue.length} watched
                </span>
              </div>
              <div className="mb-2 h-1 w-full overflow-hidden rounded bg-muted">
                <div
                  className="h-full bg-sky-600 transition-all dark:bg-sky-400"
                  style={{ width: (queue.length ? (watchedCount / queue.length) * 100 : 0) + '%' }}
                />
              </div>
              <div className="flex flex-col gap-2">
                {queue.map((v) => (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => playQueue(v.id)}
                    className={
                      'flex w-full gap-2 rounded-lg p-1 text-left transition-colors hover:bg-muted ' +
                      (v.id === currentId ? 'bg-muted' : '')
                    }
                  >
                    <div className="relative aspect-video w-32 shrink-0 overflow-hidden rounded-md bg-muted">
                      {v.thumbnail ? (
                        <img src={v.thumbnail} alt="" loading="lazy" className="h-full w-full object-cover" />
                      ) : null}
                      {v.duration ? (
                        <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 text-[10px] text-white">
                          {v.duration}
                        </span>
                      ) : null}
                    </div>
                    <div className="min-w-0">
                      <p
                        className={
                          'line-clamp-2 text-xs font-medium leading-snug ' +
                          (v.id === currentId ? 'text-sky-600 dark:text-sky-400' : '')
                        }
                      >
                        {v.title}
                      </p>
                      <p
                        className={
                          'mt-0.5 text-[11px] ' +
                          (progress[playlistId]?.[v.id] ? 'text-emerald-600 dark:text-emerald-400' : 'text-muted-foreground')
                        }
                      >
                        {v.id === currentId
                          ? 'Now playing'
                          : progress[playlistId]?.[v.id]
                            ? 'Watched'
                            : 'Playlist'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : playlistMissing ? (
            <p className="mb-6 text-xs text-muted-foreground">
              Playlist queue unavailable — the player still plays the playlist.
            </p>
          ) : null}

          {currentId ? (
            <div className="mb-4">
              <h2 className="mb-2 text-sm font-semibold">{playlist ? 'Suggested videos' : 'Up next'}</h2>
              {videosLoading ? (
                <div className="space-y-3">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="flex gap-2">
                      <Skeleton className="aspect-video w-40 rounded-md" />
                      <div className="flex-1 space-y-2">
                        <Skeleton className="h-3 w-full" />
                        <Skeleton className="h-3 w-2/3" />
                      </div>
                    </div>
                  ))}
                </div>
              ) : suggested.length ? (
                <div className="flex flex-col gap-1">
                  {suggested.map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() => playSuggested(v.id)}
                      className="flex w-full gap-2 rounded-lg p-1 text-left transition-colors hover:bg-muted"
                    >
                      <div className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-md bg-muted">
                        <img
                          src={'https://i.ytimg.com/vi/' + v.id + '/hqdefault.jpg'}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 text-[10px] text-white">
                          {fmtDur(v.duration)}
                        </span>
                      </div>
                      <div className="min-w-0">
                        <p className="line-clamp-2 text-sm font-medium leading-snug">{v.title}</p>
                        <p className="mt-1 truncate text-xs text-muted-foreground">{v.channel}</p>
                        <p className="text-xs text-muted-foreground">{fmtViews(v.views)}</p>
                      </div>
                    </button>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-muted-foreground">No suggestions available.</p>
              )}
            </div>
          ) : null}
        </aside>

      </main>
    </div>
  );
}

export default function WatchPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-background">
          <Skeleton className="h-8 w-40" />
        </div>
      }
    >
      <WatchInner />
    </Suspense>
  );
}

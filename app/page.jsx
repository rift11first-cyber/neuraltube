'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { useTheme } from 'next-themes';
import {
  BarChart3,
  Bookmark,
  BookmarkCheck,
  Clock3,
  History,
  Home,
  ListVideo,
  PanelLeftClose,
  PanelLeftOpen,
  Menu,
  Search,
  Sun,
  Moon,
  Trash2,
} from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Skeleton } from '@/components/ui/skeleton';
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from '@/components/ui/sheet';
import {
  clearHistory,
  getHistory,
  getProgress,
  getStats,
  getWatchLater,
  removeHistory,
  toggleWatchLater,
} from '@/lib/storage';

const PAGE_SIZE = 50;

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

const fmtTime = (seconds) => {
  const s = Math.round(seconds || 0);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return h > 0 ? h + 'h ' + m + 'm' : m + 'm';
};

const shuffle = (list) => {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};

const initials = (name) =>
  (name || '?')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w.charAt(0).toUpperCase())
    .join('');

function SidebarContent({ view, onNavigate }) {
  return (
    <div className="flex flex-col gap-1">
      <Button
        variant={view === 'home' ? 'secondary' : 'ghost'}
        className="justify-start gap-3"
        onClick={() => onNavigate('home')}
      >
        <Home className="h-4 w-4" />
        Home
      </Button>
      <Button
        variant={view === 'playlists' ? 'secondary' : 'ghost'}
        className="justify-start gap-3"
        onClick={() => onNavigate('playlists')}
      >
        <ListVideo className="h-4 w-4" />
        Playlists
      </Button>
      <Button
        variant={view === 'watchlater' ? 'secondary' : 'ghost'}
        className="justify-start gap-3"
        onClick={() => onNavigate('watchlater')}
      >
        <Clock3 className="h-4 w-4" />
        Watch Later
      </Button>
      <Button
        variant={view === 'history' ? 'secondary' : 'ghost'}
        className="justify-start gap-3"
        onClick={() => onNavigate('history')}
      >
        <History className="h-4 w-4" />
        History
      </Button>
      <Button
        variant={view === 'stats' ? 'secondary' : 'ghost'}
        className="justify-start gap-3"
        onClick={() => onNavigate('stats')}
      >
        <BarChart3 className="h-4 w-4" />
        Stats
      </Button>
    </div>
  );
}

function VideoCard({ video, onOpen, saved, onToggleSaved }) {
  return (
    <div className="group cursor-pointer" onClick={() => onOpen(video)}>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-muted">
        <img
          src={'https://i.ytimg.com/vi/' + video.id + '/hqdefault.jpg'}
          alt={video.title}
          loading="lazy"
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
        />
        <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-medium text-white">
          {fmtDur(video.duration)}
        </span>
        {onToggleSaved ? (
          <button
            type="button"
            aria-label={saved ? 'Remove from Watch later' : 'Add to Watch later'}
            title={saved ? 'Remove from Watch later' : 'Add to Watch later'}
            onClick={(e) => {
              e.stopPropagation();
              onToggleSaved(video);
            }}
            className="absolute left-2 top-2 rounded-md bg-black/60 p-1.5 text-white transition-opacity hover:bg-black/80 sm:opacity-0 sm:group-hover:opacity-100 sm:focus:opacity-100"
          >
            {saved ? (
              <BookmarkCheck className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            ) : (
              <Bookmark className="h-4 w-4" />
            )}
          </button>
        ) : null}
      </div>
      <div className="mt-3 flex gap-3">
        <Avatar className="h-9 w-9 shrink-0">
          <AvatarFallback className="text-xs">{initials(video.channel)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-sm font-medium leading-snug">{video.title}</h3>
          <p className="mt-1 truncate text-xs text-muted-foreground">{video.channel}</p>
          <p className="text-xs text-muted-foreground">{fmtViews(video.views)}</p>
        </div>
      </div>
    </div>
  );
}

function PlaylistCard({ playlist, onOpen }) {
  return (
    <div className="group cursor-pointer" onClick={() => onOpen(playlist)}>
      <div className="relative aspect-video overflow-hidden rounded-xl bg-muted">
        {playlist.thumbnail ? (
          <img
            src={playlist.thumbnail}
            alt={playlist.title}
            loading="lazy"
            className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
          />
        ) : null}
        <span className="absolute bottom-2 right-2 rounded bg-black/80 px-1.5 py-0.5 text-[11px] font-medium text-white">
          {playlist.video_count ? playlist.video_count + ' videos' : 'Playlist'}
        </span>
        <span className="absolute inset-y-0 right-0 flex w-10 items-center justify-center bg-black/50 text-white opacity-0 transition-opacity group-hover:opacity-100">
          <ListVideo className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-3 flex gap-3">
        <Avatar className="h-9 w-9 shrink-0">
          <AvatarFallback className="text-xs">{initials(playlist.channel)}</AvatarFallback>
        </Avatar>
        <div className="min-w-0">
          <h3 className="line-clamp-2 text-sm font-medium leading-snug">{playlist.title}</h3>
          <p className="mt-1 truncate text-xs text-muted-foreground">{playlist.channel}</p>
          <p className="text-xs text-muted-foreground">
            {playlist.video_count ? playlist.video_count + ' videos' : 'Playlist'}
          </p>
        </div>
      </div>
    </div>
  );
}

function StatCard({ label, value }) {
  return (
    <div className="rounded-xl border bg-card p-4">
      <p className="text-2xl font-semibold tracking-tight">{value}</p>
      <p className="mt-1 text-xs text-muted-foreground">{label}</p>
    </div>
  );
}

export default function HomePage() {
  const [videos, setVideos] = useState([]);
  const [playlists, setPlaylists] = useState([]);
  const [filter, setFilter] = useState('all');
  const [view, setView] = useState('home');
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [query, setQuery] = useState('');
  const [playlistQuery, setPlaylistQuery] = useState('');
  const [visible, setVisible] = useState(PAGE_SIZE);
  const [loading, setLoading] = useState(true);
  const [playlistsLoading, setPlaylistsLoading] = useState(false);
  const [watchLater, setWatchLater] = useState([]);
  const [history, setHistory] = useState([]);
  const [progress, setProgress] = useState({});
  const [stats, setStats] = useState({
    seconds: 0,
    plays: 0,
    daily: {},
    byChannel: {},
    byGroup: {},
  });
  const loadMoreRef = useRef(null);
  const searchRef = useRef(null);
  const { resolvedTheme, setTheme } = useTheme();
  const router = useRouter();

  useEffect(() => {
    fetch('/data.json')
      .then((r) => r.json())
      .then((d) => {
        setVideos(shuffle(d));
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, []);

  useEffect(() => {
    setWatchLater(getWatchLater());
    setHistory(getHistory());
    setProgress(getProgress());
    setStats(getStats());
  }, []);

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
      if (e.key === '/') {
        e.preventDefault();
        searchRef.current?.focus();
      } else if (e.key.toLowerCase() === 't') {
        setTheme(resolvedTheme === 'dark' ? 'light' : 'dark');
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [resolvedTheme, setTheme]);

  useEffect(() => {
    if (view !== 'playlists' || playlists.length > 0 || playlistsLoading) return;
    setPlaylistsLoading(true);
    fetch('/playlists.json')
      .then((r) => r.json())
      .then((d) => {
        setPlaylists(shuffle(d.playlists || []));
        setPlaylistsLoading(false);
      })
      .catch(() => setPlaylistsLoading(false));
  }, [view, playlists.length, playlistsLoading]);

  useEffect(() => {
    setVisible(PAGE_SIZE);
  }, [filter, query, playlistQuery, view]);

  const navigate = (next) => {
    setView(next);
    if (next === 'playlists') setQuery('');
    else setPlaylistQuery('');
  };

  const groups = useMemo(
    () => [...new Set(videos.map((v) => v.group).filter(Boolean))],
    [videos]
  );

  const filtered = useMemo(() => {
    let list = videos;
    if (filter === 'podcast') {
      list = list.filter((v) => /podcast/i.test(v.title || ''));
    } else if (filter === 'lecture') {
      list = list.filter((v) => /lecture|class|course|tutorial/i.test(v.title || ''));
    } else if (filter !== 'all') {
      list = list.filter((v) => v.group === filter);
    }
    const q = query.trim().toLowerCase();
    if (q) {
      list = list.filter((v) => ((v.title || '') + ' ' + (v.channel || '')).toLowerCase().includes(q));
    }
    return list;
  }, [videos, filter, query]);

  const filteredPlaylists = useMemo(() => {
    const q = playlistQuery.trim().toLowerCase();
    if (!q) return playlists;
    return playlists.filter((p) =>
      ((p.title || '') + ' ' + (p.channel || '')).toLowerCase().includes(q)
    );
  }, [playlists, playlistQuery]);

  const shownVideos = filtered.slice(0, visible);
  const shownPlaylists = filteredPlaylists.slice(0, visible);
  const savedIds = useMemo(() => new Set(watchLater.map((v) => v.id)), [watchLater]);

  const filteredWatchLater = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return watchLater;
    return watchLater.filter((v) =>
      ((v.title || '') + ' ' + (v.channel || '')).toLowerCase().includes(q)
    );
  }, [watchLater, query]);

  const filteredHistory = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return history;
    return history.filter((v) =>
      ((v.title || '') + ' ' + (v.channel || '')).toLowerCase().includes(q)
    );
  }, [history, query]);

  const topChannels = Object.entries(stats.byChannel || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const topGroups = Object.entries(stats.byGroup || {})
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5);
  const days = Object.entries(stats.daily || {})
    .sort((a, b) => a[0].localeCompare(b[0]))
    .slice(-7);
  const maxDay = Math.max(1, ...days.map(([, s]) => s));
  const playlistProgress = Object.entries(progress)
    .map(([id, entry]) => ({ id, count: Object.keys(entry || {}).length }))
    .filter((p) => p.count > 0);

  const onToggleSaved = (video) => setWatchLater(toggleWatchLater(video));
  const onRemoveHistory = (id) => setHistory(removeHistory(id));
  const onClearHistory = () => setHistory(clearHistory());

  useEffect(() => {
    if (view !== 'home' || visible >= filtered.length) return;
    const el = loadMoreRef.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) setVisible((n) => n + PAGE_SIZE);
      },
      { rootMargin: '300px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [view, visible, filtered.length]);

  const sidebar = <SidebarContent view={view} onNavigate={navigate} />;

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="sticky top-0 z-40 flex min-h-14 flex-wrap items-center gap-x-2 gap-y-2 bg-background px-3 py-2 md:h-14 md:flex-nowrap md:gap-2 md:py-0">
        <div className="flex items-center gap-1">
          <Sheet>
            <SheetTrigger
              render={
                <Button variant="ghost" size="icon" className="md:hidden" aria-label="Menu">
                  <Menu className="h-5 w-5" />
                </Button>
              }
            />
            <SheetContent side="left" className="w-64 p-3">
              <SheetTitle className="sr-only">Navigation</SheetTitle>
              <div className="mt-6">{sidebar}</div>
            </SheetContent>
          </Sheet>
          <Button
            variant="ghost"
            size="icon"
            className="hidden md:inline-flex"
            aria-label={sidebarOpen ? 'Collapse sidebar' : 'Expand sidebar'}
            onClick={() => setSidebarOpen((o) => !o)}
          >
            {sidebarOpen ? (
              <PanelLeftClose className="h-5 w-5" />
            ) : (
              <PanelLeftOpen className="h-5 w-5" />
            )}
          </Button>
          <a
            href="#"
            onClick={(e) => {
              e.preventDefault();
              navigate('home');
              setFilter('all');
              setQuery('');
            }}
            className="flex items-center gap-2 px-1"
          >
            <span className="text-lg font-bold tracking-tight">Neural<span className="text-sky-600 dark:text-sky-400">Tube</span></span>
          </a>
        </div>

        <div className="order-3 flex w-full basis-full items-center gap-2 md:order-none md:mx-auto md:max-w-xl md:basis-auto">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              ref={searchRef}
              value={view === 'playlists' ? playlistQuery : query}
              onChange={(e) =>
                view === 'playlists' ? setPlaylistQuery(e.target.value) : setQuery(e.target.value)
              }
              placeholder={view === 'playlists' ? 'Search playlists, channels...' : 'Search videos, channels...'}
              className="rounded-full pl-9"
              aria-label="Search"
            />
          </div>
        </div>

        <div className="ml-auto flex shrink-0 items-center gap-1">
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

      <div className="flex">
        {sidebarOpen ? (
          <aside className="no-scrollbar sticky top-14 hidden h-[calc(100vh-3.5rem)] w-60 shrink-0 overflow-y-auto px-2 py-3 md:block">
            {sidebar}
          </aside>
        ) : null}

        <main className="min-w-0 flex-1 px-4 pb-10 pt-3">
          {view === 'home' ? (
            <>
              <div className="no-scrollbar flex gap-2 overflow-x-auto pb-3">
                <Button
                  size="sm"
                  variant={filter === 'all' ? 'default' : 'secondary'}
                  className="rounded-full"
                  onClick={() => setFilter('all')}
                >
                  All
                </Button>
                {groups.map((g) => (
                  <Button
                    key={g}
                    size="sm"
                    variant={filter === g ? 'default' : 'secondary'}
                    className="whitespace-nowrap rounded-full"
                    onClick={() => setFilter(g)}
                  >
                    {g}
                  </Button>
                ))}
              </div>

              {loading ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="space-y-3">
                      <Skeleton className="aspect-video w-full rounded-xl" />
                      <div className="flex gap-3">
                        <Skeleton className="h-9 w-9 rounded-full" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-full" />
                          <Skeleton className="h-3 w-2/3" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : filtered.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-24 text-center">
                  <Search className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium">No results found</p>
                  <p className="text-xs text-muted-foreground">Try a different search or filter.</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    {shownVideos.map((v) => (
                      <VideoCard
                        key={v.id}
                        video={v}
                        saved={savedIds.has(v.id)}
                        onToggleSaved={onToggleSaved}
                        onOpen={(video) => router.push('/watch?v=' + video.id)}
                      />
                    ))}
                  </div>
                  {visible < filtered.length ? (
                    <div ref={loadMoreRef} className="flex justify-center py-6">
                      <p className="text-xs text-muted-foreground">Loading more videos…</p>
                    </div>
                  ) : null}
                </>
              )}
            </>
          ) : view === 'playlists' ? (
            <>
              <div className="flex items-baseline justify-between pb-4">
                <h1 className="text-xl font-semibold tracking-tight">Playlists</h1>
                <p className="text-xs text-muted-foreground">
                  {filteredPlaylists.length} playlists
                </p>
              </div>

              {playlistsLoading ? (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {Array.from({ length: 8 }).map((_, i) => (
                    <div key={i} className="space-y-3">
                      <Skeleton className="aspect-video w-full rounded-xl" />
                      <div className="flex gap-3">
                        <Skeleton className="h-9 w-9 rounded-full" />
                        <div className="flex-1 space-y-2">
                          <Skeleton className="h-4 w-full" />
                          <Skeleton className="h-3 w-2/3" />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              ) : filteredPlaylists.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-24 text-center">
                  <ListVideo className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium">No playlists found</p>
                  <p className="text-xs text-muted-foreground">Try a different search.</p>
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                    {shownPlaylists.map((p) => (
                      <PlaylistCard key={p.id} playlist={p} onOpen={(playlist) => router.push('/watch?list=' + playlist.id)} />
                    ))}
                  </div>
                  {visible < filteredPlaylists.length ? (
                    <div className="flex justify-center pt-6">
                      <Button
                        variant="secondary"
                        className="rounded-full"
                        onClick={() => setVisible((n) => n + PAGE_SIZE)}
                      >
                        Load more ({filteredPlaylists.length - visible} remaining)
                      </Button>
                    </div>
                  ) : null}
                </>
              )}
            </>
          ) : view === 'watchlater' ? (
            <>
              <div className="mb-4 flex items-baseline justify-between pb-4">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight">Watch Later</h1>
                  <p className="text-xs text-muted-foreground">{filteredWatchLater.length} videos</p>
                </div>
              </div>
              {filteredWatchLater.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-24 text-center">
                  <Clock3 className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium">Nothing saved yet</p>
                  <p className="text-xs text-muted-foreground">
                    Use the bookmark icon on any video to save it here.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                  {filteredWatchLater.map((v) => (
                    <VideoCard
                      key={v.id}
                      video={v}
                      saved
                      onToggleSaved={onToggleSaved}
                      onOpen={(video) => router.push('/watch?v=' + video.id)}
                    />
                  ))}
                </div>
              )}
            </>
          ) : view === 'history' ? (
            <>
              <div className="mb-4 flex items-baseline justify-between gap-3 pb-4">
                <div>
                  <h1 className="text-xl font-semibold tracking-tight">History</h1>
                  <p className="text-xs text-muted-foreground">{filteredHistory.length} videos</p>
                </div>
                {history.length ? (
                  <Button variant="secondary" size="sm" className="rounded-full" onClick={onClearHistory}>
                    <Trash2 className="mr-2 h-4 w-4" />
                    Clear all
                  </Button>
                ) : null}
              </div>
              {filteredHistory.length === 0 ? (
                <div className="flex flex-col items-center gap-2 py-24 text-center">
                  <History className="h-8 w-8 text-muted-foreground" />
                  <p className="text-sm font-medium">No watch history yet</p>
                  <p className="text-xs text-muted-foreground">Videos you play will show up here.</p>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {filteredHistory.map((item) => (
                    <div
                      key={item.id}
                      className="flex cursor-pointer items-center gap-3 rounded-lg p-1 transition-colors hover:bg-muted"
                      onClick={() => router.push('/watch?v=' + item.id)}
                    >
                      <div className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-md bg-muted">
                        <img
                          src={'https://i.ytimg.com/vi/' + item.id + '/hqdefault.jpg'}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover"
                        />
                        <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 text-[10px] text-white">
                          {fmtDur(item.duration)}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="line-clamp-1 text-sm font-medium">{item.title}</p>
                        <p className="truncate text-xs text-muted-foreground">{item.channel}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {item.at ? new Date(item.at).toLocaleString() : ''}
                        </p>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label="Remove from history"
                        onClick={(e) => {
                          e.stopPropagation();
                          onRemoveHistory(item.id);
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </>
          ) : (
            <div className="space-y-6">
              <div>
                <h1 className="text-xl font-semibold tracking-tight">Stats</h1>
                <p className="text-xs text-muted-foreground">Stored locally in this browser</p>
              </div>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                <StatCard label="Time watching" value={fmtTime(stats.seconds)} />
                <StatCard label="Videos played" value={stats.plays || 0} />
                <StatCard label="Watch later" value={watchLater.length} />
                <StatCard
                  label="Playlist videos watched"
                  value={Object.values(progress).reduce((n, entry) => n + Object.keys(entry || {}).length, 0)}
                />
              </div>
              <div className="grid gap-6 lg:grid-cols-2">
                <div>
                  <h2 className="mb-3 text-sm font-semibold">Top channels</h2>
                  {topChannels.length ? (
                    <div className="space-y-3">
                      {topChannels.map(([name, count]) => (
                        <div key={name}>
                          <div className="mb-1 flex justify-between gap-3 text-xs">
                            <span className="truncate">{name}</span>
                            <span className="shrink-0 text-muted-foreground">{count}</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded bg-muted">
                            <div
                              className="h-full bg-sky-600 dark:bg-sky-400"
                              style={{ width: (count / (topChannels[0][1] || 1)) * 100 + '%' }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No channels yet.</p>
                  )}
                </div>
                <div>
                  <h2 className="mb-3 text-sm font-semibold">Top topics</h2>
                  {topGroups.length ? (
                    <div className="space-y-3">
                      {topGroups.map(([name, count]) => (
                        <div key={name}>
                          <div className="mb-1 flex justify-between gap-3 text-xs">
                            <span className="truncate">{name}</span>
                            <span className="shrink-0 text-muted-foreground">{count}</span>
                          </div>
                          <div className="h-1.5 overflow-hidden rounded bg-muted">
                            <div
                              className="h-full bg-sky-600 dark:bg-sky-400"
                              style={{ width: (count / (topGroups[0][1] || 1)) * 100 + '%' }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-xs text-muted-foreground">No topics yet.</p>
                  )}
                </div>
              </div>
              <div>
                <h2 className="mb-3 text-sm font-semibold">Last 7 days</h2>
                {days.length ? (
                  <div className="flex h-32 items-end gap-2">
                    {days.map(([day, seconds]) => (
                      <div key={day} className="flex flex-1 flex-col items-center gap-2">
                        <div
                          className="w-full rounded-t bg-sky-600/80 dark:bg-sky-400/80"
                          style={{ height: Math.max(4, (seconds / maxDay) * 100) + '%' }}
                          title={fmtTime(seconds)}
                        />
                        <span className="text-[10px] text-muted-foreground">{day.slice(5)}</span>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No activity yet.</p>
                )}
              </div>
              <div>
                <h2 className="mb-3 text-sm font-semibold">Playlist progress</h2>
                {playlistProgress.length ? (
                  <div className="flex flex-col gap-2">
                    {playlistProgress.map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between gap-3 rounded-lg border px-3 py-2 text-xs"
                      >
                        <span className="truncate text-muted-foreground">{p.id}</span>
                        <button
                          type="button"
                          className="shrink-0 text-sky-600 dark:text-sky-400 hover:underline"
                          onClick={() => router.push('/watch?list=' + p.id)}
                        >
                          {p.count} watched · Open
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-muted-foreground">No playlists started yet.</p>
                )}
              </div>
            </div>
          )}
        </main>
      </div>

    </div>
  );
}

'use client';

import { createContext, ReactNode, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { BOOK_COLS, POST_COLS, REC_COLS, SCORE_COLS, WHEEL_COLS, overall, verdict, type ClubData, type Score } from '@/lib/types';

type Toast = { id: number; text: string; emoji?: string };

type Club = ClubData & {
  meId: string;
  setMeId: (id: string) => void;
  me: ClubData['members'][number] | undefined;
  toast: (text: string, emoji?: string) => void;
  confetti: (x?: number, y?: number) => void;
  hostPassword: () => string | null;
  forgetHostPassword: () => void;
  refresh: (what: 'books' | 'scores' | 'posts' | 'recs' | 'wheel') => Promise<void>;
};

const ClubContext = createContext<Club | null>(null);
export const useClub = () => {
  const c = useContext(ClubContext);
  if (!c) throw new Error('useClub must be used inside <ClubProvider>');
  return c;
};

const ME_KEY = 'lt-me';
const HOST_KEY = 'lt-host';
let toastSeq = 0;

const store = {
  get(k: string, session = false) {
    try {
      return (session ? sessionStorage : localStorage).getItem(k);
    } catch {
      return null;
    }
  },
  set(k: string, v: string | null, session = false) {
    try {
      const s = session ? sessionStorage : localStorage;
      if (v === null) s.removeItem(k);
      else s.setItem(k, v);
    } catch {
      /* private mode */
    }
  },
};

const CONFETTI_COLORS = ['#123b72', '#2f65a5', '#5f8fce', '#ffb84d', '#ff6b9a', '#8bd3ff', '#ffe066'];

export default function ClubProvider({ initial, children }: { initial: ClubData; children: ReactNode }) {
  const [books, setBooks] = useState(initial.books);
  const [members] = useState(initial.members);
  const [scores, setScores] = useState(initial.scores);
  const [posts, setPosts] = useState(initial.posts);
  const [recs, setRecs] = useState(initial.recs);
  const [wheel, setWheel] = useState(initial.wheel);
  const [meId, setMeIdState] = useState('');
  const [toasts, setToasts] = useState<Toast[]>([]);
  const currentId = useRef(initial.books.find((b) => b.status === 'current')?.id || '');
  const meRef = useRef('');

  // Remember who's reading on this device.
  useEffect(() => {
    const saved = store.get(ME_KEY);
    if (saved && initial.members.some((m) => m.id === saved)) {
      setMeIdState(saved);
      meRef.current = saved;
    }
  }, [initial.members]);

  const setMeId = useCallback((id: string) => {
    setMeIdState(id);
    meRef.current = id;
    store.set(ME_KEY, id || null);
  }, []);

  const toast = useCallback((text: string, emoji?: string) => {
    const id = ++toastSeq;
    setToasts((t) => [...t.slice(-2), { id, text, emoji }]);
    window.setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), 4200);
  }, []);

  const confetti = useCallback((x?: number, y?: number) => {
    if (typeof window === 'undefined' || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const layer = document.createElement('div');
    layer.className = 'confettiLayer';
    const ox = x ?? window.innerWidth / 2;
    const oy = y ?? window.innerHeight / 2;
    for (let i = 0; i < 70; i++) {
      const p = document.createElement('i');
      const angle = Math.random() * Math.PI * 2;
      const dist = 120 + Math.random() * 260;
      p.style.left = `${ox}px`;
      p.style.top = `${oy}px`;
      p.style.background = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      p.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
      p.style.setProperty('--dy', `${Math.sin(angle) * dist - 140}px`);
      p.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
      p.style.animationDelay = `${Math.random() * 80}ms`;
      layer.appendChild(p);
    }
    document.body.appendChild(layer);
    window.setTimeout(() => layer.remove(), 1700);
  }, []);

  const hostPassword = useCallback(() => {
    const saved = store.get(HOST_KEY, true);
    if (saved) return saved;
    const entered = window.prompt('Host password (the admin password):');
    if (!entered) return null;
    store.set(HOST_KEY, entered, true);
    return entered;
  }, []);
  const forgetHostPassword = useCallback(() => store.set(HOST_KEY, null, true), []);

  // ---- targeted refreshes: only reload the table that changed
  const refresh = useCallback(async (what: 'books' | 'scores' | 'posts' | 'recs' | 'wheel') => {
    if (!supabase) return;
    if (what === 'books') {
      const { data } = await supabase.from('literal_trash_books').select(BOOK_COLS).order('meeting_date', { ascending: false, nullsFirst: true });
      if (data) {
        setBooks(data as ClubData['books']);
        const cur = (data as ClubData['books']).find((b) => b.status === 'current')?.id || '';
        if (cur !== currentId.current) {
          currentId.current = cur;
          void refreshPosts();
        }
      }
    } else if (what === 'scores') {
      const { data } = await supabase.from('literal_trash_scores').select(SCORE_COLS).order('created_at', { ascending: true });
      if (data) setScores(data as Score[]);
    } else if (what === 'posts') {
      await refreshPosts();
    } else if (what === 'recs') {
      const { data } = await supabase.from('literal_trash_recommendations').select(REC_COLS).eq('active', true).order('created_at', { ascending: true });
      if (data) setRecs(data as ClubData['recs']);
    } else if (what === 'wheel') {
      const { data } = await supabase.from('literal_trash_wheel_state').select(WHEEL_COLS).eq('id', true).maybeSingle();
      if (data) setWheel(data as ClubData['wheel']);
    }
    async function refreshPosts() {
      if (!supabase) return;
      if (!currentId.current) return setPosts([]);
      const { data } = await supabase.from('literal_trash_board_posts').select(POST_COLS).eq('book_id', currentId.current).order('created_at', { ascending: false }).limit(100);
      if (data) setPosts(data as ClubData['posts']);
    }
  }, []);

  // ---- ONE live connection for the whole page
  useEffect(() => {
    if (!supabase) return;
    const client = supabase;
    const timers: Record<string, number> = {};
    const debounced = (what: Parameters<typeof refresh>[0]) => {
      window.clearTimeout(timers[what]);
      timers[what] = window.setTimeout(() => void refresh(what), 250);
    };
    const nameOf = (row: { member_id?: string | null; display_name?: string }) =>
      initial.members.find((m) => m.id === row.member_id)?.name || row.display_name || 'Someone';
    const ch = client
      .channel('literal-trash-club')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'literal_trash_books' }, () => debounced('books'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'literal_trash_scores' }, (payload) => {
        debounced('scores');
        debounced('books'); // averages are recalculated by a trigger
        const row = payload.new as Partial<Score> | undefined;
        if (row && row.member_id && row.member_id !== meRef.current && payload.eventType !== 'DELETE') {
          const o = overall(row.hook_score || 0, row.story_score || 0);
          toast(`${nameOf(row)} just rated it ${o.toFixed(1)}`, verdict(o).emoji);
        }
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'literal_trash_board_posts' }, (payload) => {
        debounced('posts');
        const row = payload.new as { display_name?: string; post_type?: string } | undefined;
        if (payload.eventType === 'INSERT' && row) toast(`${row.display_name || 'Someone'} posted ${row.post_type === 'hot_take' ? 'a hot take' : 'on the board'}`, '💬');
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'literal_trash_recommendations' }, (payload) => {
        debounced('recs');
        const row = payload.new as { display_name?: string; title?: string } | undefined;
        if (payload.eventType === 'INSERT' && row?.title) toast(`${row.display_name || 'Someone'} added “${row.title}” to the wheel`, '🎡');
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'literal_trash_wheel_state' }, () => debounced('wheel'))
      .subscribe();

    // Catch up when the tab comes back after sleeping.
    const onVisible = () => {
      if (document.visibilityState === 'visible') (['books', 'scores', 'posts', 'recs', 'wheel'] as const).forEach((w) => debounced(w));
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      document.removeEventListener('visibilitychange', onVisible);
      Object.values(timers).forEach((t) => window.clearTimeout(t));
      void client.removeChannel(ch);
    };
  }, [initial.members, refresh, toast]);

  const value = useMemo<Club>(
    () => ({
      books,
      members,
      scores,
      posts,
      recs,
      wheel,
      meId,
      setMeId,
      me: members.find((m) => m.id === meId),
      toast,
      confetti,
      hostPassword,
      forgetHostPassword,
      refresh,
    }),
    [books, members, scores, posts, recs, wheel, meId, setMeId, toast, confetti, hostPassword, forgetHostPassword, refresh]
  );

  return (
    <ClubContext.Provider value={value}>
      {children}
      <div className="toastStack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div className="ltToast" key={t.id}>
            {t.emoji && <span className="ltToastEmoji">{t.emoji}</span>}
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </ClubContext.Provider>
  );
}

/** "Reading as …" picker used in the nav and anywhere a name is needed. */
export function WhoAmI({ compact = false, label = 'Who are you?' }: { compact?: boolean; label?: string }) {
  const { members, meId, setMeId } = useClub();
  return (
    <label className={compact ? 'whoAmI whoAmICompact' : 'whoAmI'}>
      <span>{compact ? (meId ? 'Reading as' : 'Pick your name') : label}</span>
      <select className="field" value={meId} onChange={(e) => setMeId(e.target.value)} aria-label="Your name">
        <option value="">{compact ? 'Choose…' : 'Select your name'}</option>
        {members.map((m) => (
          <option key={m.id} value={m.id}>
            {m.name}
          </option>
        ))}
      </select>
    </label>
  );
}

'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { ArrowLeft, ArrowRight, Check, ChevronLeft, Crown, Trophy, Users } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { thumb } from '@/lib/types';

type Member = { id: string; name: string };
type Book = { id: string; title: string; author: string; cover_url: string | null; meeting_date: string | null; status: string };
type Vote = { id: string; year: number; category: string; member_id: string; book_id: string };
type Category = { key: string; title: string; question: string };

const YEAR = 2026;
const CATEGORIES: Category[] = [
  { key: 'book_of_year', title: 'Book of the Year', question: 'Which book deserves the crown?' },
  { key: 'literal_trash', title: 'Literal Trash', question: 'Which book belongs directly in the trash?' },
  { key: 'best_story', title: 'Best Story', question: 'Which story stayed with you the most?' },
  { key: 'page_turner', title: "Couldn't Put It Down", question: 'Which book had you turning pages fastest?' },
  { key: 'plot_twist', title: 'Biggest Plot Twist', question: 'Which book shocked you the most?' },
  { key: 'overrated', title: 'Most Overrated', question: 'Which book got more love than it deserved?' },
  { key: 'underrated', title: 'Most Underrated', question: 'Which book deserved way more love?' },
  { key: 'recommend', title: 'Most Likely to Recommend', question: 'Which one would you actually give to a friend?' },
];

const ME_KEY = 'lt-me';

function burst(x: number, y: number) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'confettiLayer';
  const colors = ['#f0d67f', '#c79d42', '#fff4d5', '#8bb3e8', '#e0c36e'];
  for (let i = 0; i < 40; i++) {
    const p = document.createElement('i');
    const a = Math.random() * Math.PI * 2;
    const d = 80 + Math.random() * 180;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.background = colors[i % colors.length];
    p.style.setProperty('--dx', `${Math.cos(a) * d}px`);
    p.style.setProperty('--dy', `${Math.sin(a) * d - 120}px`);
    p.style.setProperty('--r', `${Math.random() * 720 - 360}deg`);
    layer.appendChild(p);
  }
  document.body.appendChild(layer);
  window.setTimeout(() => layer.remove(), 1600);
}

export default function Awards() {
  const [members, setMembers] = useState<Member[]>([]);
  const [books, setBooks] = useState<Book[]>([]);
  const [votes, setVotes] = useState<Vote[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [memberId, setMemberId] = useState('');
  const [step, setStep] = useState(0);
  const [saving, setSaving] = useState('');
  const [note, setNote] = useState('');

  const category = CATEGORIES[step];

  const loadVotes = useCallback(async () => {
    if (!supabase) return;
    const { data } = await supabase.from('literal_trash_award_votes').select('id,year,category,member_id,book_id').eq('year', YEAR);
    setVotes((data || []) as Vote[]);
  }, []);

  useEffect(() => {
    try {
      const saved = localStorage.getItem(ME_KEY);
      if (saved) setMemberId(saved);
    } catch {}
    if (!supabase) return;
    const client = supabase;
    void (async () => {
      const [m, b] = await Promise.all([
        client.from('literal_trash_members').select('id,name').eq('active', true).order('name'),
        client
          .from('literal_trash_books')
          .select('id,title,author,cover_url,meeting_date,status')
          .gte('meeting_date', `${YEAR}-01-01`)
          .lte('meeting_date', `${YEAR}-12-31`)
          .in('status', ['past', 'current'])
          .order('meeting_date'),
      ]);
      setMembers((m.data || []) as Member[]);
      setBooks((b.data || []) as Book[]);
      await loadVotes();
      setLoaded(true);
    })();
    const ch = client
      .channel('trashies-live')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'literal_trash_award_votes' }, () => void loadVotes())
      .subscribe();
    return () => void client.removeChannel(ch);
  }, [loadVotes]);

  // Drop a remembered name that isn't a current member.
  useEffect(() => {
    if (loaded && memberId && !members.some((m) => m.id === memberId)) setMemberId('');
  }, [loaded, members, memberId]);

  function chooseMember(id: string) {
    setMemberId(id);
    setNote('');
    try {
      if (id) localStorage.setItem(ME_KEY, id);
    } catch {}
  }

  const me = members.find((m) => m.id === memberId);
  const myVote = (key: string) => votes.find((v) => v.category === key && v.member_id === memberId);
  const votedCount = CATEGORIES.filter((c) => myVote(c.key)).length;

  const resultsFor = useCallback(
    (key: string) => {
      const catVotes = votes.filter((v) => v.category === key);
      return {
        total: catVotes.length,
        rows: books
          .map((book) => {
            const bv = catVotes.filter((v) => v.book_id === book.id);
            return { book, count: bv.length, voters: bv.map((v) => members.find((m) => m.id === v.member_id)?.name).filter(Boolean) as string[] };
          })
          .sort((a, b) => b.count - a.count),
      };
    },
    [votes, books, members]
  );

  const results = useMemo(() => resultsFor(category.key), [resultsFor, category.key]);
  const mine = myVote(category.key);

  async function vote(bookId: string, e: React.MouseEvent) {
    if (!supabase) return;
    if (!memberId) {
      setNote('Pick your name at the top to vote — you can still look around without one.');
      document.getElementById('trashies-who')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }
    if (mine?.book_id === bookId) return;
    setSaving(bookId);
    setNote('');
    // Optimistic: show the vote instantly, then save.
    const previous = votes;
    setVotes((all) => [
      ...all.filter((v) => !(v.category === category.key && v.member_id === memberId)),
      { id: mine?.id || `tmp-${bookId}`, year: YEAR, category: category.key, member_id: memberId, book_id: bookId },
    ]);
    const { error } = await supabase
      .from('literal_trash_award_votes')
      .upsert({ year: YEAR, category: category.key, member_id: memberId, book_id: bookId, updated_at: new Date().toISOString() }, { onConflict: 'year,category,member_id' });
    setSaving('');
    if (error) {
      setVotes(previous);
      setNote(error.message);
      return;
    }
    burst(e.clientX, e.clientY);
    void loadVotes();
  }

  async function resetAwards() {
    if (!supabase) return;
    if (!window.confirm(`Reset all ${YEAR} Trashies votes and start over? (host only)`)) return;
    const password = window.prompt('Host password (the admin password):');
    if (!password) return;
    const { error } = await supabase.rpc('literal_trash_admin_reset_awards', { admin_password: password, p_year: YEAR });
    if (error) {
      window.alert(/password/i.test(error.message) ? 'That host password isn’t right.' : error.message);
      return;
    }
    setVotes([]);
    setStep(0);
  }

  const go = (i: number) => {
    setStep((i + CATEGORIES.length) % CATEGORIES.length);
    setNote('');
    document.getElementById('award-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <main className="liveAwards trashies">
      <div className="trTop">
        <Link href="/">
          <ArrowLeft /> Home
        </Link>
        <button className="trReset" onClick={() => void resetAwards()}>
          Reset (host)
        </button>
      </div>

      <header className="trHero">
        <div className="welcomeCrown">
          <Crown />
        </div>
        <span className="awardsMini">LITERAL TRASH BOOK CLUB</span>
        <h1>
          The {YEAR} <em>Trashies</em>
        </h1>
        <p>Vote on any award, in any order. Results update live for everyone.</p>
        <div className="resultsLive">
          <span /> LIVE <Users /> {new Set(votes.map((v) => v.member_id)).size} of {members.length || '…'} members voting
        </div>
      </header>

      <section className="trWho" id="trashies-who">
        <label>
          <span>{me ? 'Voting as' : 'Who are you? (needed to vote)'}</span>
          <select value={memberId} onChange={(e) => chooseMember(e.target.value)}>
            <option value="">Just looking</option>
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>
        </label>
        {me && (
          <div className="trBallot">
            <b>
              {votedCount}/{CATEGORIES.length}
            </b>
            <span>{votedCount === CATEGORIES.length ? 'Ballot complete!' : 'awards voted'}</span>
            <div className="gameProgress">
              <i style={{ width: `${(votedCount / CATEGORIES.length) * 100}%` }} />
            </div>
          </div>
        )}
      </section>

      <nav className="trTabs" aria-label="Awards">
        {CATEGORIES.map((c, i) => (
          <button key={c.key} className={`${i === step ? 'trTabOn' : ''} ${me && myVote(c.key) ? 'trTabDone' : ''}`} onClick={() => go(i)}>
            <span>{me && myVote(c.key) ? <Check /> : String(i + 1).padStart(2, '0')}</span>
            {c.title}
          </button>
        ))}
      </nav>

      <section className="trStage" id="award-stage">
        <div className="trStageHead">
          <button className="trArrow" onClick={() => go(step - 1)} aria-label="Previous award">
            <ChevronLeft />
          </button>
          <div>
            <span className="questionLabel">AWARD {String(step + 1).padStart(2, '0')} OF {CATEGORIES.length}</span>
            <h2>{category.title}</h2>
            <p>{category.question}</p>
          </div>
          <button className="trArrow" onClick={() => go(step + 1)} aria-label="Next award">
            <ArrowRight />
          </button>
        </div>

        <div className="trColumns">
          <div>
            <h3 className="trColTitle">{me ? (mine ? 'Your vote — tap another to change it' : 'Tap a book to vote') : 'The nominees'}</h3>
            <div className="trChoices">
              {books.map((book) => {
                const picked = mine?.book_id === book.id;
                return (
                  <button key={book.id} className={`trChoice ${picked ? 'trPicked' : ''}`} disabled={saving !== ''} onClick={(e) => void vote(book.id, e)}>
                    {book.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb(book.cover_url)!} alt="" loading="lazy" />
                    ) : (
                      <div className="mobileCoverFallback">LT</div>
                    )}
                    <div>
                      <strong>{book.title}</strong>
                      <small>{book.author}</small>
                    </div>
                    <span className="trCheck">{picked ? <Check /> : null}</span>
                  </button>
                );
              })}
              {loaded && books.length === 0 && <p className="trEmpty">No {YEAR} books yet.</p>}
            </div>
            {note && <p className="trNote">{note}</p>}
          </div>

          <div>
            <h3 className="trColTitle">
              Live results <small>{results.total} vote{results.total === 1 ? '' : 's'}</small>
            </h3>
            {results.total === 0 ? (
              <div className="trEmpty">No votes yet — be the first.</div>
            ) : (
              <div className="resultRows">
                {results.rows
                  .filter((r) => r.count > 0)
                  .map((r, i) => {
                    const pct = Math.round((r.count / results.total) * 100);
                    return (
                      <div className={`resultRow ${i === 0 ? 'leader' : ''}`} key={r.book.id}>
                        <div className="resultRank">{i === 0 ? <Trophy /> : i + 1}</div>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        {r.book.cover_url ? <img src={thumb(r.book.cover_url)!} alt="" /> : <div className="mobileCoverFallback">LT</div>}
                        <div className="resultInfo">
                          <div className="resultTitleLine">
                            <strong>{r.book.title}</strong>
                            <b>{pct}%</b>
                          </div>
                          <div className="resultBar">
                            <i style={{ width: `${pct}%` }} />
                          </div>
                          <small>
                            {r.count} vote{r.count === 1 ? '' : 's'}
                          </small>
                          <div className="resultVoters">
                            {r.voters.map((n) => (
                              <span key={n}>{n}</span>
                            ))}
                          </div>
                        </div>
                      </div>
                    );
                  })}
              </div>
            )}
          </div>
        </div>

        <div className="trNav">
          <button onClick={() => go(step - 1)}>
            <ChevronLeft /> {CATEGORIES[(step - 1 + CATEGORIES.length) % CATEGORIES.length].title}
          </button>
          <button className="trNavNext" onClick={() => go(step + 1)}>
            {CATEGORIES[(step + 1) % CATEGORIES.length].title} <ArrowRight />
          </button>
        </div>
      </section>

      <section className="trBoard">
        <div className="trBoardHead">
          <span className="awardsMini">AT A GLANCE</span>
          <h2>Who&apos;s winning</h2>
        </div>
        <div className="trBoardGrid">
          {CATEGORIES.map((c, i) => {
            const r = resultsFor(c.key);
            const lead = r.rows[0];
            const tie = r.rows[1] && lead && r.rows[1].count === lead.count && lead.count > 0;
            return (
              <button key={c.key} className={`trBoardCard ${i === step ? 'trBoardOn' : ''}`} onClick={() => go(i)}>
                {lead && lead.count > 0 && lead.book.cover_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={thumb(lead.book.cover_url)!} alt="" loading="lazy" />
                ) : (
                  <div className="trBoardBlank">
                    <Trophy />
                  </div>
                )}
                <div>
                  <small>{c.title}</small>
                  <strong>{lead && lead.count > 0 ? (tie ? 'Tied!' : lead.book.title) : 'No votes yet'}</strong>
                  <span>
                    {r.total} vote{r.total === 1 ? '' : 's'}
                    {me && myVote(c.key) ? ' · you voted' : ''}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </main>
  );
}

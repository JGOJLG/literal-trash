'use client';

import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, CalendarDays, Crown, LockKeyhole, Sparkles } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { saveScore } from '@/lib/scores';
import { monthYear, overall, thumb, verdict, type Book } from '@/lib/types';
import { useClub, WhoAmI } from './ClubProvider';
import RecommendationWheel from './RecommendationWheel';
import MyRatings from './MyRatings';
import BookTwin from './BookTwin';
import DiscussionBoard from './DiscussionBoard';
import PastBookModal from './PastBookModal';
import ScoreSlider from './ScoreSlider';

const PLACEHOLDER: Book = {
  id: 'current-demo',
  title: 'This Month’s Read',
  author: 'Pick the next obsession',
  description: 'The current read will appear here.',
  cover_url: null,
  meeting_date: null,
  status: 'current',
  hook_avg: 0,
  story_avg: 0,
  rating_count: 0,
};

export default function Home() {
  const { books, members, scores, meId, me, toast, confetti, refresh } = useClub();
  const [sort, setSort] = useState<'date' | 'high' | 'low'>('date');
  const [selected, setSelected] = useState<Book | null>(null);
  const [hook, setHook] = useState(4);
  const [story, setStory] = useState(4);
  const [saving, setSaving] = useState(false);
  const [crewOpen, setCrewOpen] = useState(false);

  const current = books.find((b) => b.status === 'current') ?? books[0] ?? PLACEHOLDER;
  const upcoming = books.find((b) => b.status === 'upcoming');
  const liveScores = useMemo(() => scores.filter((s) => s.book_id === current.id), [scores, current.id]);
  const myScore = liveScores.find((s) => s.member_id === meId);

  // When you pick your name, load your existing score for this book.
  useEffect(() => {
    if (myScore) {
      setHook(Number(myScore.hook_score));
      setStory(Number(myScore.story_score));
    }
  }, [myScore?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const past = useMemo(() => {
    const list = books.filter((b) => b.status === 'past');
    return list.sort((a, b) =>
      sort === 'high'
        ? overall(b.hook_avg, b.story_avg) - overall(a.hook_avg, a.story_avg)
        : sort === 'low'
          ? overall(a.hook_avg, a.story_avg) - overall(b.hook_avg, b.story_avg)
          : String(b.meeting_date ?? '').localeCompare(String(a.meeting_date ?? ''))
    );
  }, [books, sort]);

  const calendarYears = useMemo(() => {
    const dated = books.filter((b) => b.meeting_date);
    const years = dated.map((b) => Number(String(b.meeting_date).slice(0, 4))).filter(Boolean);
    if (!years.length) return [];
    const first = Math.min(2022, ...years);
    const last = Math.max(...years);
    return Array.from({ length: last - first + 1 }, (_, i) => {
      const year = first + i;
      return {
        year,
        months: Array.from({ length: 12 }, (_, month) => ({
          month,
          books: dated.filter((b) => Number(String(b.meeting_date).slice(0, 4)) === year && Number(String(b.meeting_date).slice(5, 7)) === month + 1),
        })),
      };
    });
  }, [books]);

  async function submitScore(e: React.MouseEvent) {
    if (!supabase || current.id === PLACEHOLDER.id) return;
    if (!me) {
      toast('Pick your name first', '👋');
      document.getElementById('rate-who')?.querySelector('select')?.focus();
      return;
    }
    setSaving(true);
    const { error, updated } = await saveScore(supabase, current.id, me, hook, story);
    setSaving(false);
    if (error) {
      toast(error.message, '⚠️');
      return;
    }
    const o = overall(hook, story);
    confetti(e.clientX, e.clientY);
    toast(updated ? `Updated! You gave it ${o.toFixed(1)}` : `Scored! You gave it ${o.toFixed(1)}`, verdict(o).emoji);
    void refresh('scores');
    void refresh('books');
  }

  const clubOverall = overall(current.hook_avg, current.story_avg);
  const mine = overall(hook, story);

  return (
    <div className="shell">
      <nav className="nav">
        <div className="navin">
          <a className="brand" href="#current">
            Literal Trash <span>Book Club</span>
          </a>
          <div className="links">
            <a className="pill hideSm" href="#score">Rate It</a>
            <a className="pill hideSm" href="#next-pick">Next Pick</a>
            <a className="pill hideSm" href="#board">The Board</a>
            <a className="pill hideSm" href="#archive">Trashy Past</a>
            <a className="pill awardsPill" href="/awards">
              <Crown size={15} /> Trashies
            </a>
            <WhoAmI compact />
          </div>
        </div>
      </nav>
      <main>
        <section className="hero" id="current">
          <div className="glass heroCopy">
            <div className="eyebrow">A very serious website for unserious reading opinions</div>
            <h1>
              Literal <em>Trash.</em>
            </h1>
            <p>
              One book a month. Two scores that matter. Hook Score tells us how impossible it was to put down. Story Score tells us whether the plot actually
              deserved the obsession.
            </p>
            <div className="formRow" style={{ marginTop: 22 }}>
              <a href="#score" className="btn">
                Drop your scores <ArrowUpRight size={16} />
              </a>
              <a href="#archive" className="ghost">
                Trashy Past
              </a>
            </div>
          </div>
          <div className="glass heroBook">
            {current.cover_url ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img className="cover float" src={current.cover_url} alt={`${current.title} book cover`} width={420} height={630} loading="eager" fetchPriority="high" decoding="async" />
            ) : (
              <div className="cover float coverFallback">BOOK COVER</div>
            )}
            <div className="bookMeta">
              <div className="eyebrow">This month’s read</div>
              <h2>{current.title}</h2>
              <p className="muted">{current.author}</p>
              {current.description && <p>{current.description}</p>}
              {current.meeting_date && (
                <p>
                  <CalendarDays size={15} /> {new Date(current.meeting_date + 'T12:00:00').toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}
                </p>
              )}
              <div className="scores">
                <div className="scoreCard">
                  <span>Hook</span>
                  <strong>{Number(current.hook_avg || 0).toFixed(2)}</strong>
                </div>
                <div className="scoreCard">
                  <span>Story</span>
                  <strong>{Number(current.story_avg || 0).toFixed(2)}</strong>
                </div>
                <div className="scoreCard scoreCardHot">
                  <span>Overall</span>
                  <strong>{clubOverall.toFixed(2)}</strong>
                </div>
              </div>
              <p className="muted">
                {current.rating_count ? `${verdict(clubOverall).emoji} ${verdict(clubOverall).label} · ` : ''}
                {current.rating_count || 0} rating{current.rating_count === 1 ? '' : 's'} and counting
              </p>
            </div>
          </div>
        </section>

        {upcoming && (
          <section className="section">
            <div className="glass upcomingBook">
              <div>
                <div className="eyebrow">Up next</div>
                <h3>{upcoming.title}</h3>
                <p className="muted">{upcoming.author}</p>
              </div>
              <p>When this becomes the current read, The Board starts fresh automatically. The current book’s board stays archived with that book forever.</p>
            </div>
          </section>
        )}

        <section className="section" id="score">
          <div className="sectionHead">
            <div>
              <div className="eyebrow">Live club scoring</div>
              <h3>Rate the chaos.</h3>
            </div>
            <span className="pill">
              <Sparkles size={15} /> Live updating
            </span>
          </div>
          <div className="glass rateBox">
            <div id="rate-who" className="rateWho">
              <WhoAmI label="Who’s rating?" />
              {me && myScore && <p className="muted rateNote">You already rated this — slide to change your score.</p>}
            </div>
            <ScoreSlider label="Hook Score" hint="How badly did this book have you cancelling plans?" value={hook} onChange={setHook} />
            <ScoreSlider label="Story Score" hint="Was the story actually good, or were we just entertained?" value={story} onChange={setStory} />
            <div className="rateFooter">
              <div className="rateVerdict" aria-live="polite">
                <span className="rateVerdictEmoji" key={verdict(mine).emoji}>
                  {verdict(mine).emoji}
                </span>
                <div>
                  <strong>{mine.toFixed(2)}</strong>
                  <span>{verdict(mine).label}</span>
                </div>
                {current.rating_count > 0 && (
                  <small className="vsClub">
                    {mine > clubOverall + 0.05 ? `▲ ${(mine - clubOverall).toFixed(2)} above the club` : mine < clubOverall - 0.05 ? `▼ ${(clubOverall - mine).toFixed(2)} below the club` : 'Right with the club'}
                  </small>
                )}
              </div>
              <button className="btn rateSubmit" disabled={saving} onClick={(e) => void submitScore(e)}>
                {saving ? 'Saving…' : myScore ? 'Update my score' : 'Submit my score'}
              </button>
            </div>
          </div>
        </section>

        <section className="section liveResultsSection" id="live-results">
          <div className="liveResultsIntro">
            <div>
              <div className="eyebrow">The receipts are in</div>
              <h3>
                How everyone rated <em>{current.title}</em>
              </h3>
              <p className="muted">Every score, all in one place. New votes and updates appear here live.</p>
            </div>
            <div className="liveResultsCount">
              <strong>{liveScores.length}</strong>
              <span>
                club vote{liveScores.length === 1 ? '' : 's'}
                {members.length ? ` of ${members.length}` : ''}
              </span>
            </div>
          </div>
          <div className="liveScoreGrid">
            {liveScores.length ? (
              liveScores.map((s, i) => {
                const o = overall(s.hook_score, s.story_score);
                return (
                  <article className={`glass voterCard ${s.member_id === meId ? 'voterMe' : ''}`} key={s.id}>
                    <div className="voterTop">
                      <div className="voterAvatar">{s.display_name.trim().charAt(0).toUpperCase()}</div>
                      <div>
                        <div className="voterName">{s.display_name}</div>
                        <div className="voterNumber">Reader #{i + 1}</div>
                      </div>
                      <div className="overallBadge">
                        <span>{verdict(o).emoji}</span>
                        <strong>{o.toFixed(2)}</strong>
                      </div>
                    </div>
                    <div className="voterScores">
                      <div>
                        <span>Hook</span>
                        <strong>{Number(s.hook_score).toFixed(2)}</strong>
                        <div className="scoreTrack">
                          <i style={{ width: `${Math.min(100, (Number(s.hook_score) / 5) * 100)}%` }} />
                        </div>
                      </div>
                      <div>
                        <span>Story</span>
                        <strong>{Number(s.story_score).toFixed(2)}</strong>
                        <div className="scoreTrack">
                          <i style={{ width: `${Math.min(100, (Number(s.story_score) / 5) * 100)}%` }} />
                        </div>
                      </div>
                    </div>
                  </article>
                );
              })
            ) : (
              <div className="glass liveScoreEmpty">No votes yet. Be the first to rate this month’s book.</div>
            )}
          </div>
        </section>

        <RecommendationWheel />
        <DiscussionBoard />

        <section className="section" id="archive">
          <div className="sectionHead">
            <div>
              <div className="eyebrow">Trashy Past</div>
              <h3>Past Reads</h3>
              <p className="muted">Tap any book to see everyone’s scores, update your own, and revisit its archived board.</p>
            </div>
            <div className="sorts">
              {(
                [
                  ['date', 'Newest'],
                  ['high', 'Highest rated'],
                  ['low', 'Lowest rated'],
                ] as const
              ).map(([key, label]) => (
                <button key={key} className={`pill ${sort === key ? 'activeSort' : ''}`} onClick={() => setSort(key)}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          <div className="grid">
            {past.map((book) => {
              const o = overall(book.hook_avg, book.story_avg);
              return (
                <button className="glass pastCard pastCardButton" key={book.id} onClick={() => setSelected(book)}>
                  <div className="pastTop">
                    {book.cover_url ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={thumb(book.cover_url)!} alt={`${book.title} book cover`} className="miniCover" width={84} height={126} loading="lazy" decoding="async" />
                    ) : (
                      <div className="miniCover coverFallback">PAST READ</div>
                    )}
                    <div>
                      <div className="eyebrow">{monthYear(book.meeting_date) || 'Past read'}</div>
                      <h4>{book.title}</h4>
                      <p className="muted">{book.author}</p>
                    </div>
                  </div>
                  <div className="chips">
                    <span className="chip">Hook {Number(book.hook_avg).toFixed(2)}</span>
                    <span className="chip">Story {Number(book.story_avg).toFixed(2)}</span>
                    <span className="chip chipHot">
                      {verdict(o).emoji} {o.toFixed(2)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        <section className="section timelineSection" id="timeline">
          <div className="sectionHead">
            <div>
              <div className="eyebrow">Since 2022</div>
              <h3>Years of Literal Trash</h3>
              <p className="muted">Every month, every book, all in one view.</p>
            </div>
          </div>
          <div className="timelineYears">
            {calendarYears.map((y) => {
              const count = y.months.reduce((n, m) => n + m.books.length, 0);
              return (
                <div className="glass timelineYear" key={y.year}>
                  <div className="timelineYearHead">
                    <strong>{y.year}</strong>
                    <span>
                      {count} book{count === 1 ? '' : 's'}
                    </span>
                  </div>
                  <div className="timelineMonths">
                    {y.months.map((m) => (
                      <div className="timelineMonth" key={`${y.year}-${m.month}`}>
                        <div className="timelineMonthName">{new Date(2000, m.month, 1).toLocaleDateString(undefined, { month: 'short' })}</div>
                        <div className="timelineCovers">
                          {m.books.length ? (
                            m.books.map((book) => (
                              <button key={book.id} className="timelineCoverButton" title={`${book.title} by ${book.author}`} onClick={() => setSelected(book)}>
                                {book.cover_url ? (
                                  // eslint-disable-next-line @next/next/no-img-element
                                  <img src={thumb(book.cover_url)!} alt={`${book.title} cover`} className="timelineCover" loading="lazy" decoding="async" />
                                ) : (
                                  <div className="timelineCover timelineCoverFallback">{book.title}</div>
                                )}
                              </button>
                            ))
                          ) : (
                            <div className="timelineEmpty">·</div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <MyRatings />
        <BookTwin />

        <section className="section" id="members">
          <div className="glass crewCard">
            <div className="sectionHead">
              <div>
                <div className="eyebrow">The group chat, but organized</div>
                <h3>The Crew</h3>
                <p className="muted">
                  {members.length} readers. Phone numbers and emails are private — hosts can see them in the <a href="/admin/members">member admin</a>.
                </p>
              </div>
              <button className="ghost" onClick={() => setCrewOpen((v) => !v)}>
                {crewOpen ? 'Hide' : 'Show everyone'}
              </button>
            </div>
            {crewOpen && (
              <div className="crewList">
                {members.map((m) => {
                  const count = scores.filter((s) => s.member_id === m.id).length;
                  return (
                    <div className={`crewChip ${m.id === meId ? 'crewMe' : ''}`} key={m.id}>
                      <span className="voterAvatar">{m.name.charAt(0)}</span>
                      <div>
                        <strong>{m.name}</strong>
                        <small>
                          {count} book{count === 1 ? '' : 's'} rated
                        </small>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      </main>
      <div className="footer">
        Literal Trash Book Club. Read it. Rate it. Argue about it.{' '}
        <a href="/admin/ratings" className="footerAdmin">
          <LockKeyhole size={13} /> Host login
        </a>
      </div>
      {selected && <PastBookModal book={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}

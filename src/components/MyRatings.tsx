'use client';

import { useMemo, useState } from 'react';
import { LibraryBig, Save, Star } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { saveScore } from '@/lib/scores';
import { monthYear, overall, thumb, verdict } from '@/lib/types';
import { useClub, WhoAmI } from './ClubProvider';
import ScoreSlider from './ScoreSlider';

type Sort = 'high' | 'low' | 'recent';

export default function MyRatings() {
  const { books, scores, meId, me, toast, confetti, refresh } = useClub();
  const [sort, setSort] = useState<Sort>('high');
  const [addBook, setAddBook] = useState('');
  const [hook, setHook] = useState(4);
  const [story, setStory] = useState(4);
  const [saving, setSaving] = useState(false);

  const rateable = useMemo(() => books.filter((b) => b.status !== 'upcoming'), [books]);

  const mine = useMemo(() => {
    const map = new Map(rateable.map((b) => [b.id, b]));
    return scores
      .filter((s) => s.member_id === meId && map.has(s.book_id))
      .map((s) => ({ score: s, book: map.get(s.book_id)! }))
      .sort((a, b) => {
        const ao = overall(a.score.hook_score, a.score.story_score);
        const bo = overall(b.score.hook_score, b.score.story_score);
        if (sort === 'high') return bo - ao;
        if (sort === 'low') return ao - bo;
        return String(b.book.meeting_date || '').localeCompare(String(a.book.meeting_date || ''));
      });
  }, [scores, rateable, meId, sort]);

  const ratedIds = new Set(mine.map((x) => x.book.id));
  const missing = rateable.filter((b) => !ratedIds.has(b.id));
  const avg = mine.length ? mine.reduce((n, x) => n + overall(x.score.hook_score, x.score.story_score), 0) / mine.length : 0;

  async function saveMissing(e: React.MouseEvent) {
    if (!supabase || !me || !addBook) {
      toast('Choose a book first', '📚');
      return;
    }
    setSaving(true);
    const { error } = await saveScore(supabase, addBook, me, hook, story);
    setSaving(false);
    if (error) {
      toast(error.message, '⚠️');
      return;
    }
    confetti(e.clientX, e.clientY);
    toast('Added to your bookshelf', verdict(overall(hook, story)).emoji);
    setAddBook('');
    void refresh('scores');
    void refresh('books');
  }

  return (
    <section className="section myRatingsSection" id="my-ratings">
      <div className="sectionHead">
        <div>
          <div className="eyebrow">Your personal receipts</div>
          <h3>My Ratings</h3>
          <p className="muted">Every book you rated, ranked your way.</p>
        </div>
      </div>
      <div className="glass ratingsProfilePicker">
        <LibraryBig size={22} />
        <WhoAmI label="Your name" />
      </div>
      {meId && (
        <>
          <div className="personalRatingsHead">
            <div>
              <span className="eyebrow">{me?.name}&apos;s bookshelf</span>
              <h4>
                {mine.length} book{mine.length === 1 ? '' : 's'} rated
                {mine.length > 0 && (
                  <small className="shelfAvg">
                    {' '}
                    · you average {avg.toFixed(2)} {verdict(avg).emoji}
                  </small>
                )}
              </h4>
            </div>
            <div className="sorts">
              {(
                [
                  ['high', 'Highest rated'],
                  ['low', 'Lowest rated'],
                  ['recent', 'Most recent'],
                ] as const
              ).map(([key, label]) => (
                <button key={key} className={`pill ${sort === key ? 'activeSort' : ''}`} onClick={() => setSort(key)}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="personalRatingGrid">
            {mine.map(({ score, book }, i) => {
              const o = overall(score.hook_score, score.story_score);
              return (
                <article className="glass personalRatingCard" key={score.id}>
                  <div className="ratingRank">#{i + 1}</div>
                  {book.cover_url ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={thumb(book.cover_url)!} alt={book.title + ' cover'} loading="lazy" decoding="async" />
                  ) : (
                    <div className="personalCoverFallback">LT</div>
                  )}
                  <div className="personalRatingInfo">
                    <span className="ratingDate">{monthYear(book.meeting_date) || 'Book club read'}</span>
                    <h5>{book.title}</h5>
                    <p>{book.author}</p>
                    <div className="personalScoreRow">
                      <span>
                        Hook <strong>{Number(score.hook_score).toFixed(1)}</strong>
                      </span>
                      <span>
                        Story <strong>{Number(score.story_score).toFixed(1)}</strong>
                      </span>
                      <span className="personalOverall">
                        <Star size={13} /> {verdict(o).emoji} <strong>{o.toFixed(2)}</strong>
                      </span>
                    </div>
                  </div>
                </article>
              );
            })}
            {!mine.length ? <div className="glass personalEmpty">No ratings saved for {me?.name} yet. You can add one below.</div> : null}
          </div>

          {missing.length > 0 && (
            <div className="glass missingRatingBox">
              <div>
                <div className="eyebrow">Missed one?</div>
                <h4>Add a rating from the past</h4>
                <p className="muted">Choose any book you haven&apos;t scored yet and add it to your personal history.</p>
              </div>
              <select className="field" value={addBook} onChange={(e) => setAddBook(e.target.value)}>
                <option value="">Choose an unrated book ({missing.length})</option>
                {missing.map((b) => (
                  <option value={b.id} key={b.id}>
                    {b.title} — {b.author}
                  </option>
                ))}
              </select>
              {addBook && (
                <div className="missingScoreControls">
                  <ScoreSlider compact label="Hook" value={hook} onChange={setHook} />
                  <ScoreSlider compact label="Story" value={story} onChange={setStory} />
                  <button className="btn" disabled={saving} onClick={(e) => void saveMissing(e)}>
                    <Save size={15} /> {saving ? 'Saving…' : 'Save rating'}
                  </button>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

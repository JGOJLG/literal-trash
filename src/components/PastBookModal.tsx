'use client';

import { useEffect, useMemo, useState } from 'react';
import { X } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { saveScore } from '@/lib/scores';
import { overall, verdict, type Book, type Post } from '@/lib/types';
import { useClub, WhoAmI } from './ClubProvider';
import ScoreSlider from './ScoreSlider';

export default function PastBookModal({ book, onClose }: { book: Book; onClose: () => void }) {
  const { books, scores: allScores, me, toast, confetti, refresh } = useClub();
  const live = books.find((b) => b.id === book.id) || book;
  const scores = useMemo(
    () => allScores.filter((s) => s.book_id === book.id).sort((a, b) => overall(b.hook_score, b.story_score) - overall(a.hook_score, a.story_score)),
    [allScores, book.id]
  );
  const existing = scores.find((s) => s.member_id === me?.id);
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [hook, setHook] = useState(4);
  const [story, setStory] = useState(4);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    void supabase
      .from('literal_trash_board_posts')
      .select('id,book_id,display_name,post_type,title,body,created_at')
      .eq('book_id', book.id)
      .order('created_at', { ascending: false })
      .then(({ data }) => alive && setPosts((data || []) as Post[]));
    return () => {
      alive = false;
    };
  }, [book.id]);

  useEffect(() => {
    if (existing) {
      setHook(Number(existing.hook_score));
      setStory(Number(existing.story_score));
    }
  }, [existing?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [onClose]);

  async function save(e: React.MouseEvent) {
    if (!supabase || !me) {
      toast('Pick your name first', '👋');
      return;
    }
    setSaving(true);
    const result = await saveScore(supabase, book.id, me, hook, story);
    setSaving(false);
    if (result.error) {
      toast(result.error.message, '⚠️');
      return;
    }
    confetti(e.clientX, e.clientY);
    toast('Your score is saved', verdict(overall(hook, story)).emoji);
    void refresh('scores');
    void refresh('books');
  }

  const o = overall(live.hook_avg, live.story_avg);
  return (
    <div className="bookModalBackdrop" role="dialog" aria-modal="true" aria-label={book.title} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="glass bookModal">
        <button className="modalClose" onClick={onClose} aria-label="Close">
          <X />
        </button>
        <div className="modalBookHead">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {book.cover_url ? <img src={book.cover_url} className="modalCover" alt={`${book.title} cover`} /> : null}
          <div>
            <div className="eyebrow">Trashy Past</div>
            <h2>{book.title}</h2>
            <p className="muted">{book.author}</p>
            <div className="chips">
              <span className="chip">Hook {Number(live.hook_avg).toFixed(2)}</span>
              <span className="chip">Story {Number(live.story_avg).toFixed(2)}</span>
              <span className="chip chipHot">
                {verdict(o).emoji} {o.toFixed(2)} · {verdict(o).label}
              </span>
            </div>
          </div>
        </div>
        <div className="modalColumns">
          <div>
            <h3>Everyone&apos;s Scores</h3>
            <div className="scorePeople">
              {scores.length ? (
                scores.map((s, i) => {
                  const so = overall(s.hook_score, s.story_score);
                  return (
                    <div className={`personScore ${s.member_id === me?.id ? 'personMe' : ''}`} key={s.id}>
                      <strong>
                        {i === 0 ? '👑 ' : ''}
                        {s.display_name}
                      </strong>
                      <span>Hook {Number(s.hook_score).toFixed(1)}</span>
                      <span>Story {Number(s.story_score).toFixed(1)}</span>
                      <span>
                        {verdict(so).emoji} {so.toFixed(2)}
                      </span>
                    </div>
                  );
                })
              ) : (
                <p className="muted">No individual scores saved yet.</p>
              )}
            </div>
            <div className="pastScoreEdit">
              <h4>{existing ? 'Update your score' : 'Add your score'}</h4>
              <WhoAmI />
              <ScoreSlider compact label="Hook Score" value={hook} onChange={setHook} />
              <ScoreSlider compact label="Story Score" value={story} onChange={setStory} />
              <button className="btn" disabled={saving} onClick={(e) => void save(e)}>
                {saving ? 'Saving…' : 'Save my score'}
              </button>
            </div>
          </div>
          <div>
            <h3>Archived Board</h3>
            <p className="muted">Questions and discussions saved from when we read this book.</p>
            <div className="archivedPosts">
              {posts === null ? (
                <p className="muted">Loading…</p>
              ) : posts.length ? (
                posts.map((p) => (
                  <article className="boardPost" key={p.id}>
                    <span className="chip">{p.post_type.replace('_', ' ')}</span>
                    <h4>{p.title}</h4>
                    <p>{p.body}</p>
                    <div className="boardBy">
                      Submitted by <strong>{p.display_name}</strong>
                    </div>
                  </article>
                ))
              ) : (
                <p className="muted">Nothing was submitted for this book.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

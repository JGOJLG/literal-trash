'use client';

import { useState } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { PostType } from '@/lib/types';
import { useClub } from './ClubProvider';

const LABELS: Record<PostType, string> = { question: 'Question', discussion: 'Discussion', hot_take: 'Hot Take 🌶️', other: 'Whatever Else' };

export default function DiscussionBoard() {
  const { books, posts, me, toast, refresh } = useClub();
  const current = books.find((b) => b.status === 'current');
  const [name, setName] = useState('');
  const [type, setType] = useState<PostType>('question');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [filter, setFilter] = useState<PostType | 'all'>('all');

  const author = (me?.name || name).trim();
  const shown = filter === 'all' ? posts : posts.filter((p) => p.post_type === filter);

  async function submit() {
    if (!supabase || !current) return;
    if (!author || !title.trim() || !body.trim()) {
      toast('Add your name, a subject, and what you want to say', '✍️');
      return;
    }
    setSaving(true);
    const { error } = await supabase
      .from('literal_trash_board_posts')
      .insert({ book_id: current.id, display_name: author, post_type: type, title: title.trim(), body: body.trim() });
    setSaving(false);
    if (error) {
      toast(error.message, '⚠️');
      return;
    }
    setTitle('');
    setBody('');
    toast('Posted to the board', type === 'hot_take' ? '🌶️' : '💬');
    void refresh('posts');
  }

  return (
    <section className="section boardSection" id="board">
      <div className="sectionHead">
        <div>
          <div className="eyebrow">Saved with {current?.title || 'this book'}</div>
          <h3>The Board</h3>
          <p className="muted">Questions, theories, hot takes, or whatever you want to talk about. When a new book becomes current, this board starts fresh and this one stays archived with the book.</p>
        </div>
        <span className="pill">
          <MessageCircle size={15} /> Live board
        </span>
      </div>
      <div className="boardLayout">
        <div className="glass boardComposer">
          <div className="eyebrow">Put it on the board</div>
          <h4>What do we need to discuss?</h4>
          {me ? (
            <p className="muted postingAs">
              Posting as <strong>{me.name}</strong>
            </p>
          ) : (
            <input className="field" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />
          )}
          <div className="boardTypes">
            {(Object.keys(LABELS) as PostType[]).map((v) => (
              <button key={v} className={`pill ${type === v ? 'boardTypeActive' : ''}`} onClick={() => setType(v)}>
                {LABELS[v]}
              </button>
            ))}
          </div>
          <input className="field" placeholder="Question or topic" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={180} />
          <textarea className="field boardTextarea" placeholder="Say whatever you want..." value={body} onChange={(e) => setBody(e.target.value)} maxLength={3000} />
          <button className="btn" disabled={saving} onClick={() => void submit()}>
            {saving ? 'Posting…' : 'Submit to the Board'} <Send size={15} />
          </button>
        </div>
        <div className="boardFeed">
          {posts.length > 0 && (
            <div className="boardFilters">
              <button className={`pill ${filter === 'all' ? 'activeSort' : ''}`} onClick={() => setFilter('all')}>
                All {posts.length}
              </button>
              {(Object.keys(LABELS) as PostType[])
                .filter((t) => posts.some((p) => p.post_type === t))
                .map((t) => (
                  <button key={t} className={`pill ${filter === t ? 'activeSort' : ''}`} onClick={() => setFilter(t)}>
                    {LABELS[t]}
                  </button>
                ))}
            </div>
          )}
          {shown.length === 0 ? (
            <div className="glass boardEmpty">
              <MessageCircle size={30} />
              <h4>Fresh board.</h4>
              <p className="muted">Nothing has been posted for {current?.title || 'this book'} yet. Start the drama.</p>
            </div>
          ) : (
            shown.map((post) => (
              <article className={`glass boardPost ${post.post_type === 'hot_take' ? 'boardPostHot' : ''}`} key={post.id}>
                <div className="boardPostTop">
                  <span className="chip">{LABELS[post.post_type]}</span>
                  <span className="muted boardTime">
                    {new Date(post.created_at).toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </span>
                </div>
                <h4>{post.title}</h4>
                <p>{post.body}</p>
                <div className="boardBy">
                  Submitted by <strong>{post.display_name}</strong>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  );
}

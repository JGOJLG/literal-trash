'use client';

import { useEffect, useRef, useState } from 'react';
import { Trophy } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useClub } from './ClubProvider';

const WHEEL_COLORS = ['#123b72', '#2f65a5', '#5f8fce', '#8bb3e8', '#b9d3f5', '#6f9fdc', '#3f72b4', '#a6c6ef'];
const SPIN_MS = 6200;

export default function RecommendationWheel() {
  const { recs, wheel, me, toast, confetti, hostPassword, forgetHostPassword, refresh } = useClub();
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [author, setAuthor] = useState('');
  const [rotation, setRotation] = useState(0);
  const [isAnimating, setIsAnimating] = useState(false);
  const lastNonce = useRef(wheel.spin_nonce);
  const spinTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const wheelRef = useRef<HTMLDivElement>(null);
  const lastWinner = useRef(wheel.status === 'winner' ? wheel.selected_nomination_id : null);

  const active = recs;
  const selected = active.find((r) => r.id === wheel.selected_nomination_id) ?? null;

  // Everyone watching sees the same spin, driven by the shared wheel state.
  useEffect(() => {
    if (wheel.spin_nonce <= lastNonce.current || !selected) return;
    lastNonce.current = wheel.spin_nonce;
    const idx = active.findIndex((r) => r.id === selected.id);
    if (idx < 0) return;
    const slice = 360 / active.length;
    const targetCenter = (idx + 0.5) * slice;
    setIsAnimating(true);
    setRotation((prev) => {
      const current = ((prev % 360) + 360) % 360;
      const correction = (((360 - targetCenter - current) % 360) + 360) % 360;
      return prev + 360 * 8 + correction;
    });
    if (spinTimer.current) clearTimeout(spinTimer.current);
    spinTimer.current = setTimeout(() => {
      setIsAnimating(false);
      toast(`“${selected.title}” is out!`, '👋');
    }, SPIN_MS + 150);
  }, [wheel.spin_nonce, selected, active, toast]);

  // Celebrate a winner.
  useEffect(() => {
    if (wheel.status === 'winner' && selected && lastWinner.current !== selected.id) {
      lastWinner.current = selected.id;
      const r = wheelRef.current?.getBoundingClientRect();
      confetti(r ? r.left + r.width / 2 : undefined, r ? r.top + r.height / 2 : undefined);
      toast(`We're reading “${selected.title}”!`, '🏆');
    }
  }, [wheel.status, selected, confetti, toast]);

  useEffect(() => () => void (spinTimer.current && clearTimeout(spinTimer.current)), []);

  async function submit() {
    if (!supabase) return;
    const who = (me?.name || name).trim();
    if (!who || !title.trim()) {
      toast('Add your name and a book title', '📚');
      return;
    }
    const { error } = await supabase.from('literal_trash_recommendations').insert({ display_name: who, title: title.trim(), author: author.trim() || null });
    if (error) {
      toast(error.message, '⚠️');
      return;
    }
    setTitle('');
    setAuthor('');
    toast('Added to the wheel', '🎡');
    void refresh('recs');
  }

  async function spin() {
    if (!supabase || isAnimating) return;
    setIsAnimating(true);
    const { error } = await supabase.rpc('literal_trash_spin_wheel');
    if (error) {
      setIsAnimating(false);
      toast(error.message, '⚠️');
      return;
    }
    void refresh('wheel');
    void refresh('recs');
  }

  async function hostAction(run: (pw: string) => PromiseLike<{ error: { message: string } | null }>, done: string) {
    const pw = hostPassword();
    if (!pw || !supabase) return;
    const { error } = await run(pw);
    if (error) {
      if (/password/i.test(error.message)) forgetHostPassword();
      toast(/password/i.test(error.message) ? 'That host password isn’t right' : error.message, '🔒');
      return;
    }
    toast(done, '✅');
    void refresh('recs');
    void refresh('wheel');
  }

  function removeNomination(id: string, t: string) {
    if (isAnimating || !window.confirm(`Remove “${t}” from this wheel?`)) return;
    void hostAction((pw) => supabase!.rpc('literal_trash_admin_remove_nomination', { admin_password: pw, nomination_id: id }), 'Book removed');
  }

  function resetWheel() {
    if (isAnimating || !window.confirm('Reset the entire wheel? This clears all current nominations and starts a fresh round.')) return;
    setRotation(0);
    void hostAction((pw) => supabase!.rpc('literal_trash_admin_reset_wheel', { admin_password: pw }), 'Wheel reset — fresh round!');
  }

  const gradient = active.length
    ? `conic-gradient(${active.map((_, i) => `${WHEEL_COLORS[i % WHEEL_COLORS.length]} ${(i * 100) / active.length}% ${((i + 1) * 100) / active.length}%`).join(',')})`
    : 'linear-gradient(145deg,#dceaff,#f7fbff)';
  const showRoundResult = Boolean(selected && !isAnimating && wheel.status !== 'winner');

  return (
    <section className="section" id="next-pick">
      <div className="sectionHead simpleWheelHead">
        <div>
          <div className="eyebrow">Next book</div>
          <h3>What should we read next?</h3>
          <p className="muted">Everyone adds a pick, then we spin. Each spin knocks one out — last book standing wins.</p>
        </div>
      </div>
      <div className="glass simpleRecSubmit">
        {!me && <input className="field" placeholder="Your name" value={name} onChange={(e) => setName(e.target.value)} maxLength={80} />}
        <input className="field" placeholder="Book title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
        <input className="field" placeholder="Author (optional)" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={120} />
        <button className="btn" onClick={() => void submit()}>
          Add {me ? `as ${me.name}` : 'book'}
        </button>
      </div>
      <div className="glass simpleWheelStage">
        <div className="wheelSide">
          <div className="wheelPointer">▼</div>
          <div className="wheelWrap" ref={wheelRef}>
            <div className={`wheel ${isAnimating ? 'wheelSpinning' : ''}`} style={{ background: gradient, transform: `rotate(${rotation}deg)`, transitionDuration: `${SPIN_MS}ms` }}>
              {active.map((r, i) => {
                const angle = ((i + 0.5) * 360) / active.length;
                const rad = (angle * Math.PI) / 180;
                return (
                  <div className="wheelLabel" key={r.id} style={{ left: `${50 + 34 * Math.sin(rad)}%`, top: `${50 - 34 * Math.cos(rad)}%` }}>
                    <span>{r.title}</span>
                  </div>
                );
              })}
              <div className="wheelHub">LT</div>
            </div>
            {wheel.status === 'winner' && selected ? (
              <div className="winnerOverlay">
                <Trophy size={30} />
                <small>WINNER!</small>
                <strong>{selected.title}</strong>
                {selected.author ? <span>{selected.author}</span> : null}
              </div>
            ) : null}
          </div>
          {isAnimating ? (
            <p className="simpleWheelStatus">Spinning…</p>
          ) : showRoundResult && selected ? (
            <p className="simpleWheelStatus">
              <strong>{selected.title}</strong> is out.
            </p>
          ) : null}
        </div>
        <div className="nominationSide">
          <div className="simpleRunningHead">
            {active.length} book{active.length === 1 ? '' : 's'} left
          </div>
          <div className="nominationList">
            {active.map((r, i) => (
              <div className={`nomination ${showRoundResult && r.id === selected?.id ? 'selected' : ''}`} key={r.id}>
                <i style={{ background: WHEEL_COLORS[i % WHEEL_COLORS.length] }} />
                <div className="nominationText">
                  <strong>{r.title}</strong>
                  <span>
                    {r.author ? `${r.author} · ` : ''}
                    {r.display_name}
                  </span>
                </div>
                <button className="nominationRemove" type="button" aria-label={`Remove ${r.title}`} title="Host only" onClick={() => removeNomination(r.id, r.title)} disabled={isAnimating}>
                  ×
                </button>
              </div>
            ))}
            {!active.length ? <p className="muted">Add a book to get started.</p> : null}
          </div>
          <div className="hostControls publicSpinControls">
            <button className="btn" onClick={() => void spin()} disabled={active.length === 0 || isAnimating || wheel.status === 'winner'}>
              {isAnimating ? 'Spinning…' : selected && wheel.status !== 'winner' ? 'Knock it out + spin again' : 'Spin the wheel 🎡'}
            </button>
            <button className="ghost resetWheelBtn" onClick={resetWheel} disabled={isAnimating}>
              Reset wheel (host)
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}

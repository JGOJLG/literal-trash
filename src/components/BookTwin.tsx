'use client';

import { useMemo } from 'react';
import { Heart, Sparkles, UsersRound } from 'lucide-react';
import { useClub, WhoAmI } from './ClubProvider';

export default function BookTwin() {
  const { members, scores, meId, me } = useClub();

  const result = useMemo(() => {
    if (!meId) return null;
    const mine = new Map(scores.filter((s) => s.member_id === meId).map((s) => [s.book_id, s]));
    const matches = members
      .filter((m) => m.id !== meId)
      .map((m) => {
        const theirs = scores.filter((s) => s.member_id === m.id && mine.has(s.book_id));
        if (!theirs.length) return null;
        let diff = 0;
        for (const t of theirs) {
          const a = mine.get(t.book_id)!;
          diff += (Math.abs(Number(a.hook_score) - Number(t.hook_score)) + Math.abs(Number(a.story_score) - Number(t.story_score))) / 2;
        }
        const avgDiff = diff / theirs.length;
        const raw = Math.max(0, 100 - (avgDiff / 5) * 100);
        const confidence = Math.min(1, theirs.length / 3);
        return { member: m, common: theirs.length, compatibility: Math.round(raw * (0.82 + 0.18 * confidence)), avgDiff };
      })
      .filter((x): x is NonNullable<typeof x> => !!x)
      .sort((a, b) => b.compatibility - a.compatibility || b.common - a.common || a.avgDiff - b.avgDiff);
    return { twin: matches[0] || null, nemesis: matches.length > 1 ? matches[matches.length - 1] : null };
  }, [meId, members, scores]);

  return (
    <section className="section bookTwinSection" id="book-twin">
      <div className="glass bookTwinCard">
        <div className="bookTwinGlow" />
        <div className="bookTwinIntro">
          <div className="twinIcon">
            <UsersRound />
          </div>
          <div>
            <div className="eyebrow">Who has your exact taste?</div>
            <h3>Find Your Book Twin</h3>
            <p>We compare your Hook + Story scores with everyone else&apos;s and find the reader who rates books most like you — and the one who doesn&apos;t.</p>
          </div>
        </div>
        <div className="bookTwinPicker">
          <WhoAmI />
        </div>
        {meId &&
          (result?.twin ? (
            <div className="twinReveal" key={meId}>
              <div className="twinSpark">
                <Sparkles />
              </div>
              <span className="twinKicker">{me?.name}&apos;s Book Twin is...</span>
              <div className="twinMatchCard">
                <div className="twinPerson">
                  <span>You</span>
                  <strong>{me?.name}</strong>
                </div>
                <div className="twinConnection">
                  <Heart />
                  <span>
                    BOOK
                    <br />
                    TWIN
                  </span>
                </div>
                <div className="twinPerson twinPersonMatch">
                  <span>Your match</span>
                  <strong>{result.twin.member.name}</strong>
                </div>
              </div>
              <div className="twinCompatibility">
                <strong>{result.twin.compatibility}%</strong>
                <div>
                  <span>Taste match</span>
                  <small>
                    Based on {result.twin.common} shared rating{result.twin.common === 1 ? '' : 's'}
                  </small>
                </div>
              </div>
              {result.nemesis && result.nemesis.member.id !== result.twin.member.id && (
                <p className="twinNemesis">
                  😈 Book nemesis: <strong>{result.nemesis.member.name}</strong> ({result.nemesis.compatibility}% match — you two will never agree)
                </p>
              )}
              <p className="twinFine">Your match gets more accurate as you both rate more books.</p>
            </div>
          ) : (
            <div className="twinEmpty">
              <Heart />
              <strong>No twin yet!</strong>
              <span>Once another member has rated at least one of the same books, your match will appear here.</span>
            </div>
          ))}
      </div>
    </section>
  );
}

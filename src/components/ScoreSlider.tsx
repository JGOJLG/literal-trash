'use client';

import { verdict } from '@/lib/types';

/** A 0–5 slider whose track fills and whose emoji reacts as you drag. */
export default function ScoreSlider({
  label,
  hint,
  value,
  onChange,
  compact = false,
}: {
  label: string;
  hint?: string;
  value: number;
  onChange: (v: number) => void;
  compact?: boolean;
}) {
  const v = verdict(value);
  const pct = (value / 5) * 100;
  return (
    <div className={compact ? 'scoreSlider scoreSliderCompact' : 'scoreSlider'}>
      <div className="scoreSliderTop">
        <span>{label}</span>
        <strong>
          <em key={v.emoji}>{v.emoji}</em> {value.toFixed(1)}
        </strong>
      </div>
      <input
        type="range"
        min="0"
        max="5"
        step="0.1"
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        aria-label={label}
        style={{ ['--pct' as string]: `${pct}%` }}
      />
      {hint && !compact && <p className="muted">{hint}</p>}
    </div>
  );
}

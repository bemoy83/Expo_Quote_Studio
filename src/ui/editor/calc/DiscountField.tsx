import type { Discount } from '../../../domain/types';
import { FlatChoice } from '../../controls';
import { kr } from '../../format';
import { useState } from 'react';

/** The seller's discount: a quiet «Rabatt» until used, then the value as % or kr and the amount it takes off. */
export function DiscountField({
  d,
  kr: amount,
  onStart,
  onChange,
}: {
  d?: Discount;
  kr: number;
  onStart?: () => void;
  onChange: (d: Discount | undefined) => void;
}) {
  const [open, setOpen] = useState(false);
  // While typing the field holds what is typed («12,» or empty); otherwise it shows the variant's discount, so undo and
  // a change of variant show in it
  const [typing, setTyping] = useState(false);
  const [typed, setTyped] = useState({ text: '', kind: d?.kind ?? ('pct' as Discount['kind']) });
  const kind = typing ? typed.kind : (d?.kind ?? typed.kind);
  const text = typing ? typed.text : d ? String(d.value).replace('.', ',') : '';
  if (!d && !open)
    return (
      <button type="button" className="calc-discount-add" onClick={() => setOpen(true)}>
        + Rabatt
      </button>
    );
  const set = (t: string, k: Discount['kind']) => {
    setTyped({ text: t, kind: k });
    const value = Number(t.replace(',', '.').replace(/\s/g, ''));
    onChange(Number.isFinite(value) && value > 0 ? { kind: k, value } : undefined);
  };
  return (
    <div className="calc-discount">
      <span className="lbl">Rabatt</span>
      <input
        type="text"
        inputMode="decimal"
        aria-label={kind === 'pct' ? 'Rabatt i prosent' : 'Rabatt i kroner'}
        value={text}
        autoFocus={!d}
        onFocus={() => {
          setTyped({ text, kind });
          setTyping(true);
          onStart?.();
        }}
        onChange={(e) => set(e.target.value, kind)}
        onBlur={() => {
          setTyping(false);
          if (!d) setOpen(false);
        }}
      />
      <FlatChoice
        label="Rabatt i"
        options={[
          { value: 'pct', label: '%' },
          { value: 'kr', label: 'kr' },
        ]}
        value={kind}
        onChange={(k) => {
          onStart?.();
          set(text, k);
        }}
      />
      <span className="num">{amount > 0 ? `−${kr(amount)}` : ''}</span>
    </div>
  );
}

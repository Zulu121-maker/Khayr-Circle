import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { useSceneTimer } from '@/lib/video';

const EASE = [0.33, 0, 0.15, 1] as const;
const shot = (n: string) => `${import.meta.env.BASE_URL}shots/${n}.jpg`;

export type Box = { x: number; y: number; w: number; h: number };
export type Step = {
  img: string;
  at: number; // ms from scene start
  hl?: Box; // % of screen
  click?: boolean;
  zoom?: number; // camera scale toward hl
  note?: string; // small gold caption
};

function Mark({ size }: { size: string }) {
  return (
    <svg viewBox="0 0 160 160" style={{ width: size, height: size }}>
      <g fill="none" strokeLinecap="round">
        <path d="M124 42 A58 58 0 1 0 124 118" stroke="#D4B77D" strokeWidth={6} />
        <path d="M58 40 V120 M58 80 L109 39 M58 80 L109 121" stroke="#D4B77D" strokeWidth={11} />
      </g>
      <circle cx={128} cy={80} r={6} fill="#D4B77D" />
    </svg>
  );
}

export function Module({ num, title, steps }: { num: number; title: string; steps: Step[] }) {
  const [i, setI] = useState(0);
  const events = useMemo(() => steps.map((s, idx) => ({ time: s.at, callback: () => setI(idx) })), [steps]);
  useSceneTimer(events);
  const s = steps[i];
  const imgs = Array.from(new Set(steps.map((x) => x.img)));
  const z = s.zoom ?? 1;
  const ox = s.hl ? s.hl.x + s.hl.w / 2 : 50;
  const oy = s.hl ? s.hl.y + s.hl.h / 2 : 50;
  const ptr = s.hl ? { x: ox, y: oy } : { x: 50, y: 60 };
  // map screen-% point through camera scale (origin = ox,oy) so pointer/highlight stay on the element
  const map = (px: number, py: number) => ({ x: ox + (px - ox) * z, y: oy + (py - oy) * z });
  const p = map(ptr.x, ptr.y);
  const hlTL = s.hl ? map(s.hl.x, s.hl.y) : null;

  return (
    <motion.div className="absolute inset-0"
      initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.8, ease: EASE }}>
      {/* header band */}
      <div style={{ position: 'absolute', left: '6vw', right: '6vw', top: 0, height: '5.4vw', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <motion.div initial={{ opacity: 0, x: -24 }} animate={{ opacity: 1, x: 0 }} transition={{ duration: 0.9, delay: 0.2, ease: EASE }}
          style={{ display: 'flex', alignItems: 'baseline', gap: '1.2vw' }}>
          <span style={{ fontFamily: 'var(--font-body)', fontWeight: 700, fontSize: '0.95vw', letterSpacing: '0.3em', color: '#D4B77D' }}>
            {String(num).padStart(2, '0')} / 12
          </span>
          <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.9vw', color: '#F8F5ED' }}>{title}</span>
        </motion.div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.7vw', opacity: 0.85 }}>
          <Mark size="1.9vw" />
          <span style={{ fontFamily: 'var(--font-display)', fontSize: '1.3vw', color: '#F8F5ED' }}>KhayrCircle</span>
        </div>
      </div>

      {/* screen */}
      <motion.div initial={{ y: 30, scale: 0.97 }} animate={{ y: 0, scale: 1 }} transition={{ duration: 1.2, ease: EASE }}
        style={{ position: 'absolute', left: '6vw', width: '88vw', top: '5.4vw', height: '49.5vw', borderRadius: '0.9vw', overflow: 'hidden', background: '#F8F5ED', boxShadow: '0 2.5vw 5vw -1.5vw rgba(2,16,12,0.75), 0 0 0 1px rgba(212,183,125,0.3)' }}>
        <motion.div style={{ position: 'absolute', inset: 0, transformOrigin: `${ox}% ${oy}%` }}
          animate={{ scale: z }} transition={{ duration: 1.8, ease: EASE }}>
          {imgs.map((n) => (
            <motion.img key={n} src={shot(n)} alt="" style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', objectFit: 'cover' }}
              initial={false} animate={{ opacity: n === s.img ? 1 : 0 }} transition={{ duration: 0.9, ease: EASE }} />
          ))}
        </motion.div>

        {/* highlight */}
        <AnimatePresence>
          {s.hl && hlTL && (
            <motion.div key={`hl${i}`}
              initial={{ opacity: 0, scale: 1.06 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }}
              transition={{ duration: 0.6, delay: 1.0, ease: EASE }}
              style={{ position: 'absolute', left: `${hlTL.x}%`, top: `${hlTL.y}%`, width: `${s.hl.w * z}%`, height: `${s.hl.h * z}%`, borderRadius: '0.6vw', border: '2px solid #D4B77D', boxShadow: '0 0 0 0.5vw rgba(212,183,125,0.18)' }} />
          )}
        </AnimatePresence>

        {/* pointer */}
        <motion.div style={{ position: 'absolute', width: 0, height: 0 }}
          initial={{ left: '52%', top: '70%', opacity: 0 }}
          animate={{ left: `${p.x}%`, top: `${p.y}%`, opacity: 1 }} transition={{ duration: 1.1, ease: EASE }}>
          <AnimatePresence>
            {s.click && (
              <motion.div key={`r${i}`} initial={{ scale: 0.3, opacity: 0.8 }} animate={{ scale: 2.6, opacity: 0 }} exit={{ opacity: 0 }}
                transition={{ duration: 0.9, delay: 1.25, ease: 'easeOut' }}
                style={{ position: 'absolute', left: '-1.4vw', top: '-1.4vw', width: '2.8vw', height: '2.8vw', borderRadius: '50%', border: '2px solid #D4B77D' }} />
            )}
          </AnimatePresence>
          <motion.div key={`p${i}`} animate={s.click ? { scale: [1, 1, 0.78, 1] } : { scale: 1 }} transition={{ duration: 1.6, times: [0, 0.75, 0.85, 1] }}
            style={{ position: 'absolute', left: '-0.75vw', top: '-0.75vw', width: '1.5vw', height: '1.5vw', borderRadius: '50%', background: 'rgba(9,46,37,0.55)', border: '2px solid #F8F5ED', boxShadow: '0 0.3vw 0.9vw rgba(0,0,0,0.35)' }} />
        </motion.div>

        {/* note */}
        <AnimatePresence mode="wait">
          {s.note && (
            <motion.div key={`n${i}`} initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.6, delay: 0.5, ease: EASE }}
              style={{ position: 'absolute', right: '1.6vw', bottom: '1.6vw', background: '#092E25', color: '#F8F5ED', padding: '0.9vw 1.4vw', borderRadius: '0.6vw', borderLeft: '3px solid #D4B77D', fontFamily: 'var(--font-body)', fontWeight: 600, fontSize: '1.15vw', boxShadow: '0 1vw 2vw -0.5vw rgba(0,0,0,0.4)' }}>
              {s.note}
            </motion.div>
          )}
        </AnimatePresence>
      </motion.div>
    </motion.div>
  );
}

import { ReactNode, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import type { ChemKey, Game, Order, Outcome } from '../game/game';
import { CHEM_LABEL, PAPER_WIDTHS, fmtTime, pick, rint, rnd } from '../game/game';
import type { Dialog, DialogOption } from '../game/dialogs';
import { sfx } from '../game/audio';
import { PHOTO_URLS } from './photos';

export function Frame({ title, icon, children, onClose, wide, tone = '#38bdf8' }: { title: string; icon: string; children: ReactNode; onClose?: () => void; wide?: boolean; tone?: string }) {
  return (
    <div className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center bg-black/25 p-3">
      <div className={`glass pop pointer-events-auto relative max-h-[90vh] overflow-auto rounded-3xl p-5 text-white ${wide ? 'w-[min(960px,96vw)]' : 'w-[min(580px,96vw)]'}`} style={{ borderColor: tone }}>
        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl text-2xl" style={{ background: tone + '33', border: `1px solid ${tone}` }}>
            {icon}
          </div>
          <h2 className="flex-1 text-xl font-black tracking-tight">{title}</h2>
          {onClose && (
            <button onClick={onClose} className="btn btn-ghost !px-3 !py-1.5 text-sm">
              ✕ Uždaryti
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

function Speech({ icon, name, role, color, children }: { icon: string; name: string; role?: string; color: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-3">
      <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-full text-4xl shadow-lg" style={{ background: color + '44', border: `2px solid ${color}` }}>
        {icon}
      </div>
      <div className="flex-1">
        <div className="text-sm font-black" style={{ color }}>
          {name} {role && <span className="font-medium text-slate-400">· {role}</span>}
        </div>
        <div className="relative mt-1 rounded-2xl rounded-tl-sm bg-white px-4 py-3 text-[15px] font-semibold leading-snug text-slate-900 shadow">{children}</div>
      </div>
    </div>
  );
}

// ================== DIALOGAS (skambučiai ir pokalbiai) ==================
export function DialogModal({ game, dialog, onClose }: { game: Game; dialog: Dialog; onClose: () => void }) {
  const [out, setOut] = useState<Outcome | null>(null);
  const choose = (o: DialogOption) => {
    sfx.click();
    const r = o.run(game);
    game.applyOutcome(r);
    setOut(r);
  };
  useEffect(() => {
    if (!out) return;
    const h = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [out, onClose]);
  return (
    <Frame title={dialog.name} icon="💬" tone={dialog.color}>
      <Speech icon={dialog.icon} name={dialog.name} role={dialog.role} color={dialog.color}>
        {dialog.text}
      </Speech>
      {!out ? (
        <div className="mt-4 space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Ką atsakysi?</div>
          {dialog.options.map((o, i) => (
            <button key={i} className="opt" onClick={() => choose(o)}>
              {o.text}
            </button>
          ))}
        </div>
      ) : (
        <div className="pop mt-4 space-y-3">
          <Speech icon={dialog.icon} name={dialog.name} color={dialog.color}>
            {out.reply}
          </Speech>
          <div className="flex items-center justify-between">
            <div className="flex gap-2 text-sm font-black">
              {out.stress != null && out.stress !== 0 && (
                <span className={`rounded-full px-3 py-1 ${out.stress < 0 ? 'bg-emerald-600/80' : 'bg-red-600/80'}`}>Stresas {out.stress > 0 ? '+' : ''}{Math.round(out.stress)}</span>
              )}
              {out.score ? <span className="rounded-full bg-yellow-600/80 px-3 py-1">⭐ +{Math.round(out.score)}</span> : null}
            </div>
            <button className="btn btn-green" onClick={onClose}>
              Gerai ↵
            </button>
          </div>
        </div>
      )}
    </Frame>
  );
}

// ================== RETUŠAVIMAS ==================
interface Vals {
  b: number;
  k: number;
  c: number;
}

function calcQ(o: Order, v: Vals) {
  const eb = Math.min(1, Math.abs(o.defect.b + v.b - o.bias) / 0.5);
  const ek = Math.min(1, Math.abs(o.defect.k + v.k) / 0.5);
  const ec = Math.min(1, Math.abs(o.defect.c + v.c) / 0.5);
  return Math.max(0, 1 - (eb * 0.45 + ek * 0.2 + ec * 0.35));
}

function PhotoView({ url, b, k, c, label }: { url: string; b: number; k: number; c: number; label: string }) {
  const filter = `brightness(${Math.max(0.15, 1 + b * 0.9).toFixed(3)}) contrast(${Math.max(0.3, 1 + k * 0.9).toFixed(3)}) saturate(${Math.max(0.3, 1 + k * 0.25).toFixed(3)})`;
  const a = Math.min(Math.abs(c), 0.85);
  const cast = c > 0 ? `rgb(255,${Math.round(255 - a * 110)},${Math.round(255 - a * 300)})` : `rgb(${Math.round(255 - a * 300)},${Math.round(255 - a * 110)},255)`;
  return (
    <div>
      <div className="relative overflow-hidden rounded-xl border border-slate-500 bg-black" style={{ aspectRatio: '3 / 2' }}>
        <img src={url} alt="" className="h-full w-full object-cover" style={{ filter }} draggable={false} />
        <div className="absolute inset-0" style={{ background: cast, mixBlendMode: 'multiply' }} />
      </div>
      <div className="mt-1 text-center text-[11px] font-bold uppercase tracking-widest text-slate-400">{label}</div>
    </div>
  );
}

function ScanPanel({ game, order }: { game: Game; order: Order }) {
  const [frames, setFrames] = useState<boolean[]>(Array(6).fill(false));
  const [busy, setBusy] = useState<number | null>(null);
  const [up, setUp] = useState<number | null>(null);
  const done = frames.every(Boolean);
  const scanFrame = (i: number) => {
    if (busy != null || frames[i] || up != null) return;
    setBusy(i);
    sfx.paper();
    setTimeout(() => {
      setFrames((f) => f.map((v, j) => (j === i ? true : v)));
      setBusy(null);
      sfx.tick();
    }, 450);
  };
  useEffect(() => {
    if (up == null) return;
    if (up >= 1) {
      game.finishScan(order.id);
      return;
    }
    const t = setTimeout(() => setUp(Math.min(1, up + 0.1)), 220);
    return () => clearTimeout(t);
  }, [up, game, order.id]);
  return (
    <div>
      <div className="mb-2 text-sm text-slate-300">
        Nuskenuok visus 6 kadrus (spausk ant kiekvieno), tada <b>įkelk į serverį</b>.
        {order.client === 'Gytis' && <span className="ml-1 font-bold text-amber-300">Gytis laukia iki {fmtTime(order.deadline)}!</span>}
      </div>
      <div className="flex gap-2 rounded-xl bg-[#2a1a10] p-3 ring-2 ring-[#5a3b22]">
        {frames.map((f, i) => (
          <button
            key={i}
            onClick={() => scanFrame(i)}
            className={`relative h-24 flex-1 overflow-hidden rounded-md border-2 transition ${f ? 'border-emerald-400' : busy === i ? 'border-sky-300' : 'border-[#7b5a3a] hover:border-white'}`}
          >
            <img src={PHOTO_URLS[(order.photo + i) % 5]} alt="" className="h-full w-full object-cover" style={{ filter: 'sepia(0.7) invert(0.92) hue-rotate(180deg) contrast(0.9)', opacity: f ? 1 : 0.7 }} draggable={false} />
            {busy === i && <span className="absolute inset-x-0 top-0 h-1 animate-pulse bg-sky-300" />}
            {f && <span className="absolute right-1 top-1 text-lg">✅</span>}
          </button>
        ))}
      </div>
      <div className="mt-3 flex items-center gap-3">
        <button disabled={!done || up != null} className="btn btn-green" onClick={() => setUp(0)}>
          ☁️ Įkelti į serverį
        </button>
        {up != null && (
          <div className="h-3 flex-1 overflow-hidden rounded-full bg-slate-700">
            <div className="h-full bg-gradient-to-r from-sky-400 to-emerald-400" style={{ width: `${up * 100}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}

export function RetouchModal({ game, onClose }: { game: Game; onClose: () => void }) {
  useSyncExternalStore(game.subscribe, game.getVersion);
  const list = game.orders.filter((o) => o.stage === 'retouch');
  const [sel, setSel] = useState<number | null>(null);
  const [vals, setVals] = useState<Record<number, Vals>>({});
  const [auto, setAuto] = useState<number | null>(null);
  const order = list.find((o) => o.id === sel) ?? list[0];

  useEffect(() => {
    const h = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [onClose]);

  useEffect(() => {
    if (auto == null) return;
    const t = setTimeout(() => {
      const o = game.orders.find((x) => x.id === auto);
      if (o) {
        const cl = (v: number) => Math.max(-0.6, Math.min(0.6, v));
        setVals((s) => ({
          ...s,
          [o.id]: {
            b: cl(o.bias + 0.22 * (o.defect.b - o.bias) - o.defect.b + (Math.random() - 0.5) * 0.06),
            k: cl(-0.75 * o.defect.k),
            c: cl(-0.78 * o.defect.c),
          },
        }));
        sfx.good();
      }
      setAuto(null);
    }, 1800);
    return () => clearTimeout(t);
  }, [auto, game]);

  if (!order) {
    return (
      <Frame title="Retušavimo kompiuteris" icon="💻" onClose={onClose}>
        <div className="py-6 text-center text-slate-300">Visi užsakymai sutvarkyti. Gal kava? ☕</div>
      </Frame>
    );
  }
  const v = vals[order.id] ?? { b: 0, k: 0, c: 0 };
  const q = calcQ(order, v);
  const set = (p: Partial<Vals>) => setVals((s) => ({ ...s, [order.id]: { ...v, ...p } }));
  const url = PHOTO_URLS[order.photo];
  const biasNote = order.bias !== 0 ? (order.bias < 0 ? 'prašė TAMSIAU' : 'prašė ŠVIESIAU') : '';

  const send = () => {
    game.submitRetouch(order.id, q);
    setSel(null);
  };

  return (
    <Frame title="Retušavimo kompiuteris" icon="💻" onClose={onClose} wide tone="#a78bfa">
      <div className="grid gap-4 md:grid-cols-[210px_1fr]">
        <div className="space-y-1.5">
          <div className="text-[11px] font-bold uppercase tracking-widest text-slate-400">Laukia ({list.length})</div>
          {list.map((o) => (
            <button
              key={o.id}
              onClick={() => setSel(o.id)}
              className={`w-full rounded-lg border px-2.5 py-2 text-left text-xs transition ${o.id === order.id ? 'border-violet-400 bg-violet-900/50' : 'border-slate-600 bg-slate-800/60 hover:border-slate-400'}`}
            >
              <div className="flex justify-between font-bold">
                <span>
                  {o.rush ? '🔥 ' : ''}
                  {o.client}
                </span>
                <span className="text-slate-400">iki {fmtTime(o.deadline)}</span>
              </div>
              <div className="truncate text-slate-400">{o.label}</div>
            </button>
          ))}
        </div>

        <div>
          <div className="mb-2 flex flex-wrap items-center gap-2 text-sm">
            <span className="rounded-full bg-violet-700 px-3 py-1 font-black">{order.client}</span>
            <span className="font-semibold text-slate-200">{order.label}</span>
            {order.kind !== 'scan' && <span className="text-slate-400">· {order.prints} vnt.</span>}
            {biasNote && <span className="rounded-full bg-amber-600 px-3 py-1 text-xs font-black">{order.client} {biasNote}</span>}
          </div>

          {order.kind === 'scan' ? (
            <ScanPanel game={game} order={order} />
          ) : (
            <>
              <div className="grid grid-cols-2 gap-3">
                <PhotoView url={url} b={order.defect.b + v.b} k={order.defect.k + v.k} c={order.defect.c + v.c} label="Tavo korekcija" />
                <PhotoView url={url} b={order.bias} k={0} c={0} label={order.bias ? 'Etalonas (pagal klientą)' : 'Etalonas'} />
              </div>
              <div className="mt-3 grid gap-2 text-xs font-semibold">
                {(
                  [
                    ['Šviesumas', 'b', 'tamsiau', 'šviesiau'],
                    ['Kontrastas', 'k', 'minkščiau', 'kontrastingiau'],
                    ['Spalva', 'c', 'šalčiau (mėlyna)', 'šilčiau (geltona)'],
                  ] as const
                ).map(([name, key, l, r]) => (
                  <label key={key} className="grid grid-cols-[84px_1fr] items-center gap-3">
                    <span className="text-slate-200">{name}</span>
                    <span className="flex items-center gap-2">
                      <span className="w-[92px] text-right text-[10px] text-slate-400">{l}</span>
                      <input className="flex-1" type="range" min={-0.6} max={0.6} step={0.01} value={v[key]} onChange={(e) => set({ [key]: Number(e.target.value) } as Partial<Vals>)} />
                      <span className="w-[92px] text-[10px] text-slate-400">{r}</span>
                    </span>
                  </label>
                ))}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <div className="min-w-[180px] flex-1">
                  <div className="flex justify-between text-xs font-bold">
                    <span>Atitikimas etalonui</span>
                    <span className={q > 0.88 ? 'text-emerald-300' : q > 0.6 ? 'text-amber-300' : 'text-red-300'}>{Math.round(q * 100)}%</span>
                  </div>
                  <div className="mt-1 h-3 overflow-hidden rounded-full bg-slate-700">
                    <div className="h-full rounded-full transition-all" style={{ width: `${q * 100}%`, background: q > 0.88 ? '#22c55e' : q > 0.6 ? '#f59e0b' : '#ef4444' }} />
                  </div>
                </div>
                <button className="btn btn-amber" disabled={auto != null} onClick={() => setAuto(order.id)}>
                  {auto != null ? '⏳ Auto…' : '🪄 Auto korekcija'}
                </button>
                <button className="btn btn-green" disabled={auto != null} onClick={send}>
                  🖨️ Siųsti į spausdinimą
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </Frame>
  );
}

// ================== POPIERIUS ==================
export function PaperModal({ game, onClose }: { game: Game; onClose: () => void }) {
  const need = game.machine.needW;
  const [step, setStep] = useState(0);
  const [err, setErr] = useState('');
  const [shake, setShake] = useState(0);
  const labels = ['Atidaryk kasetę', 'Įdėk ritinį', 'Įtempk popieriaus galą', 'Uždaryk kasetę'];
  const pos = useMemo(() => Array.from({ length: 4 }, () => ({ x: rnd(8, 62), y: rnd(8, 52) })), []);
  const rolls = useMemo(() => PAPER_WIDTHS.map((w) => ({ w, id: w })), []);
  const pickRoll = (w: number) => {
    if (w === need) {
      sfx.paper();
      setErr('');
      setStep(1);
    } else {
      sfx.bad();
      game.addStress(3);
      setErr(`Ne tas plotis! Mašinai reikia ${need} cm, o paėmei ${w} cm. (Stresas +3)`);
      setShake((s) => s + 1);
    }
  };
  const next = () => {
    sfx.click();
    if (step === 4) {
      game.loadPaper();
      onClose();
      return;
    }
    setStep(step + 1);
  };
  return (
    <Frame title="Popieriaus kasetė" icon="📜" onClose={onClose} tone="#fbbf24">
      <div className="mb-3 rounded-xl bg-amber-900/40 px-3 py-2 text-sm">
        Mašina rodo: <b className="text-amber-300">reikia {need} cm pločio popieriaus ritinio</b>. Ant lentynos jų daug – pasirink tinkamą!
      </div>
      {step === 0 ? (
        <div key={shake} className={shake ? 'shakeit' : ''}>
          <div className="grid grid-cols-4 gap-3">
            {rolls.map((r) => (
              <button key={r.id} onClick={() => pickRoll(r.w)} className="rounded-2xl border border-slate-500 bg-slate-800 p-3 transition hover:-translate-y-1 hover:border-amber-300">
                <div className="text-4xl">🧻</div>
                <div className="mt-1 text-lg font-black">{r.w}</div>
                <div className="text-[10px] text-slate-400">cm · Fuji/Kodak</div>
              </button>
            ))}
          </div>
          {err && <div className="mt-3 rounded-lg bg-red-900/70 px-3 py-2 text-sm font-bold text-red-100">{err}</div>}
        </div>
      ) : (
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs font-bold text-slate-300">
            {labels.map((l, i) => (
              <span key={l} className={`rounded-full px-2 py-1 ${i < step - 1 ? 'bg-emerald-700' : i === step - 1 ? 'bg-amber-600' : 'bg-slate-700'}`}>
                {i + 1}. {l}
              </span>
            ))}
          </div>
          <div className="relative h-52 overflow-hidden rounded-2xl border border-slate-600 bg-slate-900/80">
            <div className="absolute inset-0 flex items-center justify-center text-[110px] opacity-10">📜</div>
            <button className="btn btn-amber absolute" style={{ left: `${pos[step - 1].x}%`, top: `${pos[step - 1].y}%` }} onClick={next}>
              {step}. {labels[step - 1]}
            </button>
          </div>
        </div>
      )}
    </Frame>
  );
}

// ================== CHEMIJA ==================
const CHEM_COL: Record<ChemKey, string> = { cd: '#c4791f', bf: '#8f3f15', stb: '#9fd8c4' };

export function ChemModal({ game, k, onClose }: { game: Game; k: ChemKey; onClose: () => void }) {
  const m = game.machine;
  const startDirty = m.dirty === k;
  const [phase, setPhase] = useState<'drain' | 'fill'>(startDirty ? 'drain' : 'fill');
  const [lvl, setLvl] = useState(startDirty ? Math.max(50, m[k]) : m[k]);
  const [msg, setMsg] = useState(startDirty ? 'Chemija užteršta! Pirma ją išpilk, tada pripilk naujos.' : 'Laikyk nuspaudęs mygtuką ir atleisk žaliojoje zonoje (88–100%).');
  const hold = useRef(false);
  const lv = useRef(lvl);
  const ph = useRef(phase);
  const did = useRef(false);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let snd = 0;
    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (hold.current && !did.current) {
        snd += dt;
        if (snd > 0.28) {
          sfx.pour();
          snd = 0;
        }
        if (ph.current === 'fill') {
          lv.current += 42 * dt;
          if (lv.current > 106) {
            // išsiliejo
            hold.current = false;
            did.current = true;
            lv.current = 100;
            game.addStress(4);
            game.toast('Išsiliejo chemija! Teks šluostytis…', 'warn', '💦');
            sfx.bad();
            game.setChem(k, 100);
            setLvl(100);
            setTimeout(onClose, 700);
          }
        } else {
          lv.current -= 60 * dt;
          if (lv.current <= 0) {
            lv.current = 0;
            hold.current = false;
            game.drainChem(k);
            ph.current = 'fill';
            setPhase('fill');
            setMsg('Užteršta chemija išpilta. Dabar pripilk naujos!');
          }
        }
        setLvl(lv.current);
      }
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [game, k, onClose]);

  const release = () => {
    if (!hold.current) return;
    hold.current = false;
    if (did.current) return;
    if (ph.current === 'fill') {
      if (lv.current >= 88) {
        did.current = true;
        game.setChem(k, Math.min(100, lv.current));
        setMsg('Puiku! Bakelis pilnas.');
        setTimeout(onClose, 450);
      } else {
        game.machine[k] = Math.max(game.machine[k], lv.current);
        setMsg('Dar per mažai – pripilk iki žalios zonos!');
      }
    }
  };
  const col = CHEM_COL[k];
  return (
    <Frame title={`Chemija: ${CHEM_LABEL[k]}`} icon="🧪" onClose={onClose} tone={col}>
      <div className="flex items-center gap-6">
        <div className="relative h-64 w-28 shrink-0 overflow-hidden rounded-2xl border-2 border-slate-400 bg-slate-900/80">
          <div className="absolute inset-x-0 bottom-0 transition-[height] duration-75" style={{ height: `${Math.min(100, lvl)}%`, background: `linear-gradient(180deg, ${col}, ${col}cc)` }} />
          <div className="absolute inset-x-0 border-y-2 border-dashed border-emerald-300 bg-emerald-400/20" style={{ bottom: '88%', height: '12%' }} />
          <div className="absolute inset-x-0 top-1 text-center text-lg font-black drop-shadow">{Math.round(lvl)}%</div>
        </div>
        <div className="flex-1 space-y-3">
          <div className={`rounded-xl px-3 py-2 text-sm font-semibold ${phase === 'drain' ? 'bg-red-900/60' : 'bg-slate-800/80'}`}>{msg}</div>
          <button
            className={`btn w-full !py-5 text-lg ${phase === 'drain' ? 'btn-red' : 'btn-green'}`}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              hold.current = true;
            }}
            onPointerUp={release}
            onPointerCancel={release}
            onLostPointerCapture={release}
          >
            {phase === 'drain' ? '🚰 Laikyk – IŠPILTI' : '🧪 Laikyk – ĮPILTI'}
          </button>
          <div className="text-[11px] text-slate-400">Perpylei per 100%? Chemija išsilies ir Andrius susinervins.</div>
        </div>
      </div>
    </Frame>
  );
}

// ================== STRIGIMAS ==================
export function JamModal({ game, onClose }: { game: Game; onClose: () => void }) {
  const [pieces, setPieces] = useState(() =>
    Array.from({ length: 5 }, (_, i) => ({ id: i, x: 8 + i * 17 + rnd(-3, 3), y: rnd(12, 60), rot: rnd(-40, 40), hp: 2, s: rnd(0.9, 1.3), photo: rint(0, 4) })),
  );
  const hit = (id: number) => {
    sfx.paper();
    setPieces((ps) => {
      const next = ps.map((p) => (p.id === id ? { ...p, hp: p.hp - 1 } : p));
      if (next.every((p) => p.hp <= 0)) {
        setTimeout(() => {
          game.fixJam();
          onClose();
        }, 350);
      }
      return next;
    });
  };
  return (
    <Frame title="Strigimas džiovykloje!" icon="🧻" onClose={onClose} tone="#f87171">
      <div className="mb-2 text-sm text-slate-200">Sumaigytos nuotraukos užstrigo. Ištrauk jas – <b>kiekvieną reikia patraukti 2 kartus</b>.</div>
      <div className="relative h-56 overflow-hidden rounded-2xl border-2 border-slate-600 bg-gradient-to-b from-slate-900 to-black">
        <div className="absolute inset-x-0 top-0 h-6 bg-[repeating-linear-gradient(45deg,#facc15_0_14px,#111_14px_28px)] opacity-80" />
        {pieces.map(
          (p) =>
            p.hp > 0 && (
              <button
                key={p.id}
                onClick={() => hit(p.id)}
                className="absolute overflow-hidden rounded-md border-2 border-white/80 shadow-xl transition-transform hover:scale-110 active:scale-95"
                style={{ left: `${p.x}%`, top: `${p.y}%`, width: 72 * p.s, height: 50 * p.s, transform: `rotate(${p.rot + (2 - p.hp) * 18}deg)` }}
              >
                <img src={PHOTO_URLS[p.photo]} alt="" className="h-full w-full object-cover" style={{ filter: 'contrast(1.2) saturate(0.7)' }} draggable={false} />
                <span className="absolute inset-0 bg-[repeating-linear-gradient(115deg,transparent_0_6px,rgba(255,255,255,0.35)_6px_8px)]" />
                {p.hp === 1 && <span className="absolute left-1 top-0 text-lg">💢</span>}
              </button>
            ),
        )}
      </div>
    </Frame>
  );
}

// ================== KONSOLĖ ==================
export function ConsoleModal({ game, onClose }: { game: Game; onClose: () => void }) {
  const seq = ['STOP', 'RESET', 'START'];
  const [i, setI] = useState(0);
  const [shake, setShake] = useState(0);
  const btns = useMemo(() => ['START', 'MENU', 'RESET', 'DRYER', 'STOP', 'SERVICE'].sort(() => Math.random() - 0.5), []);
  const press = (b: string) => {
    sfx.click();
    if (b === seq[i]) {
      if (i === seq.length - 1) {
        game.resetMachine();
        onClose();
      } else setI(i + 1);
    } else {
      sfx.bad();
      game.addStress(1);
      setI(0);
      setShake((s) => s + 1);
    }
  };
  return (
    <Frame title={`Noritsu klaida: ${game.machine.error ?? ''}`} icon="🔧" onClose={onClose} tone="#fbbf24">
      <div className="mb-3 text-sm text-slate-200">
        Mašina užsiblokavo. Perkrauk ją teisinga tvarka: <b className="text-amber-300">STOP → RESET → START</b>
      </div>
      <div className="mb-2 flex gap-2">
        {seq.map((s, j) => (
          <span key={s} className={`rounded-full px-3 py-1 text-xs font-black ${j < i ? 'bg-emerald-600' : j === i ? 'bg-amber-600' : 'bg-slate-700'}`}>
            {j + 1}. {s}
          </span>
        ))}
      </div>
      <div key={shake} className={`grid grid-cols-3 gap-3 rounded-2xl bg-slate-900 p-4 ring-2 ring-slate-600 ${shake ? 'shakeit' : ''}`}>
        {btns.map((b) => (
          <button key={b} onClick={() => press(b)} className={`btn !py-4 ${b === 'STOP' ? 'btn-red' : b === 'START' ? 'btn-green' : b === 'RESET' ? 'btn-amber' : ''}`}>
            {b}
          </button>
        ))}
      </div>
    </Frame>
  );
}

// ================== KURJERIAI ==================
export function OmnivaModal({ game, pid, onClose }: { game: Game; pid: number; onClose: () => void }) {
  const text = useMemo(
    () => pick(['Labas! Omniva. Ar galit paimti siuntas anksčiau? Aš labai skubu, dar pusė miesto laukia.', 'Omniva čia. Siuntos jau paruoštos? Galiu paimti dabar, nes po to – kamštis…']),
    [],
  );
  const accept = () => {
    onClose();
    const n = Math.max(2, game.parcelsOnCounter);
    game.startActivity('parcel', 'Nešti siuntas Omniva kurjeriui…', 3.2, () => {
      game.resolve(pid);
      game.stats.parcels += n;
      game.addScore(28);
      game.addStress(1.5);
      game.toast(`Omniva paėmė ${n} siuntas. Kurjeris laimingas (rimtai).`, 'good', '🚚');
      game.shout('courier', 'Ačiū, tu šaunuolis!', 2.4);
      sfx.good();
    });
  };
  const decline = (stress: number, line: string) => {
    game.resolve(pid);
    game.addStress(stress);
    game.toast(line, 'bad', '🚚');
    game.shout('courier', 'Ech…', 2.2);
    sfx.bad();
    onClose();
  };
  return (
    <Frame title="Omniva kurjeris" icon="🚚" tone="#ff6a00">
      <Speech icon="🧑‍🔧" name="Omniva kurjeris" role="oranžinė liemenė" color="#ff6a00">
        {text}
      </Speech>
      <div className="mt-4 space-y-2">
        <button className="opt" onClick={accept}>
          Gerai, tuoj atiduosiu siuntas! (užtruks ~3 s)
        </button>
        <button className="opt" onClick={() => decline(6, 'Pasakei Omniva „ne“. Kurjeris atsiduso ir išėjo.')}>
          Dabar negaliu – spausdinu!
        </button>
        <button className="opt" onClick={() => decline(4, 'Omniva išvyko pykdamas. Atvažiuos „kada nors“.')}>
          Atvažiuok pagal grafiką, brolau.
        </button>
      </div>
    </Frame>
  );
}

function Sig({ onSigned }: { onSigned: () => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const down = useRef(false);
  const last = useRef<{ x: number; y: number } | null>(null);
  const len = useRef(0);
  const [ok, setOk] = useState(false);
  const pt = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * 300, y: ((e.clientY - r.top) / r.height) * 90 };
  };
  return (
    <div className="relative mx-auto w-[300px] max-w-full">
      <canvas
        ref={ref}
        width={300}
        height={90}
        className="w-full cursor-crosshair touch-none rounded-lg border-2 border-dashed border-slate-400 bg-[#fffdf3]"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          down.current = true;
          last.current = pt(e);
        }}
        onPointerMove={(e) => {
          if (!down.current || !last.current) return;
          const p = pt(e);
          const c = ref.current!.getContext('2d')!;
          c.strokeStyle = '#1e3a8a';
          c.lineWidth = 2.5;
          c.lineCap = 'round';
          c.beginPath();
          c.moveTo(last.current.x, last.current.y);
          c.lineTo(p.x, p.y);
          c.stroke();
          len.current += Math.hypot(p.x - last.current.x, p.y - last.current.y);
          last.current = p;
          if (!ok && len.current > 170) {
            setOk(true);
            sfx.good();
            onSigned();
          }
        }}
        onPointerUp={() => (down.current = false)}
        onPointerCancel={() => (down.current = false)}
      />
      <span className="pointer-events-none absolute left-2 top-1 text-[10px] font-bold text-slate-400">✍️ Parašas</span>
      {ok && <span className="absolute right-2 top-1 text-xl">✅</span>}
    </div>
  );
}

export function SavexModal({ game, pid, onClose }: { game: Game; pid: number; onClose: () => void }) {
  const [signed, setSigned] = useState([false, false, false]);
  const all = signed.every(Boolean);
  const text = useMemo(() => pick(['Savex atvažiavo! Ateikit pasirašyti, aš čia dvigubai pastatęs mašiną!', 'Savex! Gavote prekių – pasirašykit čia, čia ir dar čia.']), []);
  const finish = () => {
    game.resolve(pid);
    game.stats.signed++;
    game.addScore(35);
    game.addStress(-1);
    game.toast('Savex gavo tris parašus. Kurjeris išvažiavo laimingas.', 'good', '🚐');
    game.shout('courier', 'Ačiū, viso gero!', 2.4);
    sfx.good();
    onClose();
  };
  return (
    <Frame title="Savex kurjeris" icon="🚐" tone="#3b82f6">
      <Speech icon="🧔" name="Savex kurjeris" role="skuba" color="#3b82f6">
        {text}
      </Speech>
      <div className="mt-4 grid gap-2">
        {signed.map((_, i) => (
          <Sig key={i} onSigned={() => setSigned((a) => a.map((v, j) => (j === i ? true : v)))} />
        ))}
        <div className="mt-1 flex justify-between gap-2">
          <button
            className="btn btn-ghost text-sm"
            onClick={() => {
              game.resolve(pid);
              game.addStress(7);
              game.toast('Nepasirašei – Savex išvažiavo niršdamas.', 'bad', '🚐');
              onClose();
            }}
          >
            Nepasirašysiu
          </button>
          <button className="btn btn-green" disabled={!all} onClick={finish}>
            ✍️ Atiduoti kurjeriui
          </button>
        </div>
      </div>
    </Frame>
  );
}

export function NovakopaModal({ game, pid, onClose }: { game: Game; pid: number; onClose: () => void }) {
  const [reply, setReply] = useState<string | null>(null);
  const go = (line: string) => {
    sfx.click();
    setReply(line);
    setTimeout(() => {
      game.novakopaThrow(pid);
      onClose();
    }, 1700);
  };
  return (
    <Frame title="Novakopa kurjeris" icon="📦" tone="#16a34a">
      <Speech icon="🧑‍🌾" name="Novakopa kurjeris" role="su didele dėže" color="#16a34a">
        Labas! Atvežiau jums sublimacinių puodelių dėžes! Kur dėt? Ai, tiesiog… <b>mesiu čia!</b>
      </Speech>
      {!reply ? (
        <div className="mt-4 space-y-2">
          <button className="opt" onClick={() => go('„Atsargiai!!“ – bet jis jau paleido dėžę… DŽIAAAANKS! 🏺💥')}>
            Atsargiai! Čia stiklas, padėk švelniai!
          </button>
          <button className="opt" onClick={() => go('Ištiesei rankas pagauti, bet dėžė lėkė greičiau… DŽIAAANKS! 🏺💥')}>
            *Bandyti pagauti dėžę*
          </button>
          <button className="opt" onClick={() => go('„Palauk, palauk!“ – per vėlu. DŽIAAAANKS! 🏺💥')}>
            Palauk, palauk, aš ateinu!
          </button>
        </div>
      ) : (
        <div className="pop mt-4 rounded-2xl bg-red-900/70 p-4 text-center text-lg font-black">{reply}</div>
      )}
    </Frame>
  );
}

export function MugsModal({ game, pid, onClose }: { game: Game; pid: number; onClose: () => void }) {
  const [phase, setPhase] = useState<'talk' | 'clean'>('talk');
  const [line, setLine] = useState<string | null>(null);
  const [time, setTime] = useState(13);
  const shards = useMemo(() => Array.from({ length: 9 }, (_, i) => ({ id: i, x: rnd(4, 88), y: rnd(10, 72), rot: rnd(0, 360), s: rnd(0.9, 1.5), kind: pick(['🔺', '🔻', '◢', '◣', '🔸']) })), []);
  const [left, setLeft] = useState<number[]>(() => shards.map((s) => s.id));
  useEffect(() => {
    if (phase !== 'clean') return;
    const t = setInterval(() => setTime((v) => v - 0.1), 100);
    return () => clearInterval(t);
  }, [phase]);
  useEffect(() => {
    if (phase !== 'clean') return;
    if (left.length === 0) {
      game.finishMugs(pid, true);
      sfx.good();
      onClose();
    } else if (time <= 0) {
      game.finishMugs(pid, false);
      game.toast('Nespėjai surinkti šukių – Vakarė pati baigė ir kalba tik vienu žodžiu: „Sublimaciniai…“', 'bad', '😤');
      onClose();
    }
  }, [left, time, phase, game, pid, onClose]);

  if (phase === 'talk') {
    return (
      <Frame title="Vakarė pyksta!" icon="😡" tone="#ef4444">
        <Speech icon="👩‍🦰" name="Vakarė" role="rėmintoja" color="#ef4444">
          {line ?? 'KAS ČIA NUMETĖ SUBLIMACINIUS PUODELIUS?! Jie kainuoja pinigus! Žiūrėk, visur šukės! Aš juos užsakiau KLIENTUI!'}
        </Speech>
        <div className="mt-4 space-y-2">
          <button className="opt" onClick={() => setPhase('clean')}>
            Tuoj viską surinksiu, Vakare! 🧹
          </button>
          <button className="opt" onClick={() => { setLine('„Man nesvarbu, kas numetė – SURINK!“'); setTimeout(() => setPhase('clean'), 900); game.addStress(3); }}>
            Čia ne aš, čia Novakopa mėtė!
          </button>
          <button className="opt" onClick={() => { setLine('„Kavos, sakai? Kavos?! Surinkti!“'); setTimeout(() => setPhase('clean'), 900); game.addStress(4); }}>
            Gal eisim pirma kavos?
          </button>
        </div>
      </Frame>
    );
  }
  return (
    <Frame title="Surink šukes!" icon="🧹" tone="#f87171">
      <div className="mb-2 flex items-center gap-3 text-sm">
        <span>Spausk ant visų šukių! Liko: <b>{left.length}</b></span>
        <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-700">
          <span className="block h-full bg-red-500" style={{ width: `${Math.max(0, (time / 13) * 100)}%` }} />
        </span>
      </div>
      <div className="relative h-64 overflow-hidden rounded-2xl border-2 border-slate-600 bg-[#7c6a58]">
        <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(0deg,#0003 0 2px,transparent 2px 60px),repeating-linear-gradient(90deg,#0003 0 2px,transparent 2px 60px)' }} />
        {shards.map(
          (s) =>
            left.includes(s.id) && (
              <button
                key={s.id}
                className="absolute text-4xl drop-shadow-lg transition-transform hover:scale-125"
                style={{ left: `${s.x}%`, top: `${s.y}%`, transform: `rotate(${s.rot}deg) scale(${s.s})`, color: '#f8fafc' }}
                onClick={() => {
                  sfx.paper();
                  setLeft((l) => l.filter((x) => x !== s.id));
                }}
              >
                {s.kind}
              </button>
            ),
        )}
      </div>
    </Frame>
  );
}

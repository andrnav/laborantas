import { useSyncExternalStore } from 'react';
import type { Game, Pending, StationId } from '../game/game';
import { DAY_END, DAY_START, fmtTime } from '../game/game';

interface Props {
  game: Game;
  onGo: (id: StationId) => void;
  onMobile: (p: Pending) => void;
  onPause: () => void;
  muted: boolean;
  onMute: () => void;
}

function stressFace(s: number) {
  if (s < 20) return '😌';
  if (s < 40) return '🙂';
  if (s < 60) return '😐';
  if (s < 78) return '😠';
  if (s < 92) return '🤬';
  return '💥';
}

function Gauge({ label, v, color, onClick, invert }: { label: string; v: number; color: string; onClick?: () => void; invert?: boolean }) {
  const pct = Math.max(0, Math.min(100, v));
  const bad = invert ? pct > 85 : pct < 18;
  const warn = invert ? pct > 65 : pct < 35;
  return (
    <button onClick={onClick} className="group flex w-full items-center gap-2 text-left">
      <span className="w-[74px] shrink-0 text-[11px] font-semibold text-slate-300 group-hover:text-white">{label}</span>
      <span className="h-2.5 flex-1 overflow-hidden rounded-full bg-slate-700/80">
        <span
          className={`block h-full rounded-full transition-[width] duration-200 ${bad ? 'flash' : ''}`}
          style={{ width: `${pct}%`, background: bad ? '#ef4444' : warn ? '#f59e0b' : color }}
        />
      </span>
      <span className="w-8 text-right text-[11px] tabular-nums text-slate-400">{Math.round(pct)}</span>
    </button>
  );
}

const PENDING_ICON: Record<string, string> = { phone: '📞', mobile: '📱', girl: '💬', omniva: '🚚', savex: '🚐', novakopa: '📦', mugs: '😡' };
const PENDING_TEXT: Record<string, string> = {
  phone: 'skambina laboratorijos telefonu',
  mobile: 'skambina į mobilų – atsiliepk!',
  girl: 'kviečia ateiti',
  omniva: 'klausia, ar galima paimti siuntas anksčiau',
  savex: 'prašo pasirašyti',
  novakopa: 'atvežė puodelių dėžes',
  mugs: 'pyksta dėl sublimacinių puodelių!',
};

export default function HUD({ game, onGo, onMobile, onPause, muted, onMute }: Props) {
  useSyncExternalStore(game.subscribe, game.getVersion);
  const g = game;
  const m = g.machine;
  const blk = g.machineBlock();
  const dayPct = ((g.t - DAY_START) / (DAY_END - DAY_START)) * 100;
  const stress = g.stress;
  const status = blk ? blk.text : m.running ? 'SPAUSDINA…' : 'PARUOŠTA';
  const statusCol = blk ? (blk.code === 'warm' ? 'text-amber-300' : 'text-red-400') : m.running ? 'text-sky-300' : 'text-emerald-300';

  return (
    <div className="pointer-events-none absolute inset-0 z-10 text-white">
      {/* streso vinjetė */}
      <div
        className="absolute inset-0"
        style={{ boxShadow: `inset 0 0 ${60 + stress * 2.5}px rgba(220,38,38,${Math.max(0, (stress - 45) / 120)})` }}
      />

      {/* viršutinė juosta */}
      <div className="absolute left-3 right-3 top-3 flex items-start justify-between gap-3">
        <div className="glass pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-2">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Diena {g.day}</div>
            <div className="text-2xl font-black leading-none tabular-nums">🕘 {fmtTime(g.t)}</div>
            <div className="mt-1 h-1.5 w-28 overflow-hidden rounded-full bg-slate-700">
              <div className="h-full rounded-full bg-gradient-to-r from-sky-400 to-emerald-400" style={{ width: `${dayPct}%` }} />
            </div>
          </div>
          <div className="h-10 w-px bg-slate-600/60" />
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-amber-300">Lygis {g.level}</div>
            <div className="text-lg font-black leading-none text-amber-200">⚡ ×{g.speed().toFixed(1)}</div>
            <div className="text-[10px] text-slate-400">spausdinimo greitis</div>
          </div>
        </div>

        <div className="glass pointer-events-auto w-[min(420px,38vw)] rounded-2xl px-4 py-2">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="uppercase tracking-widest text-slate-300">Andriaus stresas</span>
            <span className={stress > 80 ? 'flash text-red-400' : 'text-slate-200'}>{Math.round(stress)}%</span>
          </div>
          <div className="mt-1 flex items-center gap-3">
            <span className={`text-3xl ${stress > 80 ? 'flash' : ''}`}>{stressFace(stress)}</span>
            <div className="relative h-4 flex-1 overflow-hidden rounded-full bg-slate-800 ring-1 ring-slate-600">
              <div
                className="h-full rounded-full transition-[width] duration-200"
                style={{ width: `${stress}%`, background: 'linear-gradient(90deg,#22c55e 0%,#eab308 45%,#f97316 70%,#ef4444 100%)' }}
              />
              {[25, 50, 75].map((p) => (
                <span key={p} className="absolute top-0 h-full w-px bg-white/20" style={{ left: `${p}%` }} />
              ))}
            </div>
          </div>
          <div className="mt-0.5 text-[10px] text-slate-400">Kava ☕, WC 🚻, pokalbis 💬 ir grynas oras 🌿 mažina stresą</div>
        </div>

        <div className="glass pointer-events-auto flex items-center gap-3 rounded-2xl px-4 py-2">
          <div className="text-right">
            <div className="text-[10px] font-bold uppercase tracking-widest text-slate-400">Taškai</div>
            <div className="text-2xl font-black tabular-nums text-yellow-300">⭐ {g.score.toLocaleString('lt-LT')}</div>
          </div>
          <div className="flex flex-col gap-1">
            <button className="btn btn-ghost !px-2 !py-1 text-sm" onClick={onPause} title="Pauzė (P)">
              ⏸
            </button>
            <button className="btn btn-ghost !px-2 !py-1 text-sm" onClick={onMute} title="Garsas">
              {muted ? '🔇' : '🔊'}
            </button>
          </div>
        </div>
      </div>

      {/* kairė: užsakymai */}
      <div className="absolute left-3 top-[104px] w-[236px]">
        <div className="glass dim pointer-events-auto rounded-2xl p-3">
          <div className="mb-2 flex items-center justify-between text-[11px] font-bold uppercase tracking-widest text-slate-300">
            <span>📥 Užsakymai</span>
            <span className="rounded-full bg-slate-700 px-2 py-0.5 text-[10px] text-slate-200">{g.orders.length}</span>
          </div>
          <div className="space-y-1.5">
            {g.orders.length === 0 && <div className="text-xs text-slate-400">Šiuo metu tuščia… Kava? ☕</div>}
            {g.orders.slice(0, 7).map((o) => {
              const left = o.deadline - g.t;
              const late = left < 0;
              const tight = left < 25;
              const printing = m.current === o.id && o.stage === 'queued';
              return (
                <button
                  key={o.id}
                  onClick={() => (o.stage === 'retouch' ? onGo('pc') : onGo('sorter'))}
                  className={`w-full rounded-lg border px-2 py-1.5 text-left transition hover:brightness-125 ${
                    late ? 'border-red-500/70 bg-red-950/50' : tight ? 'border-amber-500/60 bg-amber-950/40' : 'border-slate-600/60 bg-slate-800/60'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[12px] font-bold">
                    <span className="truncate">
                      {o.rush ? '🔥 ' : ''}
                      {o.client}
                    </span>
                    <span className={`shrink-0 tabular-nums ${late ? 'flash text-red-300' : tight ? 'text-amber-300' : 'text-slate-300'}`}>
                      {late ? 'VĖLUOJA' : `iki ${fmtTime(o.deadline)}`}
                    </span>
                  </div>
                  <div className="truncate text-[10.5px] text-slate-400">{o.label}</div>
                  <div className="mt-1 flex items-center gap-2 text-[10.5px]">
                    <span className={o.stage === 'retouch' ? 'text-fuchsia-300' : printing ? 'text-sky-300' : 'text-slate-300'}>
                      {o.stage === 'retouch' ? (o.kind === 'scan' ? '🔍 skenuoti' : '🎨 retušuoti') : printing ? '🖨️ spausdinama' : '⏳ eilėje'}
                    </span>
                    {o.kind !== 'scan' && (
                      <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-700">
                        <span className="block h-full bg-sky-400" style={{ width: `${(o.printed / o.prints) * 100}%` }} />
                      </span>
                    )}
                    {o.kind !== 'scan' && (
                      <span className="tabular-nums text-slate-400">
                        {o.printed}/{o.prints}
                      </span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* kairė apačia: mašina */}
      <div className="absolute bottom-3 left-3 w-[236px]">
        <div className="glass dim pointer-events-auto rounded-2xl p-3">
          <div className="mb-1 flex items-center justify-between">
            <span className="text-[11px] font-bold uppercase tracking-widest text-slate-300">Noritsu QSS-3201 SD</span>
          </div>
          <div className={`mb-2 text-sm font-black ${statusCol} ${blk && blk.code !== 'warm' ? 'flash' : ''}`}>{status}</div>
          <div className="space-y-1.5">
            <Gauge label={`Popierius`} v={(m.paper / m.paperMax) * 100} color="#e2e8f0" onClick={() => onGo('paper')} />
            <Gauge label="CD" v={m.cd} color="#d98a2b" onClick={() => onGo('chemCD')} />
            <Gauge label="BF" v={m.bf} color="#b45a22" onClick={() => onGo('chemBF')} />
            <Gauge label="STB" v={m.stb} color="#8fd3bd" onClick={() => onGo('chemSTB')} />
            <Gauge label="Sorteris" v={(m.sorter / m.sorterMax) * 100} color="#a78bfa" invert onClick={() => onGo('sorter')} />
          </div>
        </div>
      </div>

      {/* dešinė: laukiantys įvykiai */}
      <div className="absolute right-3 top-[112px] flex w-[290px] flex-col gap-2">
        {g.toasts
          .slice(-4)
          .reverse()
          .map((t) => (
            <div
              key={t.id}
              className={`slidein rounded-xl border px-3 py-2 text-[12.5px] font-semibold shadow-lg ${
                t.tone === 'good'
                  ? 'border-emerald-500/60 bg-emerald-950/85 text-emerald-100'
                  : t.tone === 'bad'
                    ? 'border-red-500/60 bg-red-950/85 text-red-100'
                    : t.tone === 'warn'
                      ? 'border-amber-500/60 bg-amber-950/85 text-amber-100'
                      : 'border-slate-500/60 bg-slate-900/85 text-slate-100'
              }`}
            >
              {t.icon ? <span className="mr-1">{t.icon}</span> : null}
              {t.text}
            </div>
          ))}
      </div>

      <div className="absolute bottom-3 right-3 flex w-[300px] flex-col gap-2">
        {g.pending.map((p) => {
          const left = Math.max(0, 1 - (g.clock - p.born) / p.ttl);
          const urgent = left < 0.3;
          return (
            <button
              key={p.id}
              onClick={() => (p.kind === 'mobile' ? onMobile(p) : onGo(p.station))}
              className={`slidein pointer-events-auto relative overflow-hidden rounded-xl border px-3 py-2 text-left shadow-xl transition hover:brightness-125 ${
                p.kind === 'phone' || p.kind === 'mobile'
                  ? 'border-fuchsia-400/70 bg-fuchsia-950/90'
                  : p.kind === 'girl'
                    ? 'border-pink-400/70 bg-pink-950/90'
                    : p.kind === 'mugs'
                      ? 'border-red-400/70 bg-red-950/90'
                      : 'border-teal-400/70 bg-teal-950/90'
              } ${urgent ? 'flash' : ''}`}
            >
              <div className="flex items-center gap-2">
                <span className={`text-2xl ${p.kind === 'phone' || p.kind === 'mobile' ? 'mk-call' : ''}`} style={p.kind === 'phone' || p.kind === 'mobile' ? { display: 'inline-block', animation: 'ringshake .35s linear infinite' } : undefined}>
                  {PENDING_ICON[p.kind]}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-black leading-tight">{p.who}</div>
                  <div className="text-[11px] leading-tight text-slate-300">{PENDING_TEXT[p.kind]}</div>
                </div>
                <span className="rounded-md bg-white/15 px-1.5 py-0.5 text-[10px] font-bold">{p.kind === 'mobile' ? 'ATSILIEPTI' : 'EITI'}</span>
              </div>
              <div className="absolute bottom-0 left-0 h-1 bg-white/70" style={{ width: `${left * 100}%` }} />
            </button>
          );
        })}
      </div>

      {/* veiksmo juosta */}
      <div className="absolute bottom-4 left-1/2 flex -translate-x-1/2 flex-col items-center gap-2">
        {g.activity ? (
          <div className="glass pop w-[340px] rounded-2xl px-4 py-3 text-center">
            <div className="text-sm font-bold">{g.activity.label}</div>
            <div className="mt-2 h-3 overflow-hidden rounded-full bg-slate-700">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400"
                style={{ width: `${(1 - g.activity.left / g.activity.dur) * 100}%` }}
              />
            </div>
            <div className="mt-1 text-[10px] text-slate-400">Mašina dirba toliau… bet problemos taip pat 😬</div>
          </div>
        ) : (
          <div className="rounded-full bg-black/45 px-4 py-1.5 text-[11px] font-semibold text-slate-200 backdrop-blur">
            Spausk ant objektų arba ant grindų · WASD / rodyklės – vaikščioti · E – sąveika · P – pauzė
          </div>
        )}
      </div>

      {/* lygio juosta */}
      {g.banner && (
        <div key={g.banner.text + g.banner.until} className="banner absolute left-1/2 top-[28%] -translate-x-1/2 text-center">
          <div className="rounded-3xl border-2 border-amber-300 bg-gradient-to-b from-amber-500 to-orange-700 px-12 py-4 shadow-2xl">
            <div className="text-5xl font-black tracking-wider text-white drop-shadow">{g.banner.text}</div>
            <div className="mt-1 text-sm font-bold text-amber-100">{g.banner.sub}</div>
          </div>
        </div>
      )}
    </div>
  );
}

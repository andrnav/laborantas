import type { Game } from '../game/game';
import { DAY_END, fmtTime } from '../game/game';

export function StartScreen({ onStart }: { onStart: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-auto bg-gradient-to-b from-[#060a18]/80 via-[#0b1226]/75 to-[#060a18]/90 p-4 backdrop-blur-[2px]">
      <div className="glass pop w-[min(920px,96vw)] rounded-[28px] p-6 text-white md:p-8">
        <div className="flex flex-col gap-6 md:flex-row">
          <div className="flex-1">
            <div className="mb-1 inline-block rounded-full border border-amber-300/60 bg-amber-500/20 px-3 py-1 text-[11px] font-black uppercase tracking-[0.25em] text-amber-200">Minilab simuliatorius</div>
            <h1 className="text-4xl font-black leading-[1.05] tracking-tight md:text-5xl">
              <span className="bg-gradient-to-r from-sky-300 via-white to-amber-200 bg-clip-text text-transparent">Fotolabas:</span>
              <br />
              Andriaus diena
            </h1>
            <p className="mt-3 text-[15px] leading-relaxed text-slate-300">
              Tu – <b className="text-sky-300">Andrius</b>, laborantas. Prie <b>Noritsu QSS-3201 SD</b> reikia spausdinti vis greičiau, bet mašina strigs, popierius baigsis, chemija pritrūks, skambins
              fotografai, kurjeriai belsis į duris, o merginos vis kvies „ateik pažiūrėti“…
            </p>
            <ul className="mt-4 space-y-1.5 text-[13.5px] text-slate-200">
              <li>🎨 <b>Retušuok</b> užsakymus kompiuteryje ir siųsk į mašiną – tada ji spausdina.</li>
              <li>📜🧪 <b>Keisk popierių</b>, <b>pilk / išpilk chemiją</b> (CD, BF, STB), <b>ištrauk strigusias nuotraukas</b>, rūšiuok sorterį.</li>
              <li>📞 Atsilieps Reginys, Česlovas, RV fotografai, Gytis (kadrai iki 17:00!).</li>
              <li>🚚 Omniva, Savex ir… Novakopa su sublimaciniais puodeliais 🏺💥</li>
              <li>😤 <b>Stresas</b> kyla nuolat. Kava ☕, WC 🚻, pokalbis su kolegėmis 💬 ar grynas oras 🌿 jį mažina – bet mašina tuo metu stovi!</li>
              <li>⚡ Kas porą valandų lygis kyla: mašina spausdina greičiau, užsakymų daugiau. Taškai – už kiekvieną atspaudą.</li>
            </ul>
          </div>
          <div className="w-full shrink-0 md:w-[290px]">
            <div className="rounded-2xl border border-slate-600/60 bg-slate-900/60 p-4">
              <div className="mb-2 text-[11px] font-bold uppercase tracking-widest text-slate-400">Komanda</div>
              <div className="space-y-2 text-sm">
                {[
                  ['👓', 'Andrius', 'tu, laborantas', '#7dd3fc'],
                  ['👩', 'Gabrielė', 'kviečia dažniausiai', '#f9a8d4'],
                  ['👱‍♀️', 'Paulina', 'garuoja vape', '#c4b5fd'],
                  ['👩‍🦰', 'Vakarė', 'rėmintoja, vaikšto', '#fdba74'],
                ].map(([i, n, r, c]) => (
                  <div key={n} className="flex items-center gap-3">
                    <span className="flex h-9 w-9 items-center justify-center rounded-full text-xl" style={{ background: c + '33', border: `1px solid ${c}` }}>
                      {i}
                    </span>
                    <div>
                      <div className="font-bold leading-tight" style={{ color: c }}>{n}</div>
                      <div className="text-[11px] text-slate-400">{r}</div>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-4 rounded-xl bg-slate-800/80 p-3 text-[12px] leading-relaxed text-slate-300">
                <b className="text-white">Valdymas:</b> spausk ant objektų ar grindų (Andrius nueis pats) arba <b>WASD / rodyklės</b>. <b>E</b> – sąveika su artimiausiu daiktu. <b>P</b> – pauzė.
              </div>
            </div>
            <button className="btn btn-green mt-4 w-full !py-4 text-lg" onClick={onStart}>
              ▶ Pradėti darbo dieną (09:00)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export function PauseScreen({ onResume }: { onResume: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/55 backdrop-blur-sm">
      <div className="glass pop rounded-3xl p-8 text-center text-white">
        <div className="text-5xl">☕</div>
        <h2 className="mt-2 text-3xl font-black">Pauzė</h2>
        <p className="mt-1 text-sm text-slate-300">Mašina laukia. Andrius geria kavą.</p>
        <button className="btn btn-green mt-5" onClick={onResume}>
          ▶ Tęsti
        </button>
      </div>
    </div>
  );
}

function Stat({ icon, label, v }: { icon: string; label: string; v: number | string }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-slate-800/70 px-3 py-2 text-sm">
      <span className="text-slate-300">
        {icon} {label}
      </span>
      <b className="tabular-nums">{v}</b>
    </div>
  );
}

function Stats({ game }: { game: Game }) {
  const s = game.stats;
  return (
    <div className="mt-4 grid grid-cols-2 gap-2 md:grid-cols-3">
      <Stat icon="🖨️" label="Atspausdinta" v={s.printed} />
      <Stat icon="✅" label="Užsakymai" v={s.orders} />
      <Stat icon="⏰" label="Pavėluota" v={s.late} />
      <Stat icon="🧻" label="Strigimai" v={s.jams} />
      <Stat icon="📜" label="Popieriaus ritiniai" v={s.paper} />
      <Stat icon="🧪" label="Chemijos pildymai" v={s.chem} />
      <Stat icon="☕" label="Kavos" v={s.coffee} />
      <Stat icon="🚻" label="WC" v={s.wc} />
      <Stat icon="🌿" label="Grynas oras" v={s.air} />
      <Stat icon="💬" label="Pokalbiai" v={s.chats} />
      <Stat icon="🚚" label="Siuntos / parašai" v={`${s.parcels} / ${s.signed}`} />
      <Stat icon="🏺" label="Sudaužyti puodeliai" v={s.mugs} />
    </div>
  );
}

export function BurnoutScreen({ game, onRestart }: { game: Game; onRestart: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-auto bg-red-950/80 p-4 backdrop-blur-sm">
      <div className="glass pop w-[min(760px,96vw)] rounded-3xl border-red-500/60 p-7 text-white">
        <div className="text-center">
          <div className="text-6xl">💥🤯</div>
          <h2 className="mt-2 text-4xl font-black text-red-300">Andrius sprogo!</h2>
          <p className="mx-auto mt-2 max-w-xl text-[15px] text-slate-200">{game.burnoutLine}</p>
          <div className="mt-3 text-sm text-slate-300">
            Laikas: <b>{fmtTime(game.t)}</b> · Diena {game.day} · Lygis {game.level}
          </div>
          <div className="mt-1 text-3xl font-black text-yellow-300">⭐ {game.score.toLocaleString('lt-LT')}</div>
        </div>
        <Stats game={game} />
        <div className="mt-5 text-center">
          <button className="btn btn-red !px-8 !py-4 text-lg" onClick={onRestart}>
            ↻ Bandyti dar kartą
          </button>
        </div>
      </div>
    </div>
  );
}

function rating(score: number, stress: number) {
  const s = score + (100 - stress) * 2;
  if (s > 3200) return ['Noritsu legenda 🏆', 'Net mašina tave gerbia.'];
  if (s > 2200) return ['Minilabo meistras 🥇', 'Merginos jau planuoja tau tortą.'];
  if (s > 1300) return ['Patyręs laborantas 🥈', 'Dar viena kava – ir būsi legenda.'];
  if (s > 600) return ['Laborantas 🥉', 'Išgyvenai! Tai jau pasiekimas.'];
  return ['Praktikantas 📎', 'Reikėjo daugiau kavos ir mažiau panikos.'];
}

export function DayEndScreen({ game, onNext, onRestart }: { game: Game; onNext: () => void; onRestart: () => void }) {
  const [r, sub] = rating(game.score, game.lastStress);
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center overflow-auto bg-emerald-950/70 p-4 backdrop-blur-sm">
      <div className="glass pop w-[min(760px,96vw)] rounded-3xl border-emerald-400/50 p-7 text-white">
        <div className="text-center">
          <div className="text-6xl">🌇</div>
          <h2 className="mt-2 text-4xl font-black text-emerald-300">Diena baigta – {fmtTime(DAY_END)}!</h2>
          <p className="mt-1 text-slate-300">Andrius išgyveno {game.day}-ąją darbo dieną. Gali eiti namo (ir miegoti).</p>
          <div className="mt-3 inline-block rounded-2xl bg-amber-500/20 px-5 py-2 text-xl font-black text-amber-200">{r}</div>
          <div className="mt-1 text-sm text-slate-300">{sub}</div>
          <div className="mt-2 text-3xl font-black text-yellow-300">⭐ {game.score.toLocaleString('lt-LT')}</div>
          <div className="text-xs text-slate-400">(įskaitant premiją už ramų nervų lygį: stresas {Math.round(game.lastStress)}%)</div>
        </div>
        <Stats game={game} />
        <div className="mt-5 flex flex-wrap justify-center gap-3">
          <button className="btn btn-green !px-6 !py-3" onClick={onNext}>
            ⚡ Kita diena (greičiau!)
          </button>
          <button className="btn btn-ghost !px-6 !py-3" onClick={onRestart}>
            ↻ Pradėti iš naujo
          </button>
        </div>
      </div>
    </div>
  );
}

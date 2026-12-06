import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { Game } from './game/game';
import type { ChemKey, GirlKey, Pending, StationId } from './game/game';
import { initAudio, isMuted, setMuted, sfx } from './game/audio';
import { makeCallDialog, makeChatDialog } from './game/dialogs';
import type { Dialog } from './game/dialogs';
import { Engine } from './three/engine';
import HUD from './ui/HUD';
import { ChemModal, ConsoleModal, DialogModal, JamModal, MugsModal, NovakopaModal, OmnivaModal, PaperModal, RetouchModal, SavexModal } from './ui/modals';
import { BurnoutScreen, DayEndScreen, PauseScreen, StartScreen } from './ui/screens';
import { PHOTO_URLS } from './ui/photos';

type ModalState =
  | null
  | { type: 'pc' }
  | { type: 'paper' }
  | { type: 'chem'; key: ChemKey }
  | { type: 'jam' }
  | { type: 'console' }
  | { type: 'dialog'; dialog: Dialog }
  | { type: 'omniva'; pid: number }
  | { type: 'savex'; pid: number }
  | { type: 'novakopa'; pid: number }
  | { type: 'mugs'; pid: number };

const CHEM_BY_STATION: Record<string, ChemKey> = { chemCD: 'cd', chemBF: 'bf', chemSTB: 'stb' };

export default function App() {
  const game = useMemo(() => new Game(), []);
  useSyncExternalStore(game.subscribe, game.getVersion);
  const hostRef = useRef<HTMLDivElement>(null);
  const engineRef = useRef<Engine | null>(null);
  const [modal, setModal] = useState<ModalState>(null);
  const [muted, setMutedState] = useState(isMuted());

  const say = (t: string, tone: 'info' | 'good' | 'bad' | 'warn' = 'info', icon?: string) => {
    game.toast(t, tone, icon);
    game.emit();
  };

  const answer = (p: Pending) => {
    game.resolve(p.id);
    game.stats.calls++;
    sfx.click();
    setModal({ type: 'dialog', dialog: makeCallDialog(game, p) });
  };

  const handleInteract = (id: StationId) => {
    const m = game.machine;
    switch (id) {
      case 'pc':
        setModal({ type: 'pc' });
        break;
      case 'phone': {
        const p = game.pending.find((x) => x.kind === 'phone');
        if (p) answer(p);
        else say('Telefonas tyli. Pasimėgauk tyla, kol gali…', 'info', '☎️');
        break;
      }
      case 'paper':
        if (m.paper <= m.paperMax * 0.6) setModal({ type: 'paper' });
        else say(`Popieriaus dar pakanka (${Math.round((m.paper / m.paperMax) * 100)}%). Keisk, kai bus mažiau.`, 'info', '📜');
        break;
      case 'chemCD':
      case 'chemBF':
      case 'chemSTB': {
        const k = CHEM_BY_STATION[id];
        if (m.dirty === k || m[k] <= 75) setModal({ type: 'chem', key: k });
        else say(`${k.toUpperCase()} bakelis pakankamai pilnas (${Math.round(m[k])}%).`, 'info', '🧪');
        break;
      }
      case 'jam':
        if (m.jam) setModal({ type: 'jam' });
        else say('Džiovykloje viskas gerai. Dar.', 'info', '🧻');
        break;
      case 'console':
        if (m.error) setModal({ type: 'console' });
        else say('Noritsu veikia gerai. Neliesk mygtukų, kol nereikia!', 'info', '🔧');
        break;
      case 'sorter':
        if (m.sorter > 0) game.sortPrints();
        else say('Sorteris tuščias. Spausdink daugiau!', 'info', '📦');
        break;
      case 'coffee':
      case 'wc':
      case 'outside':
        game.doBreak(id);
        break;
      case 'gabriele':
      case 'paulina':
      case 'vakare': {
        const key = id as GirlKey;
        if (game.away[key] && key === 'paulina') {
          say('Paulinos nėra – išėjo pagaruoti… 🌫️', 'info', '💨');
          break;
        }
        const p = game.pending.find((x) => x.kind === 'girl' && x.station === key);
        if (p) game.resolve(p.id);
        setModal({ type: 'dialog', dialog: makeChatDialog(key, !p) });
        break;
      }
      case 'entrance': {
        const p = game.pending.find((x) => x.kind === 'omniva' || x.kind === 'savex' || x.kind === 'novakopa' || x.kind === 'mugs');
        if (!p) say('Prie durų nieko nėra. Tik vėjas.', 'info', '🚪');
        else setModal({ type: p.kind as 'omniva' | 'savex' | 'novakopa' | 'mugs', pid: p.id });
        break;
      }
    }
  };
  const handleRef = useRef(handleInteract);
  handleRef.current = handleInteract;

  // 3D variklis
  useEffect(() => {
    const host = hostRef.current!;
    const engine = new Engine(host, game, PHOTO_URLS, { onInteract: (id) => handleRef.current(id) });
    engineRef.current = engine;
    (window as unknown as Record<string, unknown>).__dbg = { game, engine, Game };
    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, [game]);

  useEffect(() => {
    if (engineRef.current) engineRef.current.locked = !!modal;
  }, [modal]);

  // modalų uždarymas, kai situacija pasikeitė
  useEffect(() => {
    if (!modal) return;
    if (game.status === 'burnout' || game.status === 'dayend' || game.status === 'menu') {
      setModal(null);
      return;
    }
    if ('pid' in modal && !game.getPending(modal.pid)) setModal(null);
  });

  // klaviatūra
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if ((k === 'p' || k === 'escape') && !modal && (game.status === 'playing' || game.status === 'paused')) {
        game.togglePause();
      }
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, [game, modal]);

  const go = (id: StationId) => {
    if (modal || game.status !== 'playing') return;
    engineRef.current?.interact(id);
  };

  const close = useCallback(() => setModal(null), []);
  const st = game.status;

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#0b1020]">
      <div ref={hostRef} className="absolute inset-0" />
      {st !== 'menu' && (
        <HUD
          game={game}
          onGo={go}
          onMobile={(p) => !modal && game.status === 'playing' && answer(p)}
          onPause={() => game.togglePause()}
          muted={muted}
          onMute={() => {
            setMuted(!muted);
            setMutedState(!muted);
          }}
        />
      )}

      {modal?.type === 'pc' && <RetouchModal game={game} onClose={close} />}
      {modal?.type === 'paper' && <PaperModal game={game} onClose={close} />}
      {modal?.type === 'chem' && <ChemModal key={modal.key} game={game} k={modal.key} onClose={close} />}
      {modal?.type === 'jam' && <JamModal game={game} onClose={close} />}
      {modal?.type === 'console' && <ConsoleModal game={game} onClose={close} />}
      {modal?.type === 'dialog' && <DialogModal game={game} dialog={modal.dialog} onClose={close} />}
      {modal?.type === 'omniva' && <OmnivaModal game={game} pid={modal.pid} onClose={close} />}
      {modal?.type === 'savex' && <SavexModal game={game} pid={modal.pid} onClose={close} />}
      {modal?.type === 'novakopa' && <NovakopaModal game={game} pid={modal.pid} onClose={close} />}
      {modal?.type === 'mugs' && <MugsModal game={game} pid={modal.pid} onClose={close} />}

      {st === 'menu' && (
        <StartScreen
          onStart={() => {
            initAudio();
            game.start();
          }}
        />
      )}
      {st === 'paused' && <PauseScreen onResume={() => game.togglePause()} />}
      {st === 'burnout' && (
        <BurnoutScreen
          game={game}
          onRestart={() => {
            initAudio();
            game.start();
          }}
        />
      )}
      {st === 'dayend' && (
        <DayEndScreen
          game={game}
          onNext={() => game.nextDay()}
          onRestart={() => {
            game.start();
          }}
        />
      )}
    </div>
  );
}

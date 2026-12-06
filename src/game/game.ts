import { sfx } from './audio';

export type StationId =
  | 'pc'
  | 'phone'
  | 'paper'
  | 'chemCD'
  | 'chemBF'
  | 'chemSTB'
  | 'jam'
  | 'sorter'
  | 'console'
  | 'coffee'
  | 'wc'
  | 'outside'
  | 'gabriele'
  | 'paulina'
  | 'vakare'
  | 'entrance';

export type ChemKey = 'cd' | 'bf' | 'stb';
export type Tone = 'info' | 'good' | 'bad' | 'warn';
export type GirlKey = 'gabriele' | 'paulina' | 'vakare';
export type PendingKind = 'phone' | 'mobile' | 'girl' | 'omniva' | 'savex' | 'novakopa' | 'mugs';
export type OrderKind = 'print' | 'school' | 'scan';
export type GameStatus = 'menu' | 'playing' | 'paused' | 'burnout' | 'dayend';

export const DAY_START = 9 * 60;
export const DAY_END = 18 * 60;
export const DAY_REAL_SECONDS = 330;
export const MIN_PER_SEC = (DAY_END - DAY_START) / DAY_REAL_SECONDS;
export const PAPER_WIDTHS = [10, 12.7, 15, 20];
export const CHEM_LABEL: Record<ChemKey, string> = {
  cd: 'CD (spalvų developeris)',
  bf: 'BF (balinimas–fiksavimas)',
  stb: 'STB (stabilizatorius)',
};
export const GIRL_NAME: Record<GirlKey, string> = { gabriele: 'Gabrielė', paulina: 'Paulina', vakare: 'Vakarė' };
export const CHEM_STATION: Record<ChemKey, StationId> = { cd: 'chemCD', bf: 'chemBF', stb: 'chemSTB' };

export function fmtTime(t: number) {
  const m = Math.floor(t) % 60;
  const h = Math.floor(t / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export const rnd = (a: number, b: number) => a + Math.random() * (b - a);
export const rint = (a: number, b: number) => Math.floor(rnd(a, b + 1));
export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}
function wpick<T extends { w: number }>(arr: T[]): T {
  const sum = arr.reduce((s, x) => s + x.w, 0);
  let r = Math.random() * sum;
  for (const x of arr) {
    r -= x.w;
    if (r <= 0) return x;
  }
  return arr[arr.length - 1];
}
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

export interface Order {
  id: number;
  client: string;
  kind: OrderKind;
  label: string;
  prints: number;
  printed: number;
  stage: 'retouch' | 'queued' | 'done';
  deadline: number;
  quality: number;
  rush: boolean;
  bias: number;
  photo: number;
  late: boolean;
  defect: { b: number; k: number; c: number };
}

export interface Pending {
  id: number;
  kind: PendingKind;
  who: string;
  station: StationId;
  born: number;
  ttl: number;
  data: Record<string, unknown>;
}

export interface Toast {
  id: number;
  text: string;
  tone: Tone;
  born: number;
  icon?: string;
}

export interface Shout {
  id: number;
  who: 'andrius' | GirlKey | 'courier';
  text: string;
  until: number;
}

export interface Activity {
  kind: 'coffee' | 'wc' | 'outside' | 'chat' | 'sort' | 'parcel' | 'sign' | 'clean';
  label: string;
  dur: number;
  left: number;
}

export interface Outcome {
  reply: string;
  tone?: Tone;
  stress?: number;
  score?: number;
  dur?: number;
  act?: string;
}

export interface Attention {
  key: string;
  station: StationId;
  icon: string;
  text: string;
  level: 'info' | 'warn' | 'bad';
}

export interface Machine {
  paper: number;
  paperMax: number;
  needW: number;
  cd: number;
  bf: number;
  stb: number;
  dirty: ChemKey | null;
  jam: boolean;
  error: string | null;
  warm: number;
  sorter: number;
  sorterMax: number;
  timer: number;
  current: number | null;
  running: boolean;
  printed: number;
}

function newMachine(): Machine {
  return {
    paper: 70,
    paperMax: 70,
    needW: 10,
    cd: 92,
    bf: 88,
    stb: 95,
    dirty: null,
    jam: false,
    error: null,
    warm: 0,
    sorter: 0,
    sorterMax: 24,
    timer: 0,
    current: null,
    running: false,
    printed: 0,
  };
}

const SOURCES = [
  { name: 'Reginys', w: 2 },
  { name: 'Česlovas', w: 2 },
  { name: 'RV foto', w: 1 },
  { name: 'Gabrielė (kl.)', w: 2 },
  { name: 'Paulina (kl.)', w: 2 },
];
const PHOTO_LABELS = ['Vestuvių nuotraukos', 'Peizažų albumas', 'Portretai', 'Šeimos fotosesija', 'Augintinių nuotraukos'];
const SIZES = ['9×13', '10×15', '13×18', '15×21', '20×30'];

const BURNOUT_LINES = [
  'Andrius numetė peles, nusiėmė prijuostę ir išėjo į „Maximą“ nusipirkti ledų. Negrįžo.',
  'Andrius pradėjo šnekėtis su Noritsu. Noritsu neatsakė. Andrius pradėjo šaukti.',
  'Andrius paspaudė STOP ant visko, ką rado, ir išėjo „pakvėpuoti“. Dabar jis stebi debesis.',
  'Andrius perkalibravo save ir išsijungė. Reikia perkrauti (kavos).',
  'Skambutis, kurjeris, strigimas ir dar vienas skambutis – Andrius ištirpo kaip sublimacinis puodelis.',
];

export class Game {
  status: GameStatus = 'menu';
  clock = 0;
  t = DAY_START;
  day = 1;
  baseLevel = 1;
  level = 1;
  score = 0;
  stress = 20;
  orders: Order[] = [];
  pending: Pending[] = [];
  toasts: Toast[] = [];
  shouts: Shout[] = [];
  machine: Machine = newMachine();
  activity: Activity | null = null;
  cool = { coffee: 0, wc: 0, outside: 0 };
  bias: Record<string, number> = {};
  banner: { text: string; sub: string; until: number } | null = null;
  away: Record<string, boolean> = {};
  mugCrashes = 0;
  mugsOnFloor = false;
  parcelsOnCounter = 0;
  burnoutLine = '';
  lastStress = 0;
  stats = this.freshStats();

  private nextId = 1;
  private orderTimer = 3;
  private eventTimer = 14;
  private angryTimer = 16;
  private failTimer = 40;
  private novakopaCool = 60;
  private gytisCalls = 0;
  private notifyAcc = 0;
  private version = 0;
  private listeners = new Set<() => void>();
  private onDone: (() => void) | null = null;

  freshStats() {
    return {
      printed: 0,
      orders: 0,
      late: 0,
      coffee: 0,
      wc: 0,
      air: 0,
      chats: 0,
      calls: 0,
      missed: 0,
      parcels: 0,
      signed: 0,
      jams: 0,
      paper: 0,
      chem: 0,
      scans: 0,
      mugs: 0,
    };
  }

  subscribe = (cb: () => void) => {
    this.listeners.add(cb);
    return () => {
      this.listeners.delete(cb);
    };
  };
  getVersion = () => this.version;
  emit() {
    this.version++;
    this.listeners.forEach((l) => l());
  }

  // ---------- valdymas ----------
  start() {
    this.resetAll();
    this.status = 'playing';
    this.toast('Labas rytas, Andriau! Pirmas užsakymas jau laukia kompiuteryje.', 'info', '☀️');
    this.emit();
  }

  resetAll() {
    this.clock = 0;
    this.t = DAY_START;
    this.day = 1;
    this.baseLevel = 1;
    this.level = 1;
    this.score = 0;
    this.stress = 20;
    this.freshDay();
    this.stats = this.freshStats();
  }

  private freshDay() {
    this.orders = [];
    this.pending = [];
    this.toasts = [];
    this.shouts = [];
    this.machine = newMachine();
    this.activity = null;
    this.cool = { coffee: 0, wc: 0, outside: 0 };
    this.bias = {};
    this.banner = null;
    this.away = {};
    this.mugsOnFloor = false;
    this.parcelsOnCounter = 0;
    this.orderTimer = 2;
    this.eventTimer = 14;
    this.angryTimer = 16;
    this.failTimer = 40;
    this.novakopaCool = 55;
    this.gytisCalls = 0;
    this.onDone = null;
    // pirmas užsakymas iškart
    this.newOrder({ client: 'Gabrielė (kl.)' });
  }

  nextDay() {
    this.day++;
    this.baseLevel++;
    this.t = DAY_START;
    this.level = this.baseLevel;
    this.stress = Math.min(this.stress, 35);
    this.freshDay();
    this.status = 'playing';
    this.toast(`Nauja diena (${this.day}). Mašina dabar greitesnė – ir užsakymų daugiau!`, 'warn', '📅');
    this.banner = { text: `DIENA ${this.day}`, sub: `Greitis ×${this.speed().toFixed(1)}`, until: this.clock + 3 };
    this.emit();
  }

  togglePause() {
    if (this.status === 'playing') this.status = 'paused';
    else if (this.status === 'paused') this.status = 'playing';
    this.emit();
  }

  // ---------- pagalbinės ----------
  printInterval() {
    return Math.max(0.5, 1.7 / (1 + 0.14 * (this.level - 1)));
  }
  speed() {
    return 1.7 / this.printInterval();
  }

  toast(text: string, tone: Tone = 'info', icon?: string) {
    this.toasts.push({ id: this.nextId++, text, tone, born: this.clock, icon });
    if (this.toasts.length > 6) this.toasts.shift();
  }
  shout(who: Shout['who'], text: string, dur = 3.2) {
    this.shouts = this.shouts.filter((s) => s.who !== who);
    this.shouts.push({ id: this.nextId++, who, text, until: this.clock + dur });
  }
  addStress(n: number) {
    this.stress = clamp(this.stress + n, 0, 100);
    if (this.stress >= 100 && this.status === 'playing') this.burnout();
  }
  addScore(n: number) {
    this.score += Math.round(n);
  }

  private burnout() {
    this.status = 'burnout';
    this.burnoutLine = pick(BURNOUT_LINES);
    sfx.gameOver();
    this.emit();
  }

  private endDay() {
    this.status = 'dayend';
    const bonus = Math.round((100 - this.stress) * 4);
    this.score += bonus;
    this.lastStress = this.stress;
    sfx.good();
    this.emit();
  }

  // ---------- mašina ----------
  machineBlock(): { code: string; text: string; station: StationId } | null {
    const m = this.machine;
    if (m.error) return { code: 'error', text: `KLAIDA ${m.error}`, station: 'console' };
    if (m.warm > 0) return { code: 'warm', text: 'ŠILDOMA…', station: 'console' };
    if (m.jam) return { code: 'jam', text: 'POPIERIUS STRIGO', station: 'jam' };
    if (m.paper <= 0) return { code: 'paper', text: `NĖRA POPIERIAUS (${m.needW} cm)`, station: 'paper' };
    if (m.dirty) return { code: 'dirty', text: `UŽTERŠTA CHEMIJA: ${m.dirty.toUpperCase()}`, station: CHEM_STATION[m.dirty] };
    for (const k of ['cd', 'bf', 'stb'] as ChemKey[]) {
      if (m[k] <= 0) return { code: 'chem', text: `NĖRA CHEMIJOS: ${k.toUpperCase()}`, station: CHEM_STATION[k] };
    }
    if (m.sorter >= m.sorterMax) return { code: 'sorter', text: 'SORTERIS PILNAS', station: 'sorter' };
    return null;
  }

  attention(): Attention[] {
    const m = this.machine;
    const a: Attention[] = [];
    if (m.error) a.push({ key: 'err', station: 'console', icon: '🔧', text: `Klaida ${m.error}`, level: 'bad' });
    if (m.jam) a.push({ key: 'jam', station: 'jam', icon: '🧻', text: 'Strigo popierius!', level: 'bad' });
    if (m.paper <= 0) a.push({ key: 'paper', station: 'paper', icon: '📜', text: 'Pasibaigė popierius', level: 'bad' });
    else if (m.paper < 12) a.push({ key: 'paper', station: 'paper', icon: '📜', text: 'Popierius baigiasi', level: 'warn' });
    (['cd', 'bf', 'stb'] as ChemKey[]).forEach((k) => {
      const st = CHEM_STATION[k];
      if (m.dirty === k) a.push({ key: 'chem' + k, station: st, icon: '☣️', text: `${k.toUpperCase()} užterštas – išpilk!`, level: 'bad' });
      else if (m[k] <= 0) a.push({ key: 'chem' + k, station: st, icon: '🧪', text: `Pritrūko ${k.toUpperCase()}`, level: 'bad' });
      else if (m[k] < 18) a.push({ key: 'chem' + k, station: st, icon: '🧪', text: `${k.toUpperCase()} senka`, level: 'warn' });
    });
    if (m.sorter >= m.sorterMax) a.push({ key: 'sorter', station: 'sorter', icon: '📦', text: 'Sorteris pilnas', level: 'bad' });
    else if (m.sorter >= m.sorterMax * 0.7) a.push({ key: 'sorter', station: 'sorter', icon: '📦', text: 'Sorteris pildosi', level: 'warn' });
    const n = this.orders.filter((o) => o.stage === 'retouch').length;
    if (n > 0) a.push({ key: 'pc', station: 'pc', icon: '💻', text: `${n} laukia retušo`, level: n > 2 ? 'warn' : 'info' });
    return a;
  }

  private doPrint(o: Order) {
    const m = this.machine;
    o.printed++;
    m.paper--;
    m.cd -= 0.42;
    m.bf -= 0.34;
    m.stb -= 0.28;
    m.sorter++;
    m.printed++;
    this.stats.printed++;
    this.addScore(this.level);
    sfx.tick();
    if (m.paper <= 0) {
      m.paper = 0;
      m.needW = pick(PAPER_WIDTHS);
      this.toast(`Popierius baigėsi! Reikia ${m.needW} cm ritinio.`, 'bad', '📜');
      sfx.alarm();
    }
    (['cd', 'bf', 'stb'] as ChemKey[]).forEach((k) => {
      if (m[k] <= 0) {
        m[k] = 0;
        this.toast(`Pritrūko chemijos: ${k.toUpperCase()}!`, 'bad', '🧪');
        sfx.alarm();
      }
    });
    if (m.sorter >= m.sorterMax) {
      this.toast('Sorteris pilnas – išrūšiuok nuotraukas!', 'bad', '📦');
      sfx.alarm();
    }
    if (o.printed >= o.prints) this.completeOrder(o);
    else if (Math.random() < 0.008 + 0.003 * this.level) this.causeJam();
  }

  private causeJam() {
    const m = this.machine;
    if (m.jam) return;
    m.jam = true;
    this.stats.jams++;
    this.toast('Popierius užstrigo! Ištrauk sumaigytas nuotraukas.', 'bad', '🧻');
    this.shout('andrius', 'Vėl strigo…', 2.6);
    sfx.alarm();
  }

  private completeOrder(o: Order) {
    o.stage = 'done';
    this.stats.orders++;
    const onTime = this.t <= o.deadline;
    const bonus = Math.round((30 + o.prints * 1.6) * (0.5 + 0.5 * o.quality) * (onTime ? 1 : 0.4) * (o.rush ? 1.4 : 1));
    this.addScore(bonus);
    if (this.machine.current === o.id) this.machine.current = null;
    this.toast(`${o.client}: „${o.label}“ atspausdinta! +${bonus}${onTime ? '' : ' (pavėluota)'}`, onTime ? 'good' : 'warn', '🖨️');
    if (onTime) this.addStress(-2);
    sfx.good();
    this.orders = this.orders.filter((x) => x.id !== o.id);
  }

  // ---------- užsakymai ----------
  newOrder(opts: { client?: string; kind?: OrderKind; prints?: number; deadline?: number; rush?: boolean; label?: string } = {}) {
    const src = opts.client ?? wpick(SOURCES).name;
    const kind = opts.kind ?? 'print';
    const photo = rint(0, 4);
    const prints = opts.prints ?? (kind === 'school' ? rint(40, 56) : kind === 'scan' ? 6 : rint(8, 22));
    const label =
      opts.label ?? (kind === 'school' ? 'Mokyklinės nuotraukos' : kind === 'scan' ? 'Kadrų skenavimas' : `${PHOTO_LABELS[photo]} ${pick(SIZES)}`);
    const dl =
      opts.deadline ??
      this.t + clamp(105 + prints * 1.3 - this.level * 7, 55, 190);
    const bias = this.bias[src] ?? 0;
    const o: Order = {
      id: this.nextId++,
      client: src,
      kind,
      label,
      prints,
      printed: 0,
      stage: 'retouch',
      deadline: Math.min(dl, DAY_END + 30),
      quality: 1,
      rush: !!opts.rush,
      bias,
      photo,
      late: false,
      defect: {
        b: (Math.random() < 0.5 ? -1 : 1) * rnd(0.18, 0.48),
        k: (Math.random() < 0.5 ? -1 : 1) * rnd(0.05, 0.35),
        c: (Math.random() < 0.5 ? -1 : 1) * rnd(0.12, 0.5),
      },
    };
    this.orders.push(o);
    if (this.status === 'playing' && this.clock > 1) {
      const walkIn = src.endsWith('(kl.)');
      const who = walkIn ? `${src.replace(' (kl.)', '')} pakrovė užsakymą` : `Naujas užsakymas: ${src}`;
      this.toast(`${who} – ${label}${kind === 'scan' ? '' : ` (${prints} vnt.)`}`, 'info', '📥');
      sfx.warn();
    }
    return o;
  }

  setBias(client: string, v: number) {
    this.bias[client] = v;
    this.orders.forEach((o) => {
      if (o.client === client && o.stage === 'retouch') o.bias = v;
    });
  }

  rushClient(client: string) {
    const mine = this.orders.filter((o) => o.client === client && o.stage !== 'done');
    if (mine.length) {
      mine.forEach((o) => (o.rush = true));
    } else {
      this.newOrder({ client, rush: true, prints: rint(8, 14), deadline: this.t + 70 });
    }
  }

  submitRetouch(id: number, quality: number) {
    const o = this.orders.find((x) => x.id === id);
    if (!o || o.stage !== 'retouch') return;
    o.quality = quality;
    o.stage = 'queued';
    this.addScore(8 + quality * 12);
    sfx.good();
    if (quality > 0.9) this.toast('Spalvos tobulos! Net Česlovas nesiskųs.', 'good', '🎨');
    this.emit();
  }

  finishScan(id: number) {
    const o = this.orders.find((x) => x.id === id);
    if (!o) return;
    o.stage = 'done';
    this.stats.scans++;
    const onTime = this.t <= o.deadline;
    const bonus = onTime ? 90 : 35;
    this.addScore(bonus);
    this.addStress(onTime ? -6 : 3);
    this.toast(`${o.client}: kadrai nuskenuoti ir įkelti į serverį! +${bonus}${onTime ? '' : ' (pavėluota)'}`, onTime ? 'good' : 'warn', '☁️');
    sfx.good();
    this.orders = this.orders.filter((x) => x.id !== id);
    this.emit();
  }

  // ---------- mašinos priežiūra ----------
  loadPaper() {
    const m = this.machine;
    m.paper = m.paperMax;
    m.needW = pick(PAPER_WIDTHS);
    m.warm = Math.max(m.warm, 1.5);
    this.stats.paper++;
    this.addScore(12);
    this.toast('Popierius pakeistas. Spausdinam toliau!', 'good', '📜');
    sfx.good();
    this.emit();
  }
  setChem(k: ChemKey, level: number) {
    const m = this.machine;
    m[k] = level;
    if (m.dirty === k) m.dirty = null;
    this.stats.chem++;
    this.addScore(10);
    sfx.good();
    this.emit();
  }
  drainChem(k: ChemKey) {
    const m = this.machine;
    m[k] = 0;
    if (m.dirty === k) m.dirty = null;
    this.emit();
  }
  fixJam() {
    this.machine.jam = false;
    this.machine.warm = 2;
    this.addScore(20);
    this.toast('Strigimas sutvarkytas. Mašina kaista…', 'good', '🧻');
    sfx.good();
    this.emit();
  }
  resetMachine() {
    this.machine.error = null;
    this.machine.warm = 6;
    this.addScore(15);
    this.toast('Mašina perkraunama… palauk šiek tiek.', 'info', '🔧');
    sfx.good();
    this.emit();
  }
  sortPrints() {
    const m = this.machine;
    if (m.sorter <= 0) return;
    const n = m.sorter;
    this.startActivity('sort', 'Rūšiuoji nuotraukas į voketus…', 1.4 + n * 0.04, () => {
      this.machine.sorter = 0;
      this.addScore(n * 1.5);
      this.toast(`Išrūšiuota ${n} nuotr. į voketus (+${Math.round(n * 1.5)})`, 'good', '📦');
      sfx.paper();
    });
  }

  // ---------- veiklos ----------
  startActivity(kind: Activity['kind'], label: string, dur: number, onDone?: () => void) {
    if (this.activity) return false;
    this.activity = { kind, label, dur, left: dur };
    this.onDone = onDone ?? null;
    this.emit();
    return true;
  }

  private finishActivity() {
    const a = this.activity;
    if (!a) return;
    const done = this.onDone;
    this.activity = null;
    this.onDone = null;
    switch (a.kind) {
      case 'coffee':
        this.addStress(-28);
        this.stats.coffee++;
        this.toast('Kava išgerta ☕ Gyvenimas vėl gražus.', 'good', '☕');
        break;
      case 'wc':
        this.addStress(-22);
        this.stats.wc++;
        this.toast('Pabuvai WC. Trumpa ramybė… ir vėl į darbą.', 'good', '🚻');
        break;
      case 'outside':
        this.addStress(-32);
        this.stats.air++;
        this.toast('Gryno oro gurkšnis! Nervai sutvarkyti.', 'good', '🌿');
        break;
      default:
        break;
    }
    if (done) done();
    this.emit();
  }

  doBreak(kind: 'coffee' | 'wc' | 'outside'): boolean {
    if (this.activity) return false;
    if (this.cool[kind] > 0) {
      const lines = {
        coffee: 'Kavos aparatas dar šyla… (kantrybės)',
        wc: 'Ką tik buvai… dar nesinori.',
        outside: 'Ką tik buvai lauke – grynas oras dar kvepia.',
      };
      this.toast(lines[kind], 'warn');
      return false;
    }
    if (kind === 'coffee') {
      this.cool.coffee = 14;
      sfx.coffee();
      return this.startActivity('coffee', 'Geri kavą…', 3.6);
    }
    if (kind === 'wc') {
      this.cool.wc = 20;
      sfx.door();
      return this.startActivity('wc', 'WC… (kelios sekundės ramybės)', 4.2);
    }
    this.cool.outside = 26;
    sfx.door();
    return this.startActivity('outside', 'Lauke, kvėpuoji grynu oru…', 5);
  }

  applyOutcome(o: Outcome) {
    if (o.stress) this.addStress(o.stress);
    if (o.score) this.addScore(o.score);
    if (o.dur && o.dur > 0) {
      this.stats.chats++;
      this.startActivity('chat', o.act ?? 'Šnekatės…', o.dur);
    }
    if (o.tone === 'good') sfx.good();
    else if (o.tone === 'bad') sfx.bad();
    this.emit();
  }

  // ---------- laukiantys įvykiai ----------
  addPending(kind: PendingKind, who: string, station: StationId, ttl: number, data: Record<string, unknown> = {}) {
    const p: Pending = { id: this.nextId++, kind, who, station, born: this.clock, ttl, data };
    this.pending.push(p);
    this.emit();
    return p;
  }
  getPending(id: number) {
    return this.pending.find((p) => p.id === id);
  }
  resolve(id: number) {
    const pp = this.pending.find((p) => p.id === id);
    if (pp && pp.kind === 'omniva') this.parcelsOnCounter = 0;
    this.pending = this.pending.filter((p) => p.id !== id);
    this.emit();
  }
  hasPending(kind: PendingKind) {
    return this.pending.some((p) => p.kind === kind);
  }
  courierBusy() {
    return this.pending.some((p) => p.kind === 'omniva' || p.kind === 'savex' || p.kind === 'novakopa' || p.kind === 'mugs');
  }

  private expire(p: Pending) {
    this.stats.missed++;
    switch (p.kind) {
      case 'phone':
      case 'mobile':
        this.addStress(7);
        this.toast(`Praleistas skambutis: ${p.who} padėjo ragelį piktas.`, 'bad', '📞');
        break;
      case 'girl': {
        this.addStress(5);
        const lines = ['„Nu ir nereikia…“', '„Aš čia vienui viena šnekuosi…“', '„Gerai, gerai, spausdink savo…“'];
        this.shout(p.station as GirlKey, pick(lines), 3);
        this.toast(`${p.who} susigraudino, kad neatėjai.`, 'warn', '💬');
        break;
      }
      case 'omniva':
        this.parcelsOnCounter = 0;
        this.addStress(7);
        this.toast('Omniva kurjeris nusivylęs išvažiavo su siuntomis.', 'bad', '🚚');
        break;
      case 'savex':
        this.addStress(8);
        this.toast('Savex išvažiavo – niekas nepasirašė. Prisiminsi dar.', 'bad', '🚐');
        break;
      case 'novakopa':
        this.novakopaThrow(p.id, true);
        return;
      case 'mugs':
        this.addStress(10);
        this.mugsOnFloor = false;
        this.toast('Vakarė pati rinko šukes ir nebekalba su tavimi (pusdienį).', 'bad', '😤');
        break;
    }
    sfx.bad();
    this.pending = this.pending.filter((x) => x.id !== p.id);
  }

  novakopaThrow(id: number, auto = false) {
    this.pending = this.pending.filter((p) => p.id !== id);
    this.mugCrashes++;
    this.mugsOnFloor = true;
    this.stats.mugs++;
    sfx.crash();
    this.addStress(auto ? 6 : 3);
    this.toast('Novakopa kurjeris numetė dėžę su sublimaciniais puodeliais. DŽIAAANKS!', 'bad', '🏺');
    this.shout('courier', 'Čia jūsų puodeliai! 🏺', 2.5);
    this.addPending('mugs', 'Vakarė', 'entrance', 38, {});
    this.shout('vakare', 'KAS NUMETĖ SUBLIMACINIUS PUODELIUS?!', 4);
  }

  finishMugs(id: number, cleaned: boolean) {
    this.mugsOnFloor = false;
    this.pending = this.pending.filter((p) => p.id !== id);
    if (cleaned) {
      this.addScore(35);
      this.addStress(-2);
      this.toast('Šukės surinktos. Vakarė nusiramino (beveik).', 'good', '🧹');
    } else {
      this.addStress(6);
    }
    this.emit();
  }

  // ---------- generatoriai ----------
  private pendingCount() {
    return this.pending.length;
  }

  private spawnCall(): boolean {
    const phoneBusy = this.hasPending('phone');
    const mobileBusy = this.hasPending('mobile');
    const opts: { w: number; who: string; mobile: boolean }[] = [];
    if (!mobileBusy) opts.push({ w: 3, who: 'Reginys', mobile: true });
    if (!phoneBusy) {
      opts.push({ w: 2.6, who: 'Česlovas', mobile: false });
      opts.push({ w: 1.6, who: 'RV foto', mobile: false });
      if (this.t < 14.5 * 60 && this.gytisCalls < 2) opts.push({ w: 1.8, who: 'Gytis', mobile: false });
    }
    if (!opts.length) return false;
    const c = wpick(opts);
    if (c.who === 'Gytis') this.gytisCalls++;
    const data: Record<string, unknown> = { caller: c.who, wants: Math.random() < 0.5 ? 'darker' : 'lighter', variant: rint(0, 4) };
    this.addPending(c.mobile ? 'mobile' : 'phone', c.who, 'phone', c.mobile ? 24 : 28, data);
    return true;
  }

  private spawnGirl(): boolean {
    const free = (['gabriele', 'paulina', 'vakare'] as GirlKey[]).filter(
      (k) => !this.pending.some((p) => p.kind === 'girl' && p.station === k) && !this.away[k],
    );
    if (!free.length) return false;
    const c = wpick(free.map((k) => ({ k, w: k === 'gabriele' ? 5 : 2.5 })));
    this.addPending('girl', GIRL_NAME[c.k], c.k, 30, {});
    const lines =
      c.k === 'gabriele'
        ? ['Andriau, ateik pažiūrėti!', 'Andriau! Ateik čia!', 'Ateik, ką parodysiu!', 'Andriau, čia skubus reikalas. Beveik skubus.', 'Turi minutę? Turi, aš jau matau.']
        : c.k === 'paulina'
          ? ['Andriau, ateik pažiūrėti!', 'Ei, Andriau, trumpam!', 'Andriau, turiu tau parodyti vieną dalyką!', 'Ateik, kol Gabrielė negirdi!', 'Andriau, gelbėk, reikia tavo nuomonės!']
          : ['Andriau, ateik pakalbėti!', 'Ateik, ką pasakysiu!', 'Andriau, turiu naujienų iš rėminimo fronto.', 'Ateik trumpam, kol dar niekas neprašė skubiai!'];
    this.shout(c.k, pick(lines), 3.6);
    sfx.warn();
    return true;
  }

  private spawnCourier(): boolean {
    if (this.courierBusy()) return false;
    const opts = [
      { w: 3, k: 'omniva' as const },
      { w: 2.6, k: 'savex' as const },
      ...(this.novakopaCool <= 0 ? [{ w: 1.5, k: 'novakopa' as const }] : []),
    ];
    const c = wpick(opts);
    if (c.k === 'omniva') {
      this.addPending('omniva', 'Omniva', 'entrance', 38);
      this.parcelsOnCounter = rint(2, 4);
    }
    else if (c.k === 'savex') this.addPending('savex', 'Savex', 'entrance', 38);
    else {
      this.addPending('novakopa', 'Novakopa', 'entrance', 38);
      this.novakopaCool = 110;
    }
    sfx.doorbell();
    return true;
  }

  private spawnFailure() {
    const m = this.machine;
    if (m.jam || m.error || m.dirty) return;
    const opts = [
      { w: 3, k: 'jam' },
      { w: 2.2, k: 'error' },
      { w: 1.6, k: 'dirty' },
    ];
    const c = wpick(opts);
    if (c.k === 'jam') {
      if (!this.orders.some((o) => o.stage === 'queued')) return;
      this.causeJam();
    } else if (c.k === 'error') {
      m.error = pick(['E-1004 jutiklis', 'E-2211 lazeris', 'E-3050 džiovinimas', 'E-0412 ryšys su PC', 'E-7001 „kažkas“']);
      this.toast(`Mašina rodo klaidą ${m.error}. Reikia perkrauti.`, 'bad', '🔧');
      this.shout('andrius', 'Tik ne dabar…', 2.6);
      sfx.alarm();
    } else {
      m.dirty = pick(['cd', 'bf', 'stb']);
      this.toast(`Chemija ${m.dirty.toUpperCase()} užteršta! Išpilk ir pripilk naujos.`, 'bad', '☣️');
      sfx.alarm();
    }
  }

  private spawnEvent() {
    const cap = 3 + Math.min(2, Math.floor(this.level / 2));
    if (this.pendingCount() >= cap) return;
    const opts = [
      { w: 3.2, fn: () => this.spawnCall() },
      { w: 3.6, fn: () => this.spawnGirl() },
      { w: 1.9, fn: () => this.spawnCourier() },
    ];
    for (let i = 0; i < 3; i++) {
      const c = wpick(opts);
      if (c.fn()) return;
      opts.splice(opts.indexOf(c), 1);
      if (!opts.length) return;
    }
  }

  private girlsAngry() {
    const who = pick(['gabriele', 'paulina', 'vakare'] as GirlKey[]);
    const lines = [
      'Kodėl nespausdini?! Klientai laukia!',
      'Andriau, mašina stovi!!!',
      'Kur mano nuotraukos?! Kodėl tyli mašina?',
      'Ar tu miegi? Mašina nedirba!',
    ];
    this.shout(who, pick(lines), 3.4);
    this.addStress(2.5);
    this.toast(`${GIRL_NAME[who]}: „Mašina stovi!“`, 'bad', '😠');
    sfx.bad();
  }

  // ---------- pagrindinis ciklas ----------
  tick(dt: number) {
    if (this.status !== 'playing') return;
    this.clock += dt;
    this.t += dt * MIN_PER_SEC;
    const m = this.machine;

    // lygis
    const lvl = this.baseLevel + Math.floor((this.t - DAY_START) / 150);
    if (lvl > this.level) {
      this.level = lvl;
      this.banner = { text: `LYGIS ${lvl}`, sub: `Mašina greitėja ×${this.speed().toFixed(1)} – bet ir užsakymų daugiau!`, until: this.clock + 3.4 };
      this.toast(`LYGIS ${lvl}! Spausdinimas greitėja, tempas auga.`, 'warn', '⚡');
      sfx.levelUp();
    }

    (['coffee', 'wc', 'outside'] as const).forEach((k) => {
      if (this.cool[k] > 0) this.cool[k] -= dt;
    });
    this.novakopaCool -= dt;

    // veikla
    if (this.activity) {
      this.activity.left -= dt;
      if (this.activity.left <= 0) this.finishActivity();
    }

    // šildymas
    if (m.warm > 0) {
      m.warm -= dt;
      if (m.warm <= 0) m.warm = 0;
    }

    // spausdinimas
    const blk = this.machineBlock();
    if (!blk) {
      let cur = m.current != null ? this.orders.find((o) => o.id === m.current && o.stage === 'queued') : undefined;
      if (!cur) {
        const q = this.orders
          .filter((o) => o.stage === 'queued')
          .sort((a, b) => Number(b.rush) - Number(a.rush) || a.id - b.id);
        cur = q[0];
        m.current = cur ? cur.id : null;
      }
      if (cur) {
        m.running = true;
        m.timer += dt;
        const iv = this.printInterval();
        let guard = 0;
        while (m.timer >= iv && guard++ < 3) {
          m.timer -= iv;
          const c2 = this.orders.find((o) => o.id === m.current && o.stage === 'queued');
          if (!c2) break;
          this.doPrint(c2);
          if (this.machineBlock()) break;
        }
      } else {
        m.running = false;
        m.timer = 0;
      }
    } else {
      m.running = false;
    }

    // užsakymų generavimas
    this.orderTimer -= dt;
    if (this.orderTimer <= 0) {
      this.orderTimer = (36 / (1 + 0.12 * (this.level - 1))) * rnd(0.7, 1.3);
      const active = this.orders.filter((o) => o.stage !== 'done').length;
      if (active < 7) this.newOrder();
    }

    // įvykiai
    this.eventTimer -= dt;
    if (this.eventTimer <= 0) {
      this.eventTimer = (19 / (1 + 0.1 * (this.level - 1))) * rnd(0.7, 1.3);
      this.spawnEvent();
    }
    this.failTimer -= dt;
    if (this.failTimer <= 0) {
      this.failTimer = (60 / (1 + 0.08 * (this.level - 1))) * rnd(0.7, 1.3);
      this.spawnFailure();
    }

    // pasibaigęs laikas
    for (const p of [...this.pending]) {
      if (this.clock - p.born > p.ttl) this.expire(p);
    }

    // vėluojantys užsakymai
    for (const o of this.orders) {
      if (o.stage !== 'done' && !o.late && this.t > o.deadline) {
        o.late = true;
        this.stats.late++;
        this.addStress(4);
        this.toast(`Vėluoja: ${o.client} – ${o.label}!`, 'bad', '⏰');
        sfx.bad();
      }
    }

    // merginų pyktis
    const waiting = this.orders.some((o) => o.stage === 'queued');
    const toRetouch = this.orders.filter((o) => o.stage === 'retouch' && o.kind !== 'scan').length;
    const idle = !m.running && (waiting || toRetouch > 0);
    this.angryTimer -= dt;
    if (idle && this.angryTimer <= 0) {
      this.angryTimer = 17;
      this.girlsAngry();
    } else if (!idle && this.angryTimer < 8) {
      this.angryTimer = 8;
    }

    // stresas
    let rate = 0.12 + 0.03 * this.level;
    if (blk && blk.code !== 'warm' && waiting) rate += 0.6;
    else if (!m.running && waiting) rate += 0.35;
    else if (!m.running && toRetouch > 0) rate += 0.28;
    for (const p of this.pending) rate += p.kind === 'phone' || p.kind === 'mobile' ? 0.3 : 0.15;
    this.addStress(rate * dt);

    // laikas pasibaigė
    if (this.t >= DAY_END && this.status === 'playing') this.endDay();

    // toastai / šūksniai
    this.toasts = this.toasts.filter((x) => this.clock - x.born < 7);
    this.shouts = this.shouts.filter((x) => x.until > this.clock);
    if (this.banner && this.banner.until < this.clock) this.banner = null;

    this.notifyAcc += dt;
    if (this.notifyAcc > 0.1) {
      this.notifyAcc = 0;
      this.emit();
    }
  }
}

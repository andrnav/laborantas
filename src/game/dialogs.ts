import type { Game, GirlKey, Outcome, Pending } from './game';
import { DAY_END, fmtTime, pick, rint } from './game';

export interface DialogOption {
  text: string;
  run: (g: Game) => Outcome;
}
export interface Dialog {
  name: string;
  role: string;
  icon: string;
  color: string;
  text: string;
  options: DialogOption[];
}

// ---------- Skambučiai ----------
export function makeCallDialog(g: Game, p: Pending): Dialog {
  const caller = String(p.data.caller ?? p.who);
  const variant = Number(p.data.variant ?? 0);

  if (caller === 'Reginys') {
    const texts = [
      'Andriau, labas, čia Reginys! Ar mano nuotraukos jau atspausdintos? Klientė stovi priešais mane ir žiūri taip… Spausk greičiau, prašau!',
      'Andriau, čia vėl aš, Reginys! Man tos nuotraukos reikia VAKAR. Gali spausdinti greičiau?',
      'Labas, Andriau! Reginys. Jeigu dar nespausdini – pradėk, jeigu spausdini – spausk greičiau. 🙏',
    ];
    return {
      name: 'Reginys',
      role: 'fotografė · asmeninis telefonas 📱',
      icon: '👩‍🎤',
      color: '#ec4899',
      text: texts[variant % texts.length],
      options: [
        {
          text: 'Jau lekia iš mašinos, Reginy!',
          run: (gg) => {
            gg.rushClient('Reginys');
            return { reply: 'Ačiū, tu auksinis! Su manim skubios užsakymas pirmas eilėje.', tone: 'good', stress: -4, score: 15 };
          },
        },
        {
          text: 'Reginy, eilė. Visi skuba.',
          run: () => ({ reply: '„Aišku… Paskui dar paskambinsiu.“ *Pyp-pyp-pyp*', tone: 'bad', stress: 7 }),
        },
        {
          text: 'Gal ateik ir pati paspausk START?',
          run: (gg) => {
            gg.rushClient('Reginys');
            return { reply: 'Hahaha, labai juokinga. Gerai, gerai – tik spausk!', tone: 'good', stress: -6, score: 8 };
          },
        },
      ],
    };
  }

  if (caller === 'Česlovas') {
    const darker = p.data.wants === 'darker';
    const want = darker ? -0.17 : 0.17;
    const right = (gg: Game): Outcome => {
      gg.setBias('Česlovas', want);
      return {
        reply: darker ? 'Va, tas kitas reikalas! Tamsiau – ir tiek.' : 'Super! Dabar bent matyti, kad žmonės turi veidus.',
        tone: 'good',
        stress: -4,
        score: 18,
      };
    };
    const wrong = (gg: Game): Outcome => {
      gg.setBias('Česlovas', -want);
      return {
        reply: darker ? 'Aš sakiau TAMSIAU! Dar šviesiau padarysi?!' : 'Aš sakiau ŠVIESIAU! Ar tu mane girdi?',
        tone: 'bad',
        stress: 6,
      };
    };
    return {
      name: 'Česlovas',
      role: 'fotografas · laboratorijos telefonas ☎️',
      icon: '🧔',
      color: '#f59e0b',
      text: darker
        ? 'Čia Česlovas. Tos paskutinės nuotraukos buvo per šviesios. Spausk man TAMSIAU, girdi?'
        : 'Čia Česlovas. Tos paskutinės nuotraukos tokios tamsios, kad matau tik savo atspindį. Spausk man ŠVIESIAU!',
      options: [
        { text: 'Gerai, darysiu tamsiau.', run: darker ? right : wrong },
        { text: 'Gerai, darysiu šviesiau.', run: darker ? wrong : right },
        {
          text: 'O ar tavo monitorius sukalibruotas?',
          run: () => ({ reply: '„Čia tu man dabar rimtai?!“ Klik. Padėjo ragelį.', tone: 'bad', stress: 5 }),
        },
      ],
    };
  }

  if (caller === 'RV foto') {
    return {
      name: 'RV fotografai',
      role: 'mokyklų fotografai · ☎️',
      icon: '📸',
      color: '#22c55e',
      text: 'Čia RV fotografai. Kada nuskenuosi mūsų kadrus? Ir kada mokyklines nuotraukas pagaminsi? Mokyklos jau skambina mums!',
      options: [
        {
          text: 'Mokyklines pagaminsiu šiandien!',
          run: (gg) => {
            gg.newOrder({ client: 'RV foto', kind: 'school', rush: false, deadline: Math.min(gg.t + 190, DAY_END - 10) });
            return { reply: 'Šaunuolis! Tuoj atsiųsiu failus. (Žinok, jų tik… 400.)', tone: 'good', stress: 4, score: 10 };
          },
        },
        {
          text: 'Kadrus nuskenuosiu po pietų.',
          run: (gg) => {
            gg.newOrder({ client: 'RV foto', kind: 'scan', deadline: gg.t + 150 });
            return { reply: 'Gerai, laukiam. Nepamiršk įkelti į serverį!', tone: 'good', stress: 1, score: 8 };
          },
        },
        {
          text: 'Nežinau, spausdinu be sustojimo!',
          run: () => ({ reply: '„Reikės paskambinti dar kartą…“ *atsidūsta*', tone: 'bad', stress: 7 }),
        },
      ],
    };
  }

  // Gytis
  const dl = g.t < 17 * 60 - 30 ? 17 * 60 : g.t + 45;
  const mk = (gg: Game) => gg.newOrder({ client: 'Gytis', kind: 'scan', deadline: dl, label: 'Kadrų skenavimas (iki 17:00)' });
  return {
    name: 'Gytis',
    role: 'fotografas · ☎️',
    icon: '🧑‍💼',
    color: '#38bdf8',
    text: `Čia Gytis. Įkėliau skanus. Nuskenuoti prašo kadrus, būtinai iki ${fmtTime(dl)}! Ir nepamiršk įkelti į serverį!`,
    options: [
      {
        text: `Supratau, iki ${fmtTime(dl)} būtinai!`,
        run: (gg) => {
          mk(gg);
          return { reply: 'Puiku, tu mano gelbėtojas. Aš nueinu pietų.', tone: 'good', stress: 3, score: 8 };
        },
      },
      {
        text: 'O kur tu įkėlei, aš nematau…',
        run: (gg) => {
          mk(gg);
          return { reply: '„Aplanke „SKANAI“. Ne, „SKANAI_NAUJI“. Ne, „NAUJI_2“…“', tone: 'warn', stress: 6 };
        },
      },
      {
        text: 'Šiandien nespėsiu, atsiprašau.',
        run: () => ({ reply: '„Ką?! Ką?!“ Klik. Gytis labai nepatenkintas.', tone: 'bad', stress: 10 }),
      },
    ],
  };
}

// ---------- Merginų pokalbiai ----------
interface ChatSeed {
  text: string;
  options: { t: string; reply: string; relief: number; dur: number; tone?: 'good' | 'bad' | 'warn' }[];
}

const CHATS: Record<GirlKey, ChatSeed[]> = {
  gabriele: [
    {
      text: 'Andriau, ateik pažiūrėti! Klientas atsiuntė nuotrauką, kur visi užsimerkę. Ką darom?',
      options: [
        { t: 'Parodyk, pažiūrėsiu…', reply: 'Hahaha, žiūrėk, ta teta tiesiog miega stovėdama!', relief: 16, dur: 4 },
        { t: 'Spausdinam kaip yra.', reply: 'Tada klientas skųsis, bet tegul…', relief: 7, dur: 1.6 },
        { t: 'Neturiu laiko, mašina stovi!', reply: 'Oi, atsiprašau, kad egzistuoju…', relief: -3, dur: 0.8, tone: 'bad' },
      ],
    },
    {
      text: 'Ar girdėjai, ką Paulina vakar pasakė?! Ji sėdi tiesiai prieš mane, bet tau papasakosiu pirmai!',
      options: [
        { t: 'Pasakok viską!', reply: 'Ir tada ji sako… (ir kalba, kalba, kalba) 😂', relief: 22, dur: 6 },
        { t: 'Trumpai prašau.', reply: 'Gerai, trumpai: viskas baisu. 😄', relief: 12, dur: 3 },
        { t: 'Vėliau, spausdinu.', reply: '„Nu gerai…“ nusiviltusi.', relief: -2, dur: 0.8, tone: 'bad' },
      ],
    },
    {
      text: 'Andriau, aš atnešiau sausainių! Ateik paragauti, kol Vakarė nesuvalgė visų.',
      options: [
        { t: 'Imu du!', reply: 'Mmm, dar šilti. Stresas mažėja…', relief: 18, dur: 3, tone: 'good' },
        { t: 'Imu vieną ir bėgu.', reply: 'Na bent vieną! 🍪', relief: 10, dur: 1.4 },
        { t: 'Aš dietoje.', reply: 'Tu? Dietoje? Su Noritsu?!', relief: 4, dur: 1.2 },
      ],
    },
    {
      text: 'Žiūrėk, mano monitorius vėl rodo violetinę spalvą! Ateik, nustatyk man, nes aš čia nieko nesuprantu.',
      options: [
        { t: 'Perkalibruosiu.', reply: 'Tu mano ekspertas! Dabar spalvos kaip iš žurnalo.', relief: 10, dur: 3.4, tone: 'good' },
        { t: 'Perkrauk kompą.', reply: 'Aaa, tai ir viskas? Ačiū!', relief: 8, dur: 1.4 },
        { t: 'Čia ne monitorius, čia tavo akys.', reply: 'Hahaha, labai originalu.', relief: 5, dur: 1.4 },
      ],
    },
    {
      text: 'Pažiūrėk, kokį šuniuką klientė atsinešė nuotraukai! Ateik, nes verta!',
      options: [
        { t: 'Aww, koks mielas!', reply: 'Ar matai tas ausis?! Aš tuoj apsiverksiu. 🐶', relief: 20, dur: 3.6, tone: 'good' },
        { t: 'Gal paglostyti leis?', reply: 'Klausk savininkės, ji šalia!', relief: 15, dur: 4 },
      ],
    },
  ],
  paulina: [
    {
      text: 'Andriau, ateik pažiūrėti, ar šitas užsakymas gerai sudėtas? Aš nelabai suprantu…',
      options: [
        { t: 'Parodyk, žiūrėsim kartu.', reply: 'Ai, dabar viskas aišku. Dėkui!', relief: 10, dur: 3 },
        { t: 'Viskas gerai, nesijaudink.', reply: 'Tikrai? Na gerai, tikiu tavim!', relief: 7, dur: 1.4 },
        { t: 'Paklausk Gabrielės.', reply: 'Nu ačiū, labai padėjai.', relief: 1, dur: 0.8, tone: 'bad' },
      ],
    },
    {
      text: 'Žiūrėk, naujas vape skonis – arbūzas! Pauostyk, ateik! 🍉',
      options: [
        { t: 'Mmm, kvepia vasara…', reply: 'Aš sakiau! Čia geriausias, jei nori – duosiu patraukti.', relief: 14, dur: 3, tone: 'good' },
        { t: 'Aš nerūkau, bet kvepia gerai.', reply: 'Ir aš nerūkau, aš tik… garuoju. 😅', relief: 11, dur: 2.4 },
        { t: 'Aš čia su Noritsu, ne su garais.', reply: 'Na gerai, gerai…', relief: 2, dur: 1 },
      ],
    },
    {
      text: 'Andriau, klientas klausia: ar galima viską iki rytojaus? Aš nežinau ką sakyti!',
      options: [
        { t: 'Sakyk: „Galime“.', reply: 'Tikrai? Kaip gerai, tu tikrai pavargsi…', relief: 3, dur: 1.6 },
        { t: 'Sakyk: „Priklauso nuo mašinos“.', reply: 'Aha, kaip visada – nuo Noritsu priklauso viskas.', relief: 12, dur: 2.4, tone: 'good' },
        { t: 'Sakyk: „Po savaitės“.', reply: 'Ha ha ha, ne, to nesakysiu!', relief: 14, dur: 2.2 },
      ],
    },
  ],
  vakare: [
    {
      text: 'Andriau, ar tinka šitas rėmelis? Klientė nori, kad atrodytų „brangiai, bet pigiai“.',
      options: [
        { t: 'Tobulas! Brangiai ir pigiai.', reply: 'Aš irgi taip galvoju. Eisiu rėminti.', relief: 14, dur: 3, tone: 'good' },
        { t: 'Gal tas juodas?', reply: 'Juodas jau per brangus, bet gerai, pasiūlysiu.', relief: 9, dur: 2 },
        { t: 'Aš tik laborantas, nesuprantu.', reply: 'Tu nesupranti, bet žiūri kaip meistras.', relief: 8, dur: 1.4 },
      ],
    },
    {
      text: 'Einam kartu pakvėpuoti? Aš jau penktą kavą geriu, kitaip neišgyvensiu.',
      options: [
        { t: 'Einam, penkios minutės!', reply: 'Va ir gerai. Čia mums abiem reikia.', relief: 22, dur: 5.5, tone: 'good' },
        { t: 'Aš jau buvau neseniai.', reply: 'Na gerai, aš viena…', relief: 6, dur: 1.4 },
        { t: 'Nueik pas Paulina – ji su vape.', reply: 'Paulina vėl garuoja, aš to nemėgstu!', relief: 3, dur: 1.4 },
      ],
    },
    {
      text: 'Ar nematei mano matuoklės? Vėl kažkas pasiėmė, aš kai tik atsisuku – nėra!',
      options: [
        { t: 'Matau – po lipniąja juosta.', reply: 'Va! Ačiū, tu akylas!', relief: 10, dur: 2.4, tone: 'good' },
        { t: 'Nematau, nežinau.', reply: 'Aš žinau, kad čia Gabrielė…', relief: 6, dur: 1.6 },
        { t: 'Gal paimk kitą?', reply: 'Kitos neturiu, aš viską prarandu… 😤', relief: 2, dur: 1.2 },
      ],
    },
  ],
};

export function makeChatDialog(who: GirlKey, voluntary: boolean): Dialog {
  const seed = pick(CHATS[who]);
  const info: Record<GirlKey, { name: string; role: string; icon: string; color: string }> = {
    gabriele: { name: 'Gabrielė', role: 'prie kompiuterio · šnekanti', icon: '👩', color: '#f472b6' },
    paulina: { name: 'Paulina', role: 'prie kompiuterio · garuojanti', icon: '👱‍♀️', color: '#a78bfa' },
    vakare: { name: 'Vakarė', role: 'rėminimo meistrė', icon: '👩‍🦰', color: '#fb923c' },
  };
  const d = info[who];
  return {
    ...d,
    text: voluntary ? `${d.name} nustebo, kad pats atėjai. „Ei, Andriau! ${seed.text}“` : seed.text,
    options: seed.options.map((o) => ({
      text: o.t,
      run: (): Outcome => ({
        reply: o.reply,
        tone: o.tone ?? (o.relief >= 12 ? 'good' : o.relief < 0 ? 'bad' : 'warn'),
        stress: -o.relief,
        score: o.relief > 8 ? 6 : 0,
        dur: o.dur,
        act: `Šnekatės su ${d.name}…`,
      }),
    })),
  };
}

export const OMNIVA_LINES = [
  'Labas! Omniva. Ar galit paimti siuntas anksčiau? Aš labai skubu, dar pusė miesto laukia.',
  'Omniva čia. Siuntos jau paruoštos? Galiu paimti dabar, nes po to man kamštis…',
];
export const SAVEX_LINES = [
  'Savex atvažiavo! Ateikit pasirašyti, aš čia dvigubai pastatęs mašiną!',
  'Savex! Gavote prekių – prašom pasirašyti čia, čia ir dar čia.',
];
export const randOmniva = () => pick(OMNIVA_LINES);
export const randSavex = () => pick(SAVEX_LINES);
export const parcelCount = () => rint(2, 6);

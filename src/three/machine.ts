import * as THREE from 'three';
import type { ChemKey, Game } from '../game/game';
import { mat } from './characters';
import { box, cyl, M, plane, Stations } from './kit';
import { labelTexture, makeCanvas, noritsuLogo, toTex } from './textures';

interface Print {
  mesh: THREE.Mesh;
  t: number;
}

export interface MachineView {
  group: THREE.Group;
  update(dt: number, g: Game, time: number): void;
  spawnPrint(photo: number): void;
  smokeSpot: THREE.Vector3;
  lampRed: THREE.PointLight;
}

const CHEM_COLOR: Record<ChemKey, number> = { cd: 0xc4791f, bf: 0x8f3f15, stb: 0x9fd8c4 };

export function buildMachine(parent: THREE.Object3D, st: Stations, photos: THREE.Texture[]): MachineView {
  const g = new THREE.Group();
  parent.add(g);
  const FZ = -4.1; // priekinė plokštuma

  const bodyM = mat(0xe4e7e4, 0.42, 0.08);
  const trimM = mat(0x1c2740, 0.4, 0.3);
  const panelM = mat(0xd3d8dc, 0.45, 0.15);

  // ---- A skyrius: spausdintuvas ----
  const A = new THREE.Group();
  g.add(A);
  box(A, 2.2, 1.55, 1.9, bodyM, -3.5, 0.775, -5.05);
  box(A, 2.24, 0.1, 1.94, trimM, -3.5, 0.05, -5.05);
  box(A, 2.0, 0.05, 1.7, panelM, -3.5, 1.575, -5.0);
  box(A, 2.2, 0.28, 0.9, bodyM, -3.5, 1.69, -5.55);
  box(A, 2.0, 0.02, 0.02, M.darkgrey, -3.5, 1.35, FZ + 0.005);
  box(A, 0.02, 0.9, 0.02, M.darkgrey, -2.62, 0.9, FZ + 0.005);
  // logotipas
  const logoM = new THREE.MeshStandardMaterial({ map: noritsuLogo(), roughness: 0.5 });
  const logo = plane(A, 1.35, 0.34, logoM, -3.65, 1.46, FZ + 0.006);
  logo.castShadow = false;
  // popieriaus kasetė
  const drawer = new THREE.Group();
  A.add(drawer);
  box(drawer, 1.35, 0.34, 0.16, mat(0x3b4452, 0.45, 0.3), -3.6, 0.48, FZ + 0.06);
  cyl(drawer, 0.025, 0.025, 1.1, M.chrome, -3.6, 0.5, FZ + 0.17).rotation.z = Math.PI / 2;
  const plate = plane(drawer, 0.5, 0.1, new THREE.MeshStandardMaterial({ map: labelTexture('PAPER MAGAZINE', 512, 100, '#fcd34d', '#111', 'bold 52px Arial') }), -3.0, 0.62, FZ + 0.145);
  plate.castShadow = false;
  st.tag(drawer, 'paper');
  // papildomos Noritsu QSS 3201SD priekinės detalės: kasetės, aptarnavimo dangčiai ir ventiliacija
  const cassetteMat = mat(0xb9c1c8, 0.48, 0.18);
  const cassetteDark = mat(0x303b49, 0.5, 0.25);
  // Apatinė popieriaus kasetė ir jos fiksavimo rankena
  box(A, 1.48, 0.22, 0.28, cassetteMat, -3.55, 0.23, FZ + 0.17);
  box(A, 1.18, 0.045, 0.035, cassetteDark, -3.55, 0.35, FZ + 0.325);
  box(A, 0.42, 0.055, 0.045, M.chrome, -3.55, 0.19, FZ + 0.34);
  // Kasetės pločio žymėjimas
  const widthLabel = plane(A, 0.46, 0.13, new THREE.MeshBasicMaterial({ map: labelTexture('10×15 / 15×21', 512, 144, '#263449', '#f8fafc', 'bold 42px Arial') }), -3.55, 0.48, FZ + 0.19);
  widthLabel.castShadow = false;
  // Aptarnavimo dangčiai su atskyrimo siūlėmis
  box(A, 0.52, 0.48, 0.025, panelM, -4.28, 0.88, FZ + 0.018);
  box(A, 0.025, 0.38, 0.018, cassetteDark, -4.02, 0.88, FZ + 0.035, false);
  box(A, 0.025, 0.38, 0.018, cassetteDark, -4.54, 0.88, FZ + 0.035, false);
  cyl(A, 0.018, 0.018, 0.12, M.chrome, -4.28, 0.88, FZ + 0.055).rotation.x = Math.PI / 2;
  // Ventiliacijos grotelės šone
  for (let i = 0; i < 8; i++) {
    box(A, 0.34, 0.018, 0.018, cassetteDark, -2.72, 0.55 + i * 0.075, -5.98, false);
  }
  // Įspėjamasis lipdukas prie techninio skyriaus
  const warning = plane(A, 0.24, 0.16, new THREE.MeshBasicMaterial({ map: labelTexture('HOT', 256, 160, '#facc15', '#111827', 'bold 78px Arial') }), -4.28, 1.18, FZ + 0.04);
  warning.castShadow = false;

  // ekspozicijos langas
  box(A, 1.0, 0.36, 0.03, M.black, -3.6, 0.98, FZ + 0.01);
  const stripM = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, emissive: 0x3b82f6, emissiveIntensity: 0.4 });
  const strip = box(A, 0.9, 0.035, 0.02, stripM, -3.6, 0.98, FZ + 0.03, false);
  strip.castShadow = false;
  // konsolė
  const consoleG = new THREE.Group();
  A.add(consoleG);
  const cp = box(consoleG, 0.48, 0.5, 0.08, M.navy, -2.85, 1.0, FZ + 0.04);
  cp.rotation.x = -0.12;
  const btnCols = [0xdc2626, 0xf5b301, 0x16a34a];
  const btnLabels = ['STOP', 'RESET', 'START'];
  btnCols.forEach((c, i) => {
    cyl(consoleG, 0.045, 0.045, 0.04, mat(c, 0.4, 0.1, c), -2.99 + i * 0.14, 1.1, FZ + 0.1).rotation.x = Math.PI / 2;
    const lb = plane(consoleG, 0.13, 0.05, new THREE.MeshBasicMaterial({ map: labelTexture(btnLabels[i], 128, 48, 'transparent', '#e5e7eb', 'bold 34px Arial'), transparent: true }), -2.99 + i * 0.14, 1.03, FZ + 0.093);
    lb.castShadow = false;
  });
  // maža LED eilutė
  const led = box(consoleG, 0.34, 0.05, 0.01, new THREE.MeshStandardMaterial({ color: 0x0b1220, emissive: 0x22d3ee, emissiveIntensity: 0.6 }), -2.85, 0.88, FZ + 0.09, false);
  led.castShadow = false;
  st.tag(consoleG, 'console');

  // monitorius
  const mon = new THREE.Group();
  A.add(mon);
  mon.position.set(-3.95, 1.7, -5.15);
  mon.rotation.x = -0.28;
  box(mon, 1.08, 0.72, 0.07, M.black, 0, 0.42, 0);
  const sc = makeCanvas(512, 340);
  const sctx = sc.getContext('2d')!;
  const scTex = toTex(sc);
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.98, 0.62), new THREE.MeshBasicMaterial({ map: scTex, toneMapped: false }));
  screen.position.set(0, 0.42, 0.037);
  mon.add(screen);
  cyl(A, 0.05, 0.07, 0.3, M.chrome, -3.95, 1.75, -5.3);
  st.tag(mon, 'console');

  // bokšto šviesa
  const towerG = new THREE.Group();
  A.add(towerG);
  towerG.position.set(-2.7, 1.83, -5.7);
  cyl(towerG, 0.025, 0.025, 0.5, M.chrome, 0, 0.25, 0);
  const lampMats = {
    red: new THREE.MeshStandardMaterial({ color: 0x4a0f0f, emissive: 0xff2222, emissiveIntensity: 0 }),
    yellow: new THREE.MeshStandardMaterial({ color: 0x4a3a0f, emissive: 0xffbb00, emissiveIntensity: 0 }),
    green: new THREE.MeshStandardMaterial({ color: 0x0f3a1c, emissive: 0x22ee66, emissiveIntensity: 0 }),
  };
  cyl(towerG, 0.08, 0.08, 0.1, lampMats.green, 0, 0.18, 0, 16, false);
  cyl(towerG, 0.08, 0.08, 0.1, lampMats.yellow, 0, 0.3, 0, 16, false);
  cyl(towerG, 0.08, 0.08, 0.1, lampMats.red, 0, 0.42, 0, 16, false);
  const lampRed = new THREE.PointLight(0xff3322, 0, 5, 2);
  lampRed.position.set(0, 0.6, 0.2);
  towerG.add(lampRed);

  // ---- B skyrius: procesorius ----
  const B = new THREE.Group();
  g.add(B);
  box(B, 2.4, 1.35, 1.9, bodyM, -1.2, 0.675, -5.05);
  box(B, 2.44, 0.1, 1.94, trimM, -1.2, 0.05, -5.05);
  box(B, 2.44, 0.06, 1.94, panelM, -1.2, 1.38, -5.05);
  box(B, 2.2, 0.02, 0.02, M.darkgrey, -1.2, 1.2, FZ + 0.005);
  // chemijos bakai
  const chemKeys: ChemKey[] = ['cd', 'bf', 'stb'];
  const chemX: Record<ChemKey, number> = { cd: -1.95, bf: -1.2, stb: -0.45 };
  const chemSt = { cd: 'chemCD', bf: 'chemBF', stb: 'chemSTB' } as const;
  const liquids: Record<string, THREE.Mesh> = {};
  const capMats: Record<string, THREE.MeshStandardMaterial> = {};
  chemKeys.forEach((k) => {
    const x = chemX[k];
    const grp = new THREE.Group();
    B.add(grp);
    // dangtis ant viršaus
    const cm = new THREE.MeshStandardMaterial({ color: CHEM_COLOR[k], roughness: 0.4, metalness: 0.1, emissive: 0x000000 });
    capMats[k] = cm;
    cyl(grp, 0.22, 0.24, 0.1, cm, x, 1.46, -4.55);
    cyl(grp, 0.1, 0.1, 0.06, M.black, x, 1.53, -4.55);
    const lab = plane(grp, 0.4, 0.2, new THREE.MeshBasicMaterial({ map: labelTexture(k.toUpperCase(), 256, 128, '#111827', '#f9fafb', 'bold 90px Arial', '#e5e7eb') }), x, 1.415, -4.25, -Math.PI / 2 + 0.0, 0);
    lab.rotation.x = -Math.PI / 2;
    lab.position.y = 1.415;
    // stiklinis vamzdis
    box(grp, 0.26, 0.98, 0.04, M.black, x, 0.78, FZ - 0.0);
    cyl(grp, 0.095, 0.095, 0.92, M.glass, x, 0.78, FZ + 0.06, 20, false);
    const geo = new THREE.CylinderGeometry(0.075, 0.075, 0.9, 18);
    geo.translate(0, 0.45, 0);
    const lm = new THREE.MeshStandardMaterial({ color: CHEM_COLOR[k], roughness: 0.2, metalness: 0.0, transparent: true, opacity: 1, emissive: CHEM_COLOR[k], emissiveIntensity: 0.18 });
    const liq = new THREE.Mesh(geo, lm);
    liq.position.set(x, 0.32, FZ + 0.06);
    grp.add(liq);
    liquids[k] = liq;
    const nm = plane(grp, 0.3, 0.12, new THREE.MeshBasicMaterial({ map: labelTexture(k.toUpperCase(), 256, 96, '#f3f4f6', '#111827', 'bold 70px Arial', '#111827') }), x, 0.25, FZ + 0.025);
    nm.castShadow = false;
    st.tag(grp, chemSt[k]);
    st.hit(chemSt[k], grp, 0.55, 1.4, 0.6, x, 0.9, -4.4);
  });
  // Procesoriaus priekinės aptarnavimo durelės ir atskiri chemijos kontūrai
  box(B, 0.56, 0.62, 0.035, panelM, -0.38, 0.76, FZ + 0.025);
  box(B, 0.48, 0.045, 0.025, cassetteDark, -0.38, 1.04, FZ + 0.05);
  box(B, 0.48, 0.045, 0.025, cassetteDark, -0.38, 0.49, FZ + 0.05);
  for (let i = 0; i < 5; i++) box(B, 0.22, 0.018, 0.018, M.darkgrey, -0.38, 0.63 + i * 0.065, FZ + 0.055, false);
  const procLabel = plane(B, 0.42, 0.12, new THREE.MeshBasicMaterial({ map: labelTexture('PROCESSOR', 512, 144, '#263449', '#f8fafc', 'bold 44px Arial') }), -0.38, 1.18, FZ + 0.03);
  procLabel.castShadow = false;

  // geltonas įspėjamasis lipdukas
  box(B, 0.34, 0.2, 0.01, M.yellow, -2.2, 1.2, FZ + 0.01, false);

  // ---- C skyrius: džiovykla + sorteris ----
  const C = new THREE.Group();
  g.add(C);
  box(C, 1.2, 1.25, 1.9, bodyM, 0.6, 0.625, -5.05);
  box(C, 1.24, 0.1, 1.94, trimM, 0.6, 0.05, -5.05);
  box(C, 1.24, 0.05, 1.94, panelM, 0.6, 1.275, -5.05);
  for (let i = 0; i < 7; i++) box(C, 0.8, 0.012, 0.04, M.darkgrey, 0.6, 1.31, -5.5 + i * 0.12, false);
  // strigimo liukas
  const hatchPivot = new THREE.Group();
  hatchPivot.position.set(0.6, 1.2, FZ + 0.02);
  C.add(hatchPivot);
  const hatchMesh = box(hatchPivot, 0.84, 0.42, 0.04, M.navy, 0, -0.21, 0.02);
  const stripes = plane(hatchPivot, 0.84, 0.06, new THREE.MeshBasicMaterial({ map: hazardTex() }), 0, -0.4, 0.045);
  stripes.castShadow = false;
  cyl(hatchPivot, 0.02, 0.02, 0.3, M.chrome, 0, -0.1, 0.06).rotation.z = Math.PI / 2;
  const cavity = box(C, 0.8, 0.38, 0.1, M.black, 0.6, 0.99, FZ + 0.0);
  const crumple = new THREE.Group();
  C.add(crumple);
  for (let i = 0; i < 6; i++) {
    const c = new THREE.Mesh(new THREE.IcosahedronGeometry(0.11 + Math.random() * 0.05, 1), M.paper);
    c.position.set(0.6 + (i - 2.5) * 0.12, 0.98 + (Math.random() - 0.5) * 0.1, FZ + 0.04 + Math.random() * 0.06);
    c.scale.set(1.1, 0.7 + Math.random() * 0.4, 0.6);
    c.rotation.set(Math.random() * 3, Math.random() * 3, Math.random() * 3);
    c.castShadow = true;
    crumple.add(c);
  }
  crumple.visible = false;
  st.tag(hatchPivot, 'jam');
  st.hit('jam', C, 1.0, 0.6, 0.5, 0.6, 1.0, FZ + 0.1);
  // išėjimo plyšys
  box(C, 0.6, 0.06, 0.03, M.black, 0.6, 0.7, FZ + 0.01);
  // sorterio lovelis
  const tray = new THREE.Group();
  C.add(tray);
  const trayBase = box(tray, 1.0, 0.04, 0.62, M.steel, 0.6, 0.5, FZ + 0.25);
  trayBase.rotation.x = 0.28;
  box(tray, 0.04, 0.16, 0.62, M.steel, 0.1, 0.57, FZ + 0.27);
  box(tray, 0.04, 0.16, 0.62, M.steel, 1.1, 0.57, FZ + 0.27);
  box(tray, 1.0, 0.1, 0.03, M.steel, 0.6, 0.46, FZ + 0.57);
  const stackSide = mat(0xf5f5f5, 0.9);
  const stackMats = [stackSide, stackSide, new THREE.MeshStandardMaterial({ map: photos[0], roughness: 0.35 }), stackSide, stackSide, stackSide];
  const stack = new THREE.Mesh(new THREE.BoxGeometry(0.5, 1, 0.34), stackMats);
  stack.castShadow = true;
  stack.position.set(0.6, 0.6, FZ + 0.3);
  tray.add(stack);
  st.tag(tray, 'sorter');
  st.hit('sorter', tray, 1.1, 0.5, 0.8, 0.6, 0.6, FZ + 0.3);

  // cheminių kanistrų dekoracijos
  [[0xf59e0b, 0], [0x92400e, 0.38], [0x7dd3c0, 0.76]].forEach(([c, dx]) => {
    const jug = new THREE.Group();
    g.add(jug);
    jug.position.set(1.75 + (dx as number) * 0.6, 0, -5.45);
    box(jug, 0.3, 0.46, 0.3, mat(c as number, 0.5), 0, 0.23, 0);
    box(jug, 0.12, 0.08, 0.1, M.black, 0.06, 0.5, 0);
  });
  box(g, 0.6, 0.35, 0.45, M.cardboard, 1.85, 0.175, -4.6);
  box(g, 0.6, 0.35, 0.45, M.cardboard, 1.85, 0.52, -4.6);

  // ---- animacija ----
  const prints: Print[] = [];
  const printGeo = new THREE.BoxGeometry(0.46, 0.012, 0.32);
  const sidePaper = mat(0xffffff, 0.8);
  let sigPrev = '';
  let acc = 0;
  const liqLevel: Record<string, number> = { cd: 1, bf: 1, stb: 1 };
  let hatch = 0;
  let stackH = 0.02;

  function draw(game: Game, time: number) {
    const m = game.machine;
    const blk = game.machineBlock();
    const cur = game.orders.find((o) => o.id === m.current);
    const status = blk ? blk.text : m.running ? 'PRINTING' : 'READY';
    const sig = [status, cur?.id, cur?.printed, Math.round(m.paper), Math.round(m.cd), Math.round(m.bf), Math.round(m.stb), m.sorter, Math.floor(time * 2) % 2, game.level].join('|');
    if (sig === sigPrev) return;
    sigPrev = sig;
    const c = sctx;
    const grad = c.createLinearGradient(0, 0, 0, 340);
    grad.addColorStop(0, '#0e1b33');
    grad.addColorStop(1, '#0a1020');
    c.fillStyle = grad;
    c.fillRect(0, 0, 512, 340);
    c.fillStyle = '#143a74';
    c.fillRect(0, 0, 512, 38);
    c.fillStyle = '#e6f0ff';
    c.font = 'bold 22px Arial';
    c.textAlign = 'left';
    c.fillText('NORITSU  QSS-3201 SD', 14, 26);
    c.textAlign = 'right';
    c.font = '18px Arial';
    c.fillText(`SPEED x${game.speed().toFixed(1)}`, 498, 25);
    const col = blk ? (blk.code === 'warm' ? '#fbbf24' : '#f87171') : m.running ? '#60a5fa' : '#4ade80';
    c.textAlign = 'left';
    c.fillStyle = col;
    c.font = 'bold 36px Arial';
    const blink = blk && Math.floor(time * 2) % 2 === 0;
    c.globalAlpha = blink ? 0.45 : 1;
    c.fillText(status, 14, 84);
    c.globalAlpha = 1;
    c.font = '20px Arial';
    c.fillStyle = '#9fb4d6';
    c.fillText(cur ? `JOB #${cur.id}  ${cur.client}` : 'NO JOB IN QUEUE', 14, 116);
    if (cur) {
      c.fillStyle = '#1e2c4a';
      c.fillRect(14, 126, 484, 18);
      c.fillStyle = '#3b82f6';
      c.fillRect(14, 126, 484 * (cur.printed / cur.prints), 18);
      c.fillStyle = '#fff';
      c.font = '15px Arial';
      c.fillText(`${cur.printed} / ${cur.prints}`, 20, 140);
    }
    const bars: [string, number, string][] = [
      [`PAPER ${m.needW}cm`, m.paper / m.paperMax, '#e5e7eb'],
      ['CD', m.cd / 100, '#d98a2b'],
      ['BF', m.bf / 100, '#b45a22'],
      ['STB', m.stb / 100, '#8fd3bd'],
      ['SORTER', m.sorter / m.sorterMax, '#a78bfa'],
    ];
    bars.forEach(([name, v, color], i) => {
      const y = 168 + i * 34;
      c.fillStyle = '#9fb4d6';
      c.font = '17px Arial';
      c.fillText(name, 14, y + 14);
      c.fillStyle = '#1e2c4a';
      c.fillRect(150, y, 340, 18);
      const vv = Math.max(0, Math.min(1, v));
      const low = name === 'SORTER' ? vv > 0.85 : vv < 0.18;
      c.fillStyle = low ? '#ef4444' : color;
      c.fillRect(150, y, 340 * vv, 18);
    });
    scTex.needsUpdate = true;
  }

  function spawnPrint(photo: number) {
    const pm = new THREE.MeshStandardMaterial({ map: photos[photo % photos.length], roughness: 0.35 });
    const mesh = new THREE.Mesh(printGeo, [sidePaper, sidePaper, pm, sidePaper, sidePaper, sidePaper]);
    mesh.castShadow = true;
    mesh.position.set(0.6, 0.72, FZ + 0.02);
    g.add(mesh);
    prints.push({ mesh, t: 0 });
    if (prints.length > 8) {
      const o = prints.shift()!;
      g.remove(o.mesh);
    }
  }

  function update(dt: number, game: Game, time: number) {
    acc += dt;
    const m = game.machine;
    const blk = game.machineBlock();
    // bokšto lemputės
    const t2 = Math.floor(time * 3) % 2 === 0;
    const hard = !!blk && blk.code !== 'warm';
    const warnLow = m.paper < 12 || m.cd < 18 || m.bf < 18 || m.stb < 18 || m.sorter >= m.sorterMax * 0.7;
    lampMats.red.emissiveIntensity = hard && t2 ? 3 : 0.05;
    lampMats.yellow.emissiveIntensity = blk?.code === 'warm' ? 3 : !hard && warnLow && t2 ? 2.5 : 0.05;
    lampMats.green.emissiveIntensity = !hard && !blk ? 2.5 : 0.05;
    lampRed.intensity = hard && t2 ? 5 : 0;
    stripM.emissiveIntensity = m.running ? 1.2 + Math.sin(time * 18) * 0.8 : 0.25;
    // skysčio lygiai
    chemKeys.forEach((k) => {
      const target = Math.max(0.005, m[k] / 100);
      liqLevel[k] += (target - liqLevel[k]) * Math.min(1, dt * 4);
      liquids[k].scale.y = liqLevel[k];
      const capM = capMats[k];
      const bad = m[k] <= 0 || m.dirty === k;
      const low = m[k] < 18;
      capM.emissive.setHex(bad ? 0xff2222 : low ? 0xffaa00 : 0x000000);
      capM.emissiveIntensity = bad || low ? (t2 ? 0.9 : 0.1) : 0;
    });
    // strigimo liukas
    const targetHatch = m.jam ? 1.0 : 0;
    hatch += (targetHatch - hatch) * Math.min(1, dt * 5);
    hatchPivot.rotation.x = -hatch * 1.0;
    crumple.visible = hatch > 0.3;
    cavity.visible = true;
    hatchMesh.visible = true;
    // sorterio stirta
    const targetH = 0.02 + m.sorter * 0.0125;
    stackH += (targetH - stackH) * Math.min(1, dt * 6);
    stack.scale.y = stackH;
    stack.position.y = 0.58 + stackH / 2 + 0.03;
    // atspaudai
    for (let i = prints.length - 1; i >= 0; i--) {
      const p = prints[i];
      p.t += dt / 0.38;
      const k = Math.min(1, p.t);
      p.mesh.position.z = FZ + 0.02 + k * 0.32;
      p.mesh.position.y = 0.72 - k * 0.1 - k * k * (0.72 - 0.1 - (0.6 + stackH + 0.04));
      p.mesh.rotation.x = k * 0.28;
      if (p.t >= 1) {
        g.remove(p.mesh);
        prints.splice(i, 1);
      }
    }
    if (acc > 0.2) {
      acc = 0;
      draw(game, time);
    }
  }


  return { group: g, update, spawnPrint, smokeSpot: new THREE.Vector3(0.6, 1.1, FZ + 0.1), lampRed };
}

function hazardTex() {
  const c = makeCanvas(256, 32);
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#facc15';
  ctx.fillRect(0, 0, 256, 32);
  ctx.fillStyle = '#111';
  for (let i = -2; i < 20; i++) {
    ctx.beginPath();
    ctx.moveTo(i * 24, 32);
    ctx.lineTo(i * 24 + 12, 32);
    ctx.lineTo(i * 24 + 28, 0);
    ctx.lineTo(i * 24 + 16, 0);
    ctx.fill();
  }
  return toTex(c);
}

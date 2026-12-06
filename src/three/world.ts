import * as THREE from 'three';
import type { Game } from '../game/game';
import { fmtTime } from '../game/game';
import { mat } from './characters';
import { AABB, box, cyl, M, plane, sph, Stations } from './kit';
import { buildMachine, MachineView } from './machine';
import { carpetTexture, floorTexture, labelTexture, makeCanvas, toTex, wallTexture, woodTexture } from './textures';

export interface World {
  group: THREE.Group;
  obstacles: AABB[];
  stations: Stations;
  machine: MachineView;
  update(dt: number, g: Game, time: number): void;
}

export const ROOM = { minX: -9, maxX: 9, minZ: -6, maxZ: 6 };

export function buildWorld(photos: THREE.Texture[]): World {
  const group = new THREE.Group();
  const st = new Stations();
  const obstacles: AABB[] = [];
  const obs = (cx: number, cz: number, w: number, d: number) =>
    obstacles.push({ minX: cx - w / 2, maxX: cx + w / 2, minZ: cz - d / 2, maxZ: cz + d / 2 });

  const woodMap = woodTexture();
  const woodM = new THREE.MeshStandardMaterial({ map: woodMap, roughness: 0.6 });
  const darkWood = new THREE.MeshStandardMaterial({ map: woodTexture('#6b4a33', '#3e2a1b'), roughness: 0.6 });

  // ---------- grindys, sienos ----------
  const ft = floorTexture();
  ft.wrapS = ft.wrapT = THREE.RepeatWrapping;
  ft.repeat.set(5, 3.4);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(18, 12), new THREE.MeshStandardMaterial({ map: ft, roughness: 0.38, metalness: 0.02 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  box(group, 18.7, 0.5, 12.7, mat(0x161c2b, 0.8), 0, -0.26, 0, false);
  // kilimėlis centre
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 2.4), new THREE.MeshStandardMaterial({ map: carpetTexture('#3b4f73'), roughness: 1 }));
  rug.rotation.x = -Math.PI / 2;
  rug.position.set(1.6, 0.012, 3.3);
  rug.receiveShadow = true;
  group.add(rug);

  const wt = wallTexture('#e1ddd2', '#44566d');
  wt.wrapS = THREE.RepeatWrapping;
  wt.repeat.set(5, 1);
  const wallM = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.9 });
  const wallSide = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.9 });
  const mkWall = (w: number, d: number, x: number, z: number, m: THREE.Material) => {
    const b = box(group, w, 3.5, d, m, x, 1.75, z, false);
    b.castShadow = false;
    return b;
  };
  mkWall(18.4, 0.2, 0, -6.1, wallM);
  mkWall(0.2, 12.4, -9.1, 0, wallSide);
  mkWall(0.2, 12.4, 9.1, 0, wallSide);
  const baseM = mat(0x2a3446, 0.6);
  box(group, 18, 0.12, 0.05, baseM, 0, 0.06, -5.97, false);
  box(group, 0.05, 0.12, 12, baseM, -8.97, 0.06, 0, false);
  box(group, 0.05, 0.12, 12, baseM, 8.97, 0.06, 0, false);
  box(group, 18.4, 0.1, 0.25, mat(0x2a3446, 0.6), 0, 3.52, -6.1, false);

  // ---------- šviesos ----------
  const pts: [number, number, number, number][] = [
    [-5.5, 3.1, -3.5, 9],
    [-1, 3.1, -2.8, 9],
    [5.2, 3.1, -1.2, 10],
    [-5.5, 3.1, 2.5, 8],
    [0.5, 3.1, 3, 8],
    [6.5, 3.1, 3.5, 8],
  ];
  pts.forEach(([x, y, z, i]) => {
    const l = new THREE.PointLight(0xfff0dc, i, 13, 1.8);
    l.position.set(x, y, z);
    group.add(l);
  });

  // ---------- pagalbinės funkcijos ----------
  const framedPhoto = (parent: THREE.Object3D, tex: THREE.Texture, w: number, h: number, x: number, y: number, z: number, ry: number, frame = 0x1f1f23) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    box(g, w + 0.14, h + 0.14, 0.05, mat(frame, 0.5), 0, 0, 0, false);
    box(g, w + 0.06, h + 0.06, 0.02, mat(0xf4f1ea, 0.8), 0, 0, 0.03, false);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.35 }));
    p.position.z = 0.045;
    g.add(p);
    parent.add(g);
    return g;
  };

  const monitor = (parent: THREE.Object3D, x: number, y: number, z: number, ry: number, w: number, h: number, tex: THREE.Texture | null, screenColor = 0x1a2740) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    box(g, w + 0.06, h + 0.06, 0.04, M.black, 0, h / 2 + 0.12, 0);
    const sm = tex ? new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }) : new THREE.MeshBasicMaterial({ color: screenColor, toneMapped: false });
    const s = new THREE.Mesh(new THREE.PlaneGeometry(w, h), sm);
    s.position.set(0, h / 2 + 0.12, 0.022);
    g.add(s);
    cyl(g, 0.025, 0.03, 0.14, M.darkgrey, 0, 0.07, -0.02);
    box(g, 0.22, 0.015, 0.16, M.darkgrey, 0, 0.01, -0.02);
    parent.add(g);
    return g;
  };

  const chair = (x: number, z: number, ry: number, col = 0x2b3445) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    const cm = mat(col, 0.7);
    cyl(g, 0.3, 0.3, 0.04, M.black, 0, 0.1, 0);
    cyl(g, 0.04, 0.04, 0.36, M.chrome, 0, 0.28, 0);
    box(g, 0.5, 0.09, 0.48, cm, 0, 0.5, 0);
    box(g, 0.48, 0.5, 0.07, cm, 0, 0.8, -0.24);
    group.add(g);
    return g;
  };

  const plant = (x: number, z: number, s = 1) => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    cyl(g, 0.22 * s, 0.17 * s, 0.4 * s, M.pot, 0, 0.2 * s, 0);
    for (let i = 0; i < 7; i++) {
      const l = sph(g, 0.17 * s, M.plant, (Math.random() - 0.5) * 0.3 * s, (0.55 + Math.random() * 0.5) * s, (Math.random() - 0.5) * 0.3 * s, 10);
      l.scale.set(1, 1.5, 1);
    }
    group.add(g);
    obs(x, z, 0.55 * s, 0.55 * s);
  };

  const deskTop = (cx: number, cz: number, w: number, d: number, h = 0.78, m: THREE.Material = woodM) => {
    const g = new THREE.Group();
    group.add(g);
    box(g, w, 0.05, d, m, cx, h, cz);
    [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(([sx, sz]) => box(g, 0.05, h, 0.05, M.steel, cx + sx * (w / 2 - 0.05), h / 2, cz + sz * (d / 2 - 0.05)));
    box(g, w - 0.12, 0.45, 0.03, mat(0x56606d, 0.6), cx, h - 0.28, cz - d / 2 + 0.06);
    return g;
  };

  // ============ KOMPIUTERIO STALAS (retušavimas) ============
  const pcG = new THREE.Group();
  group.add(pcG);
  deskTop(-6.9, -5.1, 3.2, 1.2, 0.78, darkWood);
  obs(-6.9, -5.1, 3.2, 1.2);
  monitor(pcG, -7.35, 0.805, -5.35, 0.12, 1.0, 0.58, photos[0]);
  // antras monitorius – užsakymų sąrašas
  const lc = makeCanvas(256, 160);
  const lctx = lc.getContext('2d')!;
  lctx.fillStyle = '#111827';
  lctx.fillRect(0, 0, 256, 160);
  ['#22c55e', '#f59e0b', '#38bdf8', '#f472b6', '#a78bfa'].forEach((c, i) => {
    lctx.fillStyle = c;
    lctx.fillRect(10, 12 + i * 28, 14, 14);
    lctx.fillStyle = '#9ca3af';
    lctx.fillRect(34, 14 + i * 28, 150 - (i % 3) * 20, 8);
    lctx.fillStyle = '#4b5563';
    lctx.fillRect(34, 24 + i * 28, 90, 4);
  });
  monitor(pcG, -6.35, 0.805, -5.35, -0.18, 0.62, 0.4, toTex(lc));
  box(pcG, 0.52, 0.025, 0.18, M.black, -7.05, 0.82, -4.85);
  box(pcG, 0.07, 0.025, 0.11, M.black, -6.55, 0.82, -4.85);
  // filmų skeneris
  const scan = new THREE.Group();
  pcG.add(scan);
  box(scan, 0.55, 0.24, 0.38, M.darkgrey, -8.0, 0.92, -5.1);
  box(scan, 0.4, 0.04, 0.03, M.black, -8.0, 0.95, -4.9);
  const film = box(scan, 0.5, 0.004, 0.09, mat(0x251a12, 0.4), -8.0, 0.96, -4.8, false);
  film.rotation.y = 0.12;
  // popieriai ir puodelis
  box(pcG, 0.3, 0.03, 0.4, M.paper, -5.75, 0.82, -5.35);
  cyl(pcG, 0.05, 0.04, 0.1, M.red, -8.2, 0.86, -4.6);
  st.tag(pcG, 'pc');
  st.hit('pc', pcG, 3.3, 1.0, 1.4, -6.9, 1.1, -5.0);
  // telefonas
  const phoneG = new THREE.Group();
  phoneG.position.set(-5.65, 0.8, -4.8);
  group.add(phoneG);
  box(phoneG, 0.28, 0.07, 0.3, M.black, 0, 0.04, 0);
  const handset = new THREE.Group();
  phoneG.add(handset);
  box(handset, 0.08, 0.05, 0.34, mat(0x1f242c, 0.4), 0, 0.1, 0);
  box(handset, 0.1, 0.06, 0.09, mat(0x1f242c, 0.4), 0, 0.1, 0.16);
  box(handset, 0.1, 0.06, 0.09, mat(0x1f242c, 0.4), 0, 0.1, -0.16);
  const phoneLedM = new THREE.MeshStandardMaterial({ color: 0x300000, emissive: 0xff2222, emissiveIntensity: 0 });
  box(phoneG, 0.05, 0.02, 0.03, phoneLedM, 0.09, 0.09, -0.1, false);
  st.tag(phoneG, 'phone');
  st.hit('phone', phoneG, 0.6, 0.5, 0.6, 0, 0.2, 0);
  chair(-6.9, -3.95, Math.PI, 0x23324d);

  // ============ MERGINŲ STALAS ============
  const gt = new THREE.Group();
  group.add(gt);
  deskTop(5.4, -1.2, 3.6, 1.8, 0.78, woodM);
  obs(5.4, -1.2, 3.6, 1.8);
  monitor(gt, 5.15, 0.805, -1.38, Math.PI, 0.78, 0.46, photos[2]);
  monitor(gt, 5.65, 0.805, -1.02, 0, 0.78, 0.46, photos[4]);
  box(gt, 0.46, 0.022, 0.16, M.black, 5.1, 0.82, -1.78);
  box(gt, 0.46, 0.022, 0.16, M.black, 5.7, 0.82, -0.62);
  // puodeliai ir sausainiai
  cyl(gt, 0.05, 0.04, 0.1, mat(0xf472b6, 0.5), 4.2, 0.86, -1.6);
  cyl(gt, 0.05, 0.04, 0.1, mat(0xa78bfa, 0.5), 6.5, 0.86, -0.6);
  cyl(gt, 0.17, 0.17, 0.02, M.white, 4.4, 0.82, -0.7);
  for (let i = 0; i < 5; i++) cyl(gt, 0.05, 0.05, 0.015, mat(0xd9a05b, 0.8), 4.4 + (Math.random() - 0.5) * 0.12, 0.84 + i * 0.012, -0.7 + (Math.random() - 0.5) * 0.1);
  box(gt, 0.42, 0.1, 0.3, M.white, 6.5, 0.85, -1.7);
  box(gt, 0.42, 0.1, 0.3, M.white, 6.5, 0.95, -1.7);
  chair(5.4, -2.9, 0, 0xdb2777);
  chair(5.4, 0.55, Math.PI, 0x7c3aed);

  // ============ KAVOS KAMPELIS ============
  const cofG = new THREE.Group();
  group.add(cofG);
  box(cofG, 1.8, 0.92, 0.7, M.offwhite, 7.3, 0.46, -5.6);
  box(cofG, 1.84, 0.05, 0.74, mat(0x3b3b44, 0.4, 0.2), 7.3, 0.94, -5.6);
  obs(7.3, -5.6, 1.8, 0.7);
  box(cofG, 0.55, 0.62, 0.5, M.black, 7.05, 1.28, -5.65);
  box(cofG, 0.5, 0.12, 0.45, M.chrome, 7.05, 1.65, -5.64);
  box(cofG, 0.38, 0.05, 0.22, M.steel, 7.05, 1.13, -5.42);
  cyl(cofG, 0.045, 0.04, 0.1, M.white, 7.05, 1.0, -5.42);
  box(cofG, 0.08, 0.07, 0.04, M.red, 7.18, 1.45, -5.38);
  box(cofG, 0.08, 0.07, 0.04, M.green, 6.95, 1.45, -5.38);
  for (let i = 0; i < 4; i++) cyl(cofG, 0.05, 0.04, 0.1, mat([0xfafafa, 0xfacc15, 0x60a5fa, 0xf472b6][i], 0.5), 7.7 + i * 0.1, 1.02, -5.7);
  cyl(cofG, 0.13, 0.15, 0.2, M.white, 6.5, 1.06, -5.55);
  const kt = plane(cofG, 0.55, 0.2, new THREE.MeshBasicMaterial({ map: labelTexture('KAVA ☕', 256, 96, '#3a2a1b', '#fde68a', 'bold 60px Arial', '#fde68a') }), 7.3, 2.1, -5.97);
  kt.castShadow = false;
  st.tag(cofG, 'coffee');
  st.hit('coffee', cofG, 2.0, 1.4, 1.0, 7.3, 0.9, -5.5);

  // ============ DURYS Į KIEMĄ (galinės) ============
  const backDoor = new THREE.Group();
  backDoor.position.set(3.2, 0, -5.96);
  group.add(backDoor);
  box(backDoor, 1.45, 2.45, 0.12, mat(0x4d3626, 0.6), 0, 1.225, 0);
  box(backDoor, 1.15, 2.25, 0.08, mat(0x7b5a3d, 0.5), 0, 1.125, 0.06);
  const glassBD = new THREE.Mesh(new THREE.PlaneGeometry(0.75, 1.1), new THREE.MeshBasicMaterial({ color: 0xcdeaff, toneMapped: false }));
  glassBD.position.set(0, 1.5, 0.105);
  backDoor.add(glassBD);
  cyl(backDoor, 0.03, 0.03, 0.2, M.chrome, 0.45, 1.05, 0.14).rotation.x = Math.PI / 2;
  plane(backDoor, 1.2, 0.28, new THREE.MeshBasicMaterial({ map: labelTexture('KIEMAS · GRYNAS ORAS 🌿', 512, 112, '#14532d', '#dcfce7', 'bold 44px Arial', '#86efac') }), 0, 2.7, 0.07);
  st.tag(backDoor, 'outside');
  st.hit('outside', backDoor, 1.6, 2.5, 0.6, 0, 1.2, 0.3);

  // ============ WC DURYS (kairė siena) ============
  const wc = new THREE.Group();
  wc.position.set(-8.97, 0, -1.8);
  wc.rotation.y = Math.PI / 2;
  group.add(wc);
  box(wc, 1.2, 2.4, 0.1, mat(0x3a2f27, 0.6), 0, 1.2, 0);
  box(wc, 0.95, 2.2, 0.07, mat(0xd6d3cb, 0.6), 0, 1.1, 0.06);
  plane(wc, 0.4, 0.4, new THREE.MeshBasicMaterial({ map: labelTexture('WC', 128, 128, '#1d4ed8', '#fff', 'bold 70px Arial', '#bfdbfe') }), 0, 1.7, 0.105);
  cyl(wc, 0.025, 0.025, 0.15, M.chrome, 0.35, 1.0, 0.13).rotation.x = Math.PI / 2;
  st.tag(wc, 'wc');
  st.hit('wc', wc, 1.3, 2.4, 0.8, 0, 1.2, 0.3);

  // ============ ĮĖJIMAS (dešinė siena) ============
  const ent = new THREE.Group();
  ent.position.set(8.97, 0, 2.8);
  ent.rotation.y = -Math.PI / 2;
  group.add(ent);
  box(ent, 2.1, 0.08, 0.14, M.black, 0, 2.3, 0);
  box(ent, 0.08, 2.3, 0.14, M.black, -1.0, 1.15, 0);
  box(ent, 0.08, 2.3, 0.14, M.black, 1.0, 1.15, 0);
  box(ent, 0.06, 2.3, 0.1, M.black, 0, 1.15, 0.0);
  [-0.5, 0.5].forEach((x) => {
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(0.88, 2.1), new THREE.MeshBasicMaterial({ color: 0xd6ecff, transparent: true, opacity: 0.85, toneMapped: false }));
    gl.position.set(x, 1.15, 0.03);
    ent.add(gl);
    cyl(ent, 0.02, 0.02, 0.5, M.chrome, x > 0 ? 0.1 : -0.1, 1.05, 0.1);
  });
  plane(ent, 0.8, 0.22, new THREE.MeshBasicMaterial({ map: labelTexture('ATIDARYTA · OPEN', 512, 140, '#7f1d1d', '#fef2f2', 'bold 52px Arial', '#fca5a5') }), 0, 1.6, 0.11);
  st.tag(ent, 'entrance');
  st.hit('entrance', ent, 2.2, 2.4, 1.2, 0, 1.2, 0.4);

  // priėmimo prekystalis + siuntos
  const rec = new THREE.Group();
  group.add(rec);
  box(rec, 1.2, 1.0, 2.0, M.offwhite, 8.3, 0.5, 4.8);
  box(rec, 1.28, 0.06, 2.08, mat(0x2a3446, 0.4, 0.2), 8.3, 1.02, 4.8);
  obs(8.3, 4.8, 1.2, 2.0);
  box(rec, 0.35, 0.28, 0.22, M.black, 8.25, 1.2, 4.2);
  box(rec, 0.3, 0.02, 0.2, M.green, 8.25, 1.08, 4.2, false);
  const parcels = new THREE.Group();
  rec.add(parcels);
  for (let i = 0; i < 4; i++) {
    const b = box(parcels, 0.4 + (i % 2) * 0.1, 0.25 + (i % 3) * 0.06, 0.3, i % 2 ? M.orange : M.cardboard, 8.3 + (i % 2) * 0.1, 1.17 + (i > 1 ? 0.28 : 0), 5.2 + (i % 2) * 0.35 - (i > 1 ? 0.1 : 0));
    b.visible = true;
  }
  parcels.children.forEach((c, i) => (c.visible = i < 0));

  // ============ KAIRĖ: sandėlis, rėminimas ============
  const shelf = new THREE.Group();
  group.add(shelf);
  box(shelf, 0.7, 2.1, 0.05, M.darkgrey, -8.7, 1.05, 0.55);
  [0.35, 0.95, 1.55, 2.05].forEach((y) => box(shelf, 0.65, 0.04, 2.2, M.steel, -8.65, y, 0.55 + 0.0, true));
  [-0.5, 0.55, 1.65].forEach((z) => box(shelf, 0.05, 2.1, 0.05, M.steel, -8.4, 1.05, z + 0.0));
  for (let i = 0; i < 5; i++) {
    cyl(shelf, 0.11, 0.11, 0.35, mat(0xfafafa, 0.7), -8.65, 1.15, -0.35 + i * 0.28).rotation.x = Math.PI / 2;
    box(shelf, 0.3, 0.3, 0.18, mat([0xf59e0b, 0x16a34a, 0xdc2626][i % 3], 0.7), -8.65, 1.12 + 0.6, -0.35 + i * 0.4);
  }
  for (let i = 0; i < 4; i++) box(shelf, 0.35, 0.22, 0.22, M.cardboard, -8.65, 0.46, -0.3 + i * 0.5);
  obs(-8.65, 0.55, 0.7, 2.3);

  // Vakarės rėminimo stalas
  const fr = new THREE.Group();
  group.add(fr);
  deskTop(-7.2, 3.7, 2.6, 1.3, 0.9, woodM);
  obs(-7.2, 3.7, 2.6, 1.3);
  box(fr, 1.4, 0.03, 0.12, M.steel, -7.6, 0.96, 3.4);
  box(fr, 0.1, 0.1, 0.18, M.red, -6.9, 0.99, 3.4);
  box(fr, 0.9, 0.012, 0.65, M.glass, -6.9, 0.94, 4.0, false);
  [0x1f1f23, 0xb98a5a, 0xe5e7eb, 0x7c3aed].forEach((c, i) => {
    const f = box(fr, 0.55, 0.04, 0.4, mat(c, 0.5), -8.1 + i * 0.03, 0.97 + i * 0.05, 4.1);
    f.rotation.y = i * 0.2;
  });
  [0x1f1f23, 0xb98a5a, 0xe5e7eb, 0xdc2626, 0x0ea5e9, 0x16a34a].forEach((c, i) => {
    const photo = photos[i % 5];
    const g = framedPhoto(fr, photo, 0.55, 0.38, -8.93, 1.95 + (i % 2) * 0.55, 1.9 + Math.floor(i / 2) * 1.05, Math.PI / 2, c);
    g.position.y = 1.75 + (i % 2) * 0.62;
  });
  // moldingų lazdos kampe
  [0, 1, 2, 3, 4].forEach((i) => {
    const s = box(group, 0.05, 1.9, 0.07, mat([0x1f1f23, 0xb98a5a, 0xe5e7eb, 0x5b3a1f, 0xc9a24a][i], 0.5), -8.7 + i * 0.07, 0.95, 5.65);
    s.rotation.z = 0.1;
  });

  // ============ CENTRAS: rūšiavimo stalas ============
  const sortG = new THREE.Group();
  group.add(sortG);
  deskTop(-2.0, 1.8, 3.2, 1.2, 0.85, woodM);
  obs(-2.0, 1.8, 3.2, 1.2);
  for (let i = 0; i < 9; i++) {
    const e = box(sortG, 0.3, 0.012, 0.22, mat(0xf8f4e8, 0.8), -3.3 + (i % 5) * 0.34, 0.885 + Math.floor(i / 5) * 0.012, 1.5 + (i % 2) * 0.1);
    e.rotation.y = (Math.random() - 0.5) * 0.3;
  }
  for (let i = 0; i < 3; i++) {
    const stk = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.08 + i * 0.03, 0.22), [M.paper, M.paper, new THREE.MeshStandardMaterial({ map: photos[(i + 1) % 5] }), M.paper, M.paper, M.paper]);
    stk.position.set(-1.0 + i * 0.4, 0.92, 1.95);
    stk.castShadow = true;
    sortG.add(stk);
  }
  box(sortG, 0.6, 0.06, 0.4, M.steel, -2.2, 0.9, 2.1);
  box(sortG, 0.04, 0.04, 0.5, M.red, -2.0, 0.98, 2.1).rotation.y = 0.2;

  // ============ MUGŲ STOTELĖ (sublimacija) ============
  const mg = new THREE.Group();
  group.add(mg);
  deskTop(8.5, -2.9, 0.9, 1.9, 0.85, woodM);
  obs(8.5, -2.9, 0.9, 1.9);
  box(mg, 0.5, 0.28, 0.5, M.darkgrey, 8.5, 1.02, -2.3);
  box(mg, 0.5, 0.12, 0.45, M.steel, 8.5, 1.22, -2.3);
  cyl(mg, 0.03, 0.03, 0.45, M.black, 8.25, 1.2, -2.3).rotation.x = Math.PI / 2;
  box(mg, 0.45, 0.3, 0.4, M.black, 8.5, 1.0, -3.5);
  for (let i = 0; i < 5; i++) {
    const c = cyl(mg, 0.06, 0.06, 0.1, M.white, 8.35 + (i % 2) * 0.2, 0.93, -3.0 + (i % 3) * 0.14, 14);
    c.position.x += Math.random() * 0.04;
  }
  const shM = box(group, 0.3, 0.04, 1.6, M.steel, 8.8, 2.1, -3.0);
  void shM;
  for (let i = 0; i < 6; i++) cyl(group, 0.07, 0.07, 0.12, mat([0xffffff, 0xfacc15, 0x38bdf8][i % 3], 0.4), 8.8, 2.18, -3.6 + i * 0.25, 14);
  const mugPlate = plane(group, 0.8, 0.22, new THREE.MeshBasicMaterial({ map: labelTexture('SUBLIMACINIAI PUODELIAI', 512, 140, '#0f172a', '#fde68a', 'bold 40px Arial', '#fde68a') }), 8.96, 2.7, -3.0, 0, -Math.PI / 2);
  mugPlate.castShadow = false;

  // ============ DEKORAS ============
  plant(-8.4, 5.4, 1.1);
  plant(8.4, 0.5, 1.0);
  plant(2.4, -5.5, 0.9);
  plant(-8.5, -3.2, 0.8);
  // paveikslai ant galinės sienos
  framedPhoto(group, photos[0], 0.9, 0.6, -7.5, 2.45, -5.97, 0);
  framedPhoto(group, photos[1], 0.9, 0.6, -6.4, 2.45, -5.97, 0, 0xb98a5a);
  framedPhoto(group, photos[3], 0.7, 0.5, -5.45, 2.5, -5.97, 0, 0xe5e7eb);
  // paveikslai dešinėje (virš merginų)
  framedPhoto(group, photos[2], 0.7, 0.9, 8.93, 1.9, -0.7, -Math.PI / 2, 0x1f1f23);
  framedPhoto(group, photos[4], 0.9, 0.6, 8.93, 1.9, 0.5, -Math.PI / 2, 0xb98a5a);
  // vitrina su pavyzdžiais prie įėjimo
  framedPhoto(group, photos[1], 0.9, 0.6, 8.93, 2.0, 5.3, -Math.PI / 2, 0x1f1f23);
  // pagrindinis užrašas
  const signM = new THREE.MeshBasicMaterial({ map: labelTexture('FOTO LABORATORIJA', 1024, 160, '#0b1224', '#fbbf24', 'bold 100px Arial Black, Arial', '#f59e0b'), toneMapped: false });
  const sign = plane(group, 3.6, 0.56, signM, -1.4, 3.0, -5.97);
  sign.castShadow = false;
  // langai
  const win = (x: number, y: number, z: number, ry: number, w: number, h: number) => {
    const g = new THREE.Group();
    g.position.set(x, y, z);
    g.rotation.y = ry;
    box(g, w + 0.14, h + 0.14, 0.08, M.white, 0, 0, 0, false);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: 0xbfe0ff, toneMapped: false }));
    glass.position.z = 0.045;
    g.add(glass);
    box(g, 0.05, h, 0.03, M.white, 0, 0, 0.06, false);
    box(g, w, 0.05, 0.03, M.white, 0, 0, 0.06, false);
    group.add(g);
  };
  win(-8.97, 2.0, -4.3, Math.PI / 2, 1.5, 1.2);
  win(8.97, 2.05, 0.6, -Math.PI / 2, 1.5, 1.2);
  win(8.97, 2.05, -5.0, -Math.PI / 2, 1.2, 1.0);

  // sieninis laikrodis
  const clockG = new THREE.Group();
  clockG.position.set(1.7, 2.95, -5.96);
  group.add(clockG);
  const cc = makeCanvas(256, 256);
  const cctx = cc.getContext('2d')!;
  cctx.fillStyle = '#f8fafc';
  cctx.beginPath();
  cctx.arc(128, 128, 124, 0, Math.PI * 2);
  cctx.fill();
  cctx.strokeStyle = '#0f172a';
  cctx.lineWidth = 8;
  cctx.stroke();
  cctx.fillStyle = '#0f172a';
  cctx.font = 'bold 34px Arial';
  cctx.textAlign = 'center';
  cctx.textBaseline = 'middle';
  for (let i = 1; i <= 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    cctx.fillText(String(i), 128 + Math.sin(a) * 96, 128 - Math.cos(a) * 96);
  }
  const face = new THREE.Mesh(new THREE.CircleGeometry(0.4, 40), new THREE.MeshBasicMaterial({ map: toTex(cc), toneMapped: false }));
  face.position.z = 0.03;
  clockG.add(face);
  const hourH = new THREE.Group();
  const minH = new THREE.Group();
  clockG.add(hourH, minH);
  const hb = box(hourH, 0.035, 0.2, 0.012, M.black, 0, 0.1, 0.05, false);
  const mb = box(minH, 0.025, 0.31, 0.012, M.black, 0, 0.15, 0.065, false);
  void hb;
  void mb;
  const digital = plane(clockG, 0.7, 0.2, new THREE.MeshBasicMaterial({ color: 0x000000 }), 0, -0.6, 0.03);
  void digital;
  const dc = makeCanvas(256, 80);
  const dctx = dc.getContext('2d')!;
  const dTex = toTex(dc);
  const dMesh = new THREE.Mesh(new THREE.PlaneGeometry(0.7, 0.22), new THREE.MeshBasicMaterial({ map: dTex, toneMapped: false }));
  dMesh.position.set(0, -0.62, 0.035);
  clockG.add(dMesh);
  let lastClockMin = -1;

  // ---------- Noritsu ----------
  const machine = buildMachine(group, st, photos);
  obstacles.push({ minX: -4.6, maxX: 1.2, minZ: -6.0, maxZ: -4.1 });
  obstacles.push({ minX: 0.1, maxX: 1.1, minZ: -4.1, maxZ: -3.55 });
  obstacles.push({ minX: 1.55, maxX: 2.15, minZ: -5.7, maxZ: -4.35 });

  // ---------- stočių apibrėžimai ----------
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const def = (id: Parameters<Stations['define']>[0]['id'], label: string, anchor: THREE.Vector3, sx: number, sz: number, face: number) =>
    st.define({ id, label, anchor, stand: { x: sx, z: sz }, face });
  def('pc', 'Kompiuteris – retušavimas ir skenavimas', V(-6.9, 1.6, -5.1), -6.9, -3.55, Math.PI);
  def('phone', 'Laboratorijos telefonas', V(-5.65, 1.1, -4.8), -5.2, -3.7, Math.PI);
  def('paper', 'Popieriaus kasetė', V(-3.6, 0.9, -4.1), -3.6, -3.2, Math.PI);
  def('chemCD', 'CD – spalvų developeris', V(-1.95, 1.7, -4.55), -1.95, -3.2, Math.PI);
  def('chemBF', 'BF – balinimas / fiksavimas', V(-1.2, 1.7, -4.55), -1.2, -3.2, Math.PI);
  def('chemSTB', 'STB – stabilizatorius', V(-0.45, 1.7, -4.55), -0.45, -3.2, Math.PI);
  def('console', 'Noritsu valdymo skydelis', V(-2.85, 1.55, -4.1), -2.75, -3.2, Math.PI);
  def('jam', 'Džiovyklos liukas (strigimai)', V(0.6, 1.5, -4.1), 0.45, -3.2, Math.PI);
  def('sorter', 'Sorteris – išspausdintos nuotraukos', V(0.6, 1.0, -3.8), 1.4, -3.05, Math.PI);
  def('coffee', 'Kavos aparatas', V(7.05, 2.0, -5.5), 7.1, -4.5, Math.PI);
  def('outside', 'Į kiemą – grynas oras', V(3.2, 2.9, -5.9), 3.2, -5.05, Math.PI);
  def('wc', 'WC', V(-8.9, 2.5, -1.8), -7.9, -1.8, -Math.PI / 2);
  def('entrance', 'Įėjimas – kurjeriai', V(8.9, 2.6, 2.8), 6.4, 2.8, Math.PI / 2);
  def('gabriele', 'Gabrielė', V(5.4, 2.2, -2.65), 3.0, -1.9, Math.PI / 2);
  def('paulina', 'Paulina', V(5.4, 2.2, 0.25), 3.0, -0.1, Math.PI / 2);
  def('vakare', 'Vakarė', V(0, 2.2, 0), 0, 0, 0);

  const handsetBase = handset.position.clone();
  const parcelsArr = parcels.children;

  function update(dt: number, g: Game, time: number) {
    machine.update(dt, g, time);
    // laikrodis
    const t = g.t;
    hourH.rotation.z = -((t / 60) % 12) / 12 * Math.PI * 2;
    minH.rotation.z = -((t % 60) / 60) * Math.PI * 2;
    const mn = Math.floor(t);
    if (mn !== lastClockMin) {
      lastClockMin = mn;
      dctx.fillStyle = '#05080f';
      dctx.fillRect(0, 0, 256, 80);
      dctx.fillStyle = '#4ade80';
      dctx.font = 'bold 56px monospace';
      dctx.textAlign = 'center';
      dctx.textBaseline = 'middle';
      dctx.fillText(fmtTime(t), 128, 42);
      dTex.needsUpdate = true;
    }
    // telefonas
    const ringing = g.hasPending('phone');
    phoneLedM.emissiveIntensity = ringing && Math.floor(time * 5) % 2 === 0 ? 3 : 0;
    handset.position.x = handsetBase.x + (ringing ? Math.sin(time * 60) * 0.01 : 0);
    handset.position.y = handsetBase.y + (ringing ? Math.abs(Math.sin(time * 40)) * 0.012 : 0);
    // siuntos
    const n = Math.min(4, g.parcelsOnCounter);
    for (let i = 0; i < parcelsArr.length; i++) parcelsArr[i].visible = i < n;
  }

  return { group, obstacles, stations: st, machine, update };
}

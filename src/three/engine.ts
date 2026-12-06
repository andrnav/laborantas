import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Game, GirlKey, StationId } from '../game/game';
import { pick, rnd } from '../game/game';
import { sfx } from '../game/audio';
import { Character, HoldKind, mat } from './characters';
import { NavGrid, P2 } from './nav';
import { buildWorld, World } from './world';
import { softDotTexture } from './textures';

export interface EngineHooks {
  onInteract(id: StationId): void;
}

const COURIER_SPOT: P2 = { x: 7.55, z: 2.8 };
const DOOR_IN: P2 = { x: 8.55, z: 2.8 };
const VAPE_SPOT: P2 = { x: 4.7, z: -5.0 };
const SMOKE_DOOR: P2 = { x: 3.2, z: -5.1 };
const GAB_SEAT: P2 = { x: 5.4, z: -2.65 };
const PAU_SEAT: P2 = { x: 5.4, z: 0.25 };
const VAK_WP: P2[] = [
  { x: -6.2, z: 2.1 },
  { x: -2.0, z: 3.7 },
  { x: 0.5, z: 0.4 },
  { x: 3.0, z: -3.0 },
  { x: -0.4, z: -2.7 },
  { x: 6.2, z: -3.5 },
  { x: -7.2, z: 0.2 },
  { x: 2.0, z: 3.0 },
  { x: -3.5, z: -2.2 },
];

class Particles {
  items: { s: THREE.Sprite; v: THREE.Vector3; life: number; max: number; s0: number; s1: number; a: number; grav: number }[] = [];
  tex = softDotTexture();
  idx = 0;
  constructor(scene: THREE.Object3D, n = 160) {
    for (let i = 0; i < n; i++) {
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.tex, transparent: true, depthWrite: false, opacity: 0 }));
      s.visible = false;
      scene.add(s);
      this.items.push({ s, v: new THREE.Vector3(), life: 0, max: 1, s0: 1, s1: 1, a: 1, grav: 0 });
    }
  }
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, s0: number, s1: number, color: number, a = 0.7, grav = 0) {
    const p = this.items[this.idx++ % this.items.length];
    p.s.position.set(x, y, z);
    p.v.set(vx, vy, vz);
    p.life = p.max = life;
    p.s0 = s0;
    p.s1 = s1;
    p.a = a;
    p.grav = grav;
    (p.s.material as THREE.SpriteMaterial).color.setHex(color);
    p.s.visible = true;
  }
  update(dt: number) {
    for (const p of this.items) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.s.visible = false;
        continue;
      }
      p.v.y -= p.grav * dt;
      p.s.position.addScaledVector(p.v, dt);
      const k = 1 - p.life / p.max;
      const sc = p.s0 + (p.s1 - p.s0) * k;
      p.s.scale.set(sc, sc, 1);
      (p.s.material as THREE.SpriteMaterial).opacity = p.a * Math.sin(Math.min(1, k * 1.2 + 0.05) * Math.PI) ** 0.6 * (1 - k * 0.2);
    }
  }
}

interface Courier {
  ch: Character;
  path: P2[];
  state: 'in' | 'wait' | 'out';
  kind: string;
  hopT: number;
}

interface Shard {
  m: THREE.Mesh;
  v: THREE.Vector3;
  spin: THREE.Vector3;
  landed: boolean;
}

export class Engine {
  renderer: THREE.WebGLRenderer;
  scene = new THREE.Scene();
  camera: THREE.PerspectiveCamera;
  composer: EffectComposer | null = null;
  world: World;
  nav: NavGrid;
  particles: Particles;
  locked = false;
  private game: Game;
  private hooks: EngineHooks;
  private container: HTMLElement;
  private overlay: HTMLDivElement;
  private tip: HTMLDivElement;
  private raf = 0;
  private last = performance.now();
  private time = 0;
  private disposed = false;
  private ro: ResizeObserver;
  private raycaster = new THREE.Raycaster();
  private ndc = new THREE.Vector2();
  private pointer = { x: 0, y: 0, inside: false };
  private hovered: StationId | null = null;
  private keys = new Set<string>();
  private floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  private hoverRing: THREE.Mesh;
  private clickRing: THREE.Mesh;
  private clickT = 1;
  private camTarget = new THREE.Vector3(0, 0.6, -1.1);
  timeScale = 0.82;
  debugCam: { pos: THREE.Vector3; target: THREE.Vector3 } | null = null;
  private camPos = new THREE.Vector3(0, 14, 10);
  private shake = 0;

  // personažai
  player: Character;
  gab: Character;
  pau: Character;
  vak: Character;
  private path: P2[] = [];
  private target: StationId | null = null;
  private pState: 'desk' | 'out' | 'vape' | 'back' = 'desk';
  private pTimer = 18;
  private pPath: P2[] = [];
  private puffT = 1;
  private vState: 'idle' | 'walk' | 'smoke' | 'summon' | 'angry' = 'idle';
  private vTimer = 2;
  private vPath: P2[] = [];
  private vHold = 0;
  private vLastTarget: P2 = { x: 0, z: 0 };
  private couriers = new Map<number, Courier>();
  private lastCourier: Courier | null = null;
  private leaving: Courier[] = [];
  private lastPrinted = 0;
  private lastCrashes = 0;
  private ringT = 0;
  private shards: Shard[] = [];
  private shardGroup = new THREE.Group();
  private markers = new Map<string, { el: HTMLDivElement; get: () => THREE.Vector3 | null }>();
  private bubbles = new Map<number, { el: HTMLDivElement; who: string }>();
  private markerAcc = 0;
  private smokeAcc = 0;
  private steamAcc = 0;

  constructor(container: HTMLElement, game: Game, photoUrls: string[], hooks: EngineHooks) {
    this.container = container;
    this.game = game;
    this.hooks = hooks;
    const w = container.clientWidth || 1280;
    const h = container.clientHeight || 720;

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.92;
    this.renderer.domElement.style.touchAction = 'none';
    this.renderer.domElement.style.display = 'block';
    container.appendChild(this.renderer.domElement);

    this.scene.background = new THREE.Color(0x0e1424);
    this.scene.fog = new THREE.Fog(0x0e1424, 40, 80);
    const pm = new THREE.PMREMGenerator(this.renderer);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    this.scene.environmentIntensity = 0.32;

    this.camera = new THREE.PerspectiveCamera(34, w / h, 0.5, 120);

    // šviesos
    const hemi = new THREE.HemisphereLight(0xe4ecff, 0x8a7a68, 0.32);
    this.scene.add(hemi);
    const sun = new THREE.DirectionalLight(0xfff1dc, 1.5);
    sun.position.set(-5, 15, 9);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    const sc = sun.shadow.camera;
    sc.left = -13;
    sc.right = 13;
    sc.top = 10;
    sc.bottom = -10;
    sc.near = 2;
    sc.far = 40;
    sun.shadow.bias = -0.0004;
    sun.shadow.normalBias = 0.04;
    sun.shadow.radius = 3;
    this.scene.add(sun);

    // nuotraukos
    const loader = new THREE.TextureLoader();
    const photos = photoUrls.map((u) => {
      const t = loader.load(u);
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 4;
      return t;
    });
    this.world = buildWorld(photos);
    this.scene.add(this.world.group);
    this.nav = new NavGrid(this.world.obstacles, 0.3);
    this.particles = new Particles(this.scene);
    this.scene.add(this.shardGroup);

    // personažai
    this.player = new Character({ name: 'Andrius', nameColor: '#7dd3fc', skin: 0xf0c7a4, hair: 0x2a1c14, hairStyle: 'short', top: 0x1d4ed8, bottom: 0x2a3548, glasses: true, apron: 0x0f172a });
    this.player.group.position.set(-3.0, 0, -2.4);
    this.player.setFacing(Math.PI);
    this.scene.add(this.player.group);

    this.gab = new Character({ name: 'Gabrielė', nameColor: '#f9a8d4', skin: 0xf2cdb2, hair: 0x6b3f22, hairStyle: 'long', top: 0xec4899, bottom: 0x374151 });
    this.gab.group.position.set(GAB_SEAT.x, 0, GAB_SEAT.z);
    this.gab.seated = true;
    this.gab.typing = true;
    this.gab.setFacing(0);
    this.scene.add(this.gab.group);

    this.pau = new Character({ name: 'Paulina', nameColor: '#c4b5fd', skin: 0xf6d6c0, hair: 0xe3b95b, hairStyle: 'ponytail', top: 0x111827, bottom: 0x3b5b92 });
    this.pau.group.position.set(PAU_SEAT.x, 0, PAU_SEAT.z);
    this.pau.seated = true;
    this.pau.typing = true;
    this.pau.setFacing(Math.PI);
    this.scene.add(this.pau.group);

    this.vak = new Character({ name: 'Vakarė', nameColor: '#fdba74', skin: 0xeec2a0, hair: 0xb9420f, hairStyle: 'bun', top: 0x7c3aed, bottom: 0x1f2937, apron: 0x0f766e });
    this.vak.group.position.set(VAK_WP[0].x, 0, VAK_WP[0].z);
    this.scene.add(this.vak.group);

    const st = this.world.stations;
    st.tag(this.gab.group, 'gabriele');
    st.tag(this.pau.group, 'paulina');
    st.tag(this.vak.group, 'vakare');

    // žiedai
    this.hoverRing = new THREE.Mesh(
      new THREE.RingGeometry(0.42, 0.55, 40),
      new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.9, depthTest: false, side: THREE.DoubleSide }),
    );
    this.hoverRing.rotation.x = -Math.PI / 2;
    this.hoverRing.position.y = 0.03;
    this.hoverRing.visible = false;
    this.hoverRing.renderOrder = 10;
    this.scene.add(this.hoverRing);
    this.clickRing = new THREE.Mesh(
      new THREE.RingGeometry(0.2, 0.28, 32),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.8, depthTest: false, side: THREE.DoubleSide }),
    );
    this.clickRing.rotation.x = -Math.PI / 2;
    this.clickRing.position.y = 0.04;
    this.clickRing.visible = false;
    this.clickRing.renderOrder = 10;
    this.scene.add(this.clickRing);

    // overlay
    this.overlay = document.createElement('div');
    this.overlay.className = 'absolute inset-0 pointer-events-none overflow-hidden';
    container.appendChild(this.overlay);
    this.tip = document.createElement('div');
    this.tip.className = 'tip';
    this.tip.style.display = 'none';
    this.overlay.appendChild(this.tip);

    // postprocessing (bloom) – jei nepavyksta, renderinam tiesiogiai
    try {
      const rt = new THREE.WebGLRenderTarget(w * this.renderer.getPixelRatio(), h * this.renderer.getPixelRatio(), { type: THREE.HalfFloatType, samples: 4 });
      this.composer = new EffectComposer(this.renderer, rt);
      this.composer.setPixelRatio(this.renderer.getPixelRatio());
      this.composer.setSize(w, h);
      this.composer.addPass(new RenderPass(this.scene, this.camera));
      this.composer.addPass(new UnrealBloomPass(new THREE.Vector2(w, h), 0.22, 0.6, 0.9));
      this.composer.addPass(new OutputPass());
    } catch {
      this.composer = null;
    }

    // įvykiai
    const el = this.renderer.domElement;
    el.addEventListener('pointermove', this.onMove);
    el.addEventListener('pointerdown', this.onDown);
    el.addEventListener('pointerleave', this.onLeave);
    window.addEventListener('keydown', this.onKey);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
    this.ro = new ResizeObserver(() => this.resize());
    this.ro.observe(container);
    this.resize();
    this.lastPrinted = game.machine.printed;
    this.lastCrashes = game.mugCrashes;
    this.raf = requestAnimationFrame(this.frame);
  }

  // ---------- įvestis ----------
  private onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA')) return;
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k) && this.game.status === 'playing') e.preventDefault();
    this.keys.add(k);
    if ((k === 'e' || k === ' ' || k === 'enter') && !e.repeat) this.interactNearest();
  };
  private onKeyUp = (e: KeyboardEvent) => this.keys.delete(e.key.toLowerCase());
  private onBlur = () => this.keys.clear();

  private onLeave = () => {
    this.pointer.inside = false;
    this.setHover(null);
  };
  private onMove = (e: PointerEvent) => {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.x = e.clientX - r.left;
    this.pointer.y = e.clientY - r.top;
    this.pointer.inside = true;
    this.ndc.set((this.pointer.x / r.width) * 2 - 1, -(this.pointer.y / r.height) * 2 + 1);
    this.updateHover();
  };
  private onDown = (e: PointerEvent) => {
    if (e.button !== 0) return;
    this.onMove(e);
    if (this.game.status !== 'playing' || this.locked || this.game.activity) return;
    if (this.hovered) {
      this.walkToStation(this.hovered);
      return;
    }
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const pt = new THREE.Vector3();
    if (this.raycaster.ray.intersectPlane(this.floorPlane, pt)) {
      const x = Math.max(-8.7, Math.min(8.7, pt.x));
      const z = Math.max(-5.7, Math.min(5.8, pt.z));
      this.target = null;
      this.path = this.nav.find({ x: this.player.group.position.x, z: this.player.group.position.z }, { x, z });
      this.clickRing.position.set(x, 0.04, z);
      this.clickRing.visible = true;
      this.clickT = 0;
    }
  };

  private updateHover() {
    if (!this.pointer.inside || this.locked) {
      this.setHover(null);
      return;
    }
    this.raycaster.setFromCamera(this.ndc, this.camera);
    const hits = this.raycaster.intersectObjects(this.world.stations.interactables, false);
    let id: StationId | null = null;
    for (const h of hits) {
      const s = h.object.userData.station as StationId | undefined;
      if (s) {
        id = s;
        break;
      }
    }
    this.setHover(id);
  }

  private setHover(id: StationId | null) {
    this.hovered = id;
    this.renderer.domElement.style.cursor = id ? 'pointer' : 'default';
    if (!id) {
      this.hoverRing.visible = false;
      this.tip.style.display = 'none';
    }
  }

  // ---------- stotys ----------
  private standOf(id: StationId): P2 {
    const def = this.world.stations.defs[id]!;
    if (id === 'vakare') {
      const v = this.vak.group.position;
      const p = this.player.group.position;
      const dx = p.x - v.x;
      const dz = p.z - v.z;
      const d = Math.hypot(dx, dz) || 1;
      return { x: v.x + (dx / d) * 1.0, z: v.z + (dz / d) * 1.0 };
    }
    return def.stand;
  }

  walkToStation(id: StationId) {
    const g = this.game;
    if (g.status !== 'playing' || g.activity) return;
    const stand = this.standOf(id);
    const pos = this.player.group.position;
    if (id === 'vakare') {
      this.vHold = 7;
    }
    if (Math.hypot(stand.x - pos.x, stand.z - pos.z) < 0.5) {
      this.path = [];
      this.arrive(id);
      return;
    }
    this.target = id;
    this.path = this.nav.find({ x: pos.x, z: pos.z }, stand);
    sfx.click();
  }

  interact(id: StationId) {
    this.walkToStation(id);
  }

  private interactNearest() {
    if (this.game.status !== 'playing' || this.locked || this.game.activity) return;
    const pos = this.player.group.position;
    let best: StationId | null = null;
    let bd = 3.2;
    const defs = this.world.stations.defs;
    (Object.keys(defs) as StationId[]).forEach((id) => {
      if (id === 'vakare') return;
      const s = defs[id]!.stand;
      const d = Math.hypot(s.x - pos.x, s.z - pos.z);
      if (d < bd) {
        bd = d;
        best = id;
      }
    });
    const v = this.vak.group.position;
    if (this.vak.group.visible && Math.hypot(v.x - pos.x, v.z - pos.z) < Math.min(bd, 1.8)) best = 'vakare';
    if (best) this.walkToStation(best);
  }

  private arrive(id: StationId) {
    this.target = null;
    const def = this.world.stations.defs[id]!;
    const p = this.player;
    if (id === 'vakare') {
      const v = this.vak.group.position;
      p.setFacing(Math.atan2(v.x - p.group.position.x, v.z - p.group.position.z));
    } else {
      p.setFacing(def.face);
    }
    this.hooks.onInteract(id);
  }

  // ---------- pagalbinės ----------
  private resize() {
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    if (!w || !h) return;
    this.renderer.setSize(w, h);
    this.composer?.setSize(w, h);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }

  private walk(ch: Character, path: P2[], speed: number, dt: number) {
    if (!path.length) {
      ch.moveSpeed = 0;
      return false;
    }
    const t = path[0];
    const p = ch.group.position;
    const dx = t.x - p.x;
    const dz = t.z - p.z;
    const d = Math.hypot(dx, dz);
    const step = speed * dt;
    if (d <= step) {
      p.x = t.x;
      p.z = t.z;
      path.shift();
    } else {
      p.x += (dx / d) * step;
      p.z += (dz / d) * step;
    }
    if (d > 0.001) ch.faceAngle(Math.atan2(dx, dz), dt, 12);
    ch.moveSpeed = speed;
    return true;
  }

  private collides(x: number, z: number) {
    if (x < -8.7 || x > 8.7 || z < -5.7 || z > 5.8) return true;
    const r = 0.26;
    for (const o of this.world.obstacles) {
      if (x > o.minX - r && x < o.maxX + r && z > o.minZ - r && z < o.maxZ + r) return true;
    }
    return false;
  }

  private headPos(ch: Character, out = new THREE.Vector3()) {
    const s = ch.opts.scale ?? 1;
    return out.set(ch.group.position.x, (ch.seated ? 1.9 : 2.3) * s, ch.group.position.z);
  }

  private project(v: THREE.Vector3) {
    const p = v.clone().project(this.camera);
    const w = this.container.clientWidth;
    const h = this.container.clientHeight;
    return { x: (p.x * 0.5 + 0.5) * w, y: (-p.y * 0.5 + 0.5) * h, vis: p.z < 1 && p.z > -1 };
  }

  // ---------- žaidėjas ----------
  private updatePlayer(dt: number) {
    const g = this.game;
    const p = this.player;
    const pos = p.group.position;
    const act = g.activity;
    p.group.visible = !(act && (act.kind === 'wc' || act.kind === 'outside'));
    const wantHold: HoldKind = act?.kind === 'coffee' ? 'cup' : act?.kind === 'parcel' ? 'parcel' : 'none';
    if (p.hold !== wantHold) p.setHold(wantHold);

    let moved = false;
    const canMove = g.status === 'playing' && !act && !this.locked;
    if (canMove) {
      let ix = 0;
      let iz = 0;
      const k = this.keys;
      if (k.has('a') || k.has('arrowleft')) ix -= 1;
      if (k.has('d') || k.has('arrowright')) ix += 1;
      if (k.has('w') || k.has('arrowup')) iz -= 1;
      if (k.has('s') || k.has('arrowdown')) iz += 1;
      if (ix || iz) {
        this.path = [];
        this.target = null;
        const l = Math.hypot(ix, iz);
        const sp = 4.0 * dt;
        const nx = pos.x + (ix / l) * sp;
        const nz = pos.z + (iz / l) * sp;
        if (!this.collides(nx, pos.z)) pos.x = nx;
        if (!this.collides(pos.x, nz)) pos.z = nz;
        p.faceAngle(Math.atan2(ix, iz), dt, 14);
        moved = true;
        p.moveSpeed = 4.0;
      } else if (this.path.length) {
        moved = this.walk(p, this.path, 4.0, dt);
        if (!this.path.length) {
          const t = this.target;
          if (t) this.arrive(t);
        }
      }
      // Vakarė – artumas
      if (this.target === 'vakare') {
        const v = this.vak.group.position;
        if (Math.hypot(v.x - pos.x, v.z - pos.z) < 1.35) {
          this.path = [];
          this.arrive('vakare');
        } else if (this.path.length === 0) {
          this.path = this.nav.find({ x: pos.x, z: pos.z }, this.standOf('vakare'));
        }
      }
    } else if (act) {
      const f: Record<string, number> = { coffee: Math.PI, sort: Math.PI, parcel: Math.PI / 2, sign: Math.PI / 2, clean: Math.PI / 2 };
      if (f[act.kind] != null) p.faceAngle(f[act.kind], dt, 8);
    }
    if (!moved) p.moveSpeed = 0;
    // pasidaro nepasiekiamas – nustatom
    p.update(dt);
  }

  // ---------- Paulina ----------
  private updatePaulina(dt: number, playing: boolean) {
    const ch = this.pau;
    const g = this.game;
    if (!playing) {
      ch.update(0);
      return;
    }
    const hasCall = g.pending.some((p) => p.kind === 'girl' && p.station === 'paulina');
    switch (this.pState) {
      case 'desk':
        this.pTimer -= dt;
        g.away.paulina = false;
        if (this.pTimer <= 0 && !hasCall) {
          ch.seated = false;
          ch.typing = false;
          ch.group.position.set(PAU_SEAT.x, 0, PAU_SEAT.z + 0.4);
          this.pPath = this.nav.find({ x: PAU_SEAT.x, z: PAU_SEAT.z + 0.4 }, VAPE_SPOT);
          this.pState = 'out';
          g.away.paulina = true;
        }
        break;
      case 'out':
        if (hasCall) {
          this.pState = 'back';
          this.pPath = this.nav.find({ x: ch.group.position.x, z: ch.group.position.z }, { x: PAU_SEAT.x, z: PAU_SEAT.z + 0.4 });
          break;
        }
        this.walk(ch, this.pPath, 2.1, dt);
        if (!this.pPath.length) {
          this.pState = 'vape';
          this.pTimer = rnd(9, 13);
          this.puffT = 1;
          ch.setHold('vape');
        }
        break;
      case 'vape':
        ch.moveSpeed = 0;
        ch.faceAngle(Math.PI, dt, 6);
        this.pTimer -= dt;
        this.puffT -= dt;
        if (this.puffT <= 0 && ch.puffing <= 0) {
          ch.puffing = 1.3;
          this.puffT = rnd(2.8, 3.8);
        }
        if (ch.puffing > 0) {
          ch.puffing -= dt;
          if (ch.puffing <= 0) this.vapor(ch);
        }
        if (this.pTimer <= 0 || hasCall) {
          ch.setHold('none');
          this.pState = 'back';
          this.pPath = this.nav.find({ x: ch.group.position.x, z: ch.group.position.z }, { x: PAU_SEAT.x, z: PAU_SEAT.z + 0.4 });
        }
        break;
      case 'back':
        this.walk(ch, this.pPath, 2.1, dt);
        if (!this.pPath.length) {
          ch.group.position.set(PAU_SEAT.x, 0, PAU_SEAT.z);
          ch.seated = true;
          ch.typing = true;
          ch.setFacing(Math.PI);
          this.pState = 'desk';
          this.pTimer = rnd(26, 46);
          g.away.paulina = false;
        }
        break;
    }
    ch.update(dt);
  }

  private vapor(ch: Character) {
    const p = ch.group.position;
    const a = ch.group.rotation.y;
    for (let i = 0; i < 9; i++) {
      this.particles.emit(
        p.x + Math.sin(a) * 0.3,
        1.7,
        p.z + Math.cos(a) * 0.3,
        Math.sin(a) * 0.4 + rnd(-0.25, 0.25),
        rnd(0.25, 0.55),
        Math.cos(a) * 0.4 + rnd(-0.25, 0.25),
        rnd(2.2, 3.4),
        0.25,
        rnd(1.1, 1.9),
        0xe9f5ff,
        0.55,
      );
    }
  }

  // ---------- Vakarė ----------
  private updateVakare(dt: number, playing: boolean) {
    const ch = this.vak;
    const g = this.game;
    if (!playing) {
      ch.update(0);
      return;
    }
    const callMe = g.pending.some((p) => p.kind === 'girl' && p.station === 'vakare');
    const angry = g.pending.some((p) => p.kind === 'mugs');
    const pp = this.player.group.position;
    ch.setMood(angry ? 'angry' : 'normal');
    g.away.vakare = this.vState === 'smoke';
    if (angry && this.vState !== 'angry') {
      this.vState = 'angry';
      ch.group.visible = true;
      this.vPath = this.nav.find({ x: ch.group.position.x, z: ch.group.position.z }, { x: 6.6, z: 3.5 });
    } else if (!angry && this.vState === 'angry') {
      this.vState = 'idle';
      this.vTimer = 2;
    } else if (callMe && this.vState !== 'summon' && this.vState !== 'angry') {
      this.vState = 'summon';
      ch.group.visible = true;
      this.vLastTarget = { x: 1e3, z: 1e3 };
    } else if (!callMe && this.vState === 'summon') {
      this.vState = 'idle';
      this.vTimer = 3;
    }

    if (this.vHold > 0) {
      this.vHold -= dt;
      ch.moveSpeed = 0;
      this.vPath = [];
      const dx = pp.x - ch.group.position.x;
      const dz = pp.z - ch.group.position.z;
      ch.faceAngle(Math.atan2(dx, dz), dt, 8);
      ch.update(dt);
      return;
    }

    switch (this.vState) {
      case 'idle':
        ch.moveSpeed = 0;
        this.vTimer -= dt;
        if (this.vTimer <= 0) {
          const smoke = Math.random() < 0.14 && !callMe;
          const wp = smoke ? SMOKE_DOOR : pick(VAK_WP);
          this.vPath = this.nav.find({ x: ch.group.position.x, z: ch.group.position.z }, wp);
          this.vState = smoke ? 'smoke' : 'walk';
          this.vTimer = smoke ? 8 : 0;
        }
        break;
      case 'walk':
        this.walk(ch, this.vPath, 1.9, dt);
        if (!this.vPath.length) {
          this.vState = 'idle';
          this.vTimer = rnd(2.5, 6.5);
        }
        break;
      case 'smoke':
        if (this.vPath.length) this.walk(ch, this.vPath, 1.9, dt);
        else {
          ch.moveSpeed = 0;
          if (ch.group.visible) {
            ch.group.visible = false;
            sfx.door();
          }
          this.vTimer -= dt;
          if (this.vTimer <= 0) {
            ch.group.visible = true;
            ch.group.position.set(SMOKE_DOOR.x, 0, SMOKE_DOOR.z + 0.3);
            this.vState = 'idle';
            this.vTimer = 1.2;
          }
        }
        break;
      case 'summon': {
        // eina arčiau žaidėjo
        const dx = pp.x - ch.group.position.x;
        const dz = pp.z - ch.group.position.z;
        const d = Math.hypot(dx, dz);
        if (d > 2.2) {
          if (Math.hypot(pp.x - this.vLastTarget.x, pp.z - this.vLastTarget.z) > 1.5 || !this.vPath.length) {
            this.vLastTarget = { x: pp.x, z: pp.z };
            this.vPath = this.nav.find({ x: ch.group.position.x, z: ch.group.position.z }, { x: pp.x - (dx / d) * 1.6, z: pp.z - (dz / d) * 1.6 });
          }
          this.walk(ch, this.vPath, 2.4, dt);
        } else {
          ch.moveSpeed = 0;
          ch.faceAngle(Math.atan2(dx, dz), dt, 8);
        }
        break;
      }
      case 'angry':
        if (this.vPath.length) this.walk(ch, this.vPath, 3.0, dt);
        else {
          ch.moveSpeed = 0;
          ch.faceAngle(Math.atan2(7.0 - ch.group.position.x, 4.3 - ch.group.position.z), dt, 8);
        }
        break;
    }
    ch.update(dt);
  }

  // ---------- Kurjeriai ----------
  private makeCourier(kind: string): Courier {
    const opts =
      kind === 'omniva'
        ? { name: 'Omniva', nameColor: '#fdba74', skin: 0xe9bf9c, hair: 0x3a2a1a, hairStyle: 'cap' as const, capColor: 0xff6a00, top: 0x1f2937, bottom: 0x1f2937, vest: 0xff6a00 }
        : kind === 'savex'
          ? { name: 'Savex', nameColor: '#93c5fd', skin: 0xdcae8c, hair: 0x1a1a1a, hairStyle: 'short' as const, top: 0x1e40af, bottom: 0x111827, beard: true }
          : { name: 'Novakopa', nameColor: '#86efac', skin: 0xf0c7a4, hair: 0x7a4b1e, hairStyle: 'cap' as const, capColor: 0x15803d, top: 0x16a34a, bottom: 0x1f2937, beard: true };
    const ch = new Character(opts);
    ch.group.position.set(DOOR_IN.x + 0.5, 0, DOOR_IN.z);
    ch.setFacing(-Math.PI / 2);
    ch.setHold(kind === 'novakopa' ? 'box' : 'parcel');
    this.scene.add(ch.group);
    sfx.door();
    return { ch, path: this.nav.find({ x: DOOR_IN.x, z: DOOR_IN.z }, COURIER_SPOT), state: 'in', kind, hopT: 0 };
  }

  private updateCouriers(dt: number, playing: boolean) {
    const g = this.game;
    if (playing) {
      const ids = new Set<number>();
      for (const p of g.pending) {
        if (p.kind === 'omniva' || p.kind === 'savex' || p.kind === 'novakopa') {
          ids.add(p.id);
          if (!this.couriers.has(p.id)) {
            const c = this.makeCourier(p.kind);
            this.couriers.set(p.id, c);
            this.lastCourier = c;
          }
        }
      }
      for (const [id, c] of this.couriers) {
        if (!ids.has(id)) {
          this.couriers.delete(id);
          c.state = 'out';
          c.path = [{ x: DOOR_IN.x + 0.6, z: DOOR_IN.z }];
          if (c.kind === 'novakopa' && g.mugCrashes > this.lastCrashes) {
            this.throwBox(c);
            this.lastCrashes = g.mugCrashes;
          } else if (c.kind !== 'novakopa') {
            c.ch.setHold('none');
          }
          this.leaving.push(c);
        }
      }
    }
    const all = [...this.couriers.values(), ...this.leaving];
    for (const c of all) {
      if (playing) {
        if (c.state === 'in') {
          this.walk(c.ch, c.path, 2.4, dt);
          if (!c.path.length) {
            c.state = 'wait';
            c.ch.setFacing(-Math.PI / 2);
          }
        } else if (c.state === 'wait') {
          c.ch.moveSpeed = 0;
          c.hopT += dt;
          c.ch.faceAngle(Math.PI * 0.5 * -1 + Math.sin(c.hopT * 0.8) * 0.3, dt, 5);
        } else {
          this.walk(c.ch, c.path, 2.6, dt);
          if (!c.path.length) {
            this.scene.remove(c.ch.group);
            c.ch.dispose();
            this.leaving = this.leaving.filter((x) => x !== c);
            if (this.lastCourier === c) this.lastCourier = null;
          }
        }
      }
      c.ch.update(playing ? dt : 0);
    }
  }

  private throwBox(c: Courier) {
    c.ch.setHold('none');
    // šukės
    this.clearShards();
    const white = mat(0xf8fafc, 0.35);
    const colors = [0xf8fafc, 0xf8fafc, 0xfacc15, 0x38bdf8, 0xf472b6, 0xf8fafc];
    const base = new THREE.Vector3(7.0, 0.9, 3.6);
    const cardboard = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.08, 0.6), mat(0xc19a6b, 0.9));
    cardboard.position.set(7.0, 0.04, 3.7);
    cardboard.rotation.y = 0.4;
    cardboard.castShadow = true;
    this.shardGroup.add(cardboard);
    for (let i = 0; i < 22; i++) {
      const arc = Math.random() < 0.55;
      const geo = arc
        ? new THREE.CylinderGeometry(0.075, 0.075, 0.1 + Math.random() * 0.03, 10, 1, true, Math.random() * 6, 1.5 + Math.random() * 1.5)
        : new THREE.BoxGeometry(0.06 + Math.random() * 0.06, 0.012, 0.05 + Math.random() * 0.06);
      const m = new THREE.Mesh(geo, arc ? new THREE.MeshStandardMaterial({ color: colors[i % colors.length], roughness: 0.3, side: THREE.DoubleSide }) : white);
      m.castShadow = true;
      m.position.copy(base).add(new THREE.Vector3(rnd(-0.2, 0.2), rnd(0, 0.3), rnd(-0.2, 0.2)));
      const ang = Math.random() * Math.PI * 2;
      const sp = rnd(1.2, 3.6);
      this.shardGroup.add(m);
      this.shards.push({ m, v: new THREE.Vector3(Math.cos(ang) * sp * 0.7, rnd(1.5, 3.4), Math.sin(ang) * sp * 0.7), spin: new THREE.Vector3(rnd(-8, 8), rnd(-8, 8), rnd(-8, 8)), landed: false });
    }
    for (let i = 0; i < 14; i++) this.particles.emit(7.0, 1.0, 3.6, rnd(-1.2, 1.2), rnd(0.4, 1.4), rnd(-1.2, 1.2), rnd(0.6, 1.1), 0.3, 0.9, 0xf1f5f9, 0.6);
    this.shake = 0.5;
  }

  private clearShards() {
    this.shardGroup.children.slice().forEach((c) => {
      this.shardGroup.remove(c);
      const m = c as THREE.Mesh;
      m.geometry?.dispose();
    });
    this.shards = [];
  }

  private updateShards(dt: number) {
    const g = this.game;
    if (!g.mugsOnFloor && this.shardGroup.children.length) this.clearShards();
    for (const s of this.shards) {
      if (s.landed) continue;
      s.v.y -= 9.8 * dt;
      s.m.position.addScaledVector(s.v, dt);
      s.m.rotation.x += s.spin.x * dt;
      s.m.rotation.y += s.spin.y * dt;
      s.m.rotation.z += s.spin.z * dt;
      const x = s.m.position.x;
      const z = s.m.position.z;
      if (x > 8.7) s.v.x *= -0.4;
      if (s.m.position.y <= 0.03) {
        s.m.position.y = 0.03;
        if (Math.abs(s.v.y) > 1.2) s.v.y *= -0.35;
        else {
          s.landed = true;
          s.m.rotation.x = Math.PI / 2 * (Math.random() < 0.5 ? 0 : 1);
          s.m.rotation.z = Math.random() * 3;
        }
        s.v.x *= 0.6;
        s.v.z *= 0.6;
      }
      if (z > 5.8) s.v.z *= -0.4;
    }
  }

  // ---------- žymekliai ----------
  private syncMarkers() {
    const g = this.game;
    const want = new Map<string, { get: () => THREE.Vector3 | null; icon: string; text: string; cls: string }>();
    const defs = this.world.stations.defs;
    for (const a of g.attention()) {
      const d = defs[a.station];
      if (!d) continue;
      want.set('a' + a.key, { get: () => d.anchor, icon: a.icon, text: a.text, cls: a.level });
    }
    const girlCh: Record<GirlKey, Character> = { gabriele: this.gab, paulina: this.pau, vakare: this.vak };
    for (const p of g.pending) {
      const key = 'p' + p.id;
      if (p.kind === 'phone') want.set(key, { get: () => defs.phone!.anchor, icon: '📞', text: `Skambina ${p.who}`, cls: 'call' });
      else if (p.kind === 'mobile') want.set(key, { get: () => this.headPos(this.player), icon: '📱', text: `${p.who} skambina!`, cls: 'call' });
      else if (p.kind === 'girl') {
        const ch = girlCh[p.station as GirlKey];
        want.set(key, { get: () => (ch.group.visible ? this.headPos(ch).add(new THREE.Vector3(0, 0.35, 0)) : null), icon: '💬', text: 'Kviečia!', cls: 'girl' });
      } else if (p.kind === 'mugs') want.set(key, { get: () => defs.entrance!.anchor, icon: '😡', text: 'Vakarė pyksta!', cls: 'bad' });
      else want.set(key, { get: () => defs.entrance!.anchor, icon: p.kind === 'omniva' ? '🚚' : p.kind === 'savex' ? '🚐' : '📦', text: `${p.who} laukia`, cls: 'courier' });
    }
    for (const [k, m] of this.markers) {
      if (!want.has(k)) {
        m.el.remove();
        this.markers.delete(k);
      }
    }
    for (const [k, w] of want) {
      let m = this.markers.get(k);
      if (!m) {
        const el = document.createElement('div');
        el.className = 'mk';
        this.overlay.appendChild(el);
        m = { el, get: w.get };
        this.markers.set(k, m);
      }
      m.get = w.get;
      const html = `<div class="mk-ico">${w.icon}</div><div class="mk-txt">${w.text}</div>`;
      const cls = `mk mk-${w.cls}`;
      if (m.el.dataset.h !== html) {
        m.el.innerHTML = html;
        m.el.dataset.h = html;
      }
      if (m.el.className !== cls) m.el.className = cls;
    }
  }

  private placeOverlays() {
    for (const m of this.markers.values()) {
      const v = m.get();
      if (!v) {
        m.el.style.display = 'none';
        continue;
      }
      const s = this.project(v);
      m.el.style.display = s.vis ? '' : 'none';
      m.el.style.transform = `translate(${s.x.toFixed(1)}px, ${s.y.toFixed(1)}px) translate(-50%, -100%)`;
    }
    const g = this.game;
    const seen = new Set<number>();
    for (const s of g.shouts) {
      seen.add(s.id);
      let b = this.bubbles.get(s.id);
      if (!b) {
        const el = document.createElement('div');
        el.className = 'bub';
        el.textContent = s.text;
        this.overlay.appendChild(el);
        b = { el, who: s.who };
        this.bubbles.set(s.id, b);
      }
      let ch: Character | null = null;
      if (s.who === 'andrius') ch = this.player;
      else if (s.who === 'gabriele') ch = this.gab;
      else if (s.who === 'paulina') ch = this.pau;
      else if (s.who === 'vakare') ch = this.vak;
      else if (s.who === 'courier') ch = this.lastCourier?.ch ?? null;
      if (!ch || !ch.group.visible) {
        b.el.style.display = 'none';
        continue;
      }
      const pos = this.headPos(ch).add(new THREE.Vector3(0, 0.45, 0));
      const sc = this.project(pos);
      b.el.style.display = sc.vis ? '' : 'none';
      b.el.style.transform = `translate(${sc.x.toFixed(1)}px, ${sc.y.toFixed(1)}px) translate(-50%, -100%)`;
    }
    for (const [id, b] of this.bubbles) {
      if (!seen.has(id)) {
        b.el.remove();
        this.bubbles.delete(id);
      }
    }
  }

  // ---------- ciklas ----------
  private frame = (now: number) => {
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.frame);
    const dt = Math.min(0.05, (now - this.last) / 1000) * this.timeScale;
    this.last = now;
    this.time += dt;
    const g = this.game;
    const playing = g.status === 'playing';
    if (playing) g.tick(dt);
    const sdt = playing ? dt : 0;

    // kai žaidimas perkrautas
    if (g.machine.printed < this.lastPrinted) this.lastPrinted = g.machine.printed;
    if (g.mugCrashes < this.lastCrashes) this.lastCrashes = g.mugCrashes;

    this.updatePlayer(sdt);
    this.updatePaulina(sdt, playing);
    this.updateVakare(sdt, playing);
    this.gab.update(sdt);
    this.updateCouriers(sdt, playing);
    this.updateShards(sdt);
    this.world.update(sdt, g, this.time);

    // spausdinimo vizualai
    if (g.machine.printed > this.lastPrinted) {
      const cur = g.orders.find((o) => o.id === g.machine.current);
      const n = Math.min(3, g.machine.printed - this.lastPrinted);
      for (let i = 0; i < n; i++) this.world.machine.spawnPrint(cur?.photo ?? 0);
      this.lastPrinted = g.machine.printed;
    }

    // skambėjimas
    if (playing && (g.hasPending('phone') || g.hasPending('mobile'))) {
      this.ringT -= dt;
      if (this.ringT <= 0) {
        sfx.ring();
        this.ringT = 2.2;
      }
    } else this.ringT = 0;

    // dūmai / garai
    const m = g.machine;
    if (playing) {
      this.smokeAcc += dt;
      if (this.smokeAcc > 0.12) {
        this.smokeAcc = 0;
        const s = this.world.machine.smokeSpot;
        if (m.jam) this.particles.emit(s.x + rnd(-0.3, 0.3), s.y, s.z + 0.1, rnd(-0.1, 0.1), rnd(0.5, 0.9), rnd(0, 0.2), rnd(1.6, 2.4), 0.25, 1.1, 0x555a63, 0.6);
        if (m.error) this.particles.emit(-2.8, 1.9, -5.2, rnd(-0.3, 0.3), rnd(0.8, 1.4), rnd(-0.1, 0.2), rnd(0.5, 0.9), 0.12, 0.05, 0xffd24a, 0.9);
        if (m.warm > 0 && !m.error && !m.jam) this.particles.emit(-1.2, 1.5, -4.7, rnd(-0.1, 0.1), rnd(0.4, 0.7), rnd(-0.05, 0.05), rnd(1, 1.6), 0.15, 0.6, 0xd7dde5, 0.35);
      }
      if (g.activity?.kind === 'coffee') {
        this.steamAcc += dt;
        if (this.steamAcc > 0.18) {
          this.steamAcc = 0;
          const pp = this.player.group.position;
          this.particles.emit(pp.x, 1.3, pp.z + 0.35, rnd(-0.05, 0.05), 0.4, 0, 1.0, 0.1, 0.35, 0xffffff, 0.4);
        }
      }
    }
    this.particles.update(dt);

    // žiedai
    if (this.hovered) {
      const def = this.world.stations.defs[this.hovered];
      if (def) {
        const st = this.standOf(this.hovered);
        this.hoverRing.visible = true;
        this.hoverRing.position.set(st.x, 0.03, st.z);
        const sc = 1 + Math.sin(this.time * 6) * 0.08;
        this.hoverRing.scale.set(sc, sc, 1);
        const label = this.hovered === 'vakare' ? 'Vakarė – pakalbėti' : def.label;
        if (this.tip.textContent !== label) this.tip.textContent = label;
        this.tip.style.display = '';
        this.tip.style.transform = `translate(${this.pointer.x + 16}px, ${this.pointer.y + 14}px)`;
      }
    }
    if (this.clickT < 1) {
      this.clickT += dt * 2.2;
      const k = Math.min(1, this.clickT);
      this.clickRing.scale.setScalar(1 + k * 1.4);
      (this.clickRing.material as THREE.MeshBasicMaterial).opacity = 0.8 * (1 - k);
      if (k >= 1) this.clickRing.visible = false;
    }
    if (this.hovered || this.locked) this.updateHover();

    this.markerAcc += dt;
    if (this.markerAcc > 0.15) {
      this.markerAcc = 0;
      this.syncMarkers();
    }

    this.updateCamera(dt);
    this.placeOverlays();

    if (this.composer) this.composer.render();
    else this.renderer.render(this.scene, this.camera);
  };

  private updateCamera(dt: number) {
    const w = this.container.clientWidth || 1;
    const h = this.container.clientHeight || 1;
    const aspect = w / h;
    const fov = (this.camera.fov * Math.PI) / 180;
    let dist = 20.5 / (2 * Math.tan(fov / 2) * aspect);
    dist = Math.max(16, Math.min(28, dist));
    const follow = Math.max(0.28, Math.min(0.9, (1.75 - aspect) / 0.8 + 0.3));
    const pp = this.player.group.position;
    const tx = pp.x * follow;
    const tz = -1.1 + (pp.z + 1.1) * follow * 0.6;
    const k = Math.min(1, dt * 3);
    this.camTarget.x += (tx - this.camTarget.x) * k;
    this.camTarget.z += (tz - this.camTarget.z) * k;
    const pitch = (52 * Math.PI) / 180;
    this.camPos.set(this.camTarget.x, Math.sin(pitch) * dist, this.camTarget.z + Math.cos(pitch) * dist);
    // purtymas
    const g = this.game;
    const target = (g.machine.jam || g.machine.error ? 0.012 : 0) + (g.stress > 85 ? 0.02 : 0);
    this.shake = Math.max(this.shake - dt, 0);
    const amp = target + this.shake * 0.12;
    this.camera.position.set(this.camPos.x + (Math.random() - 0.5) * amp, this.camPos.y + (Math.random() - 0.5) * amp, this.camPos.z);
    this.camera.lookAt(this.camTarget);
    if (this.debugCam) {
      this.camera.position.copy(this.debugCam.pos);
      this.camera.lookAt(this.debugCam.target);
    }
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    const el = this.renderer.domElement;
    el.removeEventListener('pointermove', this.onMove);
    el.removeEventListener('pointerdown', this.onDown);
    el.removeEventListener('pointerleave', this.onLeave);
    window.removeEventListener('keydown', this.onKey);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
    this.ro.disconnect();
    this.composer?.dispose();
    this.renderer.dispose();
    el.remove();
    this.overlay.remove();
  }
}

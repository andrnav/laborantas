import * as THREE from 'three';
import { nameSprite } from './textures';

export interface CharOpts {
  name: string;
  nameColor?: string;
  skin: number;
  hair: number;
  hairStyle: 'short' | 'long' | 'ponytail' | 'bun' | 'bald' | 'cap';
  top: number;
  sleeves?: number;
  bottom: number;
  shoes?: number;
  apron?: number;
  vest?: number;
  glasses?: boolean;
  scale?: number;
  beard?: boolean;
  capColor?: number;
  hideName?: boolean;
}

const matCache = new Map<string, THREE.MeshStandardMaterial>();
export function mat(color: number, rough = 0.72, metal = 0, emissive = 0) {
  const k = `${color}-${rough}-${metal}-${emissive}`;
  let m = matCache.get(k);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal });
    if (emissive) {
      m.emissive = new THREE.Color(emissive);
      m.emissiveIntensity = 1.2;
    }
    matCache.set(k, m);
  }
  return m;
}

function mesh(geo: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) {
  const me = new THREE.Mesh(geo, m);
  me.position.set(x, y, z);
  me.castShadow = true;
  me.receiveShadow = true;
  return me;
}

export type HoldKind = 'none' | 'cup' | 'vape' | 'box' | 'phone' | 'parcel';
export type Mood = 'normal' | 'angry' | 'happy' | 'tired';

export class Character {
  group = new THREE.Group();
  body = new THREE.Group();
  legL = new THREE.Group();
  legR = new THREE.Group();
  armL = new THREE.Group();
  armR = new THREE.Group();
  head = new THREE.Group();
  holder = new THREE.Group();
  browL: THREE.Mesh;
  browR: THREE.Mesh;
  mouth: THREE.Mesh;
  nameTag: THREE.Sprite | null = null;
  seated = false;
  typing = false;
  puffing = 0;
  hold: HoldKind = 'none';
  phase = 0;
  time = Math.random() * 10;
  moveSpeed = 0;
  private items: Record<string, THREE.Object3D> = {};
  private facing = 0;
  vapeTip: THREE.Mesh | null = null;

  constructor(public opts: CharOpts) {
    const s = opts.scale ?? 1;
    this.group.add(this.body);
    this.group.scale.setScalar(s);
    const skin = mat(opts.skin, 0.6);
    const sleeves = mat(opts.sleeves ?? opts.top, 0.8);
    const topM = mat(opts.top, 0.8);
    const pants = mat(opts.bottom, 0.8);
    const shoes = mat(opts.shoes ?? 0x1c1c22, 0.6);

    // kojos
    [this.legL, this.legR].forEach((leg, i) => {
      const sx = i === 0 ? 1 : -1;
      leg.position.set(0.1 * sx, 0.9, 0);
      leg.add(mesh(new THREE.CapsuleGeometry(0.085, 0.62, 6, 12), pants, 0, -0.43, 0));
      leg.add(mesh(new THREE.BoxGeometry(0.16, 0.09, 0.28), shoes, 0, -0.85, 0.06));
      this.body.add(leg);
    });

    // liemuo
    const torso = mesh(new THREE.CapsuleGeometry(0.19, 0.32, 8, 16), topM, 0, 1.2, 0);
    torso.scale.set(1, 1, 0.68);
    this.body.add(torso);
    const hips = mesh(new THREE.CapsuleGeometry(0.17, 0.12, 6, 12), pants, 0, 0.93, 0);
    hips.scale.set(1.05, 1, 0.72);
    this.body.add(hips);

    if (opts.apron != null) {
      const ap = mesh(new THREE.BoxGeometry(0.36, 0.6, 0.035), mat(opts.apron, 0.85), 0, 1.1, 0.135);
      this.body.add(ap);
      const strap = mesh(new THREE.BoxGeometry(0.34, 0.04, 0.2), mat(opts.apron, 0.85), 0, 1.45, 0.02);
      this.body.add(strap);
    }
    if (opts.vest != null) {
      const v = mesh(new THREE.CapsuleGeometry(0.2, 0.28, 8, 16), mat(opts.vest, 0.75), 0, 1.2, 0);
      v.scale.set(1.0, 1.0, 0.75);
      this.body.add(v);
      const stripe = mesh(new THREE.BoxGeometry(0.42, 0.04, 0.3), mat(0xe8e8e8, 0.4), 0, 1.12, 0);
      this.body.add(stripe);
    }

    // rankos
    [this.armL, this.armR].forEach((arm, i) => {
      const sx = i === 0 ? 1 : -1;
      arm.position.set(0.26 * sx, 1.48, 0);
      arm.add(mesh(new THREE.CapsuleGeometry(0.058, 0.4, 6, 10), sleeves, 0, -0.28, 0));
      arm.add(mesh(new THREE.SphereGeometry(0.062, 12, 10), skin, 0, -0.58, 0));
      this.body.add(arm);
    });
    this.holder.position.set(0, -0.6, 0.06);
    this.armR.add(this.holder);

    // galva
    this.head.position.set(0, 1.62, 0);
    this.body.add(this.head);
    this.head.add(mesh(new THREE.SphereGeometry(0.17, 24, 18), skin, 0, 0.14, 0));
    this.head.add(mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.1, 10), skin, 0, -0.02, 0));
    const eyeM = mat(0x111118, 0.3);
    this.head.add(mesh(new THREE.SphereGeometry(0.02, 10, 8), eyeM, -0.062, 0.17, 0.153));
    this.head.add(mesh(new THREE.SphereGeometry(0.02, 10, 8), eyeM, 0.062, 0.17, 0.153));
    const browM = mat(opts.hair, 0.8);
    this.browL = mesh(new THREE.BoxGeometry(0.065, 0.014, 0.012), browM, -0.062, 0.215, 0.156);
    this.browR = mesh(new THREE.BoxGeometry(0.065, 0.014, 0.012), browM, 0.062, 0.215, 0.156);
    this.head.add(this.browL, this.browR);
    this.mouth = mesh(new THREE.BoxGeometry(0.06, 0.012, 0.01), mat(0x7a2e2e, 0.5), 0, 0.085, 0.163);
    this.head.add(this.mouth);
    const nose = mesh(new THREE.SphereGeometry(0.017, 8, 6), skin, 0, 0.125, 0.168);
    this.head.add(nose);

    const hairM = mat(opts.hair, 0.65);
    if (opts.hairStyle !== 'bald') {
      const cap = mesh(
        new THREE.SphereGeometry(0.183, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.6),
        hairM,
        0,
        0.145,
        -0.012,
      );
      cap.rotation.x = -0.32;
      this.head.add(cap);
    }
    if (opts.hairStyle === 'long') {
      const back = mesh(new THREE.CapsuleGeometry(0.165, 0.46, 8, 14), hairM, 0, -0.04, -0.1);
      back.scale.set(1, 1, 0.62);
      this.head.add(back);
    } else if (opts.hairStyle === 'ponytail') {
      const tail = mesh(new THREE.CapsuleGeometry(0.05, 0.34, 6, 10), hairM, 0, 0.0, -0.24);
      tail.rotation.x = 0.35;
      this.head.add(tail);
      this.head.add(mesh(new THREE.SphereGeometry(0.05, 10, 8), mat(0xe11d48, 0.6), 0, 0.2, -0.19));
    } else if (opts.hairStyle === 'bun') {
      this.head.add(mesh(new THREE.SphereGeometry(0.09, 14, 12), hairM, 0, 0.33, -0.1));
    } else if (opts.hairStyle === 'cap') {
      const brim = mesh(new THREE.BoxGeometry(0.2, 0.015, 0.16), mat(opts.capColor ?? 0xf97316, 0.6), 0, 0.235, 0.15);
      this.head.add(brim);
      const dome = mesh(
        new THREE.SphereGeometry(0.188, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.5),
        mat(opts.capColor ?? 0xf97316, 0.6),
        0,
        0.16,
        0,
      );
      this.head.add(dome);
    }
    if (opts.beard) {
      const b = mesh(new THREE.SphereGeometry(0.14, 14, 10, 0, Math.PI * 2, Math.PI * 0.5, Math.PI * 0.4), hairM, 0, 0.12, 0.045);
      b.scale.set(1.0, 1.0, 1.0);
      this.head.add(b);
    }
    if (opts.glasses) {
      const gm = mat(0x1f2937, 0.3, 0.6);
      const rl = mesh(new THREE.TorusGeometry(0.044, 0.007, 8, 18), gm, -0.062, 0.17, 0.166);
      const rr = mesh(new THREE.TorusGeometry(0.044, 0.007, 8, 18), gm, 0.062, 0.17, 0.166);
      const br = mesh(new THREE.BoxGeometry(0.03, 0.007, 0.007), gm, 0, 0.175, 0.168);
      this.head.add(rl, rr, br);
    }

    if (!opts.hideName) {
      const spr = nameSprite(opts.name, opts.nameColor ?? '#ffffff');
      spr.position.set(0, 2.32, 0);
      this.group.add(spr);
      this.nameTag = spr;
    }

    this.makeItems();
    this.setHold('none');
    this.setMood('normal');
  }

  private makeItems() {
    const cup = new THREE.Group();
    cup.add(mesh(new THREE.CylinderGeometry(0.05, 0.04, 0.1, 14), mat(0xffffff, 0.4), 0, 0.02, 0.0));
    cup.add(mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.012, 14), mat(0x3a2412, 0.3), 0, 0.07, 0));
    cup.add(mesh(new THREE.TorusGeometry(0.03, 0.008, 6, 10, Math.PI), mat(0xffffff, 0.4), 0.05, 0.02, 0));
    this.items.cup = cup;

    const vape = new THREE.Group();
    vape.add(mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 10), mat(0x22d3ee, 0.3, 0.4), 0, 0.0, 0.0));
    const tip = mesh(new THREE.SphereGeometry(0.014, 8, 8), mat(0xff3b6b, 0.3, 0, 0xff3b6b), 0, 0.085, 0);
    vape.add(tip);
    this.vapeTip = tip;
    vape.rotation.x = Math.PI / 2;
    this.items.vape = vape;

    const box = new THREE.Group();
    box.add(mesh(new THREE.BoxGeometry(0.48, 0.34, 0.34), mat(0xc19a6b, 0.9), 0, 0, 0));
    box.add(mesh(new THREE.BoxGeometry(0.5, 0.02, 0.06), mat(0xe9d8b0, 0.8), 0, 0.171, 0));
    box.position.set(0, 0, 0);
    this.items.box = box;

    const parcel = new THREE.Group();
    parcel.add(mesh(new THREE.BoxGeometry(0.32, 0.24, 0.26), mat(0xf97316, 0.7), 0, 0, 0));
    parcel.add(mesh(new THREE.BoxGeometry(0.34, 0.03, 0.08), mat(0xffffff, 0.6), 0, 0.0, 0.0));
    this.items.parcel = parcel;

    const phone = mesh(new THREE.BoxGeometry(0.05, 0.1, 0.01), mat(0x111827, 0.3, 0.3), 0, 0.03, 0);
    this.items.phone = phone;

    Object.values(this.items).forEach((o) => {
      o.visible = false;
      this.holder.add(o);
    });
  }

  setHold(k: HoldKind) {
    this.hold = k;
    Object.entries(this.items).forEach(([key, o]) => (o.visible = key === k));
    // dėžės nešimas abiem rankomis – dėžė priekyje
    const carry = k === 'box' || k === 'parcel';
    this.holder.position.set(0, -0.6, 0.06);
    if (carry) {
      this.holder.removeFromParent();
      this.body.add(this.holder);
      this.holder.position.set(0, 1.18, 0.34);
      this.holder.rotation.set(0, 0, 0);
    } else if (this.holder.parent !== this.armR) {
      this.holder.removeFromParent();
      this.armR.add(this.holder);
      this.holder.position.set(0, -0.6, 0.06);
    }
  }

  setMood(m: Mood) {
    const a = m === 'angry' ? 0.5 : m === 'tired' ? -0.35 : 0;
    this.browL.rotation.z = -a;
    this.browR.rotation.z = a;
    this.browL.position.y = this.browR.position.y = m === 'angry' ? 0.205 : 0.215;
    this.mouth.scale.set(m === 'happy' ? 1.7 : m === 'angry' ? 0.8 : 1, m === 'angry' ? 2.2 : m === 'happy' ? 1.6 : 1, 1);
  }

  faceAngle(target: number, dt: number, rate = 10) {
    let d = target - this.facing;
    while (d > Math.PI) d -= Math.PI * 2;
    while (d < -Math.PI) d += Math.PI * 2;
    this.facing += d * Math.min(1, dt * rate);
    this.group.rotation.y = this.facing;
  }
  setFacing(a: number) {
    this.facing = a;
    this.group.rotation.y = a;
  }

  update(dt: number) {
    this.time += dt;
    const t = this.time;
    const carry = this.hold === 'box' || this.hold === 'parcel';
    if (this.seated) {
      this.body.position.y = -0.4;
      this.legL.rotation.x = this.legR.rotation.x = -1.5;
      if (this.typing) {
        this.armL.rotation.x = -1.15 + Math.sin(t * 14) * 0.1;
        this.armR.rotation.x = -1.15 + Math.sin(t * 13 + 1.7) * 0.1;
      } else {
        this.armL.rotation.x = -0.9;
        this.armR.rotation.x = -0.9;
      }
      this.body.rotation.x = 0.08;
      this.head.rotation.y = Math.sin(t * 0.7) * 0.25;
      return;
    }
    this.body.rotation.x = 0;
    const k = Math.min(1, this.moveSpeed / 1.6);
    if (k > 0.02) this.phase += dt * (6 + this.moveSpeed * 1.4);
    const sw = Math.sin(this.phase);
    this.body.position.y = Math.abs(sw) * 0.045 * k;
    this.legL.rotation.x = sw * 0.75 * k;
    this.legR.rotation.x = -sw * 0.75 * k;
    this.head.rotation.y *= 0.9;
    if (carry) {
      this.armL.rotation.x = -1.25;
      this.armR.rotation.x = -1.25;
      this.armL.rotation.z = -0.15;
      this.armR.rotation.z = 0.15;
    } else {
      this.armL.rotation.z = 0.03;
      this.armR.rotation.z = -0.03;
      this.armL.rotation.x = -sw * 0.6 * k + Math.sin(t * 1.6) * 0.03;
      this.armR.rotation.x = sw * 0.6 * k + Math.sin(t * 1.6 + 1) * 0.03;
      if (this.hold === 'cup' && k < 0.1) {
        this.armR.rotation.x = -1.7 + Math.sin(t * 1.4) * 0.12;
      }
      if (this.hold === 'vape' && k < 0.1) {
        const pf = this.puffing > 0 ? 1 : 0;
        this.armR.rotation.x = -0.6 - pf * 1.5;
      }
      if (this.hold === 'phone') {
        this.armR.rotation.x = -2.2;
      }
    }
  }

  dispose() {
    this.group.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.geometry) m.geometry.dispose();
    });
  }
}

export function lowerAngle(dx: number, dz: number) {
  return Math.atan2(dx, dz);
}

import * as THREE from 'three';
import type { StationId } from '../game/game';
import { mat } from './characters';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface StationDef {
  id: StationId;
  label: string;
  anchor: THREE.Vector3;
  stand: { x: number; z: number };
  face: number;
  dynamic?: boolean;
}

export const M = {
  white: mat(0xe9ebe8, 0.45, 0.05),
  offwhite: mat(0xf2f0ea, 0.6, 0),
  grey: mat(0xc6ccd2, 0.5, 0.15),
  darkgrey: mat(0x5b6470, 0.5, 0.2),
  navy: mat(0x1d2a44, 0.4, 0.25),
  black: mat(0x101318, 0.45, 0.2),
  chrome: mat(0xcfd4da, 0.22, 0.95),
  steel: mat(0x9aa3ad, 0.35, 0.8),
  red: mat(0xd33a3a, 0.5, 0.1),
  green: mat(0x2fa35a, 0.5, 0.1),
  blue: mat(0x2f6fd6, 0.5, 0.1),
  yellow: mat(0xf2c230, 0.5, 0.1),
  orange: mat(0xf08a24, 0.55, 0.05),
  cardboard: mat(0xc19a6b, 0.9, 0),
  paper: mat(0xfafafa, 0.85, 0),
  plant: mat(0x2f8a45, 0.8, 0),
  pot: mat(0xb86b45, 0.8, 0),
  glass: new THREE.MeshStandardMaterial({ color: 0xbfe3f2, roughness: 0.08, metalness: 0.2, transparent: true, opacity: 0.28 }),
};

export function box(parent: THREE.Object3D, w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, cast = true) {
  const me = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  me.position.set(x, y, z);
  me.castShadow = cast;
  me.receiveShadow = true;
  parent.add(me);
  return me;
}
export function cyl(parent: THREE.Object3D, rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 18, cast = true) {
  const me = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), m);
  me.position.set(x, y, z);
  me.castShadow = cast;
  me.receiveShadow = true;
  parent.add(me);
  return me;
}
export function sph(parent: THREE.Object3D, r: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 16) {
  const me = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 4)), m);
  me.position.set(x, y, z);
  me.castShadow = true;
  me.receiveShadow = true;
  parent.add(me);
  return me;
}
export function plane(parent: THREE.Object3D, w: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0, rx = 0, ry = 0) {
  const me = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m);
  me.position.set(x, y, z);
  me.rotation.set(rx, ry, 0);
  me.receiveShadow = true;
  parent.add(me);
  return me;
}

const hitMat = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });

export class Stations {
  interactables: THREE.Mesh[] = [];
  defs: Partial<Record<StationId, StationDef>> = {};

  define(def: StationDef) {
    this.defs[def.id] = def;
  }
  tag(obj: THREE.Object3D, id: StationId) {
    obj.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) {
        o.userData.station = id;
        this.interactables.push(o as THREE.Mesh);
      }
    });
  }
  hit(id: StationId, parent: THREE.Object3D, w: number, h: number, d: number, x: number, y: number, z: number) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), hitMat);
    m.position.set(x, y, z);
    m.userData.station = id;
    parent.add(m);
    this.interactables.push(m);
    return m;
  }
}

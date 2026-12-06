import type { AABB } from './kit';

export interface P2 {
  x: number;
  z: number;
}

export class NavGrid {
  cell = 0.4;
  ox = -8.8;
  oz = -5.8;
  w = 44;
  h = 29;
  blocked: Uint8Array;

  constructor(obstacles: AABB[], inflate = 0.3) {
    this.blocked = new Uint8Array(this.w * this.h);
    for (let cz = 0; cz < this.h; cz++) {
      for (let cx = 0; cx < this.w; cx++) {
        const x = this.ox + (cx + 0.5) * this.cell;
        const z = this.oz + (cz + 0.5) * this.cell;
        for (const o of obstacles) {
          if (x > o.minX - inflate && x < o.maxX + inflate && z > o.minZ - inflate && z < o.maxZ + inflate) {
            this.blocked[cz * this.w + cx] = 1;
            break;
          }
        }
      }
    }
  }

  cellOf(x: number, z: number): [number, number] {
    const cx = Math.max(0, Math.min(this.w - 1, Math.floor((x - this.ox) / this.cell)));
    const cz = Math.max(0, Math.min(this.h - 1, Math.floor((z - this.oz) / this.cell)));
    return [cx, cz];
  }
  center(cx: number, cz: number): P2 {
    return { x: this.ox + (cx + 0.5) * this.cell, z: this.oz + (cz + 0.5) * this.cell };
  }
  isBlocked(x: number, z: number) {
    const [cx, cz] = this.cellOf(x, z);
    return this.blocked[cz * this.w + cx] === 1;
  }
  private nearestFree(cx: number, cz: number): [number, number] {
    if (!this.blocked[cz * this.w + cx]) return [cx, cz];
    for (let r = 1; r < 12; r++) {
      let best: [number, number] | null = null;
      let bd = 1e9;
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const nx = cx + dx;
          const nz = cz + dz;
          if (nx < 0 || nz < 0 || nx >= this.w || nz >= this.h) continue;
          if (this.blocked[nz * this.w + nx]) continue;
          const d = dx * dx + dz * dz;
          if (d < bd) {
            bd = d;
            best = [nx, nz];
          }
        }
      }
      if (best) return best;
    }
    return [cx, cz];
  }

  los(a: P2, b: P2) {
    const dx = b.x - a.x;
    const dz = b.z - a.z;
    const len = Math.hypot(dx, dz);
    const steps = Math.ceil(len / 0.12);
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      if (this.isBlocked(a.x + dx * t, a.z + dz * t)) return false;
    }
    return true;
  }

  find(from: P2, to: P2): P2[] {
    const [sx0, sz0] = this.cellOf(from.x, from.z);
    const [gx0, gz0] = this.cellOf(to.x, to.z);
    const [sx, sz] = this.nearestFree(sx0, sz0);
    const [gx, gz] = this.nearestFree(gx0, gz0);
    const goalFree = !this.blocked[gz0 * this.w + gx0];
    const goalPt: P2 = goalFree ? { x: to.x, z: to.z } : this.center(gx, gz);
    const W = this.w;
    const N = this.w * this.h;
    const g = new Float32Array(N).fill(1e9);
    const f = new Float32Array(N).fill(1e9);
    const came = new Int32Array(N).fill(-1);
    const closed = new Uint8Array(N);
    const open: number[] = [];
    const s = sz * W + sx;
    const goal = gz * W + gx;
    g[s] = 0;
    f[s] = Math.hypot(gx - sx, gz - sz);
    open.push(s);
    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.414],
      [-1, 1, 1.414],
      [1, -1, 1.414],
      [-1, -1, 1.414],
    ];
    let found = false;
    let iter = 0;
    while (open.length && iter++ < 4000) {
      let bi = 0;
      for (let i = 1; i < open.length; i++) if (f[open[i]] < f[open[bi]]) bi = i;
      const cur = open.splice(bi, 1)[0];
      if (cur === goal) {
        found = true;
        break;
      }
      closed[cur] = 1;
      const cx = cur % W;
      const cz = (cur / W) | 0;
      for (const [dx, dz, c] of dirs) {
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nz < 0 || nx >= W || nz >= this.h) continue;
        const ni = nz * W + nx;
        if (this.blocked[ni] || closed[ni]) continue;
        if (dx !== 0 && dz !== 0 && (this.blocked[cz * W + nx] || this.blocked[nz * W + cx])) continue;
        const ng = g[cur] + c;
        if (ng < g[ni]) {
          g[ni] = ng;
          came[ni] = cur;
          f[ni] = ng + Math.hypot(gx - nx, gz - nz);
          if (!open.includes(ni)) open.push(ni);
        }
      }
    }
    if (!found) return [goalPt];
    const cells: P2[] = [];
    let c = goal;
    while (c !== -1 && c !== s) {
      cells.push(this.center(c % W, (c / W) | 0));
      c = came[c];
    }
    cells.reverse();
    if (!cells.length) return [goalPt];
    cells[cells.length - 1] = goalPt;
    // supaprastinam (string pulling)
    const out: P2[] = [];
    let anchor: P2 = from;
    let i = 0;
    while (i < cells.length) {
      let j = cells.length - 1;
      while (j > i && !this.los(anchor, cells[j])) j--;
      out.push(cells[j]);
      anchor = cells[j];
      i = j + 1;
    }
    return out;
  }
}

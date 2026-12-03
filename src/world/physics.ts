import * as THREE from 'three';
import { ColliderBox, RampSurface, SurfaceMaterial } from '../types/game';

const CELL_SIZE = 16;

function cellKey(cx: number, cz: number): string {
  return `${cx},${cz}`;
}

type StampedColliderBox = ColliderBox & { _qs?: number };

export class CollisionWorld {
  private grid = new Map<string, StampedColliderBox[]>();
  private allBoxes: StampedColliderBox[] = [];
  private ramps: RampSurface[] = [];
  private playBounds = { minX: -84, maxX: 88, minZ: -76, maxZ: 66 };
  private minCameraY = 0.45;
  private floorDefaultY = 0;
  private queryStamp = 0;
  private readonly groundQueryBuf: ColliderBox[] = [];
  private readonly horizQueryBuf: ColliderBox[] = [];
  private readonly camQueryBuf: ColliderBox[] = [];
  private readonly blockQueryBuf: ColliderBox[] = [];
  private readonly repulseQueryBuf: ColliderBox[] = [];

  public getPlayBounds() {
    return this.playBounds;
  }

  public setBounds(
    bounds: { minX: number; maxX: number; minZ: number; maxZ: number },
    minCameraY = 0.45,
    floorDefaultY = 0,
  ): void {
    this.playBounds = { ...bounds };
    this.minCameraY = minCameraY;
    this.floorDefaultY = floorDefaultY;
  }

  public resetCityBounds(): void {
    this.playBounds = { minX: -84, maxX: 88, minZ: -76, maxZ: 66 };
    this.minCameraY = 0.45;
    this.floorDefaultY = 0;
  }

  public addBox(box: ColliderBox): void {
    this.allBoxes.push(box);
    const minCX = Math.floor(box.minX / CELL_SIZE);
    const maxCX = Math.floor(box.maxX / CELL_SIZE);
    const minCZ = Math.floor(box.minZ / CELL_SIZE);
    const maxCZ = Math.floor(box.maxZ / CELL_SIZE);

    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cz = minCZ; cz <= maxCZ; cz++) {
        const key = cellKey(cx, cz);
        let list = this.grid.get(key);
        if (!list) {
          list = [];
          this.grid.set(key, list);
        }
        list.push(box);
      }
    }
  }

  public addCenteredBox(
    cx: number,
    cy: number,
    cz: number,
    width: number,
    height: number,
    depth: number,
    kind: 'solid' | 'platform' = 'solid',
    surface: SurfaceMaterial = 'stone',
    tag?: string,
  ): void {
    this.addBox({
      tag,
      minX: cx - width * 0.5,
      maxX: cx + width * 0.5,
      minY: cy - height * 0.5,
      maxY: cy + height * 0.5,
      minZ: cz - depth * 0.5,
      maxZ: cz + depth * 0.5,
      kind,
      surface,
    });
  }

  public removeBoxesByTag(tag: string): void {
    this.allBoxes = this.allBoxes.filter((b) => b.tag !== tag);
    for (const [key, list] of this.grid.entries()) {
      const filtered = list.filter((b) => b.tag !== tag);
      if (filtered.length === 0) {
        this.grid.delete(key);
      } else {
        this.grid.set(key, filtered);
      }
    }
  }

  public addRamp(ramp: RampSurface): void {
    this.ramps.push(ramp);
  }

  private queryNearby(x: number, z: number, radius: number, out: ColliderBox[]): ColliderBox[] {
    out.length = 0;
    this.queryStamp += 1;
    if (this.queryStamp > 1_000_000_000) {
      this.queryStamp = 1;
      for (let i = 0; i < this.allBoxes.length; i++) {
        this.allBoxes[i]._qs = 0;
      }
    }
    const stamp = this.queryStamp;
    const minCX = Math.floor((x - radius) / CELL_SIZE);
    const maxCX = Math.floor((x + radius) / CELL_SIZE);
    const minCZ = Math.floor((z - radius) / CELL_SIZE);
    const maxCZ = Math.floor((z + radius) / CELL_SIZE);

    for (let cx = minCX; cx <= maxCX; cx++) {
      for (let cz = minCZ; cz <= maxCZ; cz++) {
        const list = this.grid.get(cellKey(cx, cz));
        if (!list) continue;
        for (let i = 0; i < list.length; i++) {
          const b = list[i];
          if (b._qs !== stamp) {
            b._qs = stamp;
            out.push(b);
          }
        }
      }
    }
    return out;
  }

  /**
   * Computes ground height & surface material beneath (x, z) for a character at currentY.
   */
  public getGroundAt(
    x: number,
    z: number,
    currentY: number,
  ): { height: number; surface: SurfaceMaterial } {
    let bestHeight = this.floorDefaultY;
    let bestSurface: SurfaceMaterial = x > 68 ? 'grass' : 'stone';

    // Sidewalks / Modern district asphalt
    if (z < -15 && x < 56) {
      bestSurface = 'asphalt';
    } else if (x >= 56 && x <= 68) {
      bestSurface = 'stone';
    }

    // Check ramps first (bridges, citadel stairs)
    for (let i = 0; i < this.ramps.length; i++) {
      const r = this.ramps[i];
      if (x >= r.minX && x <= r.maxX && z >= r.minZ && z <= r.maxZ) {
        const t =
          r.axis === 'x'
            ? (x - r.minX) / Math.max(0.001, r.maxX - r.minX)
            : (z - r.minZ) / Math.max(0.001, r.maxZ - r.minZ);
        const h = r.startY + (r.endY - r.startY) * Math.max(0, Math.min(1, t));
        if (h <= currentY + 0.85 && h > bestHeight) {
          bestHeight = h;
          bestSurface = r.surface || 'stone';
        }
      }
    }

    // Check platform/solid box tops
    const nearby = this.queryNearby(x, z, 0.5, this.groundQueryBuf);
    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      if (x >= b.minX - 0.15 && x <= b.maxX + 0.15 && z >= b.minZ - 0.15 && z <= b.maxZ + 0.15) {
        if (b.maxY <= currentY + 0.65 && b.maxY > bestHeight) {
          bestHeight = b.maxY;
          bestSurface = b.surface || 'stone';
        }
      }
    }

    return { height: bestHeight, surface: bestSurface };
  }

  /**
   * Resolves horizontal cylinder-vs-AABB collisions with smooth wall sliding.
   * Mutates position X/Z in place and keeps player inside world bounds.
   */
  public resolveHorizontal(
    pos: THREE.Vector3,
    radius: number,
    playerHeight: number,
    stepHeight = 0.45,
  ): void {
    pos.x = Math.max(this.playBounds.minX, Math.min(this.playBounds.maxX, pos.x));
    pos.z = Math.max(this.playBounds.minZ, Math.min(this.playBounds.maxZ, pos.z));

    const nearby = this.queryNearby(pos.x, pos.z, radius + 1.0, this.horizQueryBuf);
    const footY = pos.y + stepHeight;
    const headY = pos.y + playerHeight;

    // Two iterations prevent corner tunneling between adjacent walls
    for (let iter = 0; iter < 2; iter++) {
      for (let i = 0; i < nearby.length; i++) {
        const b = nearby[i];
        if (b.kind !== 'solid') continue;
        if (headY <= b.minY || footY >= b.maxY) continue;

        const closestX = Math.max(b.minX, Math.min(pos.x, b.maxX));
        const closestZ = Math.max(b.minZ, Math.min(pos.z, b.maxZ));
        const dx = pos.x - closestX;
        const dz = pos.z - closestZ;
        const distSq = dx * dx + dz * dz;

        if (distSq < radius * radius) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pos.x += (dx / dist) * push;
            pos.z += (dz / dist) * push;
          } else {
            // Inside box center fallback: push along shallowest axis
            const penLeft = Math.abs(pos.x - b.minX);
            const penRight = Math.abs(b.maxX - pos.x);
            const penBack = Math.abs(pos.z - b.minZ);
            const penFront = Math.abs(b.maxZ - pos.z);
            const minPen = Math.min(penLeft, penRight, penBack, penFront);
            if (minPen === penLeft) pos.x = b.minX - radius;
            else if (minPen === penRight) pos.x = b.maxX + radius;
            else if (minPen === penBack) pos.z = b.minZ - radius;
            else pos.z = b.maxZ + radius;
          }
        }
      }
    }
  }

  /**
   * Ray-march / segment test against solid boxes so third-person camera stays in front of walls.
   */
  public clampCameraRay(
    origin: THREE.Vector3,
    desired: THREE.Vector3,
    out: THREE.Vector3,
    padding = 0.35,
  ): void {
    const dirX = desired.x - origin.x;
    const dirY = desired.y - origin.y;
    const dirZ = desired.z - origin.z;
    const maxDist = Math.sqrt(dirX * dirX + dirY * dirY + dirZ * dirZ);
    if (maxDist < 0.01) {
      out.copy(desired);
      return;
    }

    const invDx = dirX !== 0 ? 1 / dirX : 1e9;
    const invDy = dirY !== 0 ? 1 / dirY : 1e9;
    const invDz = dirZ !== 0 ? 1 / dirZ : 1e9;

    const midX = (origin.x + desired.x) * 0.5;
    const midZ = (origin.z + desired.z) * 0.5;
    const candidates = this.queryNearby(midX, midZ, maxDist * 0.6 + 2, this.camQueryBuf);

    let bestT = 1.0;
    for (let i = 0; i < candidates.length; i++) {
      const b = candidates[i];
      if (b.kind !== 'solid') continue;
      // Ignore very low curbs/planters for camera clipping
      if (b.maxY - b.minY < 0.9) continue;

      const t1 = (b.minX - origin.x) * invDx;
      const t2 = (b.maxX - origin.x) * invDx;
      const t3 = (b.minY - origin.y) * invDy;
      const t4 = (b.maxY - origin.y) * invDy;
      const t5 = (b.minZ - origin.z) * invDz;
      const t6 = (b.maxZ - origin.z) * invDz;

      const tmin = Math.max(Math.min(t1, t2), Math.min(t3, t4), Math.min(t5, t6));
      const tmax = Math.min(Math.max(t1, t2), Math.max(t3, t4), Math.max(t5, t6));

      if (tmax >= 0 && tmin <= tmax && tmin >= 0 && tmin < bestT) {
        bestT = tmin;
      }
    }

    const clampedDist = Math.max(0.8, bestT * maxDist - padding);
    const ratio = Math.min(1, clampedDist / maxDist);
    out.set(
      origin.x + dirX * ratio,
      origin.y + dirY * ratio,
      origin.z + dirZ * ratio,
    );
    // Keep camera above ground
    if (out.y < this.minCameraY) out.y = this.minCameraY;
  }

  public resolveCircleWall(
    pos: THREE.Vector3,
    centerX: number,
    centerZ: number,
    maxRadius: number,
    entityRadius: number,
  ): void {
    const dx = pos.x - centerX;
    const dz = pos.z - centerZ;
    const dist = Math.hypot(dx, dz);
    const limit = Math.max(0.5, maxRadius - entityRadius);
    if (dist > limit && dist > 1e-5) {
      pos.x = centerX + (dx / dist) * limit;
      pos.z = centerZ + (dz / dist) * limit;
    }
  }

  public isRiverWater(x: number, z: number, groundY: number): boolean {
    void z;
    return x > 55.6 && x < 68.4 && groundY < 0.36;
  }

  /**
   * Lightweight obstacle check for NPC & Enemy lookahead steering feelers.
   */
  public isPointBlocked(
    x: number,
    z: number,
    y: number,
    radius = 0.42,
    height = 1.72,
    stepHeight = 0.45,
  ): boolean {
    if (
      x < this.playBounds.minX + radius ||
      x > this.playBounds.maxX - radius ||
      z < this.playBounds.minZ + radius ||
      z > this.playBounds.maxZ - radius
    ) {
      return true;
    }

    const nearby = this.queryNearby(x, z, radius + 0.6, this.blockQueryBuf);
    const footY = y + stepHeight;
    const headY = y + height;

    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      if (b.kind !== 'solid') continue;
      if (headY <= b.minY || footY >= b.maxY) continue;
      const closestX = Math.max(b.minX, Math.min(x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      if (dx * dx + dz * dz < radius * radius) {
        return true;
      }
    }
    return false;
  }

  /**
   * Continuous swept-circle clearance test along (x1,z1)->(x2,z2) so bots never clip corners or thin obstacles.
   */
  public isSegmentClear(
    x1: number,
    z1: number,
    x2: number,
    z2: number,
    startY: number,
    clearRadius = 0.66,
    height = 1.72,
    stepHeight = 0.45,
  ): boolean {
    const dx = x2 - x1;
    const dz = z2 - z1;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.02) {
      return !this.isPointBlocked(x2, z2, startY, clearRadius, height, stepHeight);
    }

    const steps = Math.max(2, Math.ceil(dist / 0.45));
    let curY = startY;
    for (let s = 1; s <= steps; s++) {
      const t = s / steps;
      const sx = x1 + dx * t;
      const sz = z1 + dz * t;
      const g = this.getGroundAt(sx, sz, curY + 0.65);
      if (Math.abs(g.height - curY) > 0.9) {
        return false;
      }
      curY = g.height;
      if (this.isRiverWater(sx, sz, curY)) {
        return false;
      }
      if (this.isPointBlocked(sx, sz, curY, clearRadius, height, stepHeight)) {
        return false;
      }
    }
    return true;
  }

  /**
   * Computes smooth outward repulsion from nearby solid obstacles before physical contact occurs.
   */
  public getClearanceRepulsion(
    x: number,
    z: number,
    y: number,
    bufferRadius: number,
    out: { x: number; z: number; minClearance: number },
  ): void {
    out.x = 0;
    out.z = 0;
    out.minClearance = bufferRadius;

    const nearby = this.queryNearby(x, z, bufferRadius + 0.6, this.repulseQueryBuf);
    const footY = y + 0.42;
    const headY = y + 1.72;

    for (let i = 0; i < nearby.length; i++) {
      const b = nearby[i];
      if (b.kind !== 'solid') continue;
      if (headY <= b.minY || footY >= b.maxY) continue;

      const closestX = Math.max(b.minX, Math.min(x, b.maxX));
      const closestZ = Math.max(b.minZ, Math.min(z, b.maxZ));
      const dx = x - closestX;
      const dz = z - closestZ;
      const dist = Math.hypot(dx, dz);

      if (dist < out.minClearance) {
        out.minClearance = dist;
      }
      if (dist < bufferRadius) {
        const strength = (bufferRadius - dist) / bufferRadius;
        const push = strength * strength * 2.2;
        if (dist > 1e-4) {
          out.x += (dx / dist) * push;
          out.z += (dz / dist) * push;
        } else {
          out.x += 1.0;
        }
      }
    }

    // Also push away from river parapets / edges if ground drops to water
    if (x > 54.6 && x < 56.5 && this.isRiverWater(x + 1.2, z, this.getGroundAt(x + 1.2, z, y + 0.6).height)) {
      out.x -= 0.85;
    } else if (x > 67.5 && x < 69.4 && this.isRiverWater(x - 1.2, z, this.getGroundAt(x - 1.2, z, y + 0.6).height)) {
      out.x += 0.85;
    }
  }

  // =========================================================================
  // Elevation-Aware A* Navigation Grid (City Bounds)
  // =========================================================================
  private navBuilt = false;
  private navCols = 0;
  private navRows = 0;
  private readonly navCellSize = 1.25;
  private readonly navMinX = -84;
  private readonly navMinZ = -76;
  private navWalkable = new Uint8Array(0);
  private navHeight = new Float32Array(0);
  private navG = new Float32Array(0);
  private navState = new Uint8Array(0);
  private navParent = new Int32Array(0);
  private navVisited: number[] = [];
  private navHeapIdx = new Int32Array(0);
  private navHeapF = new Float32Array(0);

  public buildNavGrid(extraAvoidCircles: Array<{ x: number; z: number; radius: number }> = []): void {
    const width = 88 - this.navMinX;
    const depth = 66 - this.navMinZ;
    this.navCols = Math.ceil(width / this.navCellSize);
    this.navRows = Math.ceil(depth / this.navCellSize);
    const total = this.navCols * this.navRows;

    this.navWalkable = new Uint8Array(total);
    this.navHeight = new Float32Array(total);
    this.navG = new Float32Array(total);
    this.navState = new Uint8Array(total);
    this.navParent = new Int32Array(total);
    this.navHeapIdx = new Int32Array(total);
    this.navHeapF = new Float32Array(total);

    for (let gz = 0; gz < this.navRows; gz++) {
      const wz = this.navMinZ + (gz + 0.5) * this.navCellSize;
      for (let gx = 0; gx < this.navCols; gx++) {
        const wx = this.navMinX + (gx + 0.5) * this.navCellSize;
        const idx = gz * this.navCols + gx;
        const g = this.getGroundAt(wx, wz, 10);
        this.navHeight[idx] = g.height;

        if (this.isRiverWater(wx, wz, g.height)) {
          this.navWalkable[idx] = 0;
          continue;
        }
        if (this.isPointBlocked(wx, wz, g.height, 0.68, 1.75, 0.45)) {
          this.navWalkable[idx] = 0;
          continue;
        }

        let hitExtra = false;
        for (let k = 0; k < extraAvoidCircles.length; k++) {
          const c = extraAvoidCircles[k];
          const dx = wx - c.x;
          const dz = wz - c.z;
          if (dx * dx + dz * dz < c.radius * c.radius) {
            hitExtra = true;
            break;
          }
        }
        this.navWalkable[idx] = hitExtra ? 0 : 1;
      }
    }
    this.navBuilt = true;
  }

  private findNearestWalkableCell(wx: number, wz: number, refY: number): number {
    const cgx = Math.max(0, Math.min(this.navCols - 1, Math.floor((wx - this.navMinX) / this.navCellSize)));
    const cgz = Math.max(0, Math.min(this.navRows - 1, Math.floor((wz - this.navMinZ) / this.navCellSize)));
    const startIdx = cgz * this.navCols + cgx;
    if (this.navWalkable[startIdx] && Math.abs(this.navHeight[startIdx] - refY) <= 1.6) {
      return startIdx;
    }

    let bestIdx = -1;
    let bestScore = Infinity;
    for (let r = 1; r <= 6; r++) {
      for (let dz = -r; dz <= r; dz++) {
        const gz = cgz + dz;
        if (gz < 0 || gz >= this.navRows) continue;
        for (let dx = -r; dx <= r; dx++) {
          if (Math.abs(dx) !== r && Math.abs(dz) !== r) continue;
          const gx = cgx + dx;
          if (gx < 0 || gx >= this.navCols) continue;
          const idx = gz * this.navCols + gx;
          if (!this.navWalkable[idx]) continue;
          const dy = Math.abs(this.navHeight[idx] - refY);
          if (dy > 1.8) continue;
          const cellWx = this.navMinX + (gx + 0.5) * this.navCellSize;
          const cellWz = this.navMinZ + (gz + 0.5) * this.navCellSize;
          const dSq = (cellWx - wx) * (cellWx - wx) + (cellWz - wz) * (cellWz - wz) + dy * 4;
          if (dSq < bestScore) {
            bestScore = dSq;
            bestIdx = idx;
          }
        }
      }
      if (bestIdx !== -1) return bestIdx;
    }
    return -1;
  }

  public findPath(
    startX: number,
    startZ: number,
    startY: number,
    goalX: number,
    goalZ: number,
    goalY: number,
    maxExpansions = 2200,
  ): Array<{ x: number; z: number }> {
    if (!this.navBuilt) {
      this.buildNavGrid();
    }

    // Fast path: direct clear line of sight with generous obstacle clearance
    if (
      Math.abs(startY - goalY) < 0.75 &&
      this.isSegmentClear(startX, startZ, goalX, goalZ, startY, 0.68)
    ) {
      return [{ x: goalX, z: goalZ }];
    }

    const startCell = this.findNearestWalkableCell(startX, startZ, startY);
    const goalCell = this.findNearestWalkableCell(goalX, goalZ, goalY);
    if (startCell === -1 || goalCell === -1) {
      return [{ x: goalX, z: goalZ }];
    }
    if (startCell === goalCell) {
      const gx = goalCell % this.navCols;
      const gz = Math.floor(goalCell / this.navCols);
      const cellWx = this.navMinX + (gx + 0.5) * this.navCellSize;
      const cellWz = this.navMinZ + (gz + 0.5) * this.navCellSize;
      return this.isPointBlocked(goalX, goalZ, goalY, 0.6)
        ? [{ x: cellWx, z: cellWz }]
        : [{ x: goalX, z: goalZ }];
    }

    const goalGx = goalCell % this.navCols;
    const goalGz = Math.floor(goalCell / this.navCols);
    const cols = this.navCols;
    const rows = this.navRows;

    const octile = (gx: number, gz: number) => {
      const adx = Math.abs(gx - goalGx);
      const adz = Math.abs(gz - goalGz);
      return adx + adz + (1.4142135 - 2) * Math.min(adx, adz);
    };

    const visited = this.navVisited;
    visited.length = 0;

    let heapSize = 0;
    const pushHeap = (cellIdx: number, fVal: number) => {
      let i = heapSize++;
      this.navHeapIdx[i] = cellIdx;
      this.navHeapF[i] = fVal;
      while (i > 0) {
        const p = (i - 1) >> 1;
        if (this.navHeapF[p] <= this.navHeapF[i]) break;
        const ti = this.navHeapIdx[p];
        const tf = this.navHeapF[p];
        this.navHeapIdx[p] = this.navHeapIdx[i];
        this.navHeapF[p] = this.navHeapF[i];
        this.navHeapIdx[i] = ti;
        this.navHeapF[i] = tf;
        i = p;
      }
    };

    const popHeap = (): number => {
      const top = this.navHeapIdx[0];
      heapSize--;
      if (heapSize > 0) {
        this.navHeapIdx[0] = this.navHeapIdx[heapSize];
        this.navHeapF[0] = this.navHeapF[heapSize];
        let i = 0;
        while (true) {
          const l = (i << 1) + 1;
          const r = l + 1;
          let smallest = i;
          if (l < heapSize && this.navHeapF[l] < this.navHeapF[smallest]) smallest = l;
          if (r < heapSize && this.navHeapF[r] < this.navHeapF[smallest]) smallest = r;
          if (smallest === i) break;
          const ti = this.navHeapIdx[i];
          const tf = this.navHeapF[i];
          this.navHeapIdx[i] = this.navHeapIdx[smallest];
          this.navHeapF[i] = this.navHeapF[smallest];
          this.navHeapIdx[smallest] = ti;
          this.navHeapF[smallest] = tf;
          i = smallest;
        }
      }
      return top;
    };

    this.navState[startCell] = 1;
    this.navG[startCell] = 0;
    this.navParent[startCell] = -1;
    visited.push(startCell);

    const startGx = startCell % cols;
    const startGz = Math.floor(startCell / cols);
    pushHeap(startCell, octile(startGx, startGz));

    let bestFallbackCell = startCell;
    let bestFallbackH = octile(startGx, startGz);
    let foundCell = -1;
    let expansions = 0;

    const dirs = [
      [1, 0, 1],
      [-1, 0, 1],
      [0, 1, 1],
      [0, -1, 1],
      [1, 1, 1.4142135],
      [1, -1, 1.4142135],
      [-1, 1, 1.4142135],
      [-1, -1, 1.4142135],
    ];

    while (heapSize > 0 && expansions < maxExpansions) {
      const cur = popHeap();
      if (this.navState[cur] === 2) continue;
      this.navState[cur] = 2;
      expansions++;

      if (cur === goalCell) {
        foundCell = cur;
        break;
      }

      const cx = cur % cols;
      const cz = Math.floor(cur / cols);
      const curH = this.navHeight[cur];
      const curG = this.navG[cur];

      const hCur = octile(cx, cz);
      if (hCur < bestFallbackH) {
        bestFallbackH = hCur;
        bestFallbackCell = cur;
      }

      for (let d = 0; d < 8; d++) {
        const dx = dirs[d][0];
        const dz = dirs[d][1];
        const cost = dirs[d][2];
        const nx = cx + dx;
        const nz = cz + dz;
        if (nx < 0 || nx >= cols || nz < 0 || nz >= rows) continue;

        const nIdx = nz * cols + nx;
        if (this.navState[nIdx] === 2 || !this.navWalkable[nIdx]) continue;
        const nH = this.navHeight[nIdx];
        if (Math.abs(nH - curH) > 0.85) continue;

        // Prevent corner clipping on diagonal transitions
        if (dx !== 0 && dz !== 0) {
          const adj1 = cz * cols + nx;
          const adj2 = nz * cols + cx;
          if (
            !this.navWalkable[adj1] ||
            !this.navWalkable[adj2] ||
            Math.abs(this.navHeight[adj1] - curH) > 0.85 ||
            Math.abs(this.navHeight[adj2] - curH) > 0.85
          ) {
            continue;
          }
        }

        const tentativeG = curG + cost;
        if (this.navState[nIdx] === 0 || tentativeG < this.navG[nIdx]) {
          if (this.navState[nIdx] === 0) visited.push(nIdx);
          this.navState[nIdx] = 1;
          this.navG[nIdx] = tentativeG;
          this.navParent[nIdx] = cur;
          pushHeap(nIdx, tentativeG + octile(nx, nz));
        }
      }
    }

    const endCell = foundCell !== -1 ? foundCell : bestFallbackCell;
    const rawReversed: Array<{ x: number; z: number; y: number }> = [];
    let trace = endCell;
    while (trace !== -1 && trace !== startCell) {
      const gx = trace % cols;
      const gz = Math.floor(trace / cols);
      rawReversed.push({
        x: this.navMinX + (gx + 0.5) * this.navCellSize,
        z: this.navMinZ + (gz + 0.5) * this.navCellSize,
        y: this.navHeight[trace],
      });
      trace = this.navParent[trace];
    }

    // Reset visited state array in O(visited.length)
    for (let i = 0; i < visited.length; i++) {
      this.navState[visited[i]] = 0;
    }

    if (rawReversed.length === 0) {
      return [{ x: goalX, z: goalZ }];
    }

    rawReversed.reverse();
    if (
      foundCell === goalCell &&
      !this.isPointBlocked(goalX, goalZ, goalY, 0.58) &&
      !this.isRiverWater(goalX, goalZ, goalY)
    ) {
      rawReversed[rawReversed.length - 1] = { x: goalX, z: goalZ, y: goalY };
    }

    // String-pulling path smoothing with generous clearance radius
    const smoothed: Array<{ x: number; z: number }> = [];
    let anchorX = startX;
    let anchorZ = startZ;
    let anchorY = startY;
    let i = 0;
    while (i < rawReversed.length) {
      let furthest = i;
      for (let j = rawReversed.length - 1; j > i; j--) {
        if (
          Math.abs(rawReversed[j].y - anchorY) < 0.7 &&
          this.isSegmentClear(anchorX, anchorZ, rawReversed[j].x, rawReversed[j].z, anchorY, 0.66)
        ) {
          furthest = j;
          break;
        }
      }
      const chosen = rawReversed[furthest];
      smoothed.push({ x: chosen.x, z: chosen.z });
      anchorX = chosen.x;
      anchorZ = chosen.z;
      anchorY = chosen.y;
      i = furthest + 1;
    }

    return smoothed;
  }

  public getColliderCount(): number {
    return this.allBoxes.length;
  }
}

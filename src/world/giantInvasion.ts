import * as THREE from 'three';
import {
  ARENA_CENTER,
  ARENA_PILLARS,
  ARENA_RADIUS,
  BossArenaSystem,
} from './bossArena';
import { ArmoredGiantRig, buildArmoredGiantRig } from './giantModels';

export type InvasionPhase =
  | 'idle'
  | 'wall_shaking'
  | 'wall_cracking'
  | 'main_emerging'
  | 'small_emerging'
  | 'fighting'
  | 'victory';

export type GiantVariant = 'main' | 'small';

export type MainGiantAttack =
  | 'giant-cleave'
  | 'giant-stomp-quake'
  | 'giant-pauldron-rush'
  | 'giant-earth-slam';

export type SmallGiantAttack = 'quick-swipe' | 'lunge-slam' | 'heavy-smash';

export type GiantAttackKind = MainGiantAttack | SmallGiantAttack;

export type GiantUnitStatus =
  | 'hidden'
  | 'emerging'
  | 'chase'
  | 'windup'
  | 'strike'
  | 'recover'
  | 'hit'
  | 'defeated';

export interface GiantUnit {
  id: string;
  variant: GiantVariant;
  breachIndex: number;
  nameAr: string;
  nameEn: string;
  rig: ArmoredGiantRig;
  position: THREE.Vector3;
  yaw: number;
  radius: number;
  hp: number;
  maxHp: number;
  status: GiantUnitStatus;
  stateTimer: number;
  emergeDuration: number;
  emergeStartPos: THREE.Vector3;
  emergeEndPos: THREE.Vector3;
  attackCooldown: number;
  activeAttack: GiantAttackKind | null;
  strikeHitDone: boolean;
  dropImpactDone: boolean;
  hitFlashTimer: number;
  defeatAge: number;
  walkPhase: number;
  lastStepSign: number;
  flankAngleOffset: number;
  dodgeSign: number;
  stuckCheckTimer: number;
  stuckAnchorPos: THREE.Vector3;
  rushDirX: number;
  rushDirZ: number;
}

export interface GiantInvasionCallbacks {
  onWallShakeStart?: () => void;
  onWallCrackStart?: () => void;
  onWallBreachImpact?: (wallPos: THREE.Vector3, inwardDir: THREE.Vector3, isMain: boolean) => void;
  onMainGiantEmerge?: (pos: THREE.Vector3) => void;
  onSmallGiantEmerge?: (index: number, pos: THREE.Vector3) => void;
  onCeilingDropImpact?: (giant: GiantUnit) => void;
  onFightBegin?: () => void;
  onGiantFootstep?: (isMain: boolean, pos: THREE.Vector3) => void;
  onGiantAttackStart?: (giant: GiantUnit, kind: GiantAttackKind) => void;
  onGiantAttackImpact?: (
    giant: GiantUnit,
    kind: GiantAttackKind,
    damage: number,
    hitPos: THREE.Vector3,
    isAoE: boolean,
    aoeRadius: number,
  ) => void;
  onGiantDamaged?: (giant: GiantUnit, amount: number, defeatedNow: boolean) => void;
  onGiantDefeated?: (giant: GiantUnit) => void;
  onEncounterVictory?: () => void;
}

// Reusable scratch vectors (zero per-frame heap allocations inside update loop)
const _tmpStart = new THREE.Vector3();
const _tmpEnd = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();
const _tmpWallPos = new THREE.Vector3();
const _tmpHitPos = new THREE.Vector3();
const _steer = new THREE.Vector3();

const FIXED_SMALL_GIANT_COUNT = 3;
const SMALL_GIANT_SCALES = [0.55, 0.57, 0.56] as const;
const SMALL_GIANT_FLANKS = [-1.12, 0.0, 1.12] as const;

export function wrapAngle(rad: number): number {
  let a = rad;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

export function lerpAngle(current: number, target: number, t: number): number {
  const diff = wrapAngle(target - current);
  return current + diff * t;
}

export class GiantInvasionManager {
  public readonly root = new THREE.Group();
  public phase: InvasionPhase = 'idle';
  public phaseTimer = 0;

  public readonly mainGiant: GiantUnit;
  public readonly smallGiants: GiantUnit[] = [];
  public readonly allGiants: GiantUnit[] = [];

  private hasTriggeredForRun = false;
  private crackPulseTick = 0;
  private smallEmergedMask = 0;
  private victoryFired = false;
  private cameraTargetPos = new THREE.Vector3(ARENA_CENTER.x, ARENA_CENTER.y + 3.2, ARENA_CENTER.z);

  constructor() {
    // 1. Main Emerging Giant (greatly buffed armored colossus dropping from ceiling)
    const mainRig = buildArmoredGiantRig('main', 1.0);
    mainRig.root.visible = false;
    this.root.add(mainRig.root);

    this.mainGiant = {
      id: 'giant-main',
      variant: 'main',
      breachIndex: 0,
      nameAr: 'عملاق السور المدرع',
      nameEn: 'WALL-BREAKER COLOSSUS',
      rig: mainRig,
      position: new THREE.Vector3(ARENA_CENTER.x, ARENA_CENTER.y, ARENA_CENTER.z),
      yaw: 0,
      radius: 1.65,
      hp: 950,
      maxHp: 950,
      status: 'hidden',
      stateTimer: 0,
      emergeDuration: 1.9,
      emergeStartPos: new THREE.Vector3(),
      emergeEndPos: new THREE.Vector3(),
      attackCooldown: 0.72,
      activeAttack: null,
      strikeHitDone: false,
      dropImpactDone: false,
      hitFlashTimer: 0,
      defeatAge: 0,
      walkPhase: 0,
      lastStepSign: 1,
      flankAngleOffset: 0,
      dodgeSign: 1,
      stuckCheckTimer: 0,
      stuckAnchorPos: new THREE.Vector3(),
      rushDirX: 0,
      rushDirZ: 1,
    };
    this.allGiants.push(this.mainGiant);

    // 2. Fixed 3 Stronger Small Giants from the same creature family (visibly smaller than Main)
    for (let i = 0; i < FIXED_SMALL_GIANT_COUNT; i++) {
      const smallRig = buildArmoredGiantRig('small', SMALL_GIANT_SCALES[i]);
      smallRig.root.visible = false;
      this.root.add(smallRig.root);

      const unit: GiantUnit = {
        id: `giant-small-${i + 1}`,
        variant: 'small',
        breachIndex: i + 1,
        nameAr: i === 0 ? 'عملاق الحجر الأصغر ١' : i === 1 ? 'عملاق الحجر الأصغر ٢' : 'عملاق الحجر الأصغر ٣',
        nameEn: `STONE GIANT RAIDER #${i + 1}`,
        rig: smallRig,
        position: new THREE.Vector3(ARENA_CENTER.x, ARENA_CENTER.y, ARENA_CENTER.z),
        yaw: 0,
        radius: 0.96,
        hp: 360,
        maxHp: 360,
        status: 'hidden',
        stateTimer: 0,
        emergeDuration: 1.32,
        emergeStartPos: new THREE.Vector3(),
        emergeEndPos: new THREE.Vector3(),
        attackCooldown: 0.65 + i * 0.25,
        activeAttack: null,
        strikeHitDone: false,
        dropImpactDone: false,
        hitFlashTimer: 0,
        defeatAge: 0,
        walkPhase: i * 1.4,
        lastStepSign: 1,
        flankAngleOffset: SMALL_GIANT_FLANKS[i],
        dodgeSign: i % 2 === 0 ? 1 : -1,
        stuckCheckTimer: 0,
        stuckAnchorPos: new THREE.Vector3(),
        rushDirX: 0,
        rushDirZ: 1,
      };
      this.smallGiants.push(unit);
      this.allGiants.push(unit);
    }
  }

  public isActive(): boolean {
    return this.phase !== 'idle';
  }

  public isCinematicLocked(): boolean {
    return (
      this.phase === 'wall_shaking' ||
      this.phase === 'wall_cracking' ||
      this.phase === 'main_emerging' ||
      this.phase === 'small_emerging'
    );
  }

  public isCombatActive(): boolean {
    return this.phase === 'fighting';
  }

  public isEncounterComplete(): boolean {
    return this.phase === 'victory';
  }

  public hasTriggeredThisRunOnce(): boolean {
    return this.hasTriggeredForRun;
  }

  public getAliveCount(): number {
    let alive = 0;
    for (let i = 0; i < this.allGiants.length; i++) {
      if (this.allGiants[i].status !== 'defeated' && this.allGiants[i].status !== 'hidden') {
        alive++;
      }
    }
    return alive;
  }

  public getSmallAliveCount(): number {
    let alive = 0;
    for (let i = 0; i < this.smallGiants.length; i++) {
      if (this.smallGiants[i].status !== 'defeated' && this.smallGiants[i].status !== 'hidden') {
        alive++;
      }
    }
    return alive;
  }

  public getCameraFocusPoint(outPos: THREE.Vector3): THREE.Vector3 {
    return outPos.copy(this.cameraTargetPos);
  }

  public reset(arena?: BossArenaSystem): void {
    this.phase = 'idle';
    this.phaseTimer = 0;
    this.hasTriggeredForRun = false;
    this.crackPulseTick = 0;
    this.smallEmergedMask = 0;
    this.victoryFired = false;

    for (let i = 0; i < this.allGiants.length; i++) {
      const g = this.allGiants[i];
      g.hp = g.maxHp;
      g.status = 'hidden';
      g.stateTimer = 0;
      g.activeAttack = null;
      g.strikeHitDone = false;
      g.dropImpactDone = false;
      g.hitFlashTimer = 0;
      g.defeatAge = 0;
      g.attackCooldown = g.variant === 'main' ? 0.72 : 0.65 + i * 0.22;
      g.rig.root.visible = false;
      g.rig.skinMat.emissive.setHex(0x000000);
      g.rig.skinMat.emissiveIntensity = 0;
      g.rig.armorMat.emissive.setHex(0x000000);
      g.rig.armorMat.emissiveIntensity = 0;
      this.resetRigPose(g);
    }

    if (arena) {
      arena.resetBreachWalls();
    }
  }

  public startSequence(arena: BossArenaSystem, callbacks: GiantInvasionCallbacks): boolean {
    if (this.hasTriggeredForRun || this.phase !== 'idle') {
      return false;
    }
    this.hasTriggeredForRun = true;
    this.phase = 'wall_shaking';
    this.phaseTimer = 0;
    this.crackPulseTick = 0;
    this.smallEmergedMask = 0;
    this.victoryFired = false;

    // Prepare overhead ceiling drop coordinates for all 4 pillar-free arena sectors
    for (let i = 0; i < this.allGiants.length; i++) {
      const g = this.allGiants[i];
      g.hp = g.maxHp;
      g.status = 'hidden';
      g.defeatAge = 0;
      g.hitFlashTimer = 0;
      g.activeAttack = null;
      g.dropImpactDone = false;
      const yaw = arena.getCeilingDropTransform(
        g.breachIndex,
        g.emergeStartPos,
        g.emergeEndPos,
        _tmpDir,
      );
      g.yaw = yaw;
      g.position.copy(g.emergeStartPos);
      g.stuckAnchorPos.copy(g.emergeEndPos);
      g.rig.root.position.copy(g.position);
      g.rig.root.rotation.set(0, g.yaw, 0);
      g.rig.root.visible = false;
      this.resetRigPose(g);
    }

    arena.setBreachState('all', 'shaking', 1.0);
    arena.getCeilingBreachPoint(0, this.cameraTargetPos);
    callbacks.onWallShakeStart?.();
    return true;
  }

  public applyHit(
    giantId: string,
    rawDamage: number,
    attackerPos: THREE.Vector3,
    isHeavy: boolean,
    arena: BossArenaSystem,
    callbacks: GiantInvasionCallbacks,
  ): { appliedDamage: number; defeatedNow: boolean } {
    if (this.phase !== 'fighting') {
      return { appliedDamage: 0, defeatedNow: false };
    }
    const g = this.allGiants.find((u) => u.id === giantId);
    if (!g || g.status === 'defeated' || g.status === 'hidden' || g.status === 'emerging') {
      return { appliedDamage: 0, defeatedNow: false };
    }

    // Stronger stone armor guard on Main Giant: light hits reduced slightly, heavy blows hit full force
    const dmgScale = g.variant === 'main' && !isHeavy ? 0.85 : 1.0;
    const damage = Math.max(1, Math.round(rawDamage * dmgScale));
    g.hp = Math.max(0, g.hp - damage);
    g.hitFlashTimer = 0.2;

    // Knockback away from player without crossing walls/pillars
    const dx = g.position.x - attackerPos.x;
    const dz = g.position.z - attackerPos.z;
    const d = Math.max(0.01, Math.hypot(dx, dz));
    const push = g.variant === 'main' ? (isHeavy ? 0.28 : 0.1) : isHeavy ? 0.56 : 0.25;
    g.position.x += (dx / d) * push;
    g.position.z += (dz / d) * push;
    arena.resolveArenaConstraints(g.position, g.radius, false);

    if (g.hp <= 0) {
      g.status = 'defeated';
      g.stateTimer = 0;
      g.defeatAge = 0;
      g.activeAttack = null;
      callbacks.onGiantDamaged?.(g, damage, true);
      callbacks.onGiantDefeated?.(g);
      return { appliedDamage: damage, defeatedNow: true };
    }

    // Stronger poise: Main Giant only flinches cleanly from heavy blows while chasing/recovering
    if (isHeavy && (g.variant === 'small' || g.status === 'chase' || g.status === 'recover')) {
      g.status = 'hit';
      g.stateTimer = g.variant === 'main' ? 0.18 : 0.32;
      g.activeAttack = null;
    }

    callbacks.onGiantDamaged?.(g, damage, false);
    return { appliedDamage: damage, defeatedNow: false };
  }

  public update(
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    arena: BossArenaSystem,
    callbacks: GiantInvasionCallbacks,
  ): void {
    if (this.phase === 'idle') return;

    this.phaseTimer += delta;

    // ------------------------------------------------------------------
    // 1. CINEMATIC SEQUENCE PHASES (Ceiling & Wall Shake -> Crack -> Drop)
    // ------------------------------------------------------------------
    if (this.phase === 'wall_shaking') {
      arena.setBreachState('all', 'shaking', 0.85 + Math.min(1, this.phaseTimer / 1.1) * 0.6);
      arena.getCeilingBreachPoint(0, this.cameraTargetPos);
      if (this.phaseTimer >= 1.1) {
        this.phase = 'wall_cracking';
        this.phaseTimer = 0;
        this.crackPulseTick = 0;
        arena.setBreachState('all', 'cracking', 1.3);
        callbacks.onWallCrackStart?.();
      }
      return;
    }

    if (this.phase === 'wall_cracking') {
      const pulse = Math.floor(this.phaseTimer / 0.25);
      if (pulse > this.crackPulseTick) {
        this.crackPulseTick = pulse;
        const bIdx = pulse % arena.getBreachCount();
        arena.getCeilingBreachPoint(bIdx, _tmpWallPos);
        _tmpDir.set(0, -1, 0);
        callbacks.onWallBreachImpact?.(_tmpWallPos, _tmpDir, bIdx === 0);
      }
      arena.getCeilingBreachPoint(0, this.cameraTargetPos);
      if (this.phaseTimer >= 1.1) {
        this.phase = 'main_emerging';
        this.phaseTimer = 0;
        arena.setBreachState(0, 'breached', 1.55);
        arena.getCeilingBreachPoint(0, _tmpWallPos);
        _tmpDir.set(0, -1, 0);
        callbacks.onWallBreachImpact?.(_tmpWallPos, _tmpDir, true);

        this.mainGiant.status = 'emerging';
        this.mainGiant.stateTimer = 0;
        this.mainGiant.dropImpactDone = false;
        this.mainGiant.rig.root.visible = true;
        this.mainGiant.position.copy(this.mainGiant.emergeStartPos);
        callbacks.onMainGiantEmerge?.(this.mainGiant.position);
      }
      return;
    }

    if (this.phase === 'main_emerging') {
      this.updateUnitEmergence(this.mainGiant, delta, elapsed, callbacks);
      this.cameraTargetPos.set(
        this.mainGiant.position.x,
        Math.max(ARENA_CENTER.y + 2.8, this.mainGiant.position.y + 2.6),
        this.mainGiant.position.z,
      );
      if (this.phaseTimer >= 2.05) {
        this.phase = 'small_emerging';
        this.phaseTimer = 0;
        this.triggerSmallGiantEmergence(0, arena, callbacks);
      }
      return;
    }

    if (this.phase === 'small_emerging') {
      if (this.phaseTimer >= 0.34) this.triggerSmallGiantEmergence(1, arena, callbacks);
      if (this.phaseTimer >= 0.68) this.triggerSmallGiantEmergence(2, arena, callbacks);

      this.updateUnitEmergence(this.mainGiant, delta, elapsed, callbacks);
      for (let i = 0; i < this.smallGiants.length; i++) {
        this.updateUnitEmergence(this.smallGiants[i], delta, elapsed, callbacks);
      }

      // Frame arena center-high so player sees all 3 Small Giants plummet from ceiling & slam
      this.cameraTargetPos.set(
        ARENA_CENTER.x,
        ARENA_CENTER.y + 4.4,
        ARENA_CENTER.z - 1.5,
      );

      if (this.phaseTimer >= 2.05) {
        this.phase = 'fighting';
        this.phaseTimer = 0;
        for (let i = 0; i < this.allGiants.length; i++) {
          const g = this.allGiants[i];
          if (g.status === 'emerging') {
            g.position.copy(g.emergeEndPos);
            g.status = 'chase';
            g.stateTimer = 0;
          }
        }
        callbacks.onFightBegin?.();
      }
      return;
    }

    // ------------------------------------------------------------------
    // 2. ACTIVE COMBAT & VICTORY STATE
    // ------------------------------------------------------------------
    let activeSmallAttackers = 0;
    for (let i = 0; i < this.smallGiants.length; i++) {
      const s = this.smallGiants[i];
      if (s.status === 'windup' || s.status === 'strike') {
        activeSmallAttackers++;
      }
    }

    let anyAlive = false;
    let allDefeatAnimationsDone = true;

    for (let i = 0; i < this.allGiants.length; i++) {
      const g = this.allGiants[i];
      if (g.status === 'hidden') continue;

      // Update hit flash decay
      if (g.hitFlashTimer > 0) {
        g.hitFlashTimer = Math.max(0, g.hitFlashTimer - delta);
        const f = g.hitFlashTimer / 0.2;
        g.rig.skinMat.emissive.setHex(0xff5230);
        g.rig.skinMat.emissiveIntensity = f * 0.95;
        g.rig.armorMat.emissive.setHex(0xff6b38);
        g.rig.armorMat.emissiveIntensity = f * 0.75;
      } else {
        g.rig.skinMat.emissiveIntensity = 0;
        g.rig.armorMat.emissiveIntensity = 0;
      }

      if (g.status === 'defeated') {
        g.defeatAge += delta;
        this.animateDefeat(g, delta);
        if (g.defeatAge < 1.15) {
          allDefeatAnimationsDone = false;
        }
        continue;
      }

      anyAlive = true;
      const allowSmallAttack = g.variant === 'main' || activeSmallAttackers < 2;
      const startedAttack = this.updateUnitCombatAI(
        g,
        delta,
        elapsed,
        playerPos,
        arena,
        allowSmallAttack,
        callbacks,
      );
      if (startedAttack && g.variant === 'small') {
        activeSmallAttackers++;
      }
    }

    // Enforce anti-overlap separation between all alive giants and clamp inside arena/pillars
    this.resolveGiantSeparations(arena);

    // Sync rendered transforms after constraint resolution
    for (let i = 0; i < this.allGiants.length; i++) {
      const g = this.allGiants[i];
      if (g.status === 'hidden') continue;
      g.rig.root.position.copy(g.position);
      g.rig.root.rotation.y = g.yaw;
    }

    if (!anyAlive && allDefeatAnimationsDone && !this.victoryFired) {
      this.phase = 'victory';
      this.victoryFired = true;
      callbacks.onEncounterVictory?.();
    }
  }

  private triggerSmallGiantEmergence(
    smallIndex: number,
    arena: BossArenaSystem,
    callbacks: GiantInvasionCallbacks,
  ): void {
    const bit = 1 << smallIndex;
    if ((this.smallEmergedMask & bit) !== 0) return;
    this.smallEmergedMask |= bit;

    const g = this.smallGiants[smallIndex];
    if (!g) return;
    arena.setBreachState(g.breachIndex, 'breached', 1.3);
    arena.getCeilingBreachPoint(g.breachIndex, _tmpWallPos);
    _tmpDir.set(0, -1, 0);
    callbacks.onWallBreachImpact?.(_tmpWallPos, _tmpDir, false);

    g.status = 'emerging';
    g.stateTimer = 0;
    g.dropImpactDone = false;
    g.rig.root.visible = true;
    g.position.copy(g.emergeStartPos);
    callbacks.onSmallGiantEmerge?.(smallIndex, g.position);
  }

  private updateUnitEmergence(
    g: GiantUnit,
    delta: number,
    elapsed: number,
    callbacks: GiantInvasionCallbacks,
  ): void {
    if (g.status !== 'emerging') {
      if (g.status === 'chase') {
        // Main giant idles menacingly while small giants crash down from ceiling
        this.animateIdle(g, elapsed, 0.25);
      }
      return;
    }

    g.stateTimer += delta;
    const progress = THREE.MathUtils.clamp(g.stateTimer / g.emergeDuration, 0, 1);
    const impactThreshold = 0.56;

    if (progress < impactThreshold) {
      // Accelerating gravity fall straight down from the fractured arena ceiling
      const fallLin = THREE.MathUtils.clamp(progress / impactThreshold, 0, 1);
      const fallEase = fallLin * fallLin;
      g.position.lerpVectors(g.emergeStartPos, g.emergeEndPos, fallEase);
      g.rig.root.position.copy(g.position);
      g.rig.root.rotation.y = g.yaw;

      // Braced airborne descent pose
      g.rig.hips.position.y = 2.34;
      g.rig.spine.rotation.set(0.18, 0, 0);
      g.rig.jawPivot.rotation.x = 0.36;
      g.rig.leftHip.rotation.x = -0.35;
      g.rig.rightHip.rotation.x = -0.22;
      g.rig.leftKnee.rotation.x = 0.55;
      g.rig.rightKnee.rotation.x = 0.42;
      g.rig.leftShoulder.rotation.set(-0.65, 0, 0.55);
      g.rig.rightShoulder.rotation.set(-0.65, 0, -0.55);
      g.rig.leftElbow.rotation.x = -0.5;
      g.rig.rightElbow.rotation.x = -0.5;
    } else {
      g.position.copy(g.emergeEndPos);
      g.rig.root.position.copy(g.position);
      g.rig.root.rotation.y = g.yaw;

      if (!g.dropImpactDone) {
        g.dropImpactDone = true;
        callbacks.onCeilingDropImpact?.(g);
      }

      if (progress < 0.74) {
        // Heavy landing crouch absorbing the 24m ceiling slam into the stone floor
        const cp = (progress - impactThreshold) / (0.74 - impactThreshold);
        const crouch = 1 - Math.abs(cp * 2 - 1) * 0.25;
        g.rig.hips.position.y = 2.34 - 0.56 * crouch;
        g.rig.spine.rotation.set(0.55 * crouch, 0, 0);
        g.rig.chest.rotation.set(0.24 * crouch, 0, 0);
        g.rig.leftHip.rotation.x = -0.78 * crouch;
        g.rig.rightHip.rotation.x = -0.78 * crouch;
        g.rig.leftKnee.rotation.x = 1.15 * crouch;
        g.rig.rightKnee.rotation.x = 1.15 * crouch;
        g.rig.leftShoulder.rotation.set(-0.45, 0, 0.48);
        g.rig.rightShoulder.rotation.set(-0.45, 0, -0.48);
        g.rig.jawPivot.rotation.x = 0.22;
      } else {
        // Rise up out of crouch and let out a ferocious roar
        const roarP = (progress - 0.74) / 0.26;
        const arch = Math.sin(roarP * Math.PI);
        g.rig.hips.position.y = 2.34 - arch * 0.08;
        g.rig.leftHip.rotation.x = 0;
        g.rig.rightHip.rotation.x = 0;
        g.rig.leftKnee.rotation.x = 0.08;
        g.rig.rightKnee.rotation.x = 0.08;
        g.rig.spine.rotation.x = -0.24 * arch;
        g.rig.chest.rotation.x = -0.14 * arch;
        g.rig.head.rotation.x = -0.28 * arch;
        g.rig.jawPivot.rotation.x = 0.58 * arch;
        g.rig.leftShoulder.rotation.set(-0.62 * arch, 0, 0.75 * arch);
        g.rig.rightShoulder.rotation.set(-0.62 * arch, 0, -0.75 * arch);
        g.rig.leftElbow.rotation.x = -0.72 * arch;
        g.rig.rightElbow.rotation.x = -0.72 * arch;
      }
    }

    if (progress >= 1 && g.variant === 'main') {
      g.status = 'chase';
      g.stateTimer = 0;
    }
  }

  private updateUnitCombatAI(
    g: GiantUnit,
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    arena: BossArenaSystem,
    allowAttack: boolean,
    callbacks: GiantInvasionCallbacks,
  ): boolean {
    g.stateTimer += delta;
    g.attackCooldown = Math.max(0, g.attackCooldown - delta);

    const dxP = playerPos.x - g.position.x;
    const dzP = playerPos.z - g.position.z;
    const distToPlayer = Math.hypot(dxP, dzP);
    const angleToPlayer = Math.atan2(dxP, dzP);

    if (g.status === 'hit') {
      this.animateHitReaction(g);
      if (g.stateTimer >= (g.variant === 'main' ? 0.18 : 0.32)) {
        g.status = 'chase';
        g.stateTimer = 0;
      }
      return false;
    }

    if (g.status === 'recover') {
      g.yaw = lerpAngle(g.yaw, angleToPlayer, Math.min(1, delta * 5.8));
      this.animateIdle(g, elapsed, 0.2);
      const recoverDur = g.variant === 'main' ? 0.5 : 0.42;
      if (g.stateTimer >= recoverDur) {
        g.status = 'chase';
        g.stateTimer = 0;
        g.activeAttack = null;
      }
      return false;
    }

    if (g.status === 'windup') {
      const isRush = g.activeAttack === 'giant-pauldron-rush';
      if (!isRush || g.stateTimer < 0.28) {
        g.yaw = lerpAngle(g.yaw, angleToPlayer, Math.min(1, delta * 6.8));
      }
      const windupDur = this.getAttackWindup(g.activeAttack);
      const t = THREE.MathUtils.clamp(g.stateTimer / windupDur, 0, 1);
      this.animateWindup(g, t);
      if (g.stateTimer >= windupDur) {
        g.status = 'strike';
        g.stateTimer = 0;
        g.strikeHitDone = false;
        g.rushDirX = Math.sin(g.yaw);
        g.rushDirZ = Math.cos(g.yaw);
      }
      return false;
    }

    if (g.status === 'strike') {
      const strikeDur = this.getAttackStrikeDuration(g.activeAttack);
      const t = THREE.MathUtils.clamp(g.stateTimer / strikeDur, 0, 1);
      this.animateStrike(g, t);

      // Lunge forward smoothly during pauldron rush or lunge slam
      if (g.activeAttack === 'giant-pauldron-rush') {
        const rushSpd = 13.6 * (1 - t * 0.38);
        g.position.x += g.rushDirX * rushSpd * delta;
        g.position.z += g.rushDirZ * rushSpd * delta;
        arena.resolveArenaConstraints(g.position, g.radius, false);
      } else if (g.activeAttack === 'lunge-slam' && t < 0.62) {
        const lungeSpd = 7.6;
        g.position.x += g.rushDirX * lungeSpd * delta;
        g.position.z += g.rushDirZ * lungeSpd * delta;
        arena.resolveArenaConstraints(g.position, g.radius, false);
      }

      if (!g.strikeHitDone && t >= 0.44 && g.activeAttack) {
        g.strikeHitDone = true;
        this.emitStrikeImpact(g, g.activeAttack, callbacks);
      }

      if (g.stateTimer >= strikeDur) {
        g.status = 'recover';
        g.stateTimer = 0;
        g.attackCooldown = g.variant === 'main' ? 0.82 : 0.92;
      }
      return false;
    }

    // CHASE / FLANK / COORDINATED ENGAGEMENT STATE
    g.yaw = lerpAngle(g.yaw, angleToPlayer, Math.min(1, delta * (g.variant === 'main' ? 5.2 : 6.8)));

    const preferredRange = g.variant === 'main' ? 3.85 : 2.85;
    if (distToPlayer <= preferredRange + 0.55 && g.attackCooldown <= 0 && allowAttack) {
      const chosen = this.pickAttack(g, distToPlayer);
      g.status = 'windup';
      g.stateTimer = 0;
      g.activeAttack = chosen;
      g.strikeHitDone = false;
      callbacks.onGiantAttackStart?.(g, chosen);
      return true;
    }

    // Compute intelligent flanking target point (Small Giants fan out cleanly around the player)
    let goalX = playerPos.x;
    let goalZ = playerPos.z;
    if (g.variant === 'small' && distToPlayer < 12.5) {
      const desiredAngleFromPlayer = Math.atan2(g.position.z - playerPos.z, g.position.x - playerPos.x) + g.flankAngleOffset * 0.42;
      const orbitDist = distToPlayer > 4.2 ? 2.55 : 2.75;
      goalX = playerPos.x + Math.cos(desiredAngleFromPlayer) * orbitDist;
      goalZ = playerPos.z + Math.sin(desiredAngleFromPlayer) * orbitDist;
    }

    // Hold slight orbit distance if small giant is waiting for an attack slot
    const tooCloseWait = g.variant === 'small' && !allowAttack && distToPlayer < 4.4;
    const toGoalX = goalX - g.position.x;
    const toGoalZ = goalZ - g.position.z;
    const toGoalLen = Math.hypot(toGoalX, toGoalZ);

    if (tooCloseWait) {
      // Strafe around player at safe pressure ring without hugging or overlapping
      const tangentX = -dzP / Math.max(0.1, distToPlayer);
      const tangentZ = dxP / Math.max(0.1, distToPlayer);
      _steer.set(tangentX * g.dodgeSign, 0, tangentZ * g.dodgeSign);
    } else if (toGoalLen > 0.2) {
      _steer.set(toGoalX / toGoalLen, 0, toGoalZ / toGoalLen);
    } else {
      _steer.set(0, 0, 0);
    }

    // Pillar avoidance steering (prevents getting hung up on the 6 ancient pillars)
    for (let pIdx = 0; pIdx < ARENA_PILLARS.length; pIdx++) {
      const p = ARENA_PILLARS[pIdx];
      const px = g.position.x - p.x;
      const pz = g.position.z - p.z;
      const pDist = Math.hypot(px, pz);
      const avoidRadius = p.radius + g.radius + 1.35;
      if (pDist < avoidRadius && pDist > 0.001) {
        const pushWeight = ((avoidRadius - pDist) / avoidRadius) * 2.1;
        const nx = px / pDist;
        const nz = pz / pDist;
        // Blend outward push with tangential slide around the pillar
        _steer.x += (nx - nz * g.dodgeSign * 0.85) * pushWeight;
        _steer.z += (nz + nx * g.dodgeSign * 0.85) * pushWeight;
      }
    }

    // Soft wall margin avoidance so giants curve smoothly inside arena perimeter
    const cDx = g.position.x - ARENA_CENTER.x;
    const cDz = g.position.z - ARENA_CENTER.z;
    const cDist = Math.hypot(cDx, cDz);
    const softWallLimit = ARENA_RADIUS - 2.35 - g.radius;
    if (cDist > softWallLimit && cDist > 0.01) {
      const wallWeight = Math.min(2.2, (cDist - softWallLimit) * 0.9);
      _steer.x -= (cDx / cDist) * wallWeight;
      _steer.z -= (cDz / cDist) * wallWeight;
    }

    // Repulsion from other alive giants (anti-cluster AI steering)
    for (let o = 0; o < this.allGiants.length; o++) {
      const other = this.allGiants[o];
      if (other === g || other.status === 'defeated' || other.status === 'hidden') continue;
      const ox = g.position.x - other.position.x;
      const oz = g.position.z - other.position.z;
      const oDist = Math.hypot(ox, oz);
      const desiredSep = g.radius + other.radius + 1.45;
      if (oDist < desiredSep && oDist > 0.001) {
        const sepW = ((desiredSep - oDist) / desiredSep) * 2.4;
        _steer.x += (ox / oDist) * sepW;
        _steer.z += (oz / oDist) * sepW;
      }
    }

    const steerLen = _steer.length();
    if (steerLen > 0.01 && (distToPlayer > 2.25 || tooCloseWait)) {
      _steer.multiplyScalar(1 / steerLen);
      const moveSpeed = g.variant === 'main' ? 5.1 : 6.05;
      g.position.x += _steer.x * moveSpeed * delta;
      g.position.z += _steer.z * moveSpeed * delta;
      arena.resolveArenaConstraints(g.position, g.radius, false);

      // Stuck detector: flip dodge tangent if movement stalls
      g.stuckCheckTimer += delta;
      if (g.stuckCheckTimer >= 0.45) {
        const moved = Math.hypot(
          g.position.x - g.stuckAnchorPos.x,
          g.position.z - g.stuckAnchorPos.z,
        );
        if (moved < 0.25) {
          g.dodgeSign *= -1;
        }
        g.stuckAnchorPos.copy(g.position);
        g.stuckCheckTimer = 0;
      }

      g.walkPhase += delta * (g.variant === 'main' ? 5.6 : 7.6);
      const stepSin = Math.sin(g.walkPhase);
      if (Math.sign(stepSin) !== g.lastStepSign && Math.abs(stepSin) > 0.52) {
        g.lastStepSign = Math.sign(stepSin);
        callbacks.onGiantFootstep?.(g.variant === 'main', g.position);
      }
      this.animateWalk(g, 1.0);
    } else {
      this.animateIdle(g, elapsed, 0.35);
    }

    return false;
  }

  private resolveGiantSeparations(arena: BossArenaSystem): void {
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < this.allGiants.length; i++) {
        const a = this.allGiants[i];
        if (a.status === 'defeated' || a.status === 'hidden') continue;
        for (let j = i + 1; j < this.allGiants.length; j++) {
          const b = this.allGiants[j];
          if (b.status === 'defeated' || b.status === 'hidden') continue;
          const dx = b.position.x - a.position.x;
          const dz = b.position.z - a.position.z;
          const dist = Math.hypot(dx, dz);
          const minDist = a.radius + b.radius + 0.55;
          if (dist < minDist) {
            const nx = dist > 0.001 ? dx / dist : 1;
            const nz = dist > 0.001 ? dz / dist : 0;
            const overlap = minDist - dist;
            // Heavier Main Giant pushes slightly less than lighter Small Giants
            const weightA = a.variant === 'main' ? 0.3 : 0.5;
            const weightB = b.variant === 'main' ? 0.3 : 0.5;
            const totalW = weightA + weightB;
            a.position.x -= nx * overlap * (weightA / totalW);
            a.position.z -= nz * overlap * (weightA / totalW);
            b.position.x += nx * overlap * (weightB / totalW);
            b.position.z += nz * overlap * (weightB / totalW);
            arena.resolveArenaConstraints(a.position, a.radius, false);
            arena.resolveArenaConstraints(b.position, b.radius, false);
          }
        }
      }
    }
  }

  private pickAttack(g: GiantUnit, distToPlayer: number): GiantAttackKind {
    if (g.variant === 'main') {
      if (distToPlayer > 3.6 && Math.random() < 0.45) {
        return 'giant-pauldron-rush';
      }
      const roll = Math.random();
      if (roll < 0.34) return 'giant-cleave';
      if (roll < 0.64) return 'giant-stomp-quake';
      if (roll < 0.84) return 'giant-earth-slam';
      return 'giant-pauldron-rush';
    }
    const roll = Math.random();
    if (roll < 0.48) return 'quick-swipe';
    if (roll < 0.8) return 'lunge-slam';
    return 'heavy-smash';
  }

  private getAttackWindup(kind: GiantAttackKind | null): number {
    switch (kind) {
      case 'giant-cleave':
        return 0.52;
      case 'giant-stomp-quake':
        return 0.66;
      case 'giant-pauldron-rush':
        return 0.58;
      case 'giant-earth-slam':
        return 0.72;
      case 'quick-swipe':
        return 0.38;
      case 'lunge-slam':
        return 0.48;
      case 'heavy-smash':
        return 0.56;
      default:
        return 0.5;
    }
  }

  private getAttackStrikeDuration(kind: GiantAttackKind | null): number {
    switch (kind) {
      case 'giant-pauldron-rush':
        return 0.46;
      case 'giant-stomp-quake':
      case 'giant-earth-slam':
        return 0.4;
      default:
        return 0.32;
    }
  }

  private emitStrikeImpact(
    g: GiantUnit,
    kind: GiantAttackKind,
    callbacks: GiantInvasionCallbacks,
  ): void {
    const fwdX = Math.sin(g.yaw);
    const fwdZ = Math.cos(g.yaw);

    // Buffed Wall Giants: Main Giant (28–38 dmg) & Small Giants (16–23 dmg), challenging follow-up threat
    switch (kind) {
      case 'giant-cleave':
        _tmpHitPos.set(g.position.x + fwdX * 3.2, g.position.y, g.position.z + fwdZ * 3.2);
        callbacks.onGiantAttackImpact?.(g, kind, 28, _tmpHitPos, false, 4.7);
        break;
      case 'giant-stomp-quake':
        _tmpHitPos.copy(g.position);
        callbacks.onGiantAttackImpact?.(g, kind, 32, _tmpHitPos, true, 6.7);
        break;
      case 'giant-pauldron-rush':
        _tmpHitPos.set(g.position.x + fwdX * 2.5, g.position.y, g.position.z + fwdZ * 2.5);
        callbacks.onGiantAttackImpact?.(g, kind, 34, _tmpHitPos, false, 4.4);
        break;
      case 'giant-earth-slam':
        _tmpHitPos.set(g.position.x + fwdX * 3.4, g.position.y, g.position.z + fwdZ * 3.4);
        callbacks.onGiantAttackImpact?.(g, kind, 38, _tmpHitPos, true, 5.7);
        break;
      case 'quick-swipe':
        _tmpHitPos.set(g.position.x + fwdX * 2.0, g.position.y, g.position.z + fwdZ * 2.0);
        callbacks.onGiantAttackImpact?.(g, kind, 16, _tmpHitPos, false, 3.2);
        break;
      case 'lunge-slam':
        _tmpHitPos.set(g.position.x + fwdX * 2.2, g.position.y, g.position.z + fwdZ * 2.2);
        callbacks.onGiantAttackImpact?.(g, kind, 20, _tmpHitPos, false, 3.4);
        break;
      case 'heavy-smash':
        _tmpHitPos.set(g.position.x + fwdX * 2.1, g.position.y, g.position.z + fwdZ * 2.1);
        callbacks.onGiantAttackImpact?.(g, kind, 23, _tmpHitPos, true, 4.0);
        break;
    }
  }

  // -------------------------------------------------------------------------
  // PROCEDURAL ARTICULATION & ANIMATION FOR ARMORED GIANT RIG
  // -------------------------------------------------------------------------
  private resetRigPose(g: GiantUnit): void {
    const r = g.rig;
    r.hips.position.set(0, 2.36, 0);
    r.hips.rotation.set(0, 0, 0);
    r.spine.rotation.set(0, 0, 0);
    r.chest.rotation.set(0, 0, 0);
    r.neck.rotation.set(0, 0, 0);
    r.head.rotation.set(0, 0, 0);
    r.jawPivot.rotation.set(0, 0, 0);
    r.leftShoulder.rotation.set(0, 0, 0.14);
    r.rightShoulder.rotation.set(0, 0, -0.14);
    r.leftElbow.rotation.set(-0.22, 0, 0);
    r.rightElbow.rotation.set(-0.22, 0, 0);
    r.leftHip.rotation.set(0, 0, 0);
    r.rightHip.rotation.set(0, 0, 0);
    r.leftKnee.rotation.set(0, 0, 0);
    r.rightKnee.rotation.set(0, 0, 0);
  }

  private animateIdle(g: GiantUnit, elapsed: number, intensity = 0.3): void {
    const r = g.rig;
    const breath = Math.sin(elapsed * 2.4 + g.breachIndex);
    r.hips.position.y = 2.36 + breath * 0.03;
    r.hips.rotation.set(0, 0, 0);
    r.spine.rotation.set(0.06 + breath * 0.025, 0, 0);
    r.chest.rotation.set(0.04, Math.sin(elapsed * 1.1) * 0.05 * intensity, 0);
    r.head.rotation.set(0.02, 0, 0);
    r.jawPivot.rotation.x = 0.06 + Math.max(0, breath) * 0.06;
    r.leftShoulder.rotation.set(-0.1, 0, 0.16 + breath * 0.02);
    r.rightShoulder.rotation.set(-0.1, 0, -0.16 - breath * 0.02);
    r.leftElbow.rotation.x = -0.35;
    r.rightElbow.rotation.x = -0.35;
    r.leftHip.rotation.set(0, 0, 0);
    r.rightHip.rotation.set(0, 0, 0);
    r.leftKnee.rotation.set(0.08, 0, 0);
    r.rightKnee.rotation.set(0.08, 0, 0);
  }

  private animateWalk(g: GiantUnit, strideAmp: number): void {
    const r = g.rig;
    const s = Math.sin(g.walkPhase) * strideAmp;
    const c = Math.cos(g.walkPhase) * strideAmp;
    r.hips.position.y = 2.34 + Math.abs(c) * 0.08;
    r.hips.rotation.y = s * 0.09;
    r.hips.rotation.z = c * 0.04;
    r.spine.rotation.set(0.14, -s * 0.1, 0);
    r.chest.rotation.set(0.06, -s * 0.08, 0);
    r.head.rotation.set(-0.08, s * 0.06, 0);
    r.jawPivot.rotation.x = 0.14 + Math.abs(s) * 0.08;

    r.leftHip.rotation.x = s * 0.56;
    r.rightHip.rotation.x = -s * 0.56;
    r.leftKnee.rotation.x = Math.max(0.05, -s * 0.52 + 0.25);
    r.rightKnee.rotation.x = Math.max(0.05, s * 0.52 + 0.25);

    r.leftShoulder.rotation.set(-s * 0.48 - 0.12, 0, 0.2);
    r.rightShoulder.rotation.set(s * 0.48 - 0.12, 0, -0.2);
    r.leftElbow.rotation.x = -0.42;
    r.rightElbow.rotation.x = -0.42;
  }

  private animateWindup(g: GiantUnit, t: number): void {
    const r = g.rig;
    const k = g.activeAttack;
    if (k === 'giant-earth-slam' || k === 'heavy-smash' || k === 'lunge-slam') {
      r.hips.position.y = 2.36 + t * 0.08;
      r.spine.rotation.set(-0.24 * t, 0, 0);
      r.jawPivot.rotation.x = 0.42 * t;
      r.leftShoulder.rotation.set(-2.55 * t, 0, 0.28);
      r.rightShoulder.rotation.set(-2.55 * t, 0, -0.28);
      r.leftElbow.rotation.x = -0.35 * t;
      r.rightElbow.rotation.x = -0.35 * t;
    } else if (k === 'giant-stomp-quake') {
      r.hips.position.y = 2.38 + t * 0.16;
      r.spine.rotation.set(-0.18 * t, 0, 0);
      r.rightHip.rotation.x = -1.05 * t;
      r.rightKnee.rotation.x = 1.15 * t;
      r.leftShoulder.rotation.set(-0.6 * t, 0, 0.55 * t);
      r.rightShoulder.rotation.set(-0.6 * t, 0, -0.55 * t);
      r.jawPivot.rotation.x = 0.45 * t;
    } else if (k === 'giant-pauldron-rush') {
      // Twist left armored spiked pauldron forward!
      r.hips.position.y = 2.24;
      r.spine.rotation.set(0.32 * t, -0.78 * t, 0.14 * t);
      r.leftShoulder.rotation.set(-0.4 * t, 0.35 * t, 0.12);
      r.rightShoulder.rotation.set(0.5 * t, 0, -0.35);
      r.jawPivot.rotation.x = 0.48 * t;
    } else {
      // Wide cleave / swipe backswing
      r.spine.rotation.set(0.05, -0.72 * t, 0);
      r.rightShoulder.rotation.set(-0.9 * t, -0.55 * t, -0.62 * t);
      r.leftShoulder.rotation.set(-0.35 * t, 0.25 * t, 0.25);
      r.jawPivot.rotation.x = 0.34 * t;
    }
  }

  private animateStrike(g: GiantUnit, t: number): void {
    const r = g.rig;
    const k = g.activeAttack;
    const snap = THREE.MathUtils.smoothstep(Math.min(1, t * 1.85), 0, 1);
    if (k === 'giant-earth-slam' || k === 'heavy-smash' || k === 'lunge-slam') {
      r.hips.position.y = 2.36 - snap * 0.34;
      r.spine.rotation.set(THREE.MathUtils.lerp(-0.24, 0.62, snap), 0, 0);
      r.leftShoulder.rotation.set(THREE.MathUtils.lerp(-2.55, -0.35, snap), 0, 0.2);
      r.rightShoulder.rotation.set(THREE.MathUtils.lerp(-2.55, -0.35, snap), 0, -0.2);
      r.leftKnee.rotation.x = 0.38 * snap;
      r.rightKnee.rotation.x = 0.38 * snap;
    } else if (k === 'giant-stomp-quake') {
      r.hips.position.y = 2.36 - snap * 0.24;
      r.rightHip.rotation.x = THREE.MathUtils.lerp(-1.05, 0.06, snap);
      r.rightKnee.rotation.x = THREE.MathUtils.lerp(1.15, 0.14, snap);
      r.spine.rotation.set(0.28 * snap, 0, 0);
    } else if (k === 'giant-pauldron-rush') {
      r.hips.position.y = 2.2;
      r.spine.rotation.set(0.38, THREE.MathUtils.lerp(-0.78, 0.42, snap), -0.1);
      r.leftShoulder.rotation.set(-0.55, -0.45 * snap, 0.16);
    } else {
      r.spine.rotation.set(0.26 * snap, THREE.MathUtils.lerp(-0.72, 0.84, snap), 0);
      r.rightShoulder.rotation.set(-0.8, THREE.MathUtils.lerp(-0.55, 0.95, snap), -0.3);
      r.rightElbow.rotation.x = -0.2;
    }
  }

  private animateHitReaction(g: GiantUnit): void {
    const r = g.rig;
    const dur = g.variant === 'main' ? 0.24 : 0.42;
    const recoil = Math.sin((g.stateTimer / dur) * Math.PI);
    r.spine.rotation.set(-0.34 * recoil, 0.22 * recoil, 0);
    r.head.rotation.x = -0.32 * recoil;
    r.jawPivot.rotation.x = 0.36 * recoil;
    r.leftShoulder.rotation.z = 0.24 + 0.35 * recoil;
    r.rightShoulder.rotation.z = -0.24 - 0.35 * recoil;
  }

  private animateDefeat(g: GiantUnit, delta: number): void {
    void delta;
    const r = g.rig;
    const p = THREE.MathUtils.clamp(g.defeatAge / 1.05, 0, 1);
    const ease = 1 - Math.pow(1 - p, 2);
    // Drop to knees then heavy forward collapse onto the stone floor
    r.hips.position.y = THREE.MathUtils.lerp(2.36, 0.68, ease);
    r.hips.rotation.x = THREE.MathUtils.lerp(0, 1.38, ease);
    r.spine.rotation.x = THREE.MathUtils.lerp(0.1, 0.36, ease);
    r.leftShoulder.rotation.set(-0.2, 0, 0.48 * ease);
    r.rightShoulder.rotation.set(-0.2, 0, -0.48 * ease);
    r.leftKnee.rotation.x = 1.25 * ease;
    r.rightKnee.rotation.x = 1.25 * ease;
    r.jawPivot.rotation.x = 0.12;
  }

  public dispose(): void {
    for (let i = 0; i < this.allGiants.length; i++) {
      this.allGiants[i].rig.dispose();
    }
  }
}

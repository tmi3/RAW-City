import * as THREE from 'three';
import { BossHudSnapshot, BossPhase, BossStatus } from '../types/game';
import {
  ARENA_CENTER,
  ARENA_PILLARS,
  ARENA_RADIUS,
  BOSS_SPAWN_POS,
  BossArenaSystem,
} from './bossArena';
import { buildTitanModels, TitanModelsBundle } from './titanModels';

export type BossAttackKind =
  // Phase 1: The Attacking Titan
  | 'atk-light-punch'
  | 'atk-heavy-slam'
  | 'atk-charge'
  | 'atk-combo'
  // Phase 2: The Founding Titan
  | 'fnd-left-punch'
  | 'fnd-right-hook'
  | 'fnd-double-punch-combo'
  | 'fnd-left-kick'
  | 'fnd-right-kick'
  | 'fnd-hand-leg-combo'
  | 'fnd-lightning-strike'
  | 'fnd-ground-shockwave'
  | 'fnd-titan-rush'
  | 'fnd-electric-burst'
  | 'fnd-shadow-counter';

export interface BossUpdateCallbacks {
  onBossEncounterStart?: (sequenceId: number) => void;
  onRoarStart: (sequenceId: number) => void;
  onFiftyPercentHealthAudio?: (sequenceId: number) => void;
  onPhaseChange: (phase: BossPhase, bannerAr: string) => void;
  onPlayerHit: (rawDamage: number, reasonAr: string, knockbackDir: THREE.Vector3) => void;
  onShadowHit?: (rawDamage: number, reasonAr: string) => void;
  onBossSlamVfx: (pos: THREE.Vector3, radius: number, intensity: number, colorHex?: number) => void;
  onAreaTelegraph?: (pos: THREE.Vector3, radius: number, colorHex?: number) => void;
  onAdaptiveDefenseFlare?: (pos: THREE.Vector3) => void;
  onBossDefeatPulse?: (pos: THREE.Vector3, isFinal: boolean) => void;
  onCameraShake: (amount: number) => void;
  onParrySound: () => void;
  onSlamSound: () => void;
  onFootstep?: (pos: THREE.Vector3, isFounding: boolean) => void;
  onAttackingStrikeSound?: (kind: 'light' | 'heavy' | 'charge' | 'combo') => void;
  onFoundingAttackSound?: (
    kind: 'lightning-strike' | 'ground-shockwave' | 'titan-rush' | 'electric-burst' | 'shadow-counter',
  ) => void;
  onTransformBuildup?: (pos: THREE.Vector3) => void;
  onTransformSwap?: (pos: THREE.Vector3) => void;
  onFiftyPercentElectricEvent?: (pos: THREE.Vector3) => void;
  onPhase2BattleMusicStart?: () => void;
  onEnragedStart?: (pos: THREE.Vector3) => void;
  onLightningTelegraph?: (targetPos: THREE.Vector3, radius: number) => void;
  onFoundingLightningStrike?: (targetPos: THREE.Vector3) => void;
  onElectricBurstVfx?: (pos: THREE.Vector3, radius: number, boltCount: number) => void;
  onElectricAuraSpark?: (pos: THREE.Vector3) => void;
  onSteamVfx?: (pos: THREE.Vector3, radius: number, colorHex: number, count: number) => void;
}

export interface BossCombatUpdateOptions {
  sRankTarget?: { pos: THREE.Vector3; radius: number } | null;
  playerProtectedByRescue?: boolean;
}

interface SpineProjectile {
  mesh: THREE.Mesh;
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  life: number;
  maxLife: number;
  hitPlayer: boolean;
}

// Strict non-stacking boss scaling constants (applied once via pure arithmetic)
const BASE_BOSS_HP = 1000;
const BOSS_HP_MULTIPLIER = 3; // 3x HP => 3000 max HP
const FOUNDING_DAMAGE_MULTIPLIER = 2.5; // 2.5x Founding Titan attack damage
const FOUNDING_SPEED_MULTIPLIER = 1.5; // 1.5x Founding Titan movement speed

const _tmpVec = new THREE.Vector3();
const _tmpDir = new THREE.Vector3();

export class FirstGuardianBoss {
  public readonly root = new THREE.Group();
  public readonly position = BOSS_SPAWN_POS.clone();
  public rotationY = 0;

  public readonly maxHp = BASE_BOSS_HP * BOSS_HP_MULTIPLIER;
  public hp = BASE_BOSS_HP * BOSS_HP_MULTIPLIER;
  public phase: BossPhase = 1;
  public status: BossStatus = 'dormant';

  private readonly geometries: THREE.BufferGeometry[] = [];
  private readonly materials: THREE.Material[] = [];
  private readonly models: TitanModelsBundle;

  private readonly shadowMat: THREE.MeshBasicMaterial;
  private readonly shadowMesh: THREE.Mesh;

  // Awakening sequence
  private awakeningSeqId = 0;
  private awakeningTimer = 0;
  private encounterStartFiredForSeq = false;
  private roarFiredForSeq = false;
  private entranceBannerActive = false;

  // Transformation & 50% Boss Health Audio (one-time Phase 1 -> Phase 2)
  private hasTransformedToFounding = false;
  private hasFiftyPercentAudioPlayed = false;
  private transformTimer = 0;
  private readonly transformDuration = 3.2;
  private transformSwapDone = false;
  private transformSteamTick = 0;
  private transformRevealActive = false;
  private postDefeatSink = 0;

  // Phase 2 Enraged state (<= 25% max HP)
  public isEnraged = false;
  private hasEnraged = false;
  private enragedSparkTick = 0;

  // Combat AI state
  private currentAttack: BossAttackKind | null = null;
  private attackTimer = 0;
  private attackDuration = 1.0;
  private attackStepHitFlags = [false, false, false];
  private attackCooldown = 1.05;
  private lastAttack: BossAttackKind | null = null;
  private secondLastAttack: BossAttackKind | null = null;
  private readonly strikeTargetPos = new THREE.Vector3();

  private staggerTimer = 0;
  private recoveryTimer = 0;
  private phaseBannerTimer = 0;
  private phaseBannerAr: string | null = null;
  private warningAr: string | null = null;
  private hitFlashTimer = 0;
  private hitReactTimer = 0;
  private walkCycle = 0;
  private prevFootSign = 1;
  private steerBias: 1 | -1 = 1;
  private velocity = new THREE.Vector3();
  private defeatTimer = 0;
  private defeatPulseFlags = [false, false, false];

  // Adaptive defense & S-rank counterattack intelligence
  private adaptiveHitStreak = 0;
  private adaptiveStreakWindow = 0;
  private adaptiveArmorTimer = 0;
  private adaptiveArmorPct = 0;
  private sRankConsecutiveHits = 0;
  private pendingShadowCounter = false;
  private shadowAggroTimer = 0;

  // Phase 2 agile combat dodge & footwork state
  private fndDodgeTimer = 0;
  private fndDodgeDuration = 0.32;
  private fndDodgeCooldown = 0;
  private readonly fndDodgeDir = new THREE.Vector3(1, 0, 0);
  private fndDodgeSide: 1 | -1 = 1;

  // Phase 2 Founding Titan spine-barrage projectiles
  private readonly projectiles: SpineProjectile[] = [];
  private readonly projGeo: THREE.OctahedronGeometry;
  private readonly projMat: THREE.MeshStandardMaterial;

  constructor() {
    this.models = buildTitanModels();
    this.root.position.copy(this.position);

    const shadowGeo = new THREE.CircleGeometry(1.9, 28);
    this.geometries.push(shadowGeo);
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
    });
    this.materials.push(this.shadowMat);
    this.shadowMesh = new THREE.Mesh(shadowGeo, this.shadowMat);
    this.shadowMesh.rotation.x = -Math.PI / 2;
    this.shadowMesh.position.y = 0.03;
    this.root.add(this.shadowMesh);

    this.root.add(this.models.attacking.root);
    this.root.add(this.models.founding.root);

    this.models.attacking.root.visible = true;
    this.models.founding.root.visible = false;

    // Skeletal bone-ember shard projectiles for Founding Titan
    this.projGeo = new THREE.OctahedronGeometry(0.55, 0);
    this.geometries.push(this.projGeo);
    this.projMat = new THREE.MeshStandardMaterial({
      color: 0xe6d8be,
      emissive: 0xff6a32,
      emissiveIntensity: 1.5,
      roughness: 0.35,
      metalness: 0.15,
    });
    this.materials.push(this.projMat);

    this.applyDormantPose(0);
  }

  public getCombatRadius(): number {
    return this.phase === 2 ? 2.25 : 1.75;
  }

  public getLabelHeight(): number {
    return this.phase === 2 ? 6.8 : 4.3;
  }

  public isTransformCinematicActive(): boolean {
    return this.status === 'transforming';
  }

  public getTransformProgress(): number {
    if (this.status !== 'transforming') return 0;
    return THREE.MathUtils.clamp(this.transformTimer / this.transformDuration, 0, 1);
  }

  public getActiveModelKind(): 'attacking' | 'founding' {
    return this.models.founding.root.visible ? 'founding' : 'attacking';
  }

  public resetToDormant(): void {
    this.hp = this.maxHp;
    this.phase = 1;
    this.status = 'dormant';
    this.position.copy(BOSS_SPAWN_POS);
    this.rotationY = 0;
    this.root.position.copy(this.position);
    this.root.rotation.y = 0;

    this.models.attacking.root.visible = true;
    this.models.founding.root.visible = false;
    this.shadowMesh.scale.setScalar(1);

    this.awakeningTimer = 0;
    this.encounterStartFiredForSeq = false;
    this.roarFiredForSeq = false;
    this.entranceBannerActive = false;
    this.hasTransformedToFounding = false;
    this.hasFiftyPercentAudioPlayed = false;
    this.transformTimer = 0;
    this.transformSwapDone = false;
    this.transformSteamTick = 0;
    this.transformRevealActive = false;
    this.postDefeatSink = 0;
    this.root.visible = true;
    this.isEnraged = false;
    this.hasEnraged = false;
    this.enragedSparkTick = 0;

    this.currentAttack = null;
    this.attackTimer = 0;
    this.attackCooldown = 1.05;
    this.lastAttack = null;
    this.secondLastAttack = null;
    this.staggerTimer = 0;
    this.recoveryTimer = 0;
    this.phaseBannerTimer = 0;
    this.phaseBannerAr = null;
    this.warningAr = null;
    this.hitFlashTimer = 0;
    this.hitReactTimer = 0;
    this.defeatTimer = 0;
    this.defeatPulseFlags = [false, false, false];
    this.adaptiveHitStreak = 0;
    this.adaptiveStreakWindow = 0;
    this.adaptiveArmorTimer = 0;
    this.adaptiveArmorPct = 0;
    this.sRankConsecutiveHits = 0;
    this.pendingShadowCounter = false;
    this.shadowAggroTimer = 0;
    this.fndDodgeTimer = 0;
    this.fndDodgeCooldown = 0;
    this.fndDodgeDir.set(1, 0, 0);
    this.fndDodgeSide = 1;
    this.velocity.set(0, 0, 0);
    this.clearProjectiles();
    this.models.founding.hips.rotation.set(0, 0, 0);
    this.models.founding.hips.position.set(0, 3.55, 0);
    this.models.founding.ribCage.rotation.set(0, 0, 0);
    this.models.founding.ribCage.scale.setScalar(1);
    this.models.founding.neck.rotation.set(0, 0, 0);
    this.models.founding.leftHand.rotation.set(0, 0, 0);
    this.models.founding.rightHand.rotation.set(0, 0, 0);
    this.models.founding.eyeMat.emissive.setHex(0xffb436);
    this.models.founding.coreMat.emissive.setHex(0xff6b2c);
    this.models.founding.auraLight.color.setHex(0xffb44c);
    this.applyDormantPose(0);
  }

  public isTelegraphingAttack(): boolean {
    if (this.status !== 'fighting' || !this.currentAttack || this.attackDuration <= 0.01) {
      return false;
    }
    const p = this.attackTimer / this.attackDuration;
    return p >= 0.06 && p <= 0.56;
  }

  private getFoundingScaledDamage(baseDamage: number): number {
    return Math.max(1, Math.round(baseDamage * FOUNDING_DAMAGE_MULTIPLIER));
  }

  private clearProjectiles(): void {
    for (let i = 0; i < this.projectiles.length; i++) {
      this.projectiles[i].mesh.parent?.remove(this.projectiles[i].mesh);
    }
    this.projectiles.length = 0;
  }

  public setPostDefeatSink(progress: number): void {
    this.postDefeatSink = THREE.MathUtils.clamp(progress, 0, 1);
    if (this.status === 'defeated') {
      this.root.visible = this.postDefeatSink < 0.99;
    }
  }

  public startAwakening(sequenceId: number, arena: BossArenaSystem): void {
    if (this.status !== 'dormant') return;
    this.status = 'awakening';
    this.awakeningSeqId = sequenceId;
    this.awakeningTimer = 0;
    this.encounterStartFiredForSeq = false;
    this.roarFiredForSeq = false;
    this.hasFiftyPercentAudioPlayed = false;
    this.entranceBannerActive = true;
    this.phase = 1;
    this.hasTransformedToFounding = false;
    this.postDefeatSink = 0;
    this.root.visible = true;
    this.models.attacking.root.visible = true;
    this.models.founding.root.visible = false;
    arena.triggerBluePulse(1.4);
  }

  public applyHit(
    rawDamage: number,
    attackerPos: THREE.Vector3,
    isHeavy: boolean,
    arena: BossArenaSystem,
    callbacks: BossUpdateCallbacks,
    onDefeatStart: () => void,
    attackerTag: 'player' | 's-rank-shadow' | 'other' = 'player',
  ): { hitApplied: boolean; finalDamage: number; blocked: boolean } {
    if (this.status !== 'fighting') {
      return { hitApplied: false, finalDamage: 0, blocked: false };
    }

    let finalDmg = Math.max(1, Math.round(rawDamage));
    this.hitFlashTimer = 0.14;
    this.hitReactTimer = 0.2;

    // Smart adaptive defense against repeated rapid strikes
    this.adaptiveStreakWindow = 2.4;
    this.adaptiveHitStreak += 1;
    if (this.adaptiveHitStreak >= 4) {
      this.adaptiveHitStreak = 0;
      this.adaptiveArmorTimer = 2.8;
      this.adaptiveArmorPct = this.phase === 2 ? 0.34 : 0.22;
      if (this.phase === 2) {
        this.warningAr = 'العملاق المؤسس يفعّل درعاً تكيّفياً مؤقتاً!';
        callbacks.onAdaptiveDefenseFlare?.(this.position);
      }
    }

    // Track S-rank combat shadow pressure -> counterattack & tactical aggro swap
    if (attackerTag === 's-rank-shadow') {
      this.sRankConsecutiveHits += 1;
      if (this.phase === 2 && this.sRankConsecutiveHits >= 4) {
        this.sRankConsecutiveHits = 0;
        this.pendingShadowCounter = true;
        this.shadowAggroTimer = Math.max(this.shadowAggroTimer, 3.2);
      } else if (this.sRankConsecutiveHits >= 2) {
        this.shadowAggroTimer = Math.max(this.shadowAggroTimer, 1.8);
      }
    } else if (attackerTag === 'player') {
      this.sRankConsecutiveHits = Math.max(0, this.sRankConsecutiveHits - 1);
    }

    if (this.adaptiveArmorTimer > 0 && this.adaptiveArmorPct > 0) {
      finalDmg = Math.max(1, Math.round(finalDmg * (1 - this.adaptiveArmorPct)));
    }

    if (this.phase === 1 && !this.hasTransformedToFounding) {
      const nextHp = this.hp - finalDmg;
      const threshold = Math.round(this.maxHp * 0.5);
      if (nextHp <= threshold) {
        // Trigger Phase 2 transformation at EXACT 50% HP (preserving remaining 50%, never refilling!)
        this.hp = threshold;
        this.maybeTriggerFiftyPercentAudio(callbacks);
        this.beginFoundingTransformation(arena, callbacks);
        return { hitApplied: true, finalDamage: finalDmg, blocked: false };
      }
      this.hp = Math.max(1, nextHp);
    } else {
      // Phase 2 Founding Titan gains +35% attack resistance
      if (this.phase === 2) {
        finalDmg = Math.max(1, Math.round(finalDmg * 0.65));
      }
      this.hp = Math.max(0, this.hp - finalDmg);

      // 25% HP Enraged state (once per encounter, while alive)
      if (this.phase === 2 && this.hp > 0 && !this.hasEnraged && this.hp <= this.maxHp * 0.25) {
        this.triggerEnragedState(arena, callbacks);
      }
    }

    // Agile Phase 2 defensive reaction: sidestep/counter-evade under close pressure
    if (
      this.phase === 2 &&
      !this.currentAttack &&
      this.fndDodgeTimer <= 0 &&
      this.fndDodgeCooldown <= 0 &&
      this.staggerTimer <= 0 &&
      Math.random() < (isHeavy ? 0.48 : 0.34)
    ) {
      this.triggerFoundingDodge(attackerPos, callbacks);
    } else if (isHeavy && this.staggerTimer <= 0 && !this.currentAttack && this.fndDodgeTimer <= 0) {
      // Occasional stagger on heavy strikes when not mid-commit
      this.staggerTimer = this.phase === 1 ? 0.42 : 0.22;
    }

    // Light knockback resistance (Attacking Titan shifts slightly; Founding Titan barely budges)
    const kbScale = this.phase === 1 ? (isHeavy ? 0.35 : 0.15) : 0.05;
    const dx = this.position.x - attackerPos.x;
    const dz = this.position.z - attackerPos.z;
    const dist = Math.hypot(dx, dz);
    if (dist > 0.01) {
      this.position.x += (dx / dist) * kbScale;
      this.position.z += (dz / dist) * kbScale;
      arena.resolveArenaConstraints(this.position, this.getCombatRadius() * 0.65, false);
    }

    if (this.hp <= 0 && this.phase === 2) {
      this.status = 'defeated';
      this.currentAttack = null;
      this.warningAr = null;
      this.isEnraged = false;
      this.defeatTimer = 0;
      this.defeatPulseFlags = [false, false, false];
      this.clearProjectiles();
      arena.setEnragedAtmosphere(false);
      this.phaseBannerAr = 'سقوط العملاق المؤسس!';
      this.phaseBannerTimer = 4.0;
      callbacks.onCameraShake(0.6);
      callbacks.onBossDefeatPulse?.(this.position, false);
      onDefeatStart();
    }

    return { hitApplied: true, finalDamage: finalDmg, blocked: false };
  }

  private triggerEnragedState(
    arena: BossArenaSystem,
    callbacks: BossUpdateCallbacks,
  ): void {
    this.hasEnraged = true;
    this.isEnraged = true;
    this.enragedSparkTick = 0;
    this.phaseBannerAr = 'وضع الهيجان للعملاق المؤسس! (+15% سرعة هجوم)';
    this.phaseBannerTimer = 3.2;
    arena.setEnragedAtmosphere(true);
    this.models.founding.eyeMat.emissive.setHex(0xb4ecff);
    this.models.founding.coreMat.emissive.setHex(0x88e4ff);
    this.models.founding.auraLight.color.setHex(0x9ee8ff);
    callbacks.onElectricBurstVfx?.(this.position, 7.6, 4);
    callbacks.onCameraShake(0.55);
    callbacks.onEnragedStart?.(this.position);
  }

  private maybeTriggerFiftyPercentAudio(callbacks: BossUpdateCallbacks): void {
    if (
      this.hasFiftyPercentAudioPlayed ||
      this.hp <= 0 ||
      this.status === 'defeated' ||
      this.status === 'dormant'
    ) {
      return;
    }
    const healthPct = this.hp / Math.max(1, this.maxHp);
    if (healthPct <= 0.5) {
      this.hasFiftyPercentAudioPlayed = true;
      callbacks.onFiftyPercentHealthAudio?.(this.awakeningSeqId);
    }
  }

  private beginFoundingTransformation(
    arena: BossArenaSystem,
    callbacks: BossUpdateCallbacks,
  ): void {
    this.hasTransformedToFounding = true;
    this.status = 'transforming';
    this.transformTimer = 0;
    this.transformSwapDone = false;
    this.transformSteamTick = 0;
    this.transformRevealActive = false;

    this.currentAttack = null;
    this.attackTimer = 0;
    this.staggerTimer = 0;
    this.recoveryTimer = 0;
    this.warningAr = null;
    this.velocity.set(0, 0, 0);
    this.position.y = BOSS_SPAWN_POS.y;
    this.clearProjectiles();

    this.phaseBannerAr = 'تحوّل أسطوري عند 50% صحة...';
    this.phaseBannerTimer = 1.4;
    arena.triggerBluePulse(2.2);
    callbacks.onCameraShake(0.58);
    callbacks.onFiftyPercentElectricEvent?.(this.position);
    callbacks.onTransformBuildup?.(this.position);
    callbacks.onSteamVfx?.(this.position, 2.8, 0xa8e8ff, 20);
  }

  public update(
    delta: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    arena: BossArenaSystem,
    callbacks: BossUpdateCallbacks,
    combatOpts?: BossCombatUpdateOptions,
  ): void {
    const dt = Math.min(delta, 0.05);
    const sRankTarget = combatOpts?.sRankTarget ?? null;
    const playerProtectedByRescue = Boolean(combatOpts?.playerProtectedByRescue);

    if (this.hitFlashTimer > 0) {
      this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    }
    if (this.hitReactTimer > 0) {
      this.hitReactTimer = Math.max(0, this.hitReactTimer - dt);
    }
    if (this.adaptiveStreakWindow > 0) {
      this.adaptiveStreakWindow = Math.max(0, this.adaptiveStreakWindow - dt);
      if (this.adaptiveStreakWindow <= 0) {
        this.adaptiveHitStreak = 0;
      }
    }
    if (this.adaptiveArmorTimer > 0) {
      this.adaptiveArmorTimer = Math.max(0, this.adaptiveArmorTimer - dt);
      if (this.adaptiveArmorTimer <= 0) {
        this.adaptiveArmorPct = 0;
      }
    }
    if (this.shadowAggroTimer > 0) {
      this.shadowAggroTimer = Math.max(0, this.shadowAggroTimer - dt);
    }
    if (this.fndDodgeCooldown > 0) {
      this.fndDodgeCooldown = Math.max(0, this.fndDodgeCooldown - dt);
    }
    if (this.phaseBannerTimer > 0) {
      this.phaseBannerTimer = Math.max(0, this.phaseBannerTimer - dt);
      if (this.phaseBannerTimer <= 0) {
        this.phaseBannerAr = null;
        this.transformRevealActive = false;
      }
    }

    this.updateProjectiles(dt, playerPos, playerProtectedByRescue, callbacks);

    // Subtle emissive hit feedback (preserving enraged blue-white glow & adaptive shield flare)
    if (this.phase === 1) {
      this.models.attacking.muscleMat.emissive.setHex(
        this.hitFlashTimer > 0 ? 0xff4c36 : this.adaptiveArmorTimer > 0 ? 0x6b21a8 : 0x000000,
      );
      this.models.attacking.muscleMat.emissiveIntensity =
        this.hitFlashTimer > 0 ? 0.35 : this.adaptiveArmorTimer > 0 ? 0.22 : 0;
    } else {
      this.models.founding.sinewMat.emissive.setHex(
        this.hitFlashTimer > 0
          ? 0xff7b42
          : this.adaptiveArmorTimer > 0
            ? 0x7c3aed
            : this.isEnraged
              ? 0x38bdf8
              : 0x000000,
      );
      this.models.founding.sinewMat.emissiveIntensity =
        this.hitFlashTimer > 0 ? 0.4 : this.adaptiveArmorTimer > 0 ? 0.32 : this.isEnraged ? 0.24 : 0;
    }

    if (this.phase === 2 && this.isEnraged && this.status === 'fighting') {
      this.enragedSparkTick += dt;
      if (this.enragedSparkTick >= 0.22) {
        this.enragedSparkTick = 0;
        callbacks.onElectricAuraSpark?.(this.position);
      }
    }

    if (this.status === 'dormant') {
      this.applyDormantPose(elapsed);
      this.root.position.copy(this.position);
      this.root.rotation.y = this.rotationY;
      return;
    }

    if (this.status === 'defeated') {
      this.defeatTimer += dt;
      const dp = THREE.MathUtils.clamp(this.defeatTimer / 2.25, 0, 1);
      this.applyDefeatPose(dp);

      if (!this.defeatPulseFlags[0] && this.defeatTimer >= 0.45) {
        this.defeatPulseFlags[0] = true;
        callbacks.onBossDefeatPulse?.(this.position, false);
        callbacks.onCameraShake(0.32);
      }
      if (!this.defeatPulseFlags[1] && this.defeatTimer >= 1.15) {
        this.defeatPulseFlags[1] = true;
        callbacks.onBossDefeatPulse?.(this.position, false);
        callbacks.onCameraShake(0.45);
      }
      if (!this.defeatPulseFlags[2] && this.defeatTimer >= 2.0) {
        this.defeatPulseFlags[2] = true;
        callbacks.onBossDefeatPulse?.(this.position, true);
        callbacks.onCameraShake(0.68);
      }

      this.root.position.set(
        this.position.x,
        this.position.y - this.postDefeatSink * 7.5,
        this.position.z,
      );
      this.root.rotation.y = this.rotationY;
      return;
    }

    // Safety net: detect actual health percentage <= 50% even if HP changed outside applyHit, never if defeated
    this.maybeTriggerFiftyPercentAudio(callbacks);

    // Choose combat focus target: S-rank shadow during player rescue OR when drawing aggro
    const focusShadow =
      Boolean(sRankTarget) && (playerProtectedByRescue || this.shadowAggroTimer > 0);
    const focusPos = focusShadow && sRankTarget ? sRankTarget.pos : playerPos;
    const dxP = focusPos.x - this.position.x;
    const dzP = focusPos.z - this.position.z;
    const distToFocus = Math.hypot(dxP, dzP);
    const distToPlayer = Math.hypot(playerPos.x - this.position.x, playerPos.z - this.position.z);
    const targetYaw = Math.atan2(dxP, dzP);

    // 1. Awakening Roar Sequence (~2.35s)
    if (this.status === 'awakening') {
      if (!this.encounterStartFiredForSeq) {
        this.encounterStartFiredForSeq = true;
        callbacks.onBossEncounterStart?.(this.awakeningSeqId);
      }
      this.awakeningTimer += dt;
      this.turnToward(targetYaw, dt * 4.5);

      if (!this.roarFiredForSeq && this.awakeningTimer >= 0.25) {
        this.roarFiredForSeq = true;
        callbacks.onRoarStart(this.awakeningSeqId);
        callbacks.onCameraShake(0.48);
        callbacks.onSteamVfx?.(this.position, 2.2, 0xffdfba, 20);
        arena.triggerBluePulse(1.6);
      }

      const roarProgress = THREE.MathUtils.clamp(this.awakeningTimer / 2.35, 0, 1);
      this.applyAttackingRoarPose(roarProgress);

      if (this.awakeningTimer >= 2.35) {
        this.status = 'fighting';
        this.entranceBannerActive = false;
        this.attackCooldown = 0.7;
        this.phaseBannerAr = 'THE ATTACKING TITAN · العملاق المهاجم';
        this.phaseBannerTimer = 2.4;
      }

      this.root.position.copy(this.position);
      this.root.rotation.y = this.rotationY;
      return;
    }

    // 2. One-Time Transformation Cinematic: Attacking Titan -> Founding Titan
    if (this.status === 'transforming') {
      this.transformTimer += dt;
      this.turnToward(targetYaw, dt * 3.0);

      if (!this.transformSwapDone) {
        // 0.0 -> 1.28s: Kneel, tremble, vent transformation steam & blue-white lightning buildup
        const b = THREE.MathUtils.clamp(this.transformTimer / 1.28, 0, 1);
        this.applyAttackingTransformPrepPose(b, elapsed);
        this.transformSteamTick += dt;
        if (this.transformSteamTick >= 0.24) {
          this.transformSteamTick = 0;
          callbacks.onSteamVfx?.(this.position, 2.6, 0xa8e8ff, 14);
          callbacks.onElectricAuraSpark?.(this.position);
          callbacks.onCameraShake(0.24 + b * 0.28);
        }

        if (this.transformTimer >= 1.28) {
          this.transformSwapDone = true;
          this.phase = 2;
          this.models.attacking.root.visible = false;
          this.models.founding.root.visible = true;
          this.shadowMesh.scale.setScalar(1.45);
          this.transformRevealActive = true;
          this.phaseBannerAr = 'THE FOUNDING TITAN · العملاق المؤسس';
          this.phaseBannerTimer = 3.8;
          callbacks.onTransformSwap?.(this.position);
          callbacks.onPhaseChange(2, 'THE FOUNDING TITAN · العملاق المؤسس');
          callbacks.onCameraShake(0.85);
          arena.triggerBluePulse(2.4);
        }
      } else {
        // 1.28 -> 3.2s: Reveal enormous skeletal Founding Titan rising & roaring
        const r = THREE.MathUtils.clamp(
          (this.transformTimer - 1.28) / (this.transformDuration - 1.28),
          0,
          1,
        );
        this.applyFoundingTransformRevealPose(r, elapsed);
        this.transformSteamTick += dt;
        if (this.transformSteamTick >= 0.3) {
          this.transformSteamTick = 0;
          callbacks.onSteamVfx?.(this.position, 3.6, 0xb6ecff, 12);
          callbacks.onElectricAuraSpark?.(this.position);
        }
      }

      if (this.transformTimer >= this.transformDuration) {
        this.status = 'fighting';
        this.attackCooldown = 0.85;
        callbacks.onPhase2BattleMusicStart?.();
      }

      this.root.position.copy(this.position);
      this.root.rotation.y = this.rotationY;
      return;
    }

    // 3. Stagger & Recovery windows
    if (this.staggerTimer > 0) {
      this.staggerTimer = Math.max(0, this.staggerTimer - dt);
      if (this.phase === 1) {
        this.applyAttackingStaggerPose();
      } else {
        this.applyFoundingStaggerPose();
      }
      if (this.staggerTimer <= 0) {
        this.recoveryTimer = 0.3;
      }
      this.root.position.copy(this.position);
      this.root.rotation.y = this.rotationY;
      return;
    }

    if (this.recoveryTimer > 0) {
      this.recoveryTimer = Math.max(0, this.recoveryTimer - dt);
      if (this.phase === 1) {
        this.applyAttackingIdlePose(elapsed);
      } else {
        this.turnToward(targetYaw, dt * 10.5);
        this.applyFoundingIdlePose(elapsed, dt);
      }
      this.root.position.copy(this.position);
      this.root.rotation.y = this.rotationY;
      return;
    }

    const atkSpeedMult = this.phase === 2 ? (this.isEnraged ? 1.32 : 1.18) : 1.0;

    // 3b. Agile Founding Titan Combat Sidestep / Dodge
    if (this.phase === 2 && this.fndDodgeTimer > 0) {
      this.fndDodgeTimer = Math.max(0, this.fndDodgeTimer - dt);
      const dodgeProgress = 1 - this.fndDodgeTimer / Math.max(0.01, this.fndDodgeDuration);
      const burstEnvelope = Math.sin(dodgeProgress * Math.PI);
      const dodgeSpeed = (this.isEnraged ? 21.5 : 18.5) * (0.55 + burstEnvelope * 0.8);
      this.position.x += this.fndDodgeDir.x * dodgeSpeed * dt;
      this.position.z += this.fndDodgeDir.z * dodgeSpeed * dt;
      this.turnToward(targetYaw, dt * 16.5);
      this.applyFoundingDodgePose(dodgeProgress, this.fndDodgeSide, dt);
      arena.resolveArenaConstraints(this.position, this.getCombatRadius() * 0.65, false);
      this.root.position.copy(this.position);
      this.root.rotation.y = this.rotationY;
      if (this.fndDodgeTimer <= 0 && distToFocus <= 6.2) {
        this.attackCooldown = Math.min(this.attackCooldown, 0.12);
      }
      return;
    }

    // 4. Active Attack Execution
    if (this.currentAttack) {
      this.updateActiveAttack(
        dt,
        atkSpeedMult,
        elapsed,
        playerPos,
        distToPlayer,
        targetYaw,
        arena,
        callbacks,
        sRankTarget,
        playerProtectedByRescue,
      );
      arena.resolveArenaConstraints(this.position, this.getCombatRadius() * 0.65, false);
      this.root.position.copy(this.position);
      this.root.rotation.y = this.rotationY;
      return;
    }

    // 5. Locomotion & Attack Selection
    if (this.attackCooldown > 0) {
      this.attackCooldown = Math.max(0, this.attackCooldown - dt * atkSpeedMult);
    }

    this.turnToward(
      targetYaw,
      dt * (this.phase === 1 ? 7.2 : 13.5),
    );

    const idealEngageDist = this.phase === 1 ? 3.1 : 3.65;
    let moveSpeed = 0;

    if (this.phase === 1) {
      // Attacking Titan baseline: 4.8 walk / 6.6 sprint pursuit
      if (distToFocus > idealEngageDist) {
        moveSpeed = distToFocus > 7.8 ? 6.6 : 4.8;
      }
    } else {
      // Founding Titan: fast, predatory combat pursuit + circling footwork
      if (distToFocus > idealEngageDist) {
        const baseFoundingSpd = distToFocus > 8.5 ? 10.2 : 7.6;
        moveSpeed = baseFoundingSpd * FOUNDING_SPEED_MULTIPLIER * (this.isEnraged ? 1.12 : 1.0);
      } else {
        // Active boxing/martial circling footwork at close range rather than freezing stiff
        moveSpeed = 5.4 * (this.isEnraged ? 1.14 : 1.0);
      }
    }

    if (moveSpeed > 0.1) {
      if (this.phase === 2 && distToFocus <= idealEngageDist) {
        const inv = 1 / Math.max(0.01, distToFocus);
        const dirX = dxP * inv;
        const dirZ = dzP * inv;
        const sideX = -dirZ * this.steerBias;
        const sideZ = dirX * this.steerBias;
        const radialAdjust = distToFocus < 2.85 ? -0.35 : 0.18;
        this.steerMove(
          dirX * radialAdjust + sideX * 0.92,
          dirZ * radialAdjust + sideZ * 0.92,
          1,
          moveSpeed,
          dt,
        );
      } else {
        this.steerMove(dxP, dzP, distToFocus, moveSpeed, dt);
      }
      const isRun = (this.phase === 1 && moveSpeed > 5.8) || (this.phase === 2 && moveSpeed > 9.5);
      this.walkCycle +=
        dt *
        (this.phase === 1
          ? isRun
            ? 9.2
            : 6.6
          : (isRun ? 9.6 : 7.2) * (this.isEnraged ? 1.1 : 1.0));
      const footSign = Math.sin(this.walkCycle) >= 0 ? 1 : -1;
      if (footSign !== this.prevFootSign) {
        this.prevFootSign = footSign;
        callbacks.onFootstep?.(this.position, this.phase === 2);
        if (this.phase === 2) {
          callbacks.onCameraShake(isRun ? 0.1 : 0.05);
        }
      }
      if (this.phase === 1) {
        this.applyAttackingLocomotionPose(this.walkCycle, isRun);
      } else {
        this.applyFoundingWalkPose(this.walkCycle, isRun, dt);
      }
    } else {
      if (this.phase === 1) {
        this.applyAttackingIdlePose(elapsed);
      } else {
        this.applyFoundingIdlePose(elapsed, dt);
      }
    }

    // Subtle non-interrupting hit recoil reaction
    if (this.hitReactTimer > 0) {
      const rw = Math.sin((this.hitReactTimer / 0.2) * Math.PI);
      if (this.phase === 1) {
        this.models.attacking.spine.rotation.x -= rw * 0.14;
        this.models.attacking.head.rotation.x -= rw * 0.12;
      } else {
        this.models.founding.upperSpine.rotation.x -= rw * 0.08;
      }
    }

    const triggerRange = this.phase === 1 ? 9.2 : 16.0;
    if (this.attackCooldown <= 0 && distToFocus <= triggerRange) {
      this.chooseNextAttack(distToFocus, focusPos, sRankTarget);
    }

    arena.resolveArenaConstraints(this.position, this.getCombatRadius() * 0.65, false);
    this.root.position.copy(this.position);
    this.root.rotation.y = this.rotationY;
  }

  private triggerFoundingDodge(threatPos: THREE.Vector3, callbacks: BossUpdateCallbacks): void {
    const dx = this.position.x - threatPos.x;
    const dz = this.position.z - threatPos.z;
    const dist = Math.hypot(dx, dz) || 1;
    const awayX = dx / dist;
    const awayZ = dz / dist;
    this.fndDodgeSide = Math.random() < 0.5 ? 1 : -1;
    const tangX = -awayZ * this.fndDodgeSide;
    const tangZ = awayX * this.fndDodgeSide;
    this.fndDodgeDir.set(tangX * 0.88 + awayX * 0.36, 0, tangZ * 0.88 + awayZ * 0.36).normalize();
    this.fndDodgeDuration = this.isEnraged ? 0.28 : 0.33;
    this.fndDodgeTimer = this.fndDodgeDuration;
    this.fndDodgeCooldown = this.isEnraged ? 1.55 : 2.1;
    callbacks.onSteamVfx?.(this.position, 2.2, 0xc7efff, 8);
    callbacks.onFootstep?.(this.position, true);
  }

  private turnToward(targetYaw: number, rate: number): void {
    let diff = targetYaw - this.rotationY;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    this.rotationY += diff * (1 - Math.exp(-rate));
  }

  private steerMove(dx: number, dz: number, dist: number, speed: number, dt: number): void {
    const inv = 1 / Math.max(0.01, dist);
    let dirX = dx * inv;
    let dirZ = dz * inv;

    const rCheck = this.getCombatRadius() + 0.35;
    const aheadX = this.position.x + dirX * 1.9;
    const aheadZ = this.position.z + dirZ * 1.9;
    for (let i = 0; i < ARENA_PILLARS.length; i++) {
      const p = ARENA_PILLARS[i];
      const pd = Math.hypot(aheadX - p.x, aheadZ - p.z);
      if (pd < p.radius + rCheck) {
        const sideX = -dirZ * this.steerBias;
        const sideZ = dirX * this.steerBias;
        dirX = dirX * 0.4 + sideX * 0.9;
        dirZ = dirZ * 0.4 + sideZ * 0.9;
        const n = Math.hypot(dirX, dirZ) || 1;
        dirX /= n;
        dirZ /= n;
        break;
      }
    }

    this.velocity.x = THREE.MathUtils.damp(this.velocity.x, dirX * speed, 8.5, dt);
    this.velocity.z = THREE.MathUtils.damp(this.velocity.z, dirZ * speed, 8.5, dt);
    this.position.x += this.velocity.x * dt;
    this.position.z += this.velocity.z * dt;
  }

  private chooseNextAttack(
    distToTarget: number,
    targetPos: THREE.Vector3,
    sRankTarget: { pos: THREE.Vector3; radius: number } | null,
  ): void {
    if (this.phase === 2 && this.pendingShadowCounter && sRankTarget) {
      this.pendingShadowCounter = false;
      this.strikeTargetPos.copy(sRankTarget.pos);
      this.strikeTargetPos.y = BOSS_SPAWN_POS.y;
      this.secondLastAttack = this.lastAttack;
      this.lastAttack = 'fnd-shadow-counter';
      this.currentAttack = 'fnd-shadow-counter';
      this.attackTimer = 0;
      this.attackDuration = 1.48;
      this.attackStepHitFlags = [false, false, false];
      this.warningAr = 'هجوم مضاد للعملاق المؤسس ضد فارس الظل!';
      return;
    }

    const pool: BossAttackKind[] = [];

    if (this.phase === 1) {
      if (distToTarget <= 4.3) {
        pool.push('atk-light-punch', 'atk-heavy-slam', 'atk-combo');
      } else if (distToTarget <= 7.2) {
        pool.push('atk-heavy-slam', 'atk-charge', 'atk-combo');
      } else {
        pool.push('atk-charge', 'atk-heavy-slam');
      }
    } else {
      if (distToTarget <= 5.6) {
        pool.push(
          'fnd-left-punch',
          'fnd-right-hook',
          'fnd-left-kick',
          'fnd-right-kick',
          'fnd-double-punch-combo',
          'fnd-hand-leg-combo',
          'fnd-electric-burst',
        );
      } else if (distToTarget <= 9.6) {
        pool.push(
          'fnd-double-punch-combo',
          'fnd-hand-leg-combo',
          'fnd-right-kick',
          'fnd-titan-rush',
          'fnd-ground-shockwave',
          'fnd-lightning-strike',
        );
      } else {
        pool.push('fnd-titan-rush', 'fnd-lightning-strike', 'fnd-ground-shockwave');
      }
    }

    const filtered = pool.filter((k) => k !== this.lastAttack && k !== this.secondLastAttack);
    const candidates = filtered.length > 0 ? filtered : pool;
    const chosen = candidates[Math.floor(Math.random() * candidates.length)];

    this.secondLastAttack = this.lastAttack;
    this.lastAttack = chosen;
    this.currentAttack = chosen;
    this.attackTimer = 0;
    this.attackStepHitFlags = [false, false, false];
    if (Math.random() < 0.45) this.steerBias = this.steerBias === 1 ? -1 : 1;

    switch (chosen) {
      case 'atk-light-punch':
        this.attackDuration = 1.05;
        this.warningAr = 'تحذير: لكمة سريعة من العملاق المهاجم!';
        break;
      case 'atk-heavy-slam':
        this.attackDuration = 1.38;
        this.warningAr = 'تحذير: سحق أرضي ثقيل!';
        break;
      case 'atk-charge':
        this.attackDuration = 1.45;
        this.warningAr = 'تحذير: اندفاع وقفزة عنيفة للعملاق المهاجم!';
        break;
      case 'atk-combo':
        this.attackDuration = 1.85;
        this.warningAr = 'خطر: سلسلة لكمات متتالية!';
        break;
      case 'fnd-left-punch':
        this.attackDuration = 0.78;
        this.warningAr = 'لكمة يسارية خاطفة من العملاق المؤسس!';
        break;
      case 'fnd-right-hook':
        this.attackDuration = 0.88;
        this.warningAr = 'خطاف يميني مدمر من العملاق المؤسس!';
        break;
      case 'fnd-double-punch-combo':
        this.attackDuration = 1.24;
        this.warningAr = 'سلسلة لكمات مزدوجة للعملاق المؤسس!';
        break;
      case 'fnd-left-kick':
        this.attackDuration = 0.86;
        this.warningAr = 'ركلة يسارية قاصمة من العملاق المؤسس!';
        break;
      case 'fnd-right-kick':
        this.attackDuration = 0.94;
        this.warningAr = 'ركلة دائرية يمينية ساحقة!';
        break;
      case 'fnd-hand-leg-combo':
        this.attackDuration = 1.38;
        this.warningAr = 'كومبو قتالي متلاحم (يدان وقدمان)!';
        break;
      case 'fnd-lightning-strike':
        this.strikeTargetPos.copy(targetPos);
        this.strikeTargetPos.y = BOSS_SPAWN_POS.y;
        this.attackDuration = 1.28;
        this.warningAr = 'تحذير: صاعقة العملاق المؤسس المدمرة!';
        break;
      case 'fnd-ground-shockwave':
        this.attackDuration = 1.36;
        this.warningAr = 'خطر: موجة صدمة أرضية عملاقة!';
        break;
      case 'fnd-titan-rush':
        this.attackDuration = 1.28;
        this.warningAr = 'تحذير: اندفاع العملاق المؤسس الساحق!';
        break;
      case 'fnd-electric-burst':
        this.attackDuration = 1.42;
        this.warningAr = 'خطر شديد: انفجار كهربائي أزرق حول العملاق المؤسس!';
        break;
      case 'fnd-shadow-counter':
        this.strikeTargetPos.copy(targetPos);
        this.strikeTargetPos.y = BOSS_SPAWN_POS.y;
        this.attackDuration = 1.26;
        this.warningAr = 'هجوم مضاد للعملاق المؤسس ضد فارس الظل!';
        break;
    }
  }

  private updateActiveAttack(
    delta: number,
    atkSpeedMult: number,
    elapsed: number,
    playerPos: THREE.Vector3,
    distToPlayer: number,
    targetYaw: number,
    arena: BossArenaSystem,
    callbacks: BossUpdateCallbacks,
    sRankTarget: { pos: THREE.Vector3; radius: number } | null = null,
    playerProtectedByRescue = false,
  ): void {
    this.attackTimer += delta * atkSpeedMult;
    const p = THREE.MathUtils.clamp(this.attackTimer / this.attackDuration, 0, 1);
    const kind = this.currentAttack!;

    if (p < 0.62) {
      this.turnToward(targetYaw, delta * (this.phase === 2 ? 12.5 : 7.2));
    }

    const fwdX = Math.sin(this.rotationY);
    const fwdZ = Math.cos(this.rotationY);
    _tmpDir.set(fwdX, 0, fwdZ);

    const a = this.models.attacking;
    const f = this.models.founding;

    const hitShadowInRadius = (center: THREE.Vector3, radius: number, rawDmg: number, reasonAr: string) => {
      if (!sRankTarget) return;
      const distShadow = Math.hypot(sRankTarget.pos.x - center.x, sRankTarget.pos.z - center.z);
      if (distShadow <= radius + sRankTarget.radius) {
        callbacks.onShadowHit?.(rawDmg, reasonAr);
      }
    };

    // -----------------------------------------------------------------------
    // PHASE 1: THE ATTACKING TITAN ATTACKS
    // -----------------------------------------------------------------------
    if (kind === 'atk-light-punch') {
      if (p < 0.38) {
        const w = p / 0.38;
        a.spine.rotation.set(0.14, -0.58 * w, 0);
        a.rightShoulder.rotation.set(-0.45 * w, -0.4 * w, -0.55 * w);
        a.rightElbow.rotation.x = -1.2 * w;
        a.leftShoulder.rotation.set(-0.6 * w, 0, 0.25);
        a.jawPivot.rotation.x = 0.2 * w;
      } else if (p < 0.65) {
        const s = (p - 0.38) / 0.27;
        this.position.x += fwdX * 3.8 * delta;
        this.position.z += fwdZ * 3.8 * delta;
        a.spine.rotation.set(0.22, THREE.MathUtils.lerp(-0.58, 0.68, s), 0);
        a.rightShoulder.rotation.set(-1.35, THREE.MathUtils.lerp(-0.4, 0.25, s), -0.18);
        a.rightElbow.rotation.x = THREE.MathUtils.lerp(-1.2, -0.15, s);
        if (!this.attackStepHitFlags[0] && s >= 0.38) {
          this.attackStepHitFlags[0] = true;
          callbacks.onAttackingStrikeSound?.('light');
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(
              playerPos,
              distToPlayer,
              4.5,
              0.05,
              18,
              'لكمة العملاق المهاجم',
              callbacks,
            );
          }
          hitShadowInRadius(this.position, 4.8, 92, 'لكمة العملاق المهاجم');
        }
      } else {
        const r = (p - 0.65) / 0.35;
        a.spine.rotation.set(THREE.MathUtils.lerp(0.22, 0.08, r), THREE.MathUtils.lerp(0.68, 0, r), 0);
        a.rightShoulder.rotation.x = THREE.MathUtils.lerp(-1.35, -0.24, r);
        a.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.15, -0.55, r);
        a.jawPivot.rotation.x = 0.08 * (1 - r);
      }
    } else if (kind === 'atk-heavy-slam') {
      if (p < 0.48) {
        const w = p / 0.48;
        a.hips.position.y = THREE.MathUtils.lerp(2.15, 2.26, w);
        a.spine.rotation.set(-0.24 * w, 0, 0);
        a.leftShoulder.rotation.set(-2.35 * w, 0, 0.22);
        a.rightShoulder.rotation.set(-2.35 * w, 0, -0.22);
        a.leftElbow.rotation.x = -0.55 * w;
        a.rightElbow.rotation.x = -0.55 * w;
        a.jawPivot.rotation.x = 0.36 * w;
        if (!this.attackStepHitFlags[1] && w >= 0.45) {
          this.attackStepHitFlags[1] = true;
          _tmpVec.set(this.position.x + fwdX * 2.4, this.position.y, this.position.z + fwdZ * 2.4);
          callbacks.onAreaTelegraph?.(_tmpVec, 4.1, 0xff5e36);
        }
      } else if (p < 0.66) {
        const s = (p - 0.48) / 0.18;
        a.hips.position.y = THREE.MathUtils.lerp(2.26, 1.88, s);
        a.spine.rotation.set(THREE.MathUtils.lerp(-0.24, 0.56, s), 0, 0);
        a.leftShoulder.rotation.set(THREE.MathUtils.lerp(-2.35, -0.45, s), 0, 0.15);
        a.rightShoulder.rotation.set(THREE.MathUtils.lerp(-2.35, -0.45, s), 0, -0.15);
        if (!this.attackStepHitFlags[0] && s >= 0.72) {
          this.attackStepHitFlags[0] = true;
          _tmpVec.set(this.position.x + fwdX * 2.4, this.position.y, this.position.z + fwdZ * 2.4);
          callbacks.onBossSlamVfx(_tmpVec, 4.4, 1.25, 0xff5e36);
          callbacks.onSteamVfx?.(_tmpVec, 2.2, 0xe8d9c0, 14);
          callbacks.onAttackingStrikeSound?.('heavy');
          callbacks.onCameraShake(0.42);
          arena.triggerBluePulse(1.1);
          if (!playerProtectedByRescue && Math.hypot(playerPos.x - _tmpVec.x, playerPos.z - _tmpVec.z) <= 3.9) {
            callbacks.onPlayerHit(26, 'سحق الأرض للعملاق المهاجم', _tmpDir);
          }
          hitShadowInRadius(_tmpVec, 4.2, 128, 'سحق العملاق المهاجم');
        }
      } else {
        const r = (p - 0.66) / 0.34;
        a.hips.position.y = THREE.MathUtils.lerp(1.88, 2.15, r);
        a.spine.rotation.x = THREE.MathUtils.lerp(0.56, 0.08, r);
        a.leftShoulder.rotation.x = THREE.MathUtils.lerp(-0.45, -0.22, r);
        a.rightShoulder.rotation.x = THREE.MathUtils.lerp(-0.45, -0.22, r);
        a.jawPivot.rotation.x = 0.36 * (1 - r);
      }
    } else if (kind === 'atk-charge') {
      if (p < 0.34) {
        const w = p / 0.34;
        a.hips.position.y = THREE.MathUtils.lerp(2.15, 1.82, w);
        a.spine.rotation.set(0.36 * w, 0, 0);
        a.leftShoulder.rotation.set(0.35 * w, 0, 0.35);
        a.rightShoulder.rotation.set(0.35 * w, 0, -0.35);
        a.jawPivot.rotation.x = 0.42 * w;
      } else if (p < 0.84) {
        const chargeSpeed = 12.6;
        this.position.x += fwdX * chargeSpeed * delta;
        this.position.z += fwdZ * chargeSpeed * delta;
        this.walkCycle += delta * 13;
        this.applyAttackingLocomotionPose(this.walkCycle, true);
        a.spine.rotation.x = 0.44;
        if (!this.attackStepHitFlags[0] && (distToPlayer <= 3.35 || (sRankTarget && Math.hypot(sRankTarget.pos.x - this.position.x, sRankTarget.pos.z - this.position.z) <= 3.45))) {
          this.attackStepHitFlags[0] = true;
          callbacks.onAttackingStrikeSound?.('charge');
          callbacks.onCameraShake(0.38);
          callbacks.onSteamVfx?.(this.position, 2.1, 0xe8d9c0, 12);
          if (!playerProtectedByRescue && distToPlayer <= 3.35) {
            callbacks.onPlayerHit(24, 'اندفاع العملاق المهاجم', _tmpDir);
          }
          hitShadowInRadius(this.position, 3.6, 118, 'اندفاع العملاق المهاجم');
        }
      } else {
        const r = (p - 0.84) / 0.16;
        a.hips.position.y = THREE.MathUtils.lerp(1.9, 2.15, r);
        a.spine.rotation.x = THREE.MathUtils.lerp(0.44, 0.08, r);
        a.jawPivot.rotation.x = 0.1;
      }
    } else if (kind === 'atk-combo') {
      if (p < 0.24) {
        a.spine.rotation.set(0.14, 0.55, 0);
        a.leftShoulder.rotation.set(-0.5, 0.4, 0.5);
        a.leftElbow.rotation.x = -1.1;
      } else if (p < 0.45) {
        const s = (p - 0.24) / 0.21;
        this.position.x += fwdX * 4.4 * delta;
        this.position.z += fwdZ * 4.4 * delta;
        a.spine.rotation.set(0.18, THREE.MathUtils.lerp(0.55, -0.62, s), 0);
        a.leftShoulder.rotation.set(-1.3, THREE.MathUtils.lerp(0.4, -0.25, s), 0.2);
        a.leftElbow.rotation.x = -0.25;
        if (!this.attackStepHitFlags[0] && s >= 0.45) {
          this.attackStepHitFlags[0] = true;
          callbacks.onAttackingStrikeSound?.('combo');
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(playerPos, distToPlayer, 4.6, 0.0, 14, 'ضربة الكومبو (1/3)', callbacks);
          }
          hitShadowInRadius(this.position, 4.7, 75, 'كومبو العملاق المهاجم');
        }
      } else if (p < 0.66) {
        const s = (p - 0.45) / 0.21;
        this.position.x += fwdX * 4.6 * delta;
        this.position.z += fwdZ * 4.6 * delta;
        a.spine.rotation.set(0.2, THREE.MathUtils.lerp(-0.62, 0.66, s), 0);
        a.rightShoulder.rotation.set(-1.35, THREE.MathUtils.lerp(-0.4, 0.25, s), -0.2);
        a.rightElbow.rotation.x = -0.2;
        if (!this.attackStepHitFlags[1] && s >= 0.45) {
          this.attackStepHitFlags[1] = true;
          callbacks.onAttackingStrikeSound?.('combo');
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(playerPos, distToPlayer, 4.7, 0.0, 16, 'ضربة الكومبو (2/3)', callbacks);
          }
          hitShadowInRadius(this.position, 4.8, 82, 'كومبو العملاق المهاجم');
        }
      } else if (p < 0.88) {
        const s = (p - 0.66) / 0.22;
        a.spine.rotation.set(THREE.MathUtils.lerp(-0.18, 0.52, s), 0, 0);
        a.leftShoulder.rotation.set(THREE.MathUtils.lerp(-2.1, -0.38, s), 0, 0.18);
        a.rightShoulder.rotation.set(THREE.MathUtils.lerp(-2.1, -0.38, s), 0, -0.18);
        if (!this.attackStepHitFlags[2] && s >= 0.65) {
          this.attackStepHitFlags[2] = true;
          _tmpVec.set(this.position.x + fwdX * 2.4, this.position.y, this.position.z + fwdZ * 2.4);
          callbacks.onBossSlamVfx(_tmpVec, 4.6, 1.35, 0xff5e36);
          callbacks.onAttackingStrikeSound?.('heavy');
          callbacks.onCameraShake(0.45);
          if (!playerProtectedByRescue && Math.hypot(playerPos.x - _tmpVec.x, playerPos.z - _tmpVec.z) <= 4.1) {
            callbacks.onPlayerHit(24, 'خاتمة العملاق المهاجم!', _tmpDir);
          }
          hitShadowInRadius(_tmpVec, 4.3, 120, 'خاتمة العملاق المهاجم');
        }
      } else {
        a.spine.rotation.set(0.08, 0, 0);
      }

    // -----------------------------------------------------------------------
    // PHASE 2: THE FOUNDING TITAN — AGILE PUNCHES, KICKS, COMBOS & POWERS
    // -----------------------------------------------------------------------
    } else if (kind === 'fnd-left-punch') {
      if (p < 0.3) {
        const w = this.smoothstep01(p / 0.3);
        f.hips.position.y = THREE.MathUtils.lerp(3.55, 3.36, w);
        f.hips.rotation.set(0.05 * w, -0.34 * w, 0);
        f.lowerSpine.rotation.set(0.14, -0.32 * w, 0);
        f.upperSpine.rotation.set(0.12, -0.38 * w, 0);
        f.leftShoulder.rotation.set(-0.35 * w, 0.36 * w, 0.42 * w);
        f.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.4, -1.45, w);
        f.rightShoulder.rotation.set(-0.95, -0.25, -0.28);
        f.rightElbow.rotation.x = -1.35;
        f.leftHip.rotation.set(-0.32 * w, 0, 0.14);
        f.leftKnee.rotation.x = 0.52 * w;
        f.rightHip.rotation.set(0.24 * w, 0, -0.14);
        f.rightKnee.rotation.x = 0.25 * w;
      } else if (p < 0.62) {
        const s = this.smoothstep01((p - 0.3) / 0.32);
        this.position.x += fwdX * 7.8 * delta;
        this.position.z += fwdZ * 7.8 * delta;
        f.hips.position.y = THREE.MathUtils.lerp(3.36, 3.44, s);
        f.hips.rotation.set(0.06, THREE.MathUtils.lerp(-0.34, 0.42, s), 0);
        f.lowerSpine.rotation.set(0.22, THREE.MathUtils.lerp(-0.32, 0.44, s), 0);
        f.upperSpine.rotation.set(0.18, THREE.MathUtils.lerp(-0.38, 0.48, s), 0);
        f.leftShoulder.rotation.set(THREE.MathUtils.lerp(-0.35, -1.46, s), THREE.MathUtils.lerp(0.36, -0.22, s), 0.14);
        f.leftElbow.rotation.x = THREE.MathUtils.lerp(-1.45, -0.1, s);
        f.rightShoulder.rotation.set(-0.9, -0.3, -0.26);
        f.rightElbow.rotation.x = -1.3;
        f.leftHip.rotation.set(THREE.MathUtils.lerp(-0.32, -0.45, s), 0, 0.12);
        f.leftKnee.rotation.x = THREE.MathUtils.lerp(0.52, 0.58, s);
        f.rightHip.rotation.set(THREE.MathUtils.lerp(0.24, 0.44, s), 0, -0.12);
        f.rightKnee.rotation.x = 0.18;
        if (!this.attackStepHitFlags[0] && s >= 0.45) {
          this.attackStepHitFlags[0] = true;
          _tmpVec.set(this.position.x + fwdX * 2.9, this.position.y, this.position.z + fwdZ * 2.9);
          callbacks.onAttackingStrikeSound?.('light');
          callbacks.onBossSlamVfx(_tmpVec, 3.4, 1.05, 0x38bdf8);
          callbacks.onCameraShake(0.32);
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(
              playerPos,
              distToPlayer,
              6.2,
              -0.1,
              this.getFoundingScaledDamage(26),
              'لكمة العملاق المؤسس اليسارية!',
              callbacks,
            );
          }
          hitShadowInRadius(_tmpVec, 4.4, 145, 'لكمة العملاق المؤسس');
        }
      } else {
        const r = this.smoothstep01((p - 0.62) / 0.38);
        f.hips.position.y = THREE.MathUtils.lerp(3.44, 3.55, r);
        f.hips.rotation.set(0.06 * (1 - r), THREE.MathUtils.lerp(0.42, 0, r), 0);
        f.lowerSpine.rotation.set(THREE.MathUtils.lerp(0.22, 0.1, r), THREE.MathUtils.lerp(0.44, 0, r), 0);
        f.upperSpine.rotation.set(THREE.MathUtils.lerp(0.18, 0.08, r), THREE.MathUtils.lerp(0.48, 0, r), 0);
        f.leftShoulder.rotation.set(THREE.MathUtils.lerp(-1.46, -0.58, r), THREE.MathUtils.lerp(-0.22, 0.12, r), THREE.MathUtils.lerp(0.14, 0.24, r));
        f.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.1, -0.92, r);
        f.leftHip.rotation.set(THREE.MathUtils.lerp(-0.45, -0.1, r), 0, 0.1);
        f.leftKnee.rotation.x = THREE.MathUtils.lerp(0.58, 0.2, r);
        f.rightHip.rotation.set(THREE.MathUtils.lerp(0.44, 0.06, r), 0, -0.1);
      }
    } else if (kind === 'fnd-right-hook') {
      if (p < 0.34) {
        const w = this.smoothstep01(p / 0.34);
        f.hips.position.y = THREE.MathUtils.lerp(3.55, 3.24, w);
        f.hips.rotation.set(0.08 * w, 0.48 * w, 0);
        f.lowerSpine.rotation.set(0.16, 0.42 * w, 0);
        f.upperSpine.rotation.set(0.16, 0.46 * w, 0);
        f.rightShoulder.rotation.set(-0.42 * w, -0.78 * w, -1.05 * w);
        f.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.5, -1.32, w);
        f.leftShoulder.rotation.set(-0.98, 0.28, 0.28);
        f.leftElbow.rotation.x = -1.35;
        f.rightHip.rotation.set(0.28 * w, 0, -0.18);
        f.leftHip.rotation.set(-0.38 * w, 0, 0.16);
        f.leftKnee.rotation.x = 0.62 * w;
      } else if (p < 0.66) {
        const s = this.smoothstep01((p - 0.34) / 0.32);
        this.position.x += fwdX * 8.6 * delta;
        this.position.z += fwdZ * 8.6 * delta;
        f.hips.position.y = THREE.MathUtils.lerp(3.24, 3.45, s);
        f.hips.rotation.set(0.08, THREE.MathUtils.lerp(0.48, -0.58, s), 0);
        f.lowerSpine.rotation.set(0.24, THREE.MathUtils.lerp(0.42, -0.52, s), 0);
        f.upperSpine.rotation.set(0.2, THREE.MathUtils.lerp(0.46, -0.62, s), 0);
        f.rightShoulder.rotation.set(-1.38, THREE.MathUtils.lerp(-0.78, 0.62, s), THREE.MathUtils.lerp(-1.05, -0.25, s));
        f.rightElbow.rotation.x = THREE.MathUtils.lerp(-1.32, -0.58, s);
        f.leftShoulder.rotation.set(-0.85, 0.3, 0.28);
        f.leftElbow.rotation.x = -1.3;
        if (!this.attackStepHitFlags[0] && s >= 0.46) {
          this.attackStepHitFlags[0] = true;
          _tmpVec.set(this.position.x + fwdX * 3.1, this.position.y, this.position.z + fwdZ * 3.1);
          callbacks.onAttackingStrikeSound?.('heavy');
          callbacks.onSlamSound();
          callbacks.onBossSlamVfx(_tmpVec, 4.2, 1.35, 0x38bdf8);
          callbacks.onSteamVfx?.(_tmpVec, 2.2, 0xb8eeff, 12);
          callbacks.onCameraShake(0.44);
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(
              playerPos,
              distToPlayer,
              6.5,
              -0.25,
              this.getFoundingScaledDamage(32),
              'الخطاف اليميني الساحق للعملاق المؤسس!',
              callbacks,
            );
          }
          hitShadowInRadius(_tmpVec, 4.8, 175, 'خطاف العملاق المؤسس');
        }
      } else {
        const r = this.smoothstep01((p - 0.66) / 0.34);
        f.hips.position.y = THREE.MathUtils.lerp(3.45, 3.55, r);
        f.hips.rotation.set(0.08 * (1 - r), THREE.MathUtils.lerp(-0.58, 0, r), 0);
        f.lowerSpine.rotation.set(THREE.MathUtils.lerp(0.24, 0.1, r), THREE.MathUtils.lerp(-0.52, 0, r), 0);
        f.upperSpine.rotation.set(THREE.MathUtils.lerp(0.2, 0.08, r), THREE.MathUtils.lerp(-0.62, 0, r), 0);
        f.rightShoulder.rotation.set(THREE.MathUtils.lerp(-1.38, -0.58, r), THREE.MathUtils.lerp(0.62, -0.12, r), THREE.MathUtils.lerp(-0.25, -0.24, r));
        f.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.58, -0.92, r);
      }
    } else if (kind === 'fnd-double-punch-combo') {
      if (p < 0.22) {
        const w = this.smoothstep01(p / 0.22);
        f.hips.position.y = THREE.MathUtils.lerp(3.55, 3.32, w);
        f.hips.rotation.set(0.05, -0.35 * w, 0);
        f.lowerSpine.rotation.set(0.14, -0.35 * w, 0);
        f.upperSpine.rotation.set(0.12, -0.4 * w, 0);
        f.leftShoulder.rotation.set(-0.35, 0.32, 0.42);
        f.leftElbow.rotation.x = -1.42;
        f.rightShoulder.rotation.set(-0.92, -0.25, -0.28);
        f.rightElbow.rotation.x = -1.35;
      } else if (p < 0.45) {
        // Hit 1: Left Jab
        const s = this.smoothstep01((p - 0.22) / 0.23);
        this.position.x += fwdX * 8.4 * delta;
        this.position.z += fwdZ * 8.4 * delta;
        f.hips.rotation.set(0.06, THREE.MathUtils.lerp(-0.35, 0.44, s), 0);
        f.lowerSpine.rotation.set(0.2, THREE.MathUtils.lerp(-0.35, 0.46, s), 0);
        f.upperSpine.rotation.set(0.16, THREE.MathUtils.lerp(-0.4, 0.52, s), 0);
        f.leftShoulder.rotation.set(THREE.MathUtils.lerp(-0.35, -1.48, s), THREE.MathUtils.lerp(0.32, -0.18, s), 0.14);
        f.leftElbow.rotation.x = THREE.MathUtils.lerp(-1.42, -0.1, s);
        f.rightShoulder.rotation.set(-0.62, -0.58, -0.55);
        f.rightElbow.rotation.x = -1.38;
        f.leftHip.rotation.set(-0.38, 0, 0.12);
        f.rightHip.rotation.set(0.35, 0, -0.12);
        if (!this.attackStepHitFlags[0] && s >= 0.45) {
          this.attackStepHitFlags[0] = true;
          _tmpVec.set(this.position.x + fwdX * 2.9, this.position.y, this.position.z + fwdZ * 2.9);
          callbacks.onAttackingStrikeSound?.('combo');
          callbacks.onBossSlamVfx(_tmpVec, 3.2, 0.95, 0x38bdf8);
          callbacks.onCameraShake(0.28);
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(
              playerPos,
              distToPlayer,
              6.2,
              -0.15,
              this.getFoundingScaledDamage(22),
              'لكمة أولى سريعة من العملاق المؤسس!',
              callbacks,
            );
          }
          hitShadowInRadius(_tmpVec, 4.4, 125, 'لكمات العملاق المؤسس');
        }
      } else if (p < 0.72) {
        // Hit 2: Right Cross
        const s = this.smoothstep01((p - 0.45) / 0.27);
        this.position.x += fwdX * 9.2 * delta;
        this.position.z += fwdZ * 9.2 * delta;
        f.hips.rotation.set(0.08, THREE.MathUtils.lerp(0.44, -0.52, s), 0);
        f.lowerSpine.rotation.set(0.22, THREE.MathUtils.lerp(0.46, -0.5, s), 0);
        f.upperSpine.rotation.set(0.18, THREE.MathUtils.lerp(0.52, -0.58, s), 0);
        f.leftShoulder.rotation.set(THREE.MathUtils.lerp(-1.48, -0.92, s), 0.28, 0.28);
        f.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.1, -1.35, s);
        f.rightShoulder.rotation.set(THREE.MathUtils.lerp(-0.62, -1.5, s), THREE.MathUtils.lerp(-0.58, 0.22, s), THREE.MathUtils.lerp(-0.55, -0.14, s));
        f.rightElbow.rotation.x = THREE.MathUtils.lerp(-1.38, -0.08, s);
        f.leftHip.rotation.set(0.36, 0, 0.12);
        f.rightHip.rotation.set(-0.4, 0, -0.12);
        if (!this.attackStepHitFlags[1] && s >= 0.45) {
          this.attackStepHitFlags[1] = true;
          _tmpVec.set(this.position.x + fwdX * 3.0, this.position.y, this.position.z + fwdZ * 3.0);
          callbacks.onAttackingStrikeSound?.('combo');
          callbacks.onBossSlamVfx(_tmpVec, 3.6, 1.15, 0x7dd3fc);
          callbacks.onCameraShake(0.34);
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(
              playerPos,
              distToPlayer,
              6.4,
              -0.15,
              this.getFoundingScaledDamage(26),
              'لكمة ثانية خاطفة من العملاق المؤسس!',
              callbacks,
            );
          }
          hitShadowInRadius(_tmpVec, 4.6, 145, 'لكمات العملاق المؤسس');
        }
      } else if (p < 0.88) {
        // Hit 3: Two-Fist Crushing Finisher
        const s = this.smoothstep01((p - 0.72) / 0.16);
        f.hips.position.y = THREE.MathUtils.lerp(3.45, 2.98, s);
        f.hips.rotation.set(0.12, THREE.MathUtils.lerp(-0.52, 0, s), 0);
        f.lowerSpine.rotation.set(THREE.MathUtils.lerp(-0.18, 0.56, s), THREE.MathUtils.lerp(-0.5, 0, s), 0);
        f.upperSpine.rotation.set(THREE.MathUtils.lerp(-0.12, 0.42, s), THREE.MathUtils.lerp(-0.58, 0, s), 0);
        f.leftShoulder.rotation.set(THREE.MathUtils.lerp(-2.2, -0.42, s), 0.1, 0.18);
        f.rightShoulder.rotation.set(THREE.MathUtils.lerp(-2.2, -0.42, s), -0.1, -0.18);
        f.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.85, -0.35, s);
        f.rightElbow.rotation.x = THREE.MathUtils.lerp(-0.85, -0.35, s);
        if (!this.attackStepHitFlags[2] && s >= 0.65) {
          this.attackStepHitFlags[2] = true;
          _tmpVec.set(this.position.x + fwdX * 3.2, this.position.y, this.position.z + fwdZ * 3.2);
          callbacks.onBossSlamVfx(_tmpVec, 5.2, 1.5, 0x38bdf8);
          callbacks.onSteamVfx?.(_tmpVec, 2.8, 0xb8eeff, 14);
          callbacks.onAttackingStrikeSound?.('heavy');
          callbacks.onSlamSound();
          callbacks.onCameraShake(0.5);
          if (!playerProtectedByRescue && Math.hypot(playerPos.x - _tmpVec.x, playerPos.z - _tmpVec.z) <= 5.1) {
            callbacks.onPlayerHit(
              this.getFoundingScaledDamage(34),
              'خاتمة اللكمات المزدوجة للعملاق المؤسس!',
              _tmpDir,
            );
          }
          hitShadowInRadius(_tmpVec, 5.2, 185, 'خاتمة العملاق المؤسس');
        }
      } else {
        const r = this.smoothstep01((p - 0.88) / 0.12);
        f.hips.position.y = THREE.MathUtils.lerp(2.98, 3.55, r);
        f.hips.rotation.set(0.12 * (1 - r), 0, 0);
        f.lowerSpine.rotation.set(THREE.MathUtils.lerp(0.56, 0.1, r), 0, 0);
        f.upperSpine.rotation.set(THREE.MathUtils.lerp(0.42, 0.08, r), 0, 0);
      }
    } else if (kind === 'fnd-left-kick') {
      if (p < 0.34) {
        // Chamber left knee high while anchoring right leg
        const w = this.smoothstep01(p / 0.34);
        f.hips.position.y = THREE.MathUtils.lerp(3.55, 3.35, w);
        f.hips.rotation.set(-0.08 * w, -0.32 * w, -0.1 * w);
        f.lowerSpine.rotation.set(-0.18 * w, 0.25 * w, -0.08 * w);
        f.upperSpine.rotation.set(-0.14 * w, 0.2 * w, 0);
        f.leftHip.rotation.set(-1.38 * w, 0.15 * w, 0.2 * w);
        f.leftKnee.rotation.x = 1.62 * w;
        f.rightHip.rotation.set(0.12 * w, 0, -0.14);
        f.rightKnee.rotation.x = 0.28 * w;
        f.leftShoulder.rotation.set(-0.65, 0.22, 0.45 * w + 0.2);
        f.rightShoulder.rotation.set(-1.1, -0.2, -0.32);
        f.leftElbow.rotation.x = -1.25;
        f.rightElbow.rotation.x = -1.35;
      } else if (p < 0.64) {
        // Explosive forward thrust snap kick with left leg
        const s = this.smoothstep01((p - 0.34) / 0.3);
        this.position.x += fwdX * 7.6 * delta;
        this.position.z += fwdZ * 7.6 * delta;
        f.hips.position.y = THREE.MathUtils.lerp(3.35, 3.46, s);
        f.hips.rotation.set(-0.16, THREE.MathUtils.lerp(-0.32, 0.38, s), -0.16);
        f.lowerSpine.rotation.set(-0.3, THREE.MathUtils.lerp(0.25, -0.32, s), -0.12);
        f.upperSpine.rotation.set(-0.22, -0.25, 0);
        f.leftHip.rotation.set(THREE.MathUtils.lerp(-1.38, -1.52, s), 0.08, 0.18);
        f.leftKnee.rotation.x = THREE.MathUtils.lerp(1.62, 0.06, s);
        f.rightHip.rotation.set(0.2, 0, -0.14);
        f.rightKnee.rotation.x = 0.22;
        f.leftShoulder.rotation.set(THREE.MathUtils.lerp(-0.65, 0.45, s), 0, 0.48);
        f.rightShoulder.rotation.set(-1.05, -0.2, -0.34);
        if (!this.attackStepHitFlags[0] && s >= 0.42) {
          this.attackStepHitFlags[0] = true;
          _tmpVec.set(this.position.x + fwdX * 3.3, this.position.y, this.position.z + fwdZ * 3.3);
          callbacks.onAttackingStrikeSound?.('heavy');
          callbacks.onBossSlamVfx(_tmpVec, 4.4, 1.35, 0x38bdf8);
          callbacks.onSteamVfx?.(_tmpVec, 2.5, 0xc7efff, 12);
          callbacks.onCameraShake(0.45);
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(
              playerPos,
              distToPlayer,
              6.6,
              -0.1,
              this.getFoundingScaledDamage(32),
              'ركلة يسارية عنيفة من العملاق المؤسس!',
              callbacks,
            );
          }
          hitShadowInRadius(_tmpVec, 4.8, 178, 'ركلة العملاق المؤسس');
        }
      } else {
        const r = this.smoothstep01((p - 0.64) / 0.36);
        f.hips.position.y = THREE.MathUtils.lerp(3.46, 3.55, r);
        f.hips.rotation.set(-0.16 * (1 - r), THREE.MathUtils.lerp(0.38, 0, r), -0.16 * (1 - r));
        f.lowerSpine.rotation.set(THREE.MathUtils.lerp(-0.3, 0.1, r), THREE.MathUtils.lerp(-0.32, 0, r), -0.12 * (1 - r));
        f.upperSpine.rotation.set(THREE.MathUtils.lerp(-0.22, 0.08, r), THREE.MathUtils.lerp(-0.25, 0, r), 0);
        f.leftHip.rotation.set(THREE.MathUtils.lerp(-1.52, -0.06, r), 0.08 * (1 - r), THREE.MathUtils.lerp(0.18, 0.09, r));
        f.leftKnee.rotation.x = THREE.MathUtils.lerp(0.06, 0.16, r);
      }
    } else if (kind === 'fnd-right-kick') {
      if (p < 0.34) {
        // Pivot hips left & chamber right leg for sweeping roundhouse kick
        const w = this.smoothstep01(p / 0.34);
        f.hips.position.y = THREE.MathUtils.lerp(3.55, 3.3, w);
        f.hips.rotation.set(-0.08 * w, 0.45 * w, 0.18 * w);
        f.lowerSpine.rotation.set(-0.12 * w, -0.35 * w, 0.16 * w);
        f.upperSpine.rotation.set(-0.1 * w, -0.35 * w, 0.12 * w);
        f.rightHip.rotation.set(-1.12 * w, -0.25 * w, -0.45 * w);
        f.rightKnee.rotation.x = 1.58 * w;
        f.leftHip.rotation.set(0.1 * w, 0.12 * w, 0.14);
        f.leftKnee.rotation.x = 0.28 * w;
        f.rightShoulder.rotation.set(-0.55, -0.2, -0.58 * w - 0.2);
        f.leftShoulder.rotation.set(-1.05, 0.22, 0.32);
      } else if (p < 0.68) {
        // Whip roundhouse arc across front arc
        const s = this.smoothstep01((p - 0.34) / 0.34);
        this.position.x += fwdX * 8.2 * delta;
        this.position.z += fwdZ * 8.2 * delta;
        f.hips.position.y = THREE.MathUtils.lerp(3.3, 3.44, s);
        f.hips.rotation.set(-0.14, THREE.MathUtils.lerp(0.45, -0.78, s), 0.24);
        f.lowerSpine.rotation.set(-0.2, THREE.MathUtils.lerp(-0.35, 0.42, s), 0.22);
        f.upperSpine.rotation.set(-0.14, THREE.MathUtils.lerp(-0.35, 0.48, s), 0.14);
        f.rightHip.rotation.set(THREE.MathUtils.lerp(-1.12, -1.28, s), THREE.MathUtils.lerp(-0.25, 0.45, s), THREE.MathUtils.lerp(-0.45, -0.72, s));
        f.rightKnee.rotation.x = THREE.MathUtils.lerp(1.58, 0.08, s);
        f.leftHip.rotation.set(0.16, 0.22, 0.14);
        f.leftKnee.rotation.x = 0.24;
        f.rightShoulder.rotation.set(0.32, 0, -0.62);
        f.leftShoulder.rotation.set(-0.98, 0.28, 0.36);
        if (!this.attackStepHitFlags[0] && s >= 0.44) {
          this.attackStepHitFlags[0] = true;
          _tmpVec.set(this.position.x + fwdX * 3.4, this.position.y, this.position.z + fwdZ * 3.4);
          callbacks.onAttackingStrikeSound?.('heavy');
          callbacks.onSlamSound();
          callbacks.onBossSlamVfx(_tmpVec, 5.2, 1.55, 0x7dd3fc);
          callbacks.onSteamVfx?.(_tmpVec, 3.0, 0xb8eeff, 15);
          callbacks.onCameraShake(0.52);
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(
              playerPos,
              distToPlayer,
              6.9,
              -0.35,
              this.getFoundingScaledDamage(36),
              'ركلة دائرية يمينية مدمرة للعملاق المؤسس!',
              callbacks,
            );
          }
          hitShadowInRadius(_tmpVec, 5.2, 195, 'ركلة دائرية للعملاق المؤسس');
        }
      } else {
        const r = this.smoothstep01((p - 0.68) / 0.32);
        f.hips.position.y = THREE.MathUtils.lerp(3.44, 3.55, r);
        f.hips.rotation.set(-0.14 * (1 - r), THREE.MathUtils.lerp(-0.78, 0, r), 0.24 * (1 - r));
        f.lowerSpine.rotation.set(THREE.MathUtils.lerp(-0.2, 0.1, r), THREE.MathUtils.lerp(0.42, 0, r), 0.22 * (1 - r));
        f.upperSpine.rotation.set(THREE.MathUtils.lerp(-0.14, 0.08, r), THREE.MathUtils.lerp(0.48, 0, r), 0.14 * (1 - r));
        f.rightHip.rotation.set(THREE.MathUtils.lerp(-1.28, -0.06, r), 0.45 * (1 - r), THREE.MathUtils.lerp(-0.72, -0.09, r));
        f.rightKnee.rotation.x = THREE.MathUtils.lerp(0.08, 0.16, r);
      }
    } else if (kind === 'fnd-hand-leg-combo') {
      if (p < 0.32) {
        // Beat 1: Left Jab Snap
        const s = this.smoothstep01(p / 0.32);
        this.position.x += fwdX * 8.0 * delta;
        this.position.z += fwdZ * 8.0 * delta;
        f.hips.position.y = 3.42;
        f.hips.rotation.set(0.06, THREE.MathUtils.lerp(-0.36, 0.42, s), 0);
        f.lowerSpine.rotation.set(0.18, THREE.MathUtils.lerp(-0.36, 0.46, s), 0);
        f.upperSpine.rotation.set(0.16, THREE.MathUtils.lerp(-0.4, 0.52, s), 0);
        f.leftShoulder.rotation.set(THREE.MathUtils.lerp(-0.4, -1.46, s), THREE.MathUtils.lerp(0.32, -0.2, s), 0.16);
        f.leftElbow.rotation.x = THREE.MathUtils.lerp(-1.42, -0.1, s);
        f.rightShoulder.rotation.set(-0.78, -0.45, -0.42);
        f.rightElbow.rotation.x = -1.35;
        if (!this.attackStepHitFlags[0] && s >= 0.58) {
          this.attackStepHitFlags[0] = true;
          _tmpVec.set(this.position.x + fwdX * 2.9, this.position.y, this.position.z + fwdZ * 2.9);
          callbacks.onAttackingStrikeSound?.('combo');
          callbacks.onBossSlamVfx(_tmpVec, 3.2, 1.0, 0x38bdf8);
          callbacks.onCameraShake(0.28);
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(
              playerPos,
              distToPlayer,
              6.2,
              -0.15,
              this.getFoundingScaledDamage(22),
              'لكمة افتتاحية سريعة من العملاق المؤسس!',
              callbacks,
            );
          }
          hitShadowInRadius(_tmpVec, 4.4, 125, 'كومبو العملاق المؤسس');
        }
      } else if (p < 0.62) {
        // Beat 2: Right Cross + pivot load
        const s = this.smoothstep01((p - 0.32) / 0.3);
        this.position.x += fwdX * 8.8 * delta;
        this.position.z += fwdZ * 8.8 * delta;
        f.hips.rotation.set(0.08, THREE.MathUtils.lerp(0.42, -0.54, s), 0.08 * s);
        f.lowerSpine.rotation.set(0.2, THREE.MathUtils.lerp(0.46, -0.5, s), 0);
        f.upperSpine.rotation.set(0.18, THREE.MathUtils.lerp(0.52, -0.56, s), 0);
        f.leftShoulder.rotation.set(THREE.MathUtils.lerp(-1.46, -0.95, s), 0.25, 0.28);
        f.leftElbow.rotation.x = THREE.MathUtils.lerp(-0.1, -1.32, s);
        f.rightShoulder.rotation.set(THREE.MathUtils.lerp(-0.78, -1.48, s), THREE.MathUtils.lerp(-0.45, 0.35, s), -0.18);
        f.rightElbow.rotation.x = THREE.MathUtils.lerp(-1.35, -0.12, s);
        if (!this.attackStepHitFlags[1] && s >= 0.5) {
          this.attackStepHitFlags[1] = true;
          _tmpVec.set(this.position.x + fwdX * 3.0, this.position.y, this.position.z + fwdZ * 3.0);
          callbacks.onAttackingStrikeSound?.('combo');
          callbacks.onBossSlamVfx(_tmpVec, 3.8, 1.2, 0x7dd3fc);
          callbacks.onCameraShake(0.36);
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(
              playerPos,
              distToPlayer,
              6.5,
              -0.2,
              this.getFoundingScaledDamage(26),
              'لكمة متتابعة يمينية من العملاق المؤسس!',
              callbacks,
            );
          }
          hitShadowInRadius(_tmpVec, 4.7, 150, 'كومبو العملاق المؤسس');
        }
      } else if (p < 0.88) {
        // Beat 3: Explosive High Sweeping Left Kick Finisher
        const s = this.smoothstep01((p - 0.62) / 0.26);
        this.position.x += fwdX * 7.2 * delta;
        this.position.z += fwdZ * 7.2 * delta;
        f.hips.position.y = THREE.MathUtils.lerp(3.38, 3.48, s);
        f.hips.rotation.set(-0.14, THREE.MathUtils.lerp(-0.54, 0.68, s), -0.22);
        f.lowerSpine.rotation.set(-0.22, THREE.MathUtils.lerp(-0.5, -0.32, s), -0.18);
        f.upperSpine.rotation.set(-0.14, -0.36, -0.12);
        f.leftHip.rotation.set(THREE.MathUtils.lerp(-0.3, -1.35, s), THREE.MathUtils.lerp(0.2, -0.35, s), THREE.MathUtils.lerp(0.2, 0.66, s));
        f.leftKnee.rotation.x = s < 0.35 ? 1.45 : THREE.MathUtils.lerp(1.45, 0.08, (s - 0.35) / 0.65);
        f.rightHip.rotation.set(0.16, -0.18, -0.14);
        f.rightKnee.rotation.x = 0.24;
        f.leftShoulder.rotation.set(0.35, 0, 0.56);
        f.rightShoulder.rotation.set(-0.98, -0.24, -0.34);
        if (!this.attackStepHitFlags[2] && s >= 0.54) {
          this.attackStepHitFlags[2] = true;
          _tmpVec.set(this.position.x + fwdX * 3.4, this.position.y, this.position.z + fwdZ * 3.4);
          callbacks.onAttackingStrikeSound?.('heavy');
          callbacks.onSlamSound();
          callbacks.onBossSlamVfx(_tmpVec, 5.4, 1.65, 0x38bdf8);
          callbacks.onSteamVfx?.(_tmpVec, 3.2, 0xb8eeff, 16);
          callbacks.onCameraShake(0.56);
          if (!playerProtectedByRescue) {
            this.checkMeleeHitPlayer(
              playerPos,
              distToPlayer,
              7.0,
              -0.35,
              this.getFoundingScaledDamage(38),
              'ركلة ختامية ساحقة بعد سلسلة اللكمات!',
              callbacks,
            );
          }
          hitShadowInRadius(_tmpVec, 5.4, 210, 'خاتمة ركلة العملاق المؤسس');
        }
      } else {
        const r = this.smoothstep01((p - 0.88) / 0.12);
        f.hips.position.y = THREE.MathUtils.lerp(3.48, 3.55, r);
        f.hips.rotation.set(-0.14 * (1 - r), THREE.MathUtils.lerp(0.68, 0, r), -0.22 * (1 - r));
        f.lowerSpine.rotation.set(THREE.MathUtils.lerp(-0.22, 0.1, r), THREE.MathUtils.lerp(-0.32, 0, r), -0.18 * (1 - r));
        f.upperSpine.rotation.set(THREE.MathUtils.lerp(-0.14, 0.08, r), THREE.MathUtils.lerp(-0.36, 0, r), -0.12 * (1 - r));
        f.leftHip.rotation.set(THREE.MathUtils.lerp(-1.35, -0.06, r), 0, THREE.MathUtils.lerp(0.66, 0.09, r));
        f.leftKnee.rotation.x = THREE.MathUtils.lerp(0.08, 0.16, r);
      }
    } else if (kind === 'fnd-lightning-strike') {
      if (p < 0.46) {
        const w = p / 0.46;
        f.lowerSpine.rotation.set(-0.22 * w, 0, 0);
        f.upperSpine.rotation.set(-0.2 * w, 0, 0);
        f.rightShoulder.rotation.set(-2.35 * w, 0, -0.35 * w);
        f.leftShoulder.rotation.set(-0.9 * w, 0, 0.35 * w);
        f.jawPivot.rotation.x = 0.44 * w;
        f.coreMat.emissiveIntensity = 1.5 + w * 2.2;
        if (!this.attackStepHitFlags[1] && w >= 0.35) {
          this.attackStepHitFlags[1] = true;
          const strikeFocus =
            playerProtectedByRescue && sRankTarget ? sRankTarget.pos : playerPos;
          this.strikeTargetPos.copy(strikeFocus);
          this.strikeTargetPos.y = BOSS_SPAWN_POS.y;
          callbacks.onLightningTelegraph?.(this.strikeTargetPos, 5.4);
          callbacks.onAreaTelegraph?.(this.strikeTargetPos, 5.4, 0x38bdf8);
        }
      } else if (p < 0.72) {
        const s = (p - 0.46) / 0.26;
        f.lowerSpine.rotation.set(THREE.MathUtils.lerp(-0.22, 0.28, s), 0, 0);
        f.rightShoulder.rotation.set(THREE.MathUtils.lerp(-2.35, -0.8, s), 0, -0.2);
        if (!this.attackStepHitFlags[0] && s >= 0.35) {
          this.attackStepHitFlags[0] = true;
          callbacks.onFoundingLightningStrike?.(this.strikeTargetPos);
          callbacks.onFoundingAttackSound?.('lightning-strike');
          callbacks.onCameraShake(0.62);
          arena.triggerBluePulse(2.1);
          const dmgPlayer = this.getFoundingScaledDamage(38);
          const distStrike = Math.hypot(
            playerPos.x - this.strikeTargetPos.x,
            playerPos.z - this.strikeTargetPos.z,
          );
          if (!playerProtectedByRescue && distStrike <= 5.4) {
            const dxS = playerPos.x - this.strikeTargetPos.x;
            const dzS = playerPos.z - this.strikeTargetPos.z;
            const lenS = Math.hypot(dxS, dzS) || 1;
            _tmpDir.set(dxS / lenS, 0, dzS / lenS);
            callbacks.onPlayerHit(dmgPlayer, 'صاعقة العملاق المؤسس!', _tmpDir);
          }
          hitShadowInRadius(this.strikeTargetPos, 5.4, 210, 'صاعقة العملاق المؤسس');
        }
      } else {
        const r = (p - 0.72) / 0.28;
        f.lowerSpine.rotation.x = THREE.MathUtils.lerp(0.28, 0.08, r);
        f.upperSpine.rotation.x = THREE.MathUtils.lerp(-0.2, 0.08, r);
        f.rightShoulder.rotation.x = THREE.MathUtils.lerp(-0.8, -0.18, r);
        f.leftShoulder.rotation.x = THREE.MathUtils.lerp(-0.9, -0.18, r);
        f.jawPivot.rotation.x = 0.44 * (1 - r);
      }
    } else if (kind === 'fnd-ground-shockwave') {
      if (p < 0.48) {
        const w = p / 0.48;
        f.hips.position.y = THREE.MathUtils.lerp(3.55, 3.85, w);
        f.lowerSpine.rotation.x = -0.24 * w;
        f.upperSpine.rotation.x = -0.22 * w;
        f.ribCage.scale.setScalar(1 + 0.09 * w);
        f.leftShoulder.rotation.set(-2.15 * w, 0, 0.45 * w);
        f.rightShoulder.rotation.set(-2.15 * w, 0, -0.45 * w);
        f.jawPivot.rotation.x = 0.48 * w;
        if (!this.attackStepHitFlags[1] && w >= 0.42) {
          this.attackStepHitFlags[1] = true;
          callbacks.onAreaTelegraph?.(this.position, 9.2, 0xa3e8ff);
        }
      } else if (p < 0.68) {
        const s = (p - 0.48) / 0.2;
        f.hips.position.y = THREE.MathUtils.lerp(3.85, 2.85, s);
        f.lowerSpine.rotation.x = THREE.MathUtils.lerp(-0.24, 0.58, s);
        f.upperSpine.rotation.x = THREE.MathUtils.lerp(-0.22, 0.44, s);
        f.ribCage.scale.setScalar(1 + 0.09 * (1 - s));
        f.leftShoulder.rotation.set(THREE.MathUtils.lerp(-2.15, -0.35, s), 0, 0.22);
        f.rightShoulder.rotation.set(THREE.MathUtils.lerp(-2.15, -0.35, s), 0, -0.22);
        if (!this.attackStepHitFlags[0] && s >= 0.72) {
          this.attackStepHitFlags[0] = true;
          callbacks.onBossSlamVfx(this.position, 9.8, 1.9, 0xa3e8ff);
          callbacks.onSteamVfx?.(this.position, 4.4, 0xb8eeff, 20);
          callbacks.onFoundingAttackSound?.('ground-shockwave');
          callbacks.onCameraShake(0.65);
          arena.triggerBluePulse(2.0);
          if (!playerProtectedByRescue && distToPlayer <= 9.2) {
            callbacks.onPlayerHit(
              this.getFoundingScaledDamage(40),
              'موجة الصدمة الأرضية للعملاق المؤسس!',
              _tmpDir,
            );
          }
          hitShadowInRadius(this.position, 9.2, 235, 'موجة الصدمة للعملاق المؤسس');
        }
      } else {
        const r = (p - 0.68) / 0.32;
        f.hips.position.y = THREE.MathUtils.lerp(2.85, 3.55, r);
        f.lowerSpine.rotation.x = THREE.MathUtils.lerp(0.58, 0.08, r);
        f.upperSpine.rotation.x = THREE.MathUtils.lerp(0.44, 0.08, r);
        f.leftShoulder.rotation.x = THREE.MathUtils.lerp(-0.35, -0.18, r);
        f.rightShoulder.rotation.x = THREE.MathUtils.lerp(-0.35, -0.18, r);
        f.jawPivot.rotation.x = 0.48 * (1 - r);
      }
    } else if (kind === 'fnd-titan-rush') {
      if (p < 0.28) {
        const w = p / 0.28;
        f.hips.position.y = THREE.MathUtils.lerp(3.55, 3.05, w);
        f.lowerSpine.rotation.x = 0.35 * w;
        f.upperSpine.rotation.x = 0.22 * w;
        f.leftShoulder.rotation.set(0.45 * w, 0, 0.45);
        f.rightShoulder.rotation.set(0.45 * w, 0, -0.45);
        f.jawPivot.rotation.x = 0.48 * w;
      } else if (p < 0.84) {
        const rushSpeed = 16.4 * FOUNDING_SPEED_MULTIPLIER * atkSpeedMult;
        this.position.x += fwdX * rushSpeed * delta;
        this.position.z += fwdZ * rushSpeed * delta;
        this.walkCycle += delta * 12 * FOUNDING_SPEED_MULTIPLIER * atkSpeedMult;
        this.applyFoundingWalkPose(this.walkCycle, true, delta);
        f.lowerSpine.rotation.x = 0.42;
        if (!this.attackStepHitFlags[1]) {
          this.attackStepHitFlags[1] = true;
          callbacks.onFoundingAttackSound?.('titan-rush');
        }
        const shadowClose =
          sRankTarget &&
          Math.hypot(sRankTarget.pos.x - this.position.x, sRankTarget.pos.z - this.position.z) <=
            4.8 + sRankTarget.radius;
        if (!this.attackStepHitFlags[0] && (distToPlayer <= 4.7 || shadowClose)) {
          this.attackStepHitFlags[0] = true;
          callbacks.onCameraShake(0.54);
          callbacks.onSteamVfx?.(this.position, 3.2, 0xb8eeff, 16);
          if (!playerProtectedByRescue && distToPlayer <= 4.7) {
            callbacks.onPlayerHit(
              this.getFoundingScaledDamage(36),
              'اندفاع العملاق المؤسس!',
              _tmpDir,
            );
          }
          hitShadowInRadius(this.position, 4.9, 200, 'اندفاع العملاق المؤسس');
        }
      } else {
        const r = (p - 0.84) / 0.16;
        f.hips.position.y = THREE.MathUtils.lerp(3.2, 3.55, r);
        f.lowerSpine.rotation.x = THREE.MathUtils.lerp(0.42, 0.08, r);
        f.jawPivot.rotation.x = 0.12;
      }
    } else if (kind === 'fnd-electric-burst') {
      if (p < 0.48) {
        const w = p / 0.48;
        f.hips.position.y = THREE.MathUtils.lerp(3.55, 3.25, w);
        f.lowerSpine.rotation.x = -0.25 * w;
        f.ribCage.scale.setScalar(1 + 0.12 * w);
        f.leftShoulder.rotation.set(-0.7 * w, 0, 0.9 * w);
        f.rightShoulder.rotation.set(-0.7 * w, 0, -0.9 * w);
        f.jawPivot.rotation.x = 0.52 * w;
        f.coreMat.emissiveIntensity = 1.6 + w * 2.8;
        if (!this.attackStepHitFlags[1] && w >= 0.4) {
          this.attackStepHitFlags[1] = true;
          callbacks.onLightningTelegraph?.(this.position, 8.2);
          callbacks.onAreaTelegraph?.(this.position, 8.2, 0x7dd3fc);
        }
      } else if (p < 0.74) {
        const s = (p - 0.48) / 0.26;
        f.hips.position.y = THREE.MathUtils.lerp(3.25, 3.65, s);
        f.lowerSpine.rotation.x = THREE.MathUtils.lerp(-0.25, 0.34, s);
        f.ribCage.scale.setScalar(1 + 0.12 * (1 - s));
        f.leftShoulder.rotation.set(-0.2, 0, THREE.MathUtils.lerp(0.9, 1.35, s));
        f.rightShoulder.rotation.set(-0.2, 0, THREE.MathUtils.lerp(-0.9, -1.35, s));
        if (!this.attackStepHitFlags[0] && s >= 0.3) {
          this.attackStepHitFlags[0] = true;
          callbacks.onElectricBurstVfx?.(this.position, 8.4, 4);
          callbacks.onFoundingAttackSound?.('electric-burst');
          callbacks.onCameraShake(0.68);
          arena.triggerBluePulse(2.4);
          if (!playerProtectedByRescue && distToPlayer <= 8.2) {
            callbacks.onPlayerHit(
              this.getFoundingScaledDamage(42),
              'الانفجار الكهربائي للعملاق المؤسس!',
              _tmpDir,
            );
          }
          hitShadowInRadius(this.position, 8.2, 240, 'الانفجار الكهربائي للعملاق المؤسس');
        }
      } else {
        const r = (p - 0.74) / 0.26;
        f.ribCage.rotation.z = 0;
        f.hips.position.y = THREE.MathUtils.lerp(3.65, 3.55, r);
        f.lowerSpine.rotation.x = THREE.MathUtils.lerp(0.34, 0.08, r);
        f.leftShoulder.rotation.set(-0.18, 0, THREE.MathUtils.lerp(1.35, 0.18, r));
        f.rightShoulder.rotation.set(-0.18, 0, THREE.MathUtils.lerp(-1.35, -0.18, r));
        f.coreMat.emissiveIntensity = THREE.MathUtils.lerp(3.4, 1.0, r);
        f.jawPivot.rotation.x = 0.14;
      }
    } else if (kind === 'fnd-shadow-counter') {
      if (p < 0.44) {
        const w = p / 0.44;
        f.hips.position.y = THREE.MathUtils.lerp(3.55, 3.15, w);
        f.lowerSpine.rotation.set(-0.28 * w, 0, 0);
        f.leftShoulder.rotation.set(-2.2 * w, 0, 0.7 * w);
        f.rightShoulder.rotation.set(-2.2 * w, 0, -0.7 * w);
        f.jawPivot.rotation.x = 0.56 * w;
        f.coreMat.emissiveIntensity = 1.8 + w * 2.8;
        if (!this.attackStepHitFlags[1] && w >= 0.36) {
          this.attackStepHitFlags[1] = true;
          if (sRankTarget) {
            this.strikeTargetPos.copy(sRankTarget.pos);
            this.strikeTargetPos.y = BOSS_SPAWN_POS.y;
          }
          callbacks.onAreaTelegraph?.(this.strikeTargetPos, 6.2, 0xf43f5e);
          callbacks.onLightningTelegraph?.(this.strikeTargetPos, 6.0);
        }
      } else if (p < 0.72) {
        const s = (p - 0.44) / 0.28;
        f.hips.position.y = THREE.MathUtils.lerp(3.15, 3.55, s);
        f.lowerSpine.rotation.x = THREE.MathUtils.lerp(-0.28, 0.5, s);
        f.leftShoulder.rotation.set(THREE.MathUtils.lerp(-2.2, -0.3, s), 0, 0.22);
        f.rightShoulder.rotation.set(THREE.MathUtils.lerp(-2.2, -0.3, s), 0, -0.22);
        if (!this.attackStepHitFlags[0] && s >= 0.34) {
          this.attackStepHitFlags[0] = true;
          callbacks.onFoundingLightningStrike?.(this.strikeTargetPos);
          callbacks.onBossSlamVfx(this.strikeTargetPos, 6.4, 1.75, 0xf43f5e);
          callbacks.onFoundingAttackSound?.('shadow-counter');
          callbacks.onCameraShake(0.58);
          hitShadowInRadius(this.strikeTargetPos, 6.5, 285, 'ضربة مضادة قاصمة على فارس الظل');
          if (!playerProtectedByRescue && Math.hypot(playerPos.x - this.strikeTargetPos.x, playerPos.z - this.strikeTargetPos.z) <= 5.0) {
            callbacks.onPlayerHit(
              this.getFoundingScaledDamage(34),
              'ارتداد الصاعقة المضادة للعملاق المؤسس!',
              _tmpDir,
            );
          }
        }
      } else {
        const r = (p - 0.72) / 0.28;
        f.hips.position.y = THREE.MathUtils.lerp(3.55, 3.55, r);
        f.lowerSpine.rotation.x = THREE.MathUtils.lerp(0.5, 0.08, r);
        f.leftShoulder.rotation.x = THREE.MathUtils.lerp(-0.3, -0.18, r);
        f.rightShoulder.rotation.x = THREE.MathUtils.lerp(-0.3, -0.18, r);
        f.coreMat.emissiveIntensity = THREE.MathUtils.lerp(3.6, 1.0, r);
        f.jawPivot.rotation.x = 0.12;
      }
    }

    if (p >= 1) {
      this.position.y = BOSS_SPAWN_POS.y;
      this.currentAttack = null;
      this.warningAr = null;
      this.attackCooldown =
        this.phase === 1 ? 0.92 : this.isEnraged ? 0.36 : 0.48;
      if (this.phase === 2 && (kind === 'fnd-electric-burst' || kind === 'fnd-shadow-counter')) {
        this.recoveryTimer = this.isEnraged ? 0.22 : 0.3;
      }
      // Agile follow-up evade right after close melee combos if healthy dodge is off cooldown
      if (
        this.phase === 2 &&
        (kind === 'fnd-right-hook' || kind === 'fnd-hand-leg-combo' || kind === 'fnd-double-punch-combo') &&
        this.fndDodgeCooldown <= 0 &&
        Math.random() < 0.42
      ) {
        this.triggerFoundingDodge(playerPos, callbacks);
      }
    }
  }

  private checkMeleeHitPlayer(
    playerPos: THREE.Vector3,
    dist: number,
    reach: number,
    minDot: number,
    damage: number,
    reasonAr: string,
    callbacks: BossUpdateCallbacks,
  ): void {
    if (dist > reach) return;
    const dx = playerPos.x - this.position.x;
    const dz = playerPos.z - this.position.z;
    const inv = 1 / Math.max(0.01, dist);
    const dot = dx * inv * Math.sin(this.rotationY) + dz * inv * Math.cos(this.rotationY);
    if (dot >= minDot) {
      _tmpDir.set(dx * inv, 0, dz * inv);
      callbacks.onPlayerHit(damage, reasonAr, _tmpDir);
    }
  }

  private spawnSpineBarrage(fwdX: number, fwdZ: number): void {
    const parent = this.root.parent;
    if (!parent) return;

    const baseYaw = Math.atan2(fwdX, fwdZ);
    const spreadAngles = [-0.36, 0, 0.36];
    for (let i = 0; i < spreadAngles.length; i++) {
      const ang = baseYaw + spreadAngles[i];
      const dx = Math.sin(ang);
      const dz = Math.cos(ang);
      const mesh = new THREE.Mesh(this.projGeo, this.projMat);
      const startPos = new THREE.Vector3(
        this.position.x + dx * 2.6,
        this.position.y + 1.15,
        this.position.z + dz * 2.6,
      );
      mesh.position.copy(startPos);
      mesh.scale.set(1.1, 0.85, 1.75);
      mesh.rotation.y = ang;
      parent.add(mesh);

      this.projectiles.push({
        mesh,
        pos: startPos,
        vel: new THREE.Vector3(dx * 15.0 * FOUNDING_SPEED_MULTIPLIER, 0, dz * 15.0 * FOUNDING_SPEED_MULTIPLIER),
        life: 0,
        maxLife: 1.85,
        hitPlayer: false,
      });
    }
  }

  private updateProjectiles(
    delta: number,
    playerPos: THREE.Vector3,
    playerProtectedByRescue: boolean,
    callbacks: BossUpdateCallbacks,
  ): void {
    for (let i = this.projectiles.length - 1; i >= 0; i--) {
      const p = this.projectiles[i];
      p.life += delta;
      p.pos.x += p.vel.x * delta;
      p.pos.z += p.vel.z * delta;
      p.mesh.position.copy(p.pos);
      p.mesh.rotation.z += delta * 6.5;

      if (!p.hitPlayer && !playerProtectedByRescue && Math.abs(playerPos.y - (this.position.y + 0.1)) < 1.9) {
        const d = Math.hypot(playerPos.x - p.pos.x, playerPos.z - p.pos.z);
        if (d < 1.55) {
          p.hitPlayer = true;
          _tmpDir.copy(p.vel).normalize();
          callbacks.onPlayerHit(
            this.getFoundingScaledDamage(22),
            'شظية شوكية للعملاق المؤسس',
            _tmpDir,
          );
        }
      }

      const dCenter = Math.hypot(p.pos.x - ARENA_CENTER.x, p.pos.z - ARENA_CENTER.z);
      if (p.life >= p.maxLife || dCenter > ARENA_RADIUS) {
        p.mesh.parent?.remove(p.mesh);
        this.projectiles.splice(i, 1);
      }
    }
  }

  // -------------------------------------------------------------------------
  // POSE & ANIMATION IMPLEMENTATIONS
  // -------------------------------------------------------------------------
  private applyDormantPose(elapsed: number): void {
    const a = this.models.attacking;
    a.hips.position.y = 1.48;
    a.spine.rotation.set(0.35, 0, 0);
    a.head.rotation.set(0.55, 0, 0);
    a.jawPivot.rotation.x = 0.05;
    a.leftHip.rotation.set(-1.15, 0, 0);
    a.leftKnee.rotation.set(1.45, 0, 0);
    a.rightHip.rotation.set(0.45, 0, 0);
    a.rightKnee.rotation.set(1.15, 0, 0);
    a.leftShoulder.rotation.set(-0.4, 0, 0.28);
    a.leftElbow.rotation.set(-0.55, 0, 0);
    a.rightShoulder.rotation.set(-0.4, 0, -0.28);
    a.rightElbow.rotation.set(-0.55, 0, 0);
    a.eyeMat.emissiveIntensity = 0.4 + Math.sin(elapsed * 2.0) * 0.15;
    a.auraLight.intensity = 1.0;
  }

  private applyAttackingRoarPose(progress: number): void {
    const a = this.models.attacking;
    const curve = Math.sin(Math.min(1, progress) * Math.PI);
    a.hips.position.y = THREE.MathUtils.lerp(1.48, 2.15, Math.min(1, progress * 2.4));
    a.spine.rotation.set(-0.26 * curve, 0, 0);
    a.head.rotation.set(-0.38 * curve, 0, 0);
    a.jawPivot.rotation.x = 0.65 * curve;
    a.leftHip.rotation.set(0, 0, 0.08);
    a.leftKnee.rotation.set(0.12, 0, 0);
    a.rightHip.rotation.set(0, 0, -0.08);
    a.rightKnee.rotation.set(0.12, 0, 0);
    a.leftShoulder.rotation.set(0.35 * curve, 0, 0.72 * curve + 0.22);
    a.leftElbow.rotation.set(-0.75 * curve - 0.35, 0, 0);
    a.rightShoulder.rotation.set(0.35 * curve, 0, -0.72 * curve - 0.22);
    a.rightElbow.rotation.set(-0.75 * curve - 0.35, 0, 0);
    a.eyeMat.emissiveIntensity = 2.0 + curve * 2.5;
    a.auraLight.intensity = 2.2 + curve * 5.2;
  }

  private applyAttackingIdlePose(t: number): void {
    const a = this.models.attacking;
    const breathe = Math.sin(t * 2.4);
    a.hips.position.y = 2.15 + breathe * 0.035;
    a.spine.rotation.set(0.09 + breathe * 0.025, Math.sin(t * 1.1) * 0.04, 0);
    a.head.rotation.set(-0.04, 0, 0);
    a.jawPivot.rotation.x = 0.08 + Math.max(0, breathe) * 0.06;
    a.leftHip.rotation.set(-0.06, 0, 0.08);
    a.leftKnee.rotation.set(0.14, 0, 0);
    a.rightHip.rotation.set(-0.06, 0, -0.08);
    a.rightKnee.rotation.set(0.14, 0, 0);
    a.leftShoulder.rotation.set(-0.24, 0, 0.22);
    a.leftElbow.rotation.set(-0.62, 0, 0);
    a.rightShoulder.rotation.set(-0.24, 0, -0.22);
    a.rightElbow.rotation.set(-0.62, 0, 0);
    a.eyeMat.emissiveIntensity = 2.2;
    a.auraLight.intensity = 2.2;
  }

  private applyAttackingLocomotionPose(cycle: number, isRun: boolean): void {
    const a = this.models.attacking;
    const s = Math.sin(cycle);
    const amp = isRun ? 0.68 : 0.46;
    a.hips.position.y = (isRun ? 2.05 : 2.13) + Math.abs(s) * (isRun ? 0.1 : 0.06);
    a.spine.rotation.set(isRun ? 0.28 : 0.14, -s * (isRun ? 0.14 : 0.08), 0);
    a.head.rotation.set(isRun ? -0.18 : -0.05, 0, 0);
    a.jawPivot.rotation.x = isRun ? 0.24 : 0.08;
    a.leftHip.rotation.set(s * amp, 0, 0.06);
    a.leftKnee.rotation.set(Math.max(0.1, -s * amp * 0.95), 0, 0);
    a.rightHip.rotation.set(-s * amp, 0, -0.06);
    a.rightKnee.rotation.set(Math.max(0.1, s * amp * 0.95), 0, 0);
    a.leftShoulder.rotation.set(-0.28 - s * amp * 0.85, 0, 0.22);
    a.leftElbow.rotation.set(isRun ? -0.95 : -0.58, 0, 0);
    a.rightShoulder.rotation.set(-0.28 + s * amp * 0.85, 0, -0.22);
    a.rightElbow.rotation.set(isRun ? -0.95 : -0.58, 0, 0);
  }

  private applyAttackingStaggerPose(): void {
    const a = this.models.attacking;
    a.hips.position.y = 2.05;
    a.spine.rotation.set(-0.28, 0.18, 0);
    a.head.rotation.set(-0.24, 0, 0);
    a.jawPivot.rotation.x = 0.35;
    a.leftShoulder.rotation.set(0.28, 0, 0.48);
    a.rightShoulder.rotation.set(0.28, 0, -0.48);
  }

  private applyAttackingTransformPrepPose(p: number, elapsed: number): void {
    const a = this.models.attacking;
    const tremble = Math.sin(elapsed * 42) * 0.045 * (0.4 + p);
    a.hips.position.y = THREE.MathUtils.lerp(2.15, 1.48, p);
    a.spine.rotation.set(THREE.MathUtils.lerp(0.1, 0.55, p), tremble, tremble * 0.7);
    a.head.rotation.set(THREE.MathUtils.lerp(0, -0.35, p), 0, 0);
    a.jawPivot.rotation.x = 0.55 * p;
    a.leftHip.rotation.set(-1.05 * p, 0, 0.12);
    a.leftKnee.rotation.set(1.4 * p, 0, 0);
    a.rightHip.rotation.set(0.35 * p, 0, -0.12);
    a.rightKnee.rotation.set(1.1 * p, 0, 0);
    a.leftShoulder.rotation.set(-0.65 * p, 0, 0.55 * p + 0.2);
    a.rightShoulder.rotation.set(-0.65 * p, 0, -0.55 * p - 0.2);
    a.eyeMat.emissiveIntensity = 2.5 + p * 4.0;
    a.auraLight.color.setHex(0xffb347);
    a.auraLight.intensity = 3.5 + p * 9.5;
  }

  private applyFoundingTransformRevealPose(p: number, elapsed: number): void {
    const f = this.models.founding;
    const smooth = p * p * (3 - 2 * p);
    const roarBell = Math.sin(Math.min(1, p * 1.15) * Math.PI);

    f.hips.position.y = THREE.MathUtils.lerp(2.45, 3.55, smooth);
    f.lowerSpine.rotation.set(THREE.MathUtils.lerp(0.55, -0.22 * roarBell + 0.08, smooth), 0, 0);
    f.upperSpine.rotation.set(THREE.MathUtils.lerp(0.35, -0.18 * roarBell + 0.08, smooth), 0, 0);
    f.ribCage.scale.setScalar(THREE.MathUtils.lerp(0.82, 1.06, smooth));
    f.head.rotation.set(-0.4 * roarBell, 0, 0);
    f.jawPivot.rotation.x = 0.62 * roarBell;

    f.leftHip.rotation.set(THREE.MathUtils.lerp(-0.85, 0, smooth), 0, 0.08);
    f.leftKnee.rotation.set(THREE.MathUtils.lerp(1.25, 0.12, smooth), 0, 0);
    f.rightHip.rotation.set(THREE.MathUtils.lerp(-0.85, 0, smooth), 0, -0.08);
    f.rightKnee.rotation.set(THREE.MathUtils.lerp(1.25, 0.12, smooth), 0, 0);

    f.leftShoulder.rotation.set(-0.3 * roarBell, 0, 0.72 * roarBell + 0.22);
    f.leftElbow.rotation.set(-0.4 * (1 - smooth), 0, 0);
    f.rightShoulder.rotation.set(-0.3 * roarBell, 0, -0.72 * roarBell - 0.22);
    f.rightElbow.rotation.set(-0.4 * (1 - smooth), 0, 0);

    f.eyeMat.emissiveIntensity = 3.2 + Math.sin(elapsed * 8) * 0.4;
    f.coreMat.emissiveIntensity = 1.4 + roarBell * 1.6;
    f.auraLight.intensity = 4.2 + roarBell * 6.5;
  }

  private smoothstep01(t: number): number {
    const c = THREE.MathUtils.clamp(t, 0, 1);
    return c * c * (3 - 2 * c);
  }

  private dampRot(
    euler: THREE.Euler,
    tx: number,
    ty: number,
    tz: number,
    rate: number,
    dt: number,
  ): void {
    euler.x = THREE.MathUtils.damp(euler.x, tx, rate, dt);
    euler.y = THREE.MathUtils.damp(euler.y, ty, rate, dt);
    euler.z = THREE.MathUtils.damp(euler.z, tz, rate, dt);
  }

  private applyFoundingIdlePose(t: number, dt = 0.016): void {
    const f = this.models.founding;
    const heave = Math.sin(t * 2.4);
    const guardSway = Math.sin(t * 1.45);
    const rate = 13.5;

    f.hips.position.y = THREE.MathUtils.damp(f.hips.position.y, 3.48 + heave * 0.045, rate, dt);
    this.dampRot(f.hips.rotation, 0.04, guardSway * 0.06, 0, rate, dt);
    this.dampRot(f.lowerSpine.rotation, 0.1 + heave * 0.025, guardSway * 0.05, 0, rate, dt);
    this.dampRot(f.upperSpine.rotation, 0.09 + heave * 0.02, -guardSway * 0.04, 0, rate, dt);
    this.dampRot(f.ribCage.rotation, 0, 0, 0, rate, dt);
    f.ribCage.scale.setScalar(THREE.MathUtils.damp(f.ribCage.scale.x, 1 + heave * 0.022, rate, dt));
    this.dampRot(f.head.rotation, -0.1, -guardSway * 0.05, 0, rate, dt);
    f.jawPivot.rotation.x = THREE.MathUtils.damp(f.jawPivot.rotation.x, 0.14 + Math.max(0, heave) * 0.07, rate, dt);

    // Athletic fighter guard stance rather than stiff A-pose
    this.dampRot(f.leftHip.rotation, -0.14, 0.05, 0.09, rate, dt);
    this.dampRot(f.leftKnee.rotation, 0.28, 0, 0, rate, dt);
    this.dampRot(f.rightHip.rotation, 0.08, -0.05, -0.09, rate, dt);
    this.dampRot(f.rightKnee.rotation, 0.22, 0, 0, rate, dt);

    this.dampRot(f.leftShoulder.rotation, -0.62 + heave * 0.04, 0.16, 0.24, rate, dt);
    this.dampRot(f.leftElbow.rotation, -0.96, 0, 0, rate, dt);
    this.dampRot(f.rightShoulder.rotation, -0.68 - heave * 0.04, -0.16, -0.24, rate, dt);
    this.dampRot(f.rightElbow.rotation, -1.04, 0, 0, rate, dt);

    f.coreMat.emissiveIntensity = (this.isEnraged ? 1.85 : 0.9) + Math.sin(t * (this.isEnraged ? 6.5 : 3.2)) * 0.3;
    f.auraLight.intensity = this.isEnraged ? 6.5 : 3.2;
  }

  private applyFoundingWalkPose(cycle: number, isRun = false, dt = 0.016): void {
    const f = this.models.founding;
    const s = Math.sin(cycle);
    const c = Math.cos(cycle);
    const stride = isRun ? 0.64 : 0.44;
    const rate = 16;

    f.hips.position.y = THREE.MathUtils.damp(f.hips.position.y, (isRun ? 3.36 : 3.46) + Math.abs(c) * (isRun ? 0.16 : 0.1), rate, dt);
    this.dampRot(f.hips.rotation, isRun ? 0.08 : 0.04, s * (isRun ? 0.12 : 0.08), -s * 0.04, rate, dt);
    this.dampRot(f.lowerSpine.rotation, isRun ? 0.22 : 0.12, -s * (isRun ? 0.14 : 0.09), s * 0.03, rate, dt);
    this.dampRot(f.upperSpine.rotation, isRun ? 0.15 : 0.09, -s * (isRun ? 0.1 : 0.06), 0, rate, dt);
    this.dampRot(f.ribCage.rotation, 0, 0, 0, rate, dt);
    this.dampRot(f.head.rotation, isRun ? -0.18 : -0.11, 0, 0, rate, dt);
    f.jawPivot.rotation.x = THREE.MathUtils.damp(f.jawPivot.rotation.x, isRun ? 0.22 : 0.14, rate, dt);

    this.dampRot(f.leftHip.rotation, s * stride - 0.08, 0, 0.08, rate, dt);
    this.dampRot(f.leftKnee.rotation, Math.max(0.08, (isRun ? 0.24 : 0.12) - s * stride * 0.92), 0, 0, rate, dt);
    this.dampRot(f.rightHip.rotation, -s * stride - 0.08, 0, -0.08, rate, dt);
    this.dampRot(f.rightKnee.rotation, Math.max(0.08, (isRun ? 0.24 : 0.12) + s * stride * 0.92), 0, 0, rate, dt);

    this.dampRot(f.leftShoulder.rotation, -0.45 - s * stride * 0.85, 0.12, 0.22, rate, dt);
    this.dampRot(f.leftElbow.rotation, isRun ? -1.08 : -0.78, 0, 0, rate, dt);
    this.dampRot(f.rightShoulder.rotation, -0.45 + s * stride * 0.85, -0.12, -0.22, rate, dt);
    this.dampRot(f.rightElbow.rotation, isRun ? -1.08 : -0.78, 0, 0, rate, dt);
  }

  private applyFoundingDodgePose(progress: number, side: 1 | -1, dt: number): void {
    const f = this.models.founding;
    const bell = Math.sin(THREE.MathUtils.clamp(progress, 0, 1) * Math.PI);
    const rate = 22;

    f.hips.position.y = THREE.MathUtils.damp(f.hips.position.y, 3.48 - bell * 0.42, rate, dt);
    this.dampRot(f.hips.rotation, 0.12 * bell, -side * 0.34 * bell, side * 0.24 * bell, rate, dt);
    this.dampRot(f.lowerSpine.rotation, 0.18 * bell, side * 0.28 * bell, -side * 0.18 * bell, rate, dt);
    this.dampRot(f.upperSpine.rotation, 0.12 * bell, side * 0.22 * bell, 0, rate, dt);
    this.dampRot(f.head.rotation, -0.15, -side * 0.18 * bell, 0, rate, dt);

    this.dampRot(f.leftHip.rotation, -0.48 * bell, 0, 0.18, rate, dt);
    this.dampRot(f.leftKnee.rotation, 0.72 * bell, 0, 0, rate, dt);
    this.dampRot(f.rightHip.rotation, -0.44 * bell, 0, -0.18, rate, dt);
    this.dampRot(f.rightKnee.rotation, 0.68 * bell, 0, 0, rate, dt);

    this.dampRot(f.leftShoulder.rotation, -0.82, 0.25, 0.32, rate, dt);
    this.dampRot(f.leftElbow.rotation, -1.28, 0, 0, rate, dt);
    this.dampRot(f.rightShoulder.rotation, -0.82, -0.25, -0.32, rate, dt);
    this.dampRot(f.rightElbow.rotation, -1.28, 0, 0, rate, dt);
  }

  private applyFoundingStaggerPose(): void {
    const f = this.models.founding;
    f.hips.position.y = 3.42;
    f.hips.rotation.set(0, 0, 0);
    f.lowerSpine.rotation.set(-0.24, 0.15, 0);
    f.upperSpine.rotation.set(-0.18, 0, 0);
    f.head.rotation.set(-0.2, 0, 0);
    f.jawPivot.rotation.x = 0.35;
    f.leftShoulder.rotation.set(0.22, 0, 0.42);
    f.rightShoulder.rotation.set(0.22, 0, -0.42);
  }

  private applyDefeatPose(p: number): void {
    const smooth = p * p * (3 - 2 * p);
    if (this.models.attacking.root.visible) {
      const a = this.models.attacking;
      a.hips.position.y = THREE.MathUtils.lerp(2.15, 0.9, smooth);
      a.spine.rotation.set(THREE.MathUtils.lerp(0.1, 0.78, smooth), 0, 0);
      a.head.rotation.set(THREE.MathUtils.lerp(0, 0.52, smooth), 0, 0);
      a.leftHip.rotation.set(THREE.MathUtils.lerp(0, -1.25, smooth), 0, 0.12);
      a.leftKnee.rotation.set(THREE.MathUtils.lerp(0.14, 1.6, smooth), 0, 0);
      a.rightHip.rotation.set(THREE.MathUtils.lerp(0, -1.1, smooth), 0, -0.12);
      a.rightKnee.rotation.set(THREE.MathUtils.lerp(0.14, 1.5, smooth), 0, 0);
      a.eyeMat.emissiveIntensity = THREE.MathUtils.lerp(2.2, 0.08, smooth);
      return;
    }

    const f = this.models.founding;
    f.hips.position.y = THREE.MathUtils.lerp(3.55, 1.35, smooth);
    f.lowerSpine.rotation.set(THREE.MathUtils.lerp(0.08, 0.72, smooth), 0, 0);
    f.upperSpine.rotation.set(THREE.MathUtils.lerp(0.08, 0.45, smooth), 0, 0);
    f.head.rotation.set(THREE.MathUtils.lerp(0, 0.55, smooth), 0, 0);
    f.jawPivot.rotation.x = THREE.MathUtils.lerp(0.2, 0.02, smooth);
    f.leftHip.rotation.set(THREE.MathUtils.lerp(0, -1.25, smooth), 0, 0.14);
    f.leftKnee.rotation.set(THREE.MathUtils.lerp(0.1, 1.65, smooth), 0, 0);
    f.rightHip.rotation.set(THREE.MathUtils.lerp(0, -1.05, smooth), 0, -0.14);
    f.rightKnee.rotation.set(THREE.MathUtils.lerp(0.1, 1.5, smooth), 0, 0);
    f.leftShoulder.rotation.set(THREE.MathUtils.lerp(-0.2, 0.55, smooth), 0, 0.35);
    f.rightShoulder.rotation.set(THREE.MathUtils.lerp(-0.2, 0.55, smooth), 0, -0.35);
    f.eyeMat.emissiveIntensity = THREE.MathUtils.lerp(2.8, 0.08, smooth);
    f.coreMat.emissiveIntensity = THREE.MathUtils.lerp(0.85, 0.05, smooth);
    f.auraLight.intensity = THREE.MathUtils.lerp(3.0, 0.25, smooth);
  }

  public isDefeatCollapseComplete(): boolean {
    return this.status === 'defeated' && this.defeatTimer >= 2.05;
  }

  public getHudSnapshot(gateLocked = false): BossHudSnapshot {
    const isFounding = this.phase === 2;
    return {
      nameEn: isFounding ? 'THE FOUNDING TITAN' : 'THE ATTACKING TITAN',
      nameAr: isFounding ? 'العملاق المؤسس' : 'العملاق المهاجم',
      hp: Math.round(this.hp),
      maxHp: this.maxHp,
      phase: this.phase,
      status: this.status,
      warningAr: this.warningAr,
      phaseBannerAr: this.phaseBannerAr,
      entranceBannerActive: this.entranceBannerActive,
      isTransforming: this.status === 'transforming',
      transformRevealActive: this.transformRevealActive,
      isEnraged: this.phase === 2 && this.isEnraged,
      gateLocked,
      exitUnlocked: this.isDefeatCollapseComplete(),
    };
  }

  public dispose(): void {
    this.clearProjectiles();
    this.models.dispose();
    this.geometries.forEach((g) => g.dispose());
    this.materials.forEach((m) => m.dispose());
  }
}

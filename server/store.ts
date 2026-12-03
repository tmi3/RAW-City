import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AccessCodeRecord,
  AccountRole,
  ChangeProposal,
  ConflictItem,
  CustomMapData,
  DeveloperAccount,
  DeveloperInvite,
  DeveloperPermissions,
  GitHubSyncConfig,
  MapBackupVersion,
  MapDraftPatch,
} from '../src/types/collab.ts';

export interface StoredAccount extends DeveloperAccount {
  passwordHash: string;
  passwordSalt: string;
}

export interface AuditEntry {
  id: string;
  actorName: string;
  actorRole: AccountRole;
  actionAr: string;
  createdAt: number;
}

export interface CollabStoreState {
  projectSettings: {
    mapId: string;
    projectNameAr: string;
    descriptionAr: string;
    ownerName: string;
    privateMapEnabled: boolean;
  };
  accounts: StoredAccount[];
  invites: DeveloperInvite[];
  accessCodes: AccessCodeRecord[];
  publishedMap: CustomMapData;
  workingDraft: CustomMapData;
  proposals: ChangeProposal[];
  backups: MapBackupVersion[];
  github: GitHubSyncConfig;
  auditLog: AuditEntry[];
}

export interface PlayerProgressStore {
  [compoundKey: string]: unknown;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'collab-store.json');
const PLAYER_SAVES_PATH = path.join(DATA_DIR, 'player-saves.json');

export const DEFAULT_DEVELOPER_PERMISSIONS: DeveloperPermissions = {
  canEditCity: true,
  canEditBuildingsAndShops: true,
  canEditNpcsAndEnemies: true,
  canEditQuestsAndAssets: true,
  canTestPlay: true,
  canSubmitProposals: true,
  canSyncGithub: true,
};

export const OWNER_PERMISSIONS: DeveloperPermissions = {
  canEditCity: true,
  canEditBuildingsAndShops: true,
  canEditNpcsAndEnemies: true,
  canEditQuestsAndAssets: true,
  canTestPlay: true,
  canSubmitProposals: true,
  canSyncGithub: true,
};

function createInitialMapData(): CustomMapData {
  return {
    mapId: 'raw-city-main',
    projectNameAr: 'المدينة الخام — عالم المشروع المشترك',
    descriptionAr:
      'النسخة المنشورة من المدينة الخام مع التعديلات المعتمدة على الأحياء والمتاجر والشخصيات والمهام.',
    version: '1.0.0',
    revision: 1,
    publishedAt: Date.now(),
    publishedByName: 'النظام',
    environment: {
      timeOfDayOverride: null,
      welcomeBannerAr: 'مرحباً بك في الخريطة الخاصة المعتمدة من فريق التطوير',
      atmosphereAccentHex: '#d4a359',
      spawnPoint: null,
    },
    buildings: [],
    npcs: [],
    enemies: [],
    quests: [],
    assets: [],
  };
}

function createInitialStore(): CollabStoreState {
  const initialMap = createInitialMapData();
  return {
    projectSettings: {
      mapId: initialMap.mapId,
      projectNameAr: initialMap.projectNameAr,
      descriptionAr: initialMap.descriptionAr,
      ownerName: 'مالك المشروع',
      privateMapEnabled: true,
    },
    accounts: [],
    invites: [],
    accessCodes: [],
    publishedMap: initialMap,
    workingDraft: structuredClone(initialMap),
    proposals: [],
    backups: [
      {
        id: 'backup-init-v1',
        version: initialMap.version,
        revision: initialMap.revision,
        authorId: 'system',
        authorName: 'النظام',
        authorRole: 'OWNER',
        summary: 'النسخة الأساسية الافتتاحية للمدينة الخام',
        source: 'publish',
        createdAt: initialMap.publishedAt,
        snapshot: structuredClone(initialMap),
      },
    ],
    github: {
      repoOwner: '',
      repoName: '',
      branch: 'main',
      mapFilePath: 'raw-city-map.json',
      lastSyncedSha: null,
      lastSyncedAt: null,
      lastSyncedBy: null,
      lastCommitMessage: null,
    },
    auditLog: [],
  };
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function atomicWriteJson(filePath: string, data: unknown): void {
  ensureDataDir();
  const tmpPath = `${filePath}.${crypto.randomBytes(6).toString('hex')}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

let storeCache: CollabStoreState | null = null;
let savesCache: PlayerProgressStore | null = null;

export function getCollabStore(): CollabStoreState {
  if (storeCache) return storeCache;
  ensureDataDir();
  if (!fs.existsSync(STORE_PATH)) {
    storeCache = createInitialStore();
    atomicWriteJson(STORE_PATH, storeCache);
    return storeCache;
  }
  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CollabStoreState>;
    const fresh = createInitialStore();
    storeCache = {
      ...fresh,
      ...parsed,
      projectSettings: { ...fresh.projectSettings, ...parsed.projectSettings },
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      invites: Array.isArray(parsed.invites) ? parsed.invites : [],
      accessCodes: Array.isArray(parsed.accessCodes) ? parsed.accessCodes : [],
      publishedMap: parsed.publishedMap ?? fresh.publishedMap,
      workingDraft: parsed.workingDraft ?? fresh.workingDraft,
      proposals: Array.isArray(parsed.proposals) ? parsed.proposals : [],
      backups: Array.isArray(parsed.backups) ? parsed.backups : fresh.backups,
      github: { ...fresh.github, ...parsed.github },
      auditLog: Array.isArray(parsed.auditLog) ? parsed.auditLog : [],
    };
    return storeCache;
  } catch {
    storeCache = createInitialStore();
    atomicWriteJson(STORE_PATH, storeCache);
    return storeCache;
  }
}

export function saveCollabStore(store: CollabStoreState): void {
  storeCache = store;
  atomicWriteJson(STORE_PATH, store);
}

export function getPlayerSavesStore(): PlayerProgressStore {
  if (savesCache) return savesCache;
  ensureDataDir();
  if (!fs.existsSync(PLAYER_SAVES_PATH)) {
    savesCache = {};
    atomicWriteJson(PLAYER_SAVES_PATH, savesCache);
    return savesCache;
  }
  try {
    const raw = fs.readFileSync(PLAYER_SAVES_PATH, 'utf8');
    const parsed = JSON.parse(raw) as PlayerProgressStore;
    savesCache = parsed && typeof parsed === 'object' ? parsed : {};
    return savesCache;
  } catch {
    savesCache = {};
    return savesCache;
  }
}

export function savePlayerSavesStore(saves: PlayerProgressStore): void {
  savesCache = saves;
  atomicWriteJson(PLAYER_SAVES_PATH, saves);
}

export function appendAudit(
  store: CollabStoreState,
  actorName: string,
  actorRole: AccountRole,
  actionAr: string,
): void {
  store.auditLog.unshift({
    id: `aud_${crypto.randomBytes(6).toString('hex')}`,
    actorName,
    actorRole,
    actionAr,
    createdAt: Date.now(),
  });
  if (store.auditLog.length > 120) {
    store.auditLog = store.auditLog.slice(0, 120);
  }
}

export function stripSecretAccountFields(acc: StoredAccount): DeveloperAccount {
  return {
    id: acc.id,
    name: acc.name,
    email: acc.email,
    role: acc.role,
    permissions: acc.permissions,
    status: acc.status,
    createdAt: acc.createdAt,
    createdBy: acc.createdBy,
    lastActiveAt: acc.lastActiveAt,
    devCoinsClaimed: Boolean(acc.devCoinsClaimed),
  };
}

export function bumpSemverPatch(version: string): string {
  const parts = version.split('.').map((n) => Number.parseInt(n, 10));
  if (parts.length !== 3 || parts.some((n) => Number.isNaN(n) || n < 0)) {
    return '1.0.1';
  }
  return `${parts[0]}.${parts[1]}.${parts[2] + 1}`;
}

export function detectPatchConflicts(
  targetMap: CustomMapData,
  patch: MapDraftPatch,
  clientBaseRevision: number,
  actorName: string,
): ConflictItem[] {
  const conflicts: ConflictItem[] = [];
  if (clientBaseRevision >= targetMap.revision) {
    return conflicts;
  }

  const checkCollection = <
    T extends { id: string; updatedByName: string; updatedAt: number; baseRevision: number },
  >(
    entityType: ConflictItem['entityType'],
    currentList: T[],
    upserted: T[],
    removedIds: string[],
    getName: (item: T) => string,
  ) => {
    const currentById = new Map(currentList.map((item) => [item.id, item]));
    for (const incoming of upserted) {
      const existing = currentById.get(incoming.id);
      if (
        existing &&
        existing.baseRevision > clientBaseRevision &&
        existing.updatedByName !== actorName
      ) {
        conflicts.push({
          entityType,
          entityId: existing.id,
          entityName: getName(existing),
          fieldSummary: `تم تعديل "${getName(existing)}" مسبقاً بواسطة ${existing.updatedByName}`,
          yoursUpdatedAt: incoming.updatedAt || Date.now(),
          theirsUpdatedBy: existing.updatedByName,
          theirsUpdatedAt: existing.updatedAt,
        });
      }
    }
    for (const delId of removedIds) {
      const existing = currentById.get(delId);
      if (
        existing &&
        existing.baseRevision > clientBaseRevision &&
        existing.updatedByName !== actorName
      ) {
        conflicts.push({
          entityType,
          entityId: existing.id,
          entityName: getName(existing),
          fieldSummary: `محاولة حذف "${getName(existing)}" الذي عدّله ${existing.updatedByName}`,
          yoursUpdatedAt: Date.now(),
          theirsUpdatedBy: existing.updatedByName,
          theirsUpdatedAt: existing.updatedAt,
        });
      }
    }
  };

  checkCollection(
    'building',
    targetMap.buildings,
    patch.buildingsUpserted,
    patch.buildingsRemovedIds,
    (b) => b.nameAr,
  );
  checkCollection(
    'npc',
    targetMap.npcs,
    patch.npcsUpserted,
    patch.npcsRemovedIds,
    (n) => n.nameAr,
  );
  checkCollection(
    'enemy',
    targetMap.enemies,
    patch.enemiesUpserted,
    patch.enemiesRemovedIds,
    (e) => e.nameAr,
  );
  checkCollection(
    'quest',
    targetMap.quests,
    patch.questsUpserted,
    patch.questsRemovedIds,
    (q) => q.titleAr,
  );
  checkCollection(
    'asset',
    targetMap.assets,
    patch.assetsUpserted,
    patch.assetsRemovedIds,
    (a) => a.nameAr,
  );

  return conflicts;
}

export function applyPatchToMap(
  base: CustomMapData,
  patch: MapDraftPatch,
  actorName: string,
  resolutions?: Record<string, 'keep_theirs' | 'keep_mine'>,
): CustomMapData {
  const nextRev = base.revision + 1;
  const now = Date.now();
  const next: CustomMapData = structuredClone(base);
  next.revision = nextRev;

  if (patch.environment) {
    next.environment = {
      ...next.environment,
      ...patch.environment,
    };
  }

  const mergeList = <
    T extends { id: string; updatedByName: string; updatedAt: number; baseRevision: number },
  >(
    current: T[],
    upserted: T[],
    removedIds: string[],
  ): T[] => {
    const map = new Map<string, T>(current.map((item) => [item.id, item]));
    for (const delId of removedIds) {
      if (resolutions?.[delId] === 'keep_theirs') continue;
      map.delete(delId);
    }
    for (const item of upserted) {
      if (resolutions?.[item.id] === 'keep_theirs') continue;
      map.set(item.id, {
        ...item,
        updatedByName: actorName,
        updatedAt: now,
        baseRevision: nextRev,
      });
    }
    return Array.from(map.values());
  };

  next.buildings = mergeList(
    next.buildings,
    patch.buildingsUpserted,
    patch.buildingsRemovedIds,
  );
  next.npcs = mergeList(next.npcs, patch.npcsUpserted, patch.npcsRemovedIds);
  next.enemies = mergeList(next.enemies, patch.enemiesUpserted, patch.enemiesRemovedIds);
  next.quests = mergeList(next.quests, patch.questsUpserted, patch.questsRemovedIds);
  next.assets = mergeList(next.assets, patch.assetsUpserted, patch.assetsRemovedIds);

  return next;
}

export function computeDiffSummary(prev: CustomMapData, next: CustomMapData): string {
  const parts: string[] = [];
  if (next.buildings.length !== prev.buildings.length) {
    parts.push(`مبانٍ/متاجر (${next.buildings.length})`);
  }
  if (next.npcs.length !== prev.npcs.length) {
    parts.push(`شخصيات NPC (${next.npcs.length})`);
  }
  if (next.enemies.length !== prev.enemies.length) {
    parts.push(`أعداء (${next.enemies.length})`);
  }
  if (next.quests.length !== prev.quests.length) {
    parts.push(`مهمات (${next.quests.length})`);
  }
  if (next.assets.length !== prev.assets.length) {
    parts.push(`عناصر بيئة (${next.assets.length})`);
  }
  if (
    JSON.stringify(prev.environment) !== JSON.stringify(next.environment)
  ) {
    parts.push('تعديل إعدادات البيئة والوقت');
  }
  return parts.length > 0 ? parts.join(' · ') : 'تحديث محتوى الخريطة';
}

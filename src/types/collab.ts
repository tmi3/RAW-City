import { ShopType, TimeOfDay, Vec3Tuple } from './game';

export type AccountRole = 'OWNER' | 'DEVELOPER';
export type SessionRole = AccountRole | 'VISITOR';

export interface DeveloperPermissions {
  canEditCity: boolean;
  canEditBuildingsAndShops: boolean;
  canEditNpcsAndEnemies: boolean;
  canEditQuestsAndAssets: boolean;
  canTestPlay: boolean;
  canSubmitProposals: boolean;
  canSyncGithub: boolean;
}

export interface DeveloperAccount {
  id: string;
  name: string;
  email: string;
  role: AccountRole;
  permissions: DeveloperPermissions;
  status: 'active' | 'disabled';
  createdAt: number;
  createdBy: string;
  lastActiveAt: number | null;
  devCoinsClaimed?: boolean;
}

export interface DeveloperInvite {
  id: string;
  email: string;
  name: string;
  inviteCode: string;
  permissions: DeveloperPermissions;
  createdAt: number;
  createdBy: string;
  expiresAt: number;
  used: boolean;
}

export interface AccessCodeRecord {
  id: string;
  code: string;
  label: string;
  enabled: boolean;
  revoked: boolean;
  expiresAt: number | null;
  maxUses: number | null;
  usedCount: number;
  createdAt: number;
  createdBy: string;
  lastUsedAt: number | null;
}

export interface CustomMapEnvironment {
  timeOfDayOverride: TimeOfDay | null;
  welcomeBannerAr: string;
  atmosphereAccentHex: string;
  spawnPoint: Vec3Tuple | null;
}

export type CustomBuildingStyle =
  | 'damascus_ablaq'
  | 'aleppo_stone'
  | 'modern_glass'
  | 'souq_stall';

export interface CustomBuildingSpec {
  id: string;
  nameAr: string;
  subtitleAr: string;
  kind: 'shop' | 'landmark' | 'house';
  shopType?: ShopType;
  style: CustomBuildingStyle;
  x: number;
  y: number;
  z: number;
  width: number;
  depth: number;
  height: number;
  facing: 'N' | 'S' | 'E' | 'W';
  colorHex: string;
  signTextAr: string;
  npcNameAr?: string;
  updatedByName: string;
  updatedAt: number;
  baseRevision: number;
}

export interface CustomNpcSpec {
  id: string;
  nameAr: string;
  roleAr: string;
  districtAr: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
  shirtHex: string;
  pantsHex: string;
  headwear: 'hair' | 'keffiyeh' | 'hijab' | 'cap';
  greetingAr: string;
  linesAr: string[];
  isShopkeeper?: boolean;
  shopType?: ShopType;
  updatedByName: string;
  updatedAt: number;
  baseRevision: number;
}

export interface CustomEnemySpec {
  id: string;
  nameAr: string;
  roleAr: string;
  x: number;
  y: number;
  z: number;
  patrolRadius: number;
  maxHp: number;
  baseDamage: number;
  rewardCoins: number;
  armorHex: string;
  speed: number;
  updatedByName: string;
  updatedAt: number;
  baseRevision: number;
}

export type CustomQuestObjectiveType =
  | 'visit_coord'
  | 'defeat_enemies'
  | 'collect_coins'
  | 'reach_level';

export interface CustomQuestSpec {
  id: string;
  titleAr: string;
  descriptionAr: string;
  objectiveType: CustomQuestObjectiveType;
  targetValue: number;
  targetX?: number;
  targetZ?: number;
  rewardCoins: number;
  rewardXp: number;
  updatedByName: string;
  updatedAt: number;
  baseRevision: number;
}

export type CustomAssetKind =
  | 'olive_tree'
  | 'cypress_tree'
  | 'stone_arch'
  | 'lantern_post'
  | 'market_stall'
  | 'fountain_basin'
  | 'banner_pillar'
  | 'supply_crate';

export interface CustomAssetSpec {
  id: string;
  nameAr: string;
  assetKind: CustomAssetKind;
  x: number;
  y: number;
  z: number;
  rotY: number;
  scale: number;
  colorHex?: string;
  updatedByName: string;
  updatedAt: number;
  baseRevision: number;
}

export interface CustomMapData {
  mapId: string;
  projectNameAr: string;
  descriptionAr: string;
  version: string;
  revision: number;
  publishedAt: number;
  publishedByName: string;
  environment: CustomMapEnvironment;
  buildings: CustomBuildingSpec[];
  npcs: CustomNpcSpec[];
  enemies: CustomEnemySpec[];
  quests: CustomQuestSpec[];
  assets: CustomAssetSpec[];
}

export interface MapDraftPatch {
  environment?: Partial<CustomMapEnvironment>;
  buildingsUpserted: CustomBuildingSpec[];
  buildingsRemovedIds: string[];
  npcsUpserted: CustomNpcSpec[];
  npcsRemovedIds: string[];
  enemiesUpserted: CustomEnemySpec[];
  enemiesRemovedIds: string[];
  questsUpserted: CustomQuestSpec[];
  questsRemovedIds: string[];
  assetsUpserted: CustomAssetSpec[];
  assetsRemovedIds: string[];
}

export interface ConflictItem {
  entityType: 'environment' | 'building' | 'npc' | 'enemy' | 'quest' | 'asset';
  entityId: string;
  entityName: string;
  fieldSummary: string;
  yoursUpdatedAt: number;
  theirsUpdatedBy: string;
  theirsUpdatedAt: number;
  resolution?: 'keep_theirs' | 'keep_mine';
}

export interface ChangeProposal {
  id: string;
  title: string;
  summary: string;
  authorId: string;
  authorName: string;
  authorRole: AccountRole;
  baseRevision: number;
  status: 'pending' | 'approved' | 'rejected' | 'conflict';
  createdAt: number;
  reviewedAt: number | null;
  reviewedByName: string | null;
  reviewNote: string | null;
  changes: MapDraftPatch;
  conflicts: ConflictItem[];
}

export interface MapBackupVersion {
  id: string;
  version: string;
  revision: number;
  authorId: string;
  authorName: string;
  authorRole: AccountRole;
  summary: string;
  source: 'publish' | 'proposal_approved' | 'manual_backup' | 'github_pull' | 'rollback';
  createdAt: number;
  snapshot: CustomMapData;
}

export interface GitHubSyncConfig {
  repoOwner: string;
  repoName: string;
  branch: string;
  mapFilePath: string;
  lastSyncedSha: string | null;
  lastSyncedAt: number | null;
  lastSyncedBy: string | null;
  lastCommitMessage: string | null;
  hasServerTokenConfigured?: boolean;
}

export interface GitHubCommitSummary {
  sha: string;
  message: string;
  authorName: string;
  date: string;
  htmlUrl: string;
}

export interface PrivateMapPreview {
  mapId: string;
  projectNameAr: string;
  ownerName: string;
  publishedVersion: string;
  publishedRevision: number;
  publishedAt: number;
  descriptionAr: string;
  counts: {
    buildings: number;
    npcs: number;
    enemies: number;
    quests: number;
    assets: number;
  };
}

export interface PrivateMapEntrySession {
  visitorToken: string;
  playerKey: string;
  playerName: string;
  role: 'VISITOR';
  codeLabel: string;
  preview: PrivateMapPreview;
  mapData: CustomMapData;
}

export interface CollabSessionInfo {
  token: string;
  user: DeveloperAccount;
}

export interface ProjectOverviewResponse {
  hasOwner: boolean;
  envOwnerPasscodeConfigured: boolean;
  projectNameAr: string;
  descriptionAr: string;
  ownerName: string;
  publishedVersion: string;
  publishedRevision: number;
  publishedAt: number;
  privateMapEnabled: boolean;
  counts: {
    buildings: number;
    npcs: number;
    enemies: number;
    quests: number;
    assets: number;
  };
}

export interface CollabWorkspaceResponse {
  me: DeveloperAccount;
  projectSettings: {
    projectNameAr: string;
    descriptionAr: string;
    ownerName: string;
    privateMapEnabled: boolean;
  };
  publishedMap: CustomMapData;
  workingDraft: CustomMapData;
  developers: DeveloperAccount[];
  invites: DeveloperInvite[];
  accessCodes: AccessCodeRecord[];
  proposals: ChangeProposal[];
  backups: MapBackupVersion[];
  github: GitHubSyncConfig;
  auditLog: Array<{
    id: string;
    actorName: string;
    actorRole: AccountRole;
    actionAr: string;
    createdAt: number;
  }>;
}

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import type {
  AccessCodeRecord,
  ChangeProposal,
  CustomMapData,
  DeveloperPermissions,
  MapBackupVersion,
  MapDraftPatch,
  PrivateMapPreview,
} from './src/types/collab.ts';
import {
  type AuthenticatedRequest,
  generateSecureAccessCode,
  hashPassword,
  requireRole,
  requireSession,
  signSessionToken,
  verifyEnvOwnerPasscode,
  verifyPassword,
} from './server/auth.ts';
import {
  fetchGitHubFileAndCommits,
  pushMapToGitHub,
  validateGitHubTarget,
} from './server/github.ts';
import {
  appendAudit,
  applyPatchToMap,
  bumpSemverPatch,
  computeDiffSummary,
  DEFAULT_DEVELOPER_PERMISSIONS,
  detectPatchConflicts,
  getCollabStore,
  getPlayerSavesStore,
  OWNER_PERMISSIONS,
  saveCollabStore,
  savePlayerSavesStore,
  stripSecretAccountFields,
} from './server/store.ts';

dotenv.config();

const PORT = Number(process.env.PORT || 3000);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function sanitizePlayerKey(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 64);
  return cleaned || `guest_${crypto.randomBytes(4).toString('hex')}`;
}

function buildMapPreview(store: ReturnType<typeof getCollabStore>): PrivateMapPreview {
  const m = store.publishedMap;
  return {
    mapId: m.mapId,
    projectNameAr: store.projectSettings.projectNameAr,
    ownerName: store.projectSettings.ownerName,
    publishedVersion: m.version,
    publishedRevision: m.revision,
    publishedAt: m.publishedAt,
    descriptionAr: store.projectSettings.descriptionAr,
    counts: {
      buildings: m.buildings.length,
      npcs: m.npcs.length,
      enemies: m.enemies.length,
      quests: m.quests.length,
      assets: m.assets.length,
    },
  };
}

function normalizeCodeInput(raw: unknown): string {
  return typeof raw === 'string' ? raw.trim().toUpperCase() : '';
}

function validateAccessCodeRecord(
  store: ReturnType<typeof getCollabStore>,
  codeStr: string,
): { ok: true; record: AccessCodeRecord } | { ok: false; status: number; error: string } {
  if (!store.projectSettings.privateMapEnabled) {
    return {
      ok: false,
      status: 403,
      error: 'تم إيقاف الدخول إلى الخريطة الخاصة مؤقتاً من قِبل المالك',
    };
  }
  if (!codeStr || codeStr.length < 4 || codeStr.length > 48) {
    return { ok: false, status: 400, error: 'يرجى إدخال كود وصول صحيح' };
  }
  const found = store.accessCodes.find((c) => c.code.toUpperCase() === codeStr);
  if (!found) {
    return { ok: false, status: 404, error: 'كود الوصول غير صحيح أو غير موجود' };
  }
  if (found.revoked) {
    return { ok: false, status: 403, error: 'تم إلغاء هذا الكود نهائياً من قِبل المالك' };
  }
  if (!found.enabled) {
    return { ok: false, status: 403, error: 'هذا الكود معطّل حالياً من قِبل المالك' };
  }
  if (found.expiresAt !== null && Date.now() > found.expiresAt) {
    return { ok: false, status: 410, error: 'انتهت صلاحية كود الوصول هذا' };
  }
  if (found.maxUses !== null && found.usedCount >= found.maxUses) {
    return { ok: false, status: 403, error: 'وصل هذا الكود إلى الحد الأقصى لعدد مرات الاستخدام' };
  }
  return { ok: true, record: found };
}

function sanitizePatch(raw: unknown): MapDraftPatch {
  const p = (raw && typeof raw === 'object' ? raw : {}) as Partial<MapDraftPatch>;
  return {
    environment: p.environment,
    buildingsUpserted: Array.isArray(p.buildingsUpserted) ? p.buildingsUpserted.slice(0, 80) : [],
    buildingsRemovedIds: Array.isArray(p.buildingsRemovedIds) ? p.buildingsRemovedIds.slice(0, 80) : [],
    npcsUpserted: Array.isArray(p.npcsUpserted) ? p.npcsUpserted.slice(0, 80) : [],
    npcsRemovedIds: Array.isArray(p.npcsRemovedIds) ? p.npcsRemovedIds.slice(0, 80) : [],
    enemiesUpserted: Array.isArray(p.enemiesUpserted) ? p.enemiesUpserted.slice(0, 80) : [],
    enemiesRemovedIds: Array.isArray(p.enemiesRemovedIds) ? p.enemiesRemovedIds.slice(0, 80) : [],
    questsUpserted: Array.isArray(p.questsUpserted) ? p.questsUpserted.slice(0, 80) : [],
    questsRemovedIds: Array.isArray(p.questsRemovedIds) ? p.questsRemovedIds.slice(0, 80) : [],
    assetsUpserted: Array.isArray(p.assetsUpserted) ? p.assetsUpserted.slice(0, 150) : [],
    assetsRemovedIds: Array.isArray(p.assetsRemovedIds) ? p.assetsRemovedIds.slice(0, 150) : [],
  };
}

function normalizeImportedMap(incoming: CustomMapData, fallback: CustomMapData): CustomMapData {
  const env = incoming.environment && typeof incoming.environment === 'object' ? incoming.environment : fallback.environment;
  return {
    ...fallback,
    ...incoming,
    environment: {
      timeOfDayOverride: env.timeOfDayOverride ?? null,
      welcomeBannerAr: typeof env.welcomeBannerAr === 'string' ? env.welcomeBannerAr : fallback.environment.welcomeBannerAr,
      atmosphereAccentHex: typeof env.atmosphereAccentHex === 'string' ? env.atmosphereAccentHex : fallback.environment.atmosphereAccentHex,
      spawnPoint: env.spawnPoint ?? null,
    },
    buildings: Array.isArray(incoming.buildings) ? incoming.buildings : [],
    npcs: Array.isArray(incoming.npcs) ? incoming.npcs : [],
    enemies: Array.isArray(incoming.enemies) ? incoming.enemies : [],
    quests: Array.isArray(incoming.quests) ? incoming.quests : [],
    assets: Array.isArray(incoming.assets) ? incoming.assets : [],
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '2mb' }));

  // =========================================================================
  // PUBLIC OVERVIEW & PRIVATE MAP ACCESS CODE ENDPOINTS
  // =========================================================================

  app.get('/api/collab/overview', (_req, res) => {
    const store = getCollabStore();
    const hasOwner = store.accounts.some((a) => a.role === 'OWNER');
    res.json({
      hasOwner,
      envOwnerPasscodeConfigured: Boolean(process.env.OWNER_ACCESS_KEY?.trim()),
      projectNameAr: store.projectSettings.projectNameAr,
      descriptionAr: store.projectSettings.descriptionAr,
      ownerName: store.projectSettings.ownerName,
      publishedVersion: store.publishedMap.version,
      publishedRevision: store.publishedMap.revision,
      publishedAt: store.publishedMap.publishedAt,
      privateMapEnabled: store.projectSettings.privateMapEnabled,
      counts: buildMapPreview(store).counts,
    });
  });

  app.post('/api/private-map/validate', (req, res) => {
    const store = getCollabStore();
    const codeStr = normalizeCodeInput(req.body?.code);
    const check = validateAccessCodeRecord(store, codeStr);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }
    res.json({
      valid: true,
      codeLabel: check.record.label,
      preview: buildMapPreview(store),
    });
  });

  app.post('/api/private-map/enter', (req, res) => {
    const store = getCollabStore();
    const codeStr = normalizeCodeInput(req.body?.code);
    const check = validateAccessCodeRecord(store, codeStr);
    if (!check.ok) {
      res.status(check.status).json({ error: check.error });
      return;
    }

    const rawName = typeof req.body?.playerName === 'string' ? req.body.playerName.trim() : '';
    const playerName = rawName.slice(0, 40) || 'زائر المدينة';
    const rawKey = typeof req.body?.playerKey === 'string' ? req.body.playerKey : playerName;
    const playerKey = sanitizePlayerKey(rawKey);

    check.record.usedCount += 1;
    check.record.lastUsedAt = Date.now();
    saveCollabStore(store);

    // Strictly VISITOR role — visitors NEVER receive OWNER or DEVELOPER privileges
    const visitorToken = signSessionToken(
      {
        sub: `visitor:${playerKey}`,
        role: 'VISITOR',
        name: playerName,
        playerKey,
      },
      1000 * 60 * 60 * 12,
    );

    res.json({
      visitorToken,
      playerKey,
      playerName,
      role: 'VISITOR',
      codeLabel: check.record.label,
      preview: buildMapPreview(store),
      mapData: store.publishedMap,
    });
  });

  // Per-player isolated private map progress (kept separate from other players and offline saves)
  app.get(
    '/api/private-map/progress',
    requireSession(['VISITOR', 'DEVELOPER', 'OWNER']),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const saves = getPlayerSavesStore();
      const keySource =
        req.session?.playerKey || req.session?.sub || 'unknown';
      const compoundKey = `${store.publishedMap.mapId}::${sanitizePlayerKey(keySource)}`;
      res.json({
        playerKey: sanitizePlayerKey(keySource),
        save: saves[compoundKey] ?? null,
      });
    },
  );

  app.put(
    '/api/private-map/progress',
    requireSession(['VISITOR', 'DEVELOPER', 'OWNER']),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const saves = getPlayerSavesStore();
      const keySource =
        req.session?.playerKey || req.session?.sub || 'unknown';
      const compoundKey = `${store.publishedMap.mapId}::${sanitizePlayerKey(keySource)}`;
      const incomingSave = req.body?.save;
      if (!incomingSave || typeof incomingSave !== 'object' || Array.isArray(incomingSave)) {
        res.status(400).json({ error: 'بيانات حفظ اللاعب غير صالحة' });
        return;
      }
      saves[compoundKey] = {
        ...incomingSave,
        lastSavedAt: Date.now(),
      };
      savePlayerSavesStore(saves);
      res.json({ saved: true });
    },
  );

  // =========================================================================
  // AUTHENTICATION & ACCOUNT BOOTSTRAP / LOGIN / INVITE ACCEPTANCE
  // =========================================================================

  app.post('/api/collab/bootstrap-owner', (req, res) => {
    const store = getCollabStore();
    if (store.accounts.some((a) => a.role === 'OWNER')) {
      res.status(409).json({
        error: 'تم تأسيس حساب المالك مسبقاً. يرجى تسجيل الدخول بحساب المالك.',
      });
      return;
    }

    const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 60) : '';
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 100) : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const envPasscode = typeof req.body?.envPasscode === 'string' ? req.body.envPasscode : '';

    if (process.env.OWNER_ACCESS_KEY?.trim()) {
      if (!verifyEnvOwnerPasscode(envPasscode)) {
        res.status(403).json({ error: 'رمز المالك المعيّن في الخادم غير صحيح' });
        return;
      }
    }

    if (!name || name.length < 2) {
      res.status(400).json({ error: 'يرجى إدخال اسم المالك (حرفان على الأقل)' });
      return;
    }
    if (!EMAIL_RE.test(email)) {
      res.status(400).json({ error: 'يرجى إدخال بريد إلكتروني صحيح' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    const ownerAccount = {
      id: `owner_${crypto.randomBytes(6).toString('hex')}`,
      name,
      email,
      role: 'OWNER' as const,
      permissions: { ...OWNER_PERMISSIONS },
      status: 'active' as const,
      createdAt: Date.now(),
      createdBy: 'system',
      lastActiveAt: Date.now(),
      passwordHash: hash,
      passwordSalt: salt,
    };

    store.accounts.push(ownerAccount);
    store.projectSettings.ownerName = name;
    store.publishedMap.publishedByName = name;
    appendAudit(store, name, 'OWNER', `تأسيس حساب المالك الأول (${email})`);
    saveCollabStore(store);

    const token = signSessionToken({
      sub: ownerAccount.id,
      role: 'OWNER',
      name: ownerAccount.name,
    });

    res.status(201).json({
      token,
      user: stripSecretAccountFields(ownerAccount),
    });
  });

  app.post('/api/collab/login', (req, res) => {
    const store = getCollabStore();
    const email =
      typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const envPasscode = typeof req.body?.envPasscode === 'string' ? req.body.envPasscode : '';

    if (envPasscode && verifyEnvOwnerPasscode(envPasscode)) {
      const owner = store.accounts.find((a) => a.role === 'OWNER');
      if (!owner) {
        res.status(400).json({ error: 'يرجى إتمام تأسيس حساب المالك أولاً' });
        return;
      }
      owner.lastActiveAt = Date.now();
      saveCollabStore(store);
      const token = signSessionToken({
        sub: owner.id,
        role: 'OWNER',
        name: owner.name,
      });
      res.json({ token, user: stripSecretAccountFields(owner) });
      return;
    }

    const account = store.accounts.find((a) => a.email === email);
    if (!account || !verifyPassword(password, account.passwordHash, account.passwordSalt)) {
      res.status(401).json({ error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة' });
      return;
    }
    if (account.status !== 'active') {
      res.status(403).json({ error: 'تم تعطيل هذا الحساب من قِبل مالك المشروع' });
      return;
    }

    account.lastActiveAt = Date.now();
    saveCollabStore(store);

    const token = signSessionToken({
      sub: account.id,
      role: account.role,
      name: account.name,
    });

    res.json({
      token,
      user: stripSecretAccountFields(account),
    });
  });

  app.post('/api/collab/accept-invite', (req, res) => {
    const store = getCollabStore();
    const inviteCode = normalizeCodeInput(req.body?.inviteCode);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const customName =
      typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 60) : '';

    if (!inviteCode) {
      res.status(400).json({ error: 'يرجى إدخال كود دعوة المطور' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'كلمة المرور يجب أن تكون 6 أحرف على الأقل' });
      return;
    }

    const invite = store.invites.find((inv) => inv.inviteCode.toUpperCase() === inviteCode);
    if (!invite || invite.used) {
      res.status(404).json({ error: 'كود دعوة المطور غير صالح أو تم استخدامه مسبقاً' });
      return;
    }
    if (Date.now() > invite.expiresAt) {
      res.status(410).json({ error: 'انتهت صلاحية كود الدعوة' });
      return;
    }
    if (store.accounts.some((a) => a.email === invite.email)) {
      res.status(409).json({ error: 'يوجد حساب مسجل مسبقاً لهذا البريد الإلكتروني' });
      return;
    }

    const { hash, salt } = hashPassword(password);
    // Security invariant: Invite ALWAYS creates DEVELOPER role, never OWNER
    const devAccount = {
      id: `dev_${crypto.randomBytes(6).toString('hex')}`,
      name: customName || invite.name,
      email: invite.email,
      role: 'DEVELOPER' as const,
      permissions: { ...invite.permissions },
      status: 'active' as const,
      createdAt: Date.now(),
      createdBy: invite.createdBy,
      lastActiveAt: Date.now(),
      passwordHash: hash,
      passwordSalt: salt,
    };

    invite.used = true;
    store.accounts.push(devAccount);
    appendAudit(
      store,
      devAccount.name,
      'DEVELOPER',
      `انضمام المطور إلى المشروع المشترك (${devAccount.email})`,
    );
    saveCollabStore(store);

    const token = signSessionToken({
      sub: devAccount.id,
      role: 'DEVELOPER',
      name: devAccount.name,
    });

    res.status(201).json({
      token,
      user: stripSecretAccountFields(devAccount),
    });
  });

  // =========================================================================
  // COLLABORATION WORKSPACE (OWNER & DEVELOPER)
  // =========================================================================

  app.get(
    '/api/collab/workspace',
    requireSession(['OWNER', 'DEVELOPER']),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const me = req.account!;
      const isOwner = me.role === 'OWNER';

      res.json({
        me: stripSecretAccountFields(me),
        projectSettings: {
          projectNameAr: store.projectSettings.projectNameAr,
          descriptionAr: store.projectSettings.descriptionAr,
          ownerName: store.projectSettings.ownerName,
          privateMapEnabled: store.projectSettings.privateMapEnabled,
        },
        publishedMap: store.publishedMap,
        workingDraft: store.workingDraft,
        developers: store.accounts.map(stripSecretAccountFields),
        invites: isOwner ? store.invites : [],
        accessCodes: isOwner ? store.accessCodes : [],
        proposals: store.proposals,
        backups: store.backups,
        github: {
          ...store.github,
          hasServerTokenConfigured: Boolean(process.env.GITHUB_TOKEN?.trim()),
        },
        auditLog: store.auditLog,
      });
    },
  );

  // =========================================================================
  // DEVELOPER-ONLY 20,000 COINS GRANT (STRICTLY OWNER OR DEVELOPER)
  // =========================================================================

  app.post(
    '/api/collab/developer-coins',
    requireSession(['OWNER', 'DEVELOPER']),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const actor = req.account!;
      const DEVELOPER_COINS_GRANT = 20000;

      if (actor.devCoinsClaimed) {
        res.status(409).json({
          error: 'تم استلام منحة المطور الحصرية (20,000 عملة) مسبقاً لهذا الحساب',
        });
        return;
      }

      actor.devCoinsClaimed = true;
      appendAudit(
        store,
        actor.name,
        actor.role,
        `استلام منحة المطور الحصرية (+${DEVELOPER_COINS_GRANT.toLocaleString('en-US')} عملة)`,
      );
      saveCollabStore(store);

      res.json({
        grantedCoins: DEVELOPER_COINS_GRANT,
        user: stripSecretAccountFields(actor),
      });
    },
  );

  // =========================================================================
  // DEVELOPER ACCOUNT MANAGEMENT (STRICTLY OWNER-ONLY)
  // =========================================================================

  app.post(
    '/api/collab/developers/invite',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      const name = typeof req.body?.name === 'string' ? req.body.name.trim().slice(0, 60) : '';
      const email =
        typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase().slice(0, 100) : '';
      const rawPerms = (req.body?.permissions ?? {}) as Partial<DeveloperPermissions>;

      if (!name || !EMAIL_RE.test(email)) {
        res.status(400).json({ error: 'يرجى إدخال اسم وبريد إلكتروني صحيح للمطور' });
        return;
      }
      if (store.accounts.some((a) => a.email === email)) {
        res.status(409).json({ error: 'هذا البريد الإلكتروني مسجل بالفعل في الفريق' });
        return;
      }

      const permissions: DeveloperPermissions = {
        canEditCity: rawPerms.canEditCity ?? DEFAULT_DEVELOPER_PERMISSIONS.canEditCity,
        canEditBuildingsAndShops:
          rawPerms.canEditBuildingsAndShops ??
          DEFAULT_DEVELOPER_PERMISSIONS.canEditBuildingsAndShops,
        canEditNpcsAndEnemies:
          rawPerms.canEditNpcsAndEnemies ?? DEFAULT_DEVELOPER_PERMISSIONS.canEditNpcsAndEnemies,
        canEditQuestsAndAssets:
          rawPerms.canEditQuestsAndAssets ?? DEFAULT_DEVELOPER_PERMISSIONS.canEditQuestsAndAssets,
        canTestPlay: rawPerms.canTestPlay ?? DEFAULT_DEVELOPER_PERMISSIONS.canTestPlay,
        canSubmitProposals:
          rawPerms.canSubmitProposals ?? DEFAULT_DEVELOPER_PERMISSIONS.canSubmitProposals,
        canSyncGithub: rawPerms.canSyncGithub ?? DEFAULT_DEVELOPER_PERMISSIONS.canSyncGithub,
      };

      const invite = {
        id: `inv_${crypto.randomBytes(6).toString('hex')}`,
        email,
        name,
        inviteCode: `DEV-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
        permissions,
        createdAt: Date.now(),
        createdBy: owner.name,
        expiresAt: Date.now() + 1000 * 60 * 60 * 24 * 7,
        used: false,
      };

      store.invites.unshift(invite);
      appendAudit(store, owner.name, 'OWNER', `دعوة مطور جديد: ${name} (${email})`);
      saveCollabStore(store);

      res.status(201).json({ invite });
    },
  );

  app.patch(
    '/api/collab/developers/:id/permissions',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      const target = store.accounts.find((a) => a.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'حساب المطور غير موجود' });
        return;
      }
      if (target.role === 'OWNER') {
        res.status(400).json({ error: 'لا يمكن خفض أو تعديل دور المالك الأساسي' });
        return;
      }

      const rawPerms = (req.body?.permissions ?? {}) as Partial<DeveloperPermissions>;
      target.permissions = {
        canEditCity: Boolean(rawPerms.canEditCity ?? target.permissions.canEditCity),
        canEditBuildingsAndShops: Boolean(
          rawPerms.canEditBuildingsAndShops ?? target.permissions.canEditBuildingsAndShops,
        ),
        canEditNpcsAndEnemies: Boolean(
          rawPerms.canEditNpcsAndEnemies ?? target.permissions.canEditNpcsAndEnemies,
        ),
        canEditQuestsAndAssets: Boolean(
          rawPerms.canEditQuestsAndAssets ?? target.permissions.canEditQuestsAndAssets,
        ),
        canTestPlay: Boolean(rawPerms.canTestPlay ?? target.permissions.canTestPlay),
        canSubmitProposals: Boolean(
          rawPerms.canSubmitProposals ?? target.permissions.canSubmitProposals,
        ),
        canSyncGithub: Boolean(rawPerms.canSyncGithub ?? target.permissions.canSyncGithub),
      };

      if (req.body?.status === 'active' || req.body?.status === 'disabled') {
        target.status = req.body.status;
      }

      appendAudit(store, owner.name, 'OWNER', `تحديث صلاحيات المطور ${target.name}`);
      saveCollabStore(store);
      res.json({ developer: stripSecretAccountFields(target) });
    },
  );

  app.delete(
    '/api/collab/developers/:id',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      const target = store.accounts.find((a) => a.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'حساب المطور غير موجود' });
        return;
      }
      if (target.role === 'OWNER') {
        res.status(403).json({ error: 'لا يمكن إزالة المالك من المشروع' });
        return;
      }

      store.accounts = store.accounts.filter((a) => a.id !== target.id);
      appendAudit(store, owner.name, 'OWNER', `إزالة المطور ${target.name} من المشروع`);
      saveCollabStore(store);
      res.json({ removed: true });
    },
  );

  // =========================================================================
  // PRIVATE MAP ACCESS CODE MANAGEMENT (STRICTLY OWNER-ONLY)
  // =========================================================================

  app.post(
    '/api/collab/access-codes',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      const label =
        typeof req.body?.label === 'string' && req.body.label.trim()
          ? req.body.label.trim().slice(0, 60)
          : `كود دخول #${store.accessCodes.length + 1}`;
      const expiresInHours =
        typeof req.body?.expiresInHours === 'number' && req.body.expiresInHours > 0
          ? req.body.expiresInHours
          : null;
      const maxUses =
        typeof req.body?.maxUses === 'number' && req.body.maxUses > 0
          ? Math.floor(req.body.maxUses)
          : null;

      const record: AccessCodeRecord = {
        id: `code_${crypto.randomBytes(6).toString('hex')}`,
        code: generateSecureAccessCode(),
        label,
        enabled: true,
        revoked: false,
        expiresAt: expiresInHours ? Date.now() + expiresInHours * 3600 * 1000 : null,
        maxUses,
        usedCount: 0,
        createdAt: Date.now(),
        createdBy: owner.name,
        lastUsedAt: null,
      };

      store.accessCodes.unshift(record);
      appendAudit(store, owner.name, 'OWNER', `إنشاء كود خريطة خاصة جديد (${record.label})`);
      saveCollabStore(store);
      res.status(201).json({ accessCode: record });
    },
  );

  app.patch(
    '/api/collab/access-codes/:id',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      const codeRec = store.accessCodes.find((c) => c.id === req.params.id);
      if (!codeRec) {
        res.status(404).json({ error: 'كود الوصول غير موجود' });
        return;
      }

      if (req.body?.regenerate === true) {
        codeRec.code = generateSecureAccessCode();
        codeRec.revoked = false;
        codeRec.enabled = true;
        codeRec.usedCount = 0;
        appendAudit(store, owner.name, 'OWNER', `إعادة توليد كود الخريطة (${codeRec.label})`);
      }
      if (typeof req.body?.enabled === 'boolean') {
        codeRec.enabled = req.body.enabled;
        appendAudit(
          store,
          owner.name,
          'OWNER',
          `${req.body.enabled ? 'تفعيل' : 'تعطيل'} كود الخريطة (${codeRec.label})`,
        );
      }
      if (req.body?.revoke === true) {
        codeRec.revoked = true;
        codeRec.enabled = false;
        appendAudit(store, owner.name, 'OWNER', `إلغاء كود الخريطة نهائياً (${codeRec.label})`);
      }

      saveCollabStore(store);
      res.json({ accessCode: codeRec });
    },
  );

  app.delete(
    '/api/collab/access-codes/:id',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      const existing = store.accessCodes.find((c) => c.id === req.params.id);
      if (!existing) {
        res.status(404).json({ error: 'الكود غير موجود' });
        return;
      }
      store.accessCodes = store.accessCodes.filter((c) => c.id !== req.params.id);
      appendAudit(store, owner.name, 'OWNER', `حذف سجل كود الخريطة (${existing.label})`);
      saveCollabStore(store);
      res.json({ deleted: true });
    },
  );

  // =========================================================================
  // PROJECT SETTINGS (OWNER-ONLY)
  // =========================================================================

  app.patch(
    '/api/collab/project',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      if (typeof req.body?.projectNameAr === 'string' && req.body.projectNameAr.trim()) {
        const nextName = req.body.projectNameAr.trim().slice(0, 80);
        store.projectSettings.projectNameAr = nextName;
        store.workingDraft.projectNameAr = nextName;
        store.publishedMap.projectNameAr = nextName;
      }
      if (typeof req.body?.descriptionAr === 'string') {
        const nextDesc = req.body.descriptionAr.trim().slice(0, 400);
        store.projectSettings.descriptionAr = nextDesc;
        store.workingDraft.descriptionAr = nextDesc;
        store.publishedMap.descriptionAr = nextDesc;
      }
      if (typeof req.body?.privateMapEnabled === 'boolean') {
        store.projectSettings.privateMapEnabled = req.body.privateMapEnabled;
      }

      appendAudit(store, owner.name, 'OWNER', 'تحديث إعدادات المشروع والخريطة الخاصة');
      saveCollabStore(store);
      res.json({ projectSettings: store.projectSettings });
    },
  );

  // =========================================================================
  // SHARED WORKING DRAFT EDITS WITH CONFLICT DETECTION (OWNER & PERMITTED DEVS)
  // =========================================================================

  app.put(
    '/api/collab/draft',
    requireSession(['OWNER', 'DEVELOPER']),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const actor = req.account!;

      if (actor.role === 'DEVELOPER' && !actor.permissions.canEditCity) {
        res.status(403).json({ error: 'لا تملك صلاحية تعديل المدينة حالياً' });
        return;
      }

      const patch = sanitizePatch(req.body?.patch);
      if (actor.role === 'DEVELOPER') {
        if (
          !actor.permissions.canEditBuildingsAndShops &&
          (patch.buildingsUpserted.length > 0 || patch.buildingsRemovedIds.length > 0)
        ) {
          res.status(403).json({ error: 'لا تملك صلاحية تعديل المباني والمتاجر' });
          return;
        }
        if (
          !actor.permissions.canEditNpcsAndEnemies &&
          (patch.npcsUpserted.length > 0 ||
            patch.npcsRemovedIds.length > 0 ||
            patch.enemiesUpserted.length > 0 ||
            patch.enemiesRemovedIds.length > 0)
        ) {
          res.status(403).json({ error: 'لا تملك صلاحية تعديل الشخصيات والأعداء' });
          return;
        }
        if (
          !actor.permissions.canEditQuestsAndAssets &&
          (patch.questsUpserted.length > 0 ||
            patch.questsRemovedIds.length > 0 ||
            patch.assetsUpserted.length > 0 ||
            patch.assetsRemovedIds.length > 0)
        ) {
          res.status(403).json({ error: 'لا تملك صلاحية تعديل المهمات وعناصر البيئة' });
          return;
        }
      }

      const baseRevision =
        typeof req.body?.baseRevision === 'number'
          ? req.body.baseRevision
          : store.workingDraft.revision;
      const resolutions =
        req.body?.resolutions && typeof req.body.resolutions === 'object'
          ? (req.body.resolutions as Record<string, 'keep_theirs' | 'keep_mine'>)
          : undefined;

      const conflicts = detectPatchConflicts(
        store.workingDraft,
        patch,
        baseRevision,
        actor.name,
      );

      if (conflicts.length > 0 && !resolutions) {
        res.status(409).json({
          error:
            'تم رصد تعارض مع تعديلات مطور آخر على نفس العناصر. يرجى اختيار حل التعارض قبل الحفظ.',
          conflicts,
          currentRevision: store.workingDraft.revision,
        });
        return;
      }

      const prevDraft = store.workingDraft;
      const nextDraft = applyPatchToMap(prevDraft, patch, actor.name, resolutions);
      store.workingDraft = nextDraft;

      const summary = computeDiffSummary(prevDraft, nextDraft);
      appendAudit(store, actor.name, actor.role, `حفظ مسودة التعديلات (${summary})`);
      saveCollabStore(store);

      res.json({
        workingDraft: store.workingDraft,
        summary,
      });
    },
  );

  // =========================================================================
  // CHANGE PROPOSALS FOR OWNER APPROVAL
  // =========================================================================

  app.post(
    '/api/collab/proposals',
    requireSession(['OWNER', 'DEVELOPER']),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const actor = req.account!;

      if (actor.role === 'DEVELOPER' && !actor.permissions.canSubmitProposals) {
        res.status(403).json({ error: 'لا تملك صلاحية إرسال مقترحات للموافقة' });
        return;
      }

      const title =
        typeof req.body?.title === 'string' && req.body.title.trim()
          ? req.body.title.trim().slice(0, 90)
          : `تحديث مقترح بواسطة ${actor.name}`;
      const summary =
        typeof req.body?.summary === 'string' ? req.body.summary.trim().slice(0, 350) : '';
      const patch = sanitizePatch(req.body?.patch);
      const baseRevision =
        typeof req.body?.baseRevision === 'number'
          ? req.body.baseRevision
          : store.publishedMap.revision;

      const conflicts = detectPatchConflicts(
        store.publishedMap,
        patch,
        baseRevision,
        actor.name,
      );

      const proposal: ChangeProposal = {
        id: `prop_${crypto.randomBytes(6).toString('hex')}`,
        title,
        summary: summary || computeDiffSummary(store.publishedMap, applyPatchToMap(store.publishedMap, patch, actor.name)),
        authorId: actor.id,
        authorName: actor.name,
        authorRole: actor.role,
        baseRevision,
        status: conflicts.length > 0 ? 'conflict' : 'pending',
        createdAt: Date.now(),
        reviewedAt: null,
        reviewedByName: null,
        reviewNote: null,
        changes: patch,
        conflicts,
      };

      store.proposals.unshift(proposal);
      appendAudit(
        store,
        actor.name,
        actor.role,
        `إرسال مقترح تغيير للمراجعة: ${proposal.title}`,
      );
      saveCollabStore(store);
      res.status(201).json({ proposal });
    },
  );

  app.post(
    '/api/collab/proposals/:id/review',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      const proposal = store.proposals.find((p) => p.id === req.params.id);
      if (!proposal) {
        res.status(404).json({ error: 'المقترح غير موجود' });
        return;
      }
      if (proposal.status === 'approved' || proposal.status === 'rejected') {
        res.status(400).json({ error: 'تم البتّ في هذا المقترح مسبقاً' });
        return;
      }

      const decision = req.body?.decision === 'approve' ? 'approve' : 'reject';
      const reviewNote =
        typeof req.body?.reviewNote === 'string' ? req.body.reviewNote.trim().slice(0, 240) : '';
      const resolutions =
        req.body?.resolutions && typeof req.body.resolutions === 'object'
          ? (req.body.resolutions as Record<string, 'keep_theirs' | 'keep_mine'>)
          : undefined;

      if (decision === 'reject') {
        proposal.status = 'rejected';
        proposal.reviewedAt = Date.now();
        proposal.reviewedByName = owner.name;
        proposal.reviewNote = reviewNote || 'تم رفض المقترح من قِبل المالك';
        appendAudit(store, owner.name, 'OWNER', `رفض مقترح: ${proposal.title}`);
        saveCollabStore(store);
        res.json({ proposal, publishedMap: store.publishedMap });
        return;
      }

      const conflicts = detectPatchConflicts(
        store.publishedMap,
        proposal.changes,
        proposal.baseRevision,
        proposal.authorName,
      );
      if (conflicts.length > 0 && !resolutions) {
        proposal.status = 'conflict';
        proposal.conflicts = conflicts;
        saveCollabStore(store);
        res.status(409).json({
          error: 'يوجد تعارض مع النسخة المنشورة الحالية. يرجى تحديد كيفية حل التعارضات قبل الاعتماد.',
          conflicts,
          proposal,
        });
        return;
      }

      // Safety backup before applying & publishing approved proposal
      const safetyBackup: MapBackupVersion = {
        id: `bkp_${crypto.randomBytes(6).toString('hex')}`,
        version: store.publishedMap.version,
        revision: store.publishedMap.revision,
        authorId: owner.id,
        authorName: owner.name,
        authorRole: 'OWNER',
        summary: `نسخة تلقائية قبل اعتماد مقترح: ${proposal.title}`,
        source: 'proposal_approved',
        createdAt: Date.now(),
        snapshot: structuredClone(store.publishedMap),
      };
      store.backups.unshift(safetyBackup);
      if (store.backups.length > 40) store.backups = store.backups.slice(0, 40);

      const merged = applyPatchToMap(
        store.publishedMap,
        proposal.changes,
        proposal.authorName,
        resolutions,
      );
      merged.version = bumpSemverPatch(store.publishedMap.version);
      merged.publishedAt = Date.now();
      merged.publishedByName = `${owner.name} (اعتماد عمل ${proposal.authorName})`;

      store.publishedMap = merged;
      store.workingDraft = structuredClone(merged);

      proposal.status = 'approved';
      proposal.reviewedAt = Date.now();
      proposal.reviewedByName = owner.name;
      proposal.reviewNote = reviewNote || 'تمت الموافقة والنشر في الخريطة الخاصة';
      proposal.conflicts = [];

      appendAudit(
        store,
        owner.name,
        'OWNER',
        `اعتماد ونشر مقترح ${proposal.authorName}: ${proposal.title} (${merged.version})`,
      );
      saveCollabStore(store);

      res.json({
        proposal,
        publishedMap: store.publishedMap,
        workingDraft: store.workingDraft,
      });
    },
  );

  // =========================================================================
  // DIRECT PUBLISH, VERSION HISTORY & BACKUP RESTORE (OWNER-ONLY)
  // =========================================================================

  app.post(
    '/api/collab/publish',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      const versionLabel =
        typeof req.body?.version === 'string' && /^\d+\.\d+\.\d+$/.test(req.body.version.trim())
          ? req.body.version.trim()
          : bumpSemverPatch(store.publishedMap.version);
      const summary =
        typeof req.body?.summary === 'string' && req.body.summary.trim()
          ? req.body.summary.trim().slice(0, 200)
          : `نشر الإصدار ${versionLabel}`;

      const prevBackup: MapBackupVersion = {
        id: `bkp_${crypto.randomBytes(6).toString('hex')}`,
        version: store.publishedMap.version,
        revision: store.publishedMap.revision,
        authorId: owner.id,
        authorName: owner.name,
        authorRole: 'OWNER',
        summary: `نسخة محفوظة قبل نشر ${versionLabel}`,
        source: 'publish',
        createdAt: Date.now(),
        snapshot: structuredClone(store.publishedMap),
      };
      store.backups.unshift(prevBackup);
      if (store.backups.length > 40) store.backups = store.backups.slice(0, 40);

      const nextPublished: CustomMapData = {
        ...structuredClone(store.workingDraft),
        version: versionLabel,
        revision: Math.max(store.publishedMap.revision, store.workingDraft.revision) + 1,
        publishedAt: Date.now(),
        publishedByName: owner.name,
      };
      store.publishedMap = nextPublished;
      store.workingDraft = structuredClone(nextPublished);

      const postBackup: MapBackupVersion = {
        id: `bkp_${crypto.randomBytes(6).toString('hex')}`,
        version: nextPublished.version,
        revision: nextPublished.revision,
        authorId: owner.id,
        authorName: owner.name,
        authorRole: 'OWNER',
        summary,
        source: 'publish',
        createdAt: Date.now(),
        snapshot: structuredClone(nextPublished),
      };
      store.backups.unshift(postBackup);
      if (store.backups.length > 40) store.backups = store.backups.slice(0, 40);

      appendAudit(store, owner.name, 'OWNER', `نشر النسخة ${versionLabel} للخريطة الخاصة`);
      saveCollabStore(store);

      res.json({
        publishedMap: store.publishedMap,
        workingDraft: store.workingDraft,
        backups: store.backups,
      });
    },
  );

  app.post(
    '/api/collab/backups',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      const summary =
        typeof req.body?.summary === 'string' && req.body.summary.trim()
          ? req.body.summary.trim().slice(0, 200)
          : `نسخة احتياطية يدوية (${new Date().toLocaleDateString('ar-SY')})`;

      const target =
        req.body?.target === 'draft' ? store.workingDraft : store.publishedMap;

      const backup: MapBackupVersion = {
        id: `bkp_${crypto.randomBytes(6).toString('hex')}`,
        version: target.version,
        revision: target.revision,
        authorId: owner.id,
        authorName: owner.name,
        authorRole: 'OWNER',
        summary,
        source: 'manual_backup',
        createdAt: Date.now(),
        snapshot: structuredClone(target),
      };

      store.backups.unshift(backup);
      if (store.backups.length > 40) store.backups = store.backups.slice(0, 40);
      appendAudit(store, owner.name, 'OWNER', `إنشاء نسخة احتياطية: ${summary}`);
      saveCollabStore(store);
      res.status(201).json({ backup, backups: store.backups });
    },
  );

  app.post(
    '/api/collab/backups/:id/restore',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      const backup = store.backups.find((b) => b.id === req.params.id);
      if (!backup) {
        res.status(404).json({ error: 'النسخة الاحتياطية غير موجودة' });
        return;
      }

      // Always keep a snapshot before restoring so rollback never loses work
      store.backups.unshift({
        id: `bkp_${crypto.randomBytes(6).toString('hex')}`,
        version: store.publishedMap.version,
        revision: store.publishedMap.revision,
        authorId: owner.id,
        authorName: owner.name,
        authorRole: 'OWNER',
        summary: `حفظ أمان قبل الاستعادة إلى ${backup.version}`,
        source: 'rollback',
        createdAt: Date.now(),
        snapshot: structuredClone(store.publishedMap),
      });
      if (store.backups.length > 40) store.backups = store.backups.slice(0, 40);

      const restored: CustomMapData = {
        ...structuredClone(backup.snapshot),
        version: bumpSemverPatch(store.publishedMap.version),
        revision: store.publishedMap.revision + 1,
        publishedAt: Date.now(),
        publishedByName: `${owner.name} (استعادة من ${backup.version})`,
      };
      store.publishedMap = restored;
      store.workingDraft = structuredClone(restored);

      appendAudit(
        store,
        owner.name,
        'OWNER',
        `استعادة النسخة الاحتياطية ${backup.version} (rev ${backup.revision})`,
      );
      saveCollabStore(store);

      res.json({
        publishedMap: store.publishedMap,
        workingDraft: store.workingDraft,
        backups: store.backups,
      });
    },
  );

  // =========================================================================
  // SHARED GITHUB REPOSITORY & AI STUDIO SYNC ENDPOINTS
  // =========================================================================

  app.patch(
    '/api/collab/github/config',
    requireRole('OWNER'),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const owner = req.account!;
      const repoOwner = typeof req.body?.repoOwner === 'string' ? req.body.repoOwner.trim() : '';
      const repoName = typeof req.body?.repoName === 'string' ? req.body.repoName.trim() : '';
      const branch =
        typeof req.body?.branch === 'string' && req.body.branch.trim()
          ? req.body.branch.trim()
          : 'main';
      const mapFilePath =
        typeof req.body?.mapFilePath === 'string' && req.body.mapFilePath.trim()
          ? req.body.mapFilePath.trim()
          : 'raw-city-map.json';

      const err = validateGitHubTarget({ repoOwner, repoName, branch, mapFilePath });
      if (err) {
        res.status(400).json({ error: err });
        return;
      }

      store.github.repoOwner = repoOwner;
      store.github.repoName = repoName;
      store.github.branch = branch;
      store.github.mapFilePath = mapFilePath;
      appendAudit(
        store,
        owner.name,
        'OWNER',
        `ربط مستودع GitHub المشترك: ${repoOwner}/${repoName} (${branch})`,
      );
      saveCollabStore(store);
      res.json({ github: store.github });
    },
  );

  app.post(
    '/api/collab/github/pull',
    requireSession(['OWNER', 'DEVELOPER']),
    async (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const actor = req.account!;
      if (actor.role === 'DEVELOPER' && !actor.permissions.canSyncGithub) {
        res.status(403).json({ error: 'لا تملك صلاحية المزامنة مع GitHub' });
        return;
      }

      const repoOwner = (
        typeof req.body?.repoOwner === 'string' ? req.body.repoOwner : store.github.repoOwner
      ).trim();
      const repoName = (
        typeof req.body?.repoName === 'string' ? req.body.repoName : store.github.repoName
      ).trim();
      const branch = (
        typeof req.body?.branch === 'string' ? req.body.branch : store.github.branch || 'main'
      ).trim();
      const mapFilePath = (
        typeof req.body?.mapFilePath === 'string'
          ? req.body.mapFilePath
          : store.github.mapFilePath || 'raw-city-map.json'
      ).trim();

      const err = validateGitHubTarget({ repoOwner, repoName, branch, mapFilePath });
      if (err) {
        res.status(400).json({ error: err });
        return;
      }

      const tokenHeader =
        typeof req.headers['x-github-token'] === 'string' ? req.headers['x-github-token'] : null;

      try {
        const remote = await fetchGitHubFileAndCommits({
          repoOwner,
          repoName,
          branch,
          mapFilePath,
          token: tokenHeader,
        });

        const applyMode = req.body?.applyMode as 'inspect' | 'overwrite_draft' | 'keep_local' | undefined;
        const localHasUnpushedChanges =
          store.workingDraft.revision > store.publishedMap.revision ||
          (store.github.lastSyncedSha !== null &&
            remote.sha !== null &&
            remote.sha !== store.github.lastSyncedSha);

        if (
          applyMode === 'overwrite_draft' &&
          remote.remoteMap &&
          localHasUnpushedChanges &&
          req.body?.confirmOverwrite !== true
        ) {
          res.status(409).json({
            error:
              'يوجد اختلاف بين مسودتك المحلية ونسخة GitHub البعيدة. تأكد من حل التعارض قبل الاستبدال.',
            remoteMap: remote.remoteMap,
            remoteSha: remote.sha,
            commits: remote.commits,
          });
          return;
        }

        if (applyMode === 'overwrite_draft' && remote.remoteMap) {
          store.backups.unshift({
            id: `bkp_${crypto.randomBytes(6).toString('hex')}`,
            version: store.workingDraft.version,
            revision: store.workingDraft.revision,
            authorId: actor.id,
            authorName: actor.name,
            authorRole: actor.role,
            summary: `نسخة أمان قبل السحب من GitHub (${repoOwner}/${repoName})`,
            source: 'github_pull',
            createdAt: Date.now(),
            snapshot: structuredClone(store.workingDraft),
          });
          if (store.backups.length > 40) store.backups = store.backups.slice(0, 40);
          store.workingDraft = {
            ...normalizeImportedMap(remote.remoteMap, store.workingDraft),
            revision: Math.max(store.workingDraft.revision + 1, remote.remoteMap.revision),
          };
          store.github.lastSyncedSha = remote.sha;
          store.github.lastSyncedAt = Date.now();
          store.github.lastSyncedBy = actor.name;
          store.github.lastCommitMessage = remote.commits[0]?.message ?? null;
          appendAudit(
            store,
            actor.name,
            actor.role,
            `سحب تحديثات الخريطة من GitHub (${repoOwner}/${repoName})`,
          );
          saveCollabStore(store);
        }

        res.json({
          exists: remote.exists,
          remoteSha: remote.sha,
          remoteMap: remote.remoteMap,
          commits: remote.commits,
          workingDraft: store.workingDraft,
          github: store.github,
        });
      } catch (e) {
        res.status(502).json({
          error: e instanceof Error ? e.message : 'تعذر الاتصال بـ GitHub',
        });
      }
    },
  );

  app.post(
    '/api/collab/github/push',
    requireSession(['OWNER', 'DEVELOPER']),
    async (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const actor = req.account!;
      if (actor.role === 'DEVELOPER' && !actor.permissions.canSyncGithub) {
        res.status(403).json({ error: 'لا تملك صلاحية الرفع إلى GitHub' });
        return;
      }

      const repoOwner = store.github.repoOwner;
      const repoName = store.github.repoName;
      const branch = store.github.branch || 'main';
      const mapFilePath = store.github.mapFilePath || 'raw-city-map.json';

      const err = validateGitHubTarget({ repoOwner, repoName, branch, mapFilePath });
      if (err) {
        res.status(400).json({ error: `يرجى إعداد المستودع أولاً: ${err}` });
        return;
      }

      const targetMap = req.body?.target === 'published' && actor.role === 'OWNER'
        ? store.publishedMap
        : store.workingDraft;
      const summary =
        typeof req.body?.commitMessage === 'string' && req.body.commitMessage.trim()
          ? req.body.commitMessage.trim().slice(0, 140)
          : `تحديث خريطة المدينة الخام (${targetMap.version} rev ${targetMap.revision})`;
      const commitMessage = `[RAW CITY] ${actor.name} (${actor.role}): ${summary}`;
      const tokenHeader =
        typeof req.headers['x-github-token'] === 'string' ? req.headers['x-github-token'] : null;

      try {
        const result = await pushMapToGitHub({
          repoOwner,
          repoName,
          branch,
          mapFilePath,
          expectedSha: store.github.lastSyncedSha,
          mapData: targetMap,
          commitMessage,
          token: tokenHeader,
        });

        store.github.lastSyncedSha = result.newSha;
        store.github.lastSyncedAt = Date.now();
        store.github.lastSyncedBy = actor.name;
        store.github.lastCommitMessage = commitMessage;
        appendAudit(
          store,
          actor.name,
          actor.role,
          `رفع التعديلات إلى GitHub (${repoOwner}/${repoName}): ${summary}`,
        );
        saveCollabStore(store);

        res.json({
          pushed: true,
          newSha: result.newSha,
          commitUrl: result.commitUrl,
          github: store.github,
        });
      } catch (e) {
        const status =
          typeof (e as { statusCode?: number }).statusCode === 'number'
            ? (e as { statusCode: number }).statusCode
            : 502;
        res.status(status).json({
          error: e instanceof Error ? e.message : 'فشل الرفع إلى GitHub',
        });
      }
    },
  );

  // Unified Project Bundle Export / Import for AI Studio & GitHub Repository Sync
  app.get(
    '/api/collab/repo-bundle',
    requireSession(['OWNER', 'DEVELOPER']),
    (_req, res) => {
      const store = getCollabStore();
      res.json({
        format: 'raw-city-collab-bundle-v1',
        exportedAt: Date.now(),
        projectSettings: store.projectSettings,
        github: store.github,
        publishedMap: store.publishedMap,
        workingDraft: store.workingDraft,
      });
    },
  );

  app.post(
    '/api/collab/repo-bundle/import',
    requireSession(['OWNER', 'DEVELOPER']),
    (req: AuthenticatedRequest, res) => {
      const store = getCollabStore();
      const actor = req.account!;
      if (actor.role === 'DEVELOPER' && !actor.permissions.canEditCity) {
        res.status(403).json({ error: 'لا تملك صلاحية استيراد حزمة المشروع' });
        return;
      }
      const incoming = req.body?.workingDraft as CustomMapData | undefined;
      if (!incoming || typeof incoming.revision !== 'number' || !Array.isArray(incoming.buildings)) {
        res.status(400).json({ error: 'ملف حزمة المشروع غير صالح' });
        return;
      }

      if (
        incoming.revision < store.workingDraft.revision &&
        req.body?.confirmOverwrite !== true
      ) {
        res.status(409).json({
          error:
            'النسخة المستوردة أقدم من المسودة الحالية في المشروع. يرجى تأكيد الاستبدال أو مراجعة التعارض.',
        });
        return;
      }

      store.backups.unshift({
        id: `bkp_${crypto.randomBytes(6).toString('hex')}`,
        version: store.workingDraft.version,
        revision: store.workingDraft.revision,
        authorId: actor.id,
        authorName: actor.name,
        authorRole: actor.role,
        summary: 'نسخة أمان قبل استيراد حزمة AI Studio / GitHub',
        source: 'github_pull',
        createdAt: Date.now(),
        snapshot: structuredClone(store.workingDraft),
      });
      if (store.backups.length > 40) store.backups = store.backups.slice(0, 40);

      store.workingDraft = {
        ...normalizeImportedMap(incoming, store.workingDraft),
        revision: Math.max(store.workingDraft.revision + 1, incoming.revision),
      };
      appendAudit(
        store,
        actor.name,
        actor.role,
        `استيراد حزمة مشروع مشتركة (rev ${store.workingDraft.revision})`,
      );
      saveCollabStore(store);
      res.json({ workingDraft: store.workingDraft, backups: store.backups });
    },
  );

  // =========================================================================
  // DIRECT APK & SOURCE BACKUP DOWNLOAD ENDPOINTS
  // =========================================================================

  const downloadArtifacts: Record<string, { paths: string[]; mime: string; filename: string }> = {
    'RAW-CITY-debug.apk': {
      paths: [
        '/tmp/exports/RAW-CITY-debug.apk',
        path.resolve(process.cwd(), 'android/app/build/outputs/apk/debug/app-debug.apk'),
      ],
      mime: 'application/vnd.android.package-archive',
      filename: 'RAW-CITY-debug.apk',
    },
    'RAW-CITY-source.zip': {
      paths: ['/tmp/exports/RAW-CITY-source.zip'],
      mime: 'application/zip',
      filename: 'RAW-CITY-source.zip',
    },
  };

  app.get('/downloads/:artifact', (req, res) => {
    const key = req.params.artifact;
    const entry = Object.hasOwn(downloadArtifacts, key) ? downloadArtifacts[key] : undefined;
    if (!entry) {
      res.status(404).json({ error: 'Artifact not found' });
      return;
    }
    const existingPath = entry.paths.find((p) => fs.existsSync(p));
    if (!existingPath) {
      res.status(404).json({ error: 'Artifact file not yet generated' });
      return;
    }
    res.setHeader('Content-Type', entry.mime);
    res.setHeader('Content-Disposition', `attachment; filename="${entry.filename}"`);
    res.sendFile(existingPath);
  });

  // =========================================================================
  // VITE MIDDLEWARE (DEV) OR STATIC BUILD (PROD)
  // =========================================================================

  const isProd = process.env.NODE_ENV === 'production';
  if (!isProd) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`RAW CITY server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start RAW CITY server:', err);
  process.exit(1);
});

import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type DocumentData,
  type Unsubscribe,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../firebase';
import { ensureCompactDataUrl } from '../utils/storage';
import {
  CLAIM_STATUSES,
  type Brand,
  type Claim,
  type ClaimPhoto,
  type CreditUsage,
  type NfdFile,
  type TeamInfo,
  type TeamMember,
  type ThemeMode,
  type TimelineEntry,
  type UserProfileData,
  type WorkspaceTarget,
} from '../types/indemnity';

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

function clampStr(val: string | null | undefined, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function clampNonEmptyStr(
  val: string | null | undefined,
  maxLen: number,
  fallback: string
): string {
  const trimmed = clampStr(val, maxLen);
  return trimmed || fallback.slice(0, maxLen);
}

function clampStores(stores: string[]): string[] {
  const valid = stores
    .map((s) => clampStr(s, 80))
    .filter(Boolean)
    .slice(0, 30);
  return valid.length > 0 ? valid : ['Loja Principal'];
}

function clampTimeline(timeline: TimelineEntry[] | undefined): TimelineEntry[] {
  if (!Array.isArray(timeline)) return [];
  return timeline
    .filter((t) => t && typeof t.text === 'string')
    .slice(0, 30)
    .map((t) => ({
      at: clampNonEmptyStr(t.at, 40, new Date().toLocaleDateString('pt-BR')),
      text: clampNonEmptyStr(t.text, 240, 'Atualização registrada'),
    }));
}

function isTransientFirestoreError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return (
    msg.includes('unavailable') ||
    msg.includes('deadline-exceeded') ||
    msg.includes('aborted') ||
    msg.includes('resource-exhausted') ||
    msg.includes('network') ||
    msg.includes('offline')
  );
}

function isPermissionDeniedError(error: unknown): boolean {
  const msg = (error instanceof Error ? error.message : String(error)).toLowerCase();
  return msg.includes('permission-denied') || msg.includes('permission_denied') || msg.includes('missing or insufficient permissions');
}

async function withAuthTokenRefreshRetry<T>(fn: () => Promise<T>): Promise<T> {
  try {
    return await fn();
  } catch (error) {
    const currentUser = auth?.currentUser;
    if (isPermissionDeniedError(error) && currentUser && currentUser.emailVerified) {
      await currentUser.getIdToken(true).catch(() => undefined);
      return await fn();
    }
    throw error;
  }
}

async function withTransientRetry<T>(fn: () => Promise<T>, maxAttempts = 2): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      return await fn();
    } catch (error) {
      lastError = error;
      if (attempt < maxAttempts && isTransientFirestoreError(error)) {
        await new Promise((resolve) => setTimeout(resolve, 650 * attempt));
        continue;
      }
      throw error;
    }
  }
  throw lastError;
}

function generateInviteCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  for (let i = 0; i < 8; i++) {
    out += chars[Math.floor(Math.random() * chars.length)];
  }
  return out;
}

function workspaceRootSegments(target: WorkspaceTarget): ['users' | 'teams', string] {
  return target.kind === 'team' ? ['teams', sanitizeId(target.teamId, 'team')] : ['users', sanitizeId(target.uid, 'user')];
}

function workspacePathPrefix(target: WorkspaceTarget): string {
  const [rootCol, rootId] = workspaceRootSegments(target);
  return `${rootCol}/${rootId}`;
}

function workspaceFilterConstraint(target: WorkspaceTarget) {
  return target.kind === 'team'
    ? where('teamId', '==', sanitizeId(target.teamId, 'team'))
    : where('ownerId', '==', sanitizeId(target.uid, 'user'));
}

function toBrandPayload(target: WorkspaceTarget, brand: Brand, isCreate: boolean) {
  const safeId = sanitizeId(brand.id, 'brand');
  const sla = Math.min(365, Math.max(1, Math.round(Number(brand.slaDays) || 15)));
  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId: sanitizeId(target.uid, 'user'),
    name: clampNonEmptyStr(brand.name, 100, 'Fabricante'),
    setaCode: clampStr(brand.setaCode, 40),
    cnpj: clampStr(brand.cnpj, 32),
    segment: clampStr(brand.segment, 80),
    slaDays: sla,
    channelType: clampStr(brand.channelType, 60),
    whatsapp: clampStr(brand.whatsapp, 40),
    email: clampStr(brand.email, 160),
    website: clampStr(brand.website, 240),
    repName: clampStr(brand.repName, 100),
    repPhone: clampStr(brand.repPhone, 40),
    brandNotes: clampStr(brand.brandNotes, 600),
    updatedAt: serverTimestamp(),
  };
  if (target.kind === 'team') {
    payload.teamId = sanitizeId(target.teamId, 'team');
  }
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return { safeId, payload };
}

function toClaimPayload(
  target: WorkspaceTarget,
  claim: Claim,
  isCreate: boolean,
  updatedByName?: string
) {
  const safeId = sanitizeId(claim.id, 'claim');
  const safeBrandId = sanitizeId(claim.brandId, 'brand');
  const pairsCount = Math.min(10000, Math.max(1, Math.round(Number(claim.pairsCount) || 1)));
  const unitValue = Math.min(1000000, Math.max(0, Number(claim.unitValue) || 0));
  const value = Math.min(10000000, Math.max(0, Number(claim.value) || 0));

  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId: sanitizeId(target.uid, 'user'),
    protocol: clampNonEmptyStr(claim.protocol, 40, `IND-${Date.now()}`),
    originType:
      claim.originType === 'Cliente / Garantia' ? 'Cliente / Garantia' : 'Estoque / Loja',
    storeName: clampNonEmptyStr(claim.storeName, 80, 'Loja Principal'),
    requester: clampStr(claim.requester, 80),
    customerName: clampStr(claim.customerName, 100),
    customerPhone: clampStr(claim.customerPhone, 40),
    saleDate: clampStr(claim.saleDate, 20),
    brandId: safeBrandId,
    setaCode: clampStr(claim.setaCode, 40),
    product: clampNonEmptyStr(claim.product, 160, 'Calçado'),
    shoeSize: clampStr(claim.shoeSize, 40),
    pairsCount,
    unitValue,
    value,
    originNfe: clampStr(claim.originNfe, 60),
    date: clampNonEmptyStr(claim.date, 20, new Date().toISOString().slice(0, 10)),
    status: CLAIM_STATUSES.includes(claim.status) ? claim.status : 'Em Análise',
    physicalStatus: clampStr(claim.physicalStatus, 100),
    trackingCode: clampStr(claim.trackingCode, 80),
    reason: clampNonEmptyStr(claim.reason, 120, 'Defeito de fabricação'),
    paymentMethod: clampStr(claim.paymentMethod, 80),
    paymentRef: clampStr(claim.paymentRef, 120),
    nfdNumber: clampStr(claim.nfdNumber, 40),
    notes: clampStr(claim.notes, 2000),
    photoCount: Math.min(50, Math.max(0, Array.isArray(claim.photos) ? claim.photos.length : 0)),
    hasNfdFile: Boolean(claim.nfdFile),
    timeline: clampTimeline(claim.timeline),
    updatedAt: serverTimestamp(),
  };

  const actor = clampStr(updatedByName ?? claim.updatedByName, 80);
  if (actor) {
    payload.updatedByName = actor;
  }
  if (target.kind === 'team') {
    payload.teamId = sanitizeId(target.teamId, 'team');
  }
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return { safeId, payload };
}

function toCreditUsagePayload(target: WorkspaceTarget, usage: CreditUsage, isCreate: boolean) {
  const safeId = sanitizeId(usage.id, 'usage');
  const safeBrandId = sanitizeId(usage.brandId, 'brand');
  const amount = Math.min(10000000, Math.max(0.01, Number(usage.amount) || 0.01));
  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId: sanitizeId(target.uid, 'user'),
    brandId: safeBrandId,
    amount,
    date: clampNonEmptyStr(usage.date, 20, new Date().toISOString().slice(0, 10)),
    ref: clampNonEmptyStr(usage.ref, 120, 'Abatimento'),
    updatedAt: serverTimestamp(),
  };
  if (target.kind === 'team') {
    payload.teamId = sanitizeId(target.teamId, 'team');
  }
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return { safeId, payload };
}

function mapDocToBrand(id: string, raw: DocumentData): Brand {
  return {
    id: String(raw.id || id),
    name: String(raw.name || ''),
    setaCode: String(raw.setaCode || ''),
    cnpj: String(raw.cnpj || ''),
    segment: String(raw.segment || ''),
    slaDays: Number(raw.slaDays || 15),
    channelType: String(raw.channelType || ''),
    whatsapp: String(raw.whatsapp || ''),
    email: String(raw.email || ''),
    website: String(raw.website || ''),
    repName: String(raw.repName || ''),
    repPhone: String(raw.repPhone || ''),
    brandNotes: String(raw.brandNotes || ''),
  };
}

function mapDocToClaim(id: string, raw: DocumentData): Claim {
  const rawTimeline = Array.isArray(raw.timeline)
    ? raw.timeline
        .filter((item): item is { at?: unknown; text?: unknown } => Boolean(item && typeof item === 'object'))
        .map((item) => ({
          at: String(item.at || ''),
          text: String(item.text || ''),
        }))
        .filter((item) => item.text.length > 0)
    : [];

  return {
    id: String(raw.id || id),
    protocol: String(raw.protocol || ''),
    originType:
      raw.originType === 'Cliente / Garantia' ? 'Cliente / Garantia' : 'Estoque / Loja',
    storeName: String(raw.storeName || 'Loja Principal'),
    requester: String(raw.requester || ''),
    customerName: String(raw.customerName || ''),
    customerPhone: String(raw.customerPhone || ''),
    saleDate: String(raw.saleDate || ''),
    brandId: String(raw.brandId || ''),
    setaCode: String(raw.setaCode || ''),
    product: String(raw.product || ''),
    shoeSize: String(raw.shoeSize || ''),
    pairsCount: Number(raw.pairsCount || 1),
    unitValue: Number(raw.unitValue || 0),
    value: Number(raw.value || 0),
    originNfe: String(raw.originNfe || ''),
    date: String(raw.date || ''),
    status: (raw.status as Claim['status']) || 'Em Análise',
    physicalStatus: String(raw.physicalStatus || 'Aguardando coleta na loja'),
    trackingCode: String(raw.trackingCode || ''),
    reason: String(raw.reason || ''),
    paymentMethod: String(raw.paymentMethod || 'Aguardando definição'),
    paymentRef: String(raw.paymentRef || ''),
    nfdNumber: String(raw.nfdNumber || ''),
    nfdFile: null,
    paymentFile: null,
    notes: String(raw.notes || ''),
    photos: [],
    timeline:
      rawTimeline.length > 0
        ? rawTimeline
        : [
            {
              at: String(raw.date || new Date().toLocaleDateString('pt-BR')),
              text: 'Sincronizado na nuvem',
            },
          ],
    updatedByName: typeof raw.updatedByName === 'string' ? raw.updatedByName : undefined,
    deleteRequested: raw.deleteRequested === true,
    deleteRequestReason:
      typeof raw.deleteRequestReason === 'string' ? raw.deleteRequestReason : '',
    deleteRequestedByUid:
      typeof raw.deleteRequestedByUid === 'string' ? raw.deleteRequestedByUid : '',
    deleteRequestedByName:
      typeof raw.deleteRequestedByName === 'string' ? raw.deleteRequestedByName : '',
    deleteRequestedAt:
      typeof raw.deleteRequestedAt === 'string' ? raw.deleteRequestedAt : '',
  };
}

function mapDocToCreditUsage(id: string, raw: DocumentData): CreditUsage {
  return {
    id: String(raw.id || id),
    brandId: String(raw.brandId || ''),
    amount: Number(raw.amount || 0),
    date: String(raw.date || ''),
    ref: String(raw.ref || ''),
  };
}

export interface AttachmentSyncResult {
  syncedCount: number;
  skippedOversizedFiles: string[];
}

export type HydratedAttachmentsMap = Map<
  string,
  { photos: ClaimPhoto[]; nfdFile: NfdFile | null; paymentFile: NfdFile | null }
>;

export function buildAttachmentsMap(docs: Array<{ id: string; data: () => DocumentData }>): HydratedAttachmentsMap {
  const map: HydratedAttachmentsMap = new Map();
  for (const d of docs) {
    const raw = d.data();
    const claimId = String(raw.claimId || '');
    if (!claimId) continue;
    const entry = map.get(claimId) || { photos: [], nfdFile: null, paymentFile: null };
    if (raw.kind === 'photo') {
      const originalPhotoId = String(raw.id || d.id).replace(/^att_ph_/, '');
      entry.photos.push({
        id: originalPhotoId,
        name: String(raw.name || 'foto.jpg'),
        dataUrl: String(raw.dataUrl || ''),
      });
    } else if (raw.kind === 'nfd') {
      entry.nfdFile = {
        name: String(raw.name || 'NFD'),
        type: String(raw.mimeType || 'application/octet-stream'),
        dataUrl: String(raw.dataUrl || ''),
      };
    } else if (raw.kind === 'payment') {
      entry.paymentFile = {
        name: String(raw.name || 'Comprovante'),
        type: String(raw.mimeType || 'application/octet-stream'),
        dataUrl: String(raw.dataUrl || ''),
      };
    }
    map.set(claimId, entry);
  }
  return map;
}

export function hydrateClaimsWithAttachments(
  claims: Claim[],
  attachmentsMap: HydratedAttachmentsMap,
  localClaimsFallback?: Map<string, Claim>
): Claim[] {
  return claims.map((c) => {
    const cloudAtt = attachmentsMap.get(c.id);
    const localMatch = localClaimsFallback?.get(c.id);
    const photos =
      cloudAtt && cloudAtt.photos.length > 0
        ? cloudAtt.photos
        : localMatch && localMatch.photos.length > 0
        ? localMatch.photos
        : c.photos;
    const nfdFile = cloudAtt?.nfdFile || localMatch?.nfdFile || c.nfdFile;
    const paymentFile = cloudAtt?.paymentFile || localMatch?.paymentFile || c.paymentFile || null;
    return { ...c, photos, nfdFile, paymentFile };
  });
}

export async function loadOrCreateUserProfile(
  user: User,
  defaults?: { storeName?: string; roleTitle?: string; theme?: ThemeMode; stores?: string[] }
): Promise<UserProfileData> {
  const uid = sanitizeId(user.uid, 'user');
  const path = `users/${uid}`;
  const ref = doc(db, 'users', uid);

  let existingSnap;
  try {
    existingSnap = await getDoc(ref);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, path);
  }

  if (existingSnap.exists()) {
    const data = existingSnap.data() as Record<string, unknown>;
    return {
      uid,
      displayName: String(data.displayName || user.displayName || user.email || 'Usuário'),
      email: String(data.email || user.email || ''),
      photoUrl: typeof data.photoUrl === 'string' ? data.photoUrl : user.photoURL || '',
      storeName: String(data.storeName || 'Loja Principal'),
      roleTitle: String(data.roleTitle || 'Operador de Indenizações'),
      theme: data.theme === 'dark' ? 'dark' : 'light',
      stores: Array.isArray(data.stores) && data.stores.length > 0 ? data.stores.map(String) : ['Loja Principal'],
      activeTeamId: typeof data.activeTeamId === 'string' ? data.activeTeamId : '',
    };
  }

  const fallbackName = clampNonEmptyStr(
    user.displayName || user.email?.split('@')[0],
    80,
    'Usuário'
  );
  const storeName = clampNonEmptyStr(defaults?.storeName, 80, 'Loja Principal');
  const storesList = clampStores(defaults?.stores || [storeName]);

  const newProfile: Record<string, unknown> = {
    uid,
    displayName: fallbackName,
    email: clampNonEmptyStr(user.email || '', 160, `${uid}@local.user`),
    photoUrl: clampStr(user.photoURL || '', 500),
    storeName,
    roleTitle: clampNonEmptyStr(defaults?.roleTitle, 50, 'Operador de Indenizações'),
    theme: defaults?.theme === 'dark' ? 'dark' : 'light',
    stores: storesList,
    activeTeamId: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(ref, newProfile);
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }

  return {
    uid,
    displayName: fallbackName,
    email: String(newProfile.email),
    photoUrl: String(newProfile.photoUrl || ''),
    storeName,
    roleTitle: String(newProfile.roleTitle),
    theme: newProfile.theme === 'dark' ? 'dark' : 'light',
    stores: storesList,
    activeTeamId: '',
  };
}

function sanitizeAvatarUrl(raw?: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (trimmed.length > 500) return '';
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return trimmed;
    }
    return '';
  } catch {
    return '';
  }
}

export async function updateUserProfileInCloud(
  uid: string,
  patch: Partial<
    Pick<
      UserProfileData,
      'displayName' | 'storeName' | 'roleTitle' | 'photoUrl' | 'theme' | 'stores' | 'activeTeamId'
    >
  >
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const path = `users/${safeUid}`;
  const updateFields: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.displayName !== undefined) {
    updateFields.displayName = clampNonEmptyStr(patch.displayName, 80, 'Usuário');
  }
  if (patch.storeName !== undefined) {
    updateFields.storeName = clampNonEmptyStr(patch.storeName, 80, 'Loja Principal');
  }
  if (patch.roleTitle !== undefined) {
    updateFields.roleTitle = clampNonEmptyStr(patch.roleTitle, 50, 'Operador de Indenizações');
  }
  if (patch.photoUrl !== undefined) {
    updateFields.photoUrl = sanitizeAvatarUrl(patch.photoUrl);
  }
  if (patch.theme !== undefined) {
    updateFields.theme = patch.theme === 'dark' ? 'dark' : 'light';
  }
  if (patch.stores !== undefined) {
    updateFields.stores = clampStores(patch.stores);
  }
  if (patch.activeTeamId !== undefined) {
    updateFields.activeTeamId = patch.activeTeamId ? sanitizeId(patch.activeTeamId, 'team') : '';
  }

  try {
    await updateDoc(doc(db, 'users', safeUid), updateFields);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTeamMemberProfileInCloud(
  teamId: string,
  uid: string,
  patch: { displayName?: string; photoUrl?: string }
): Promise<void> {
  const safeTeamId = sanitizeId(teamId, 'team');
  const safeUid = sanitizeId(uid, 'user');
  const updateFields: Record<string, unknown> = {
    updatedAt: serverTimestamp(),
  };
  if (patch.displayName !== undefined) {
    updateFields.displayName = clampNonEmptyStr(patch.displayName, 80, 'Usuário');
  }
  if (patch.photoUrl !== undefined) {
    updateFields.photoUrl = sanitizeAvatarUrl(patch.photoUrl);
  }
  await updateDoc(doc(db, 'teams', safeTeamId, 'members', safeUid), updateFields);
}

export async function updateTeamStoresInCloud(teamId: string, stores: string[]): Promise<void> {
  const safeTeamId = sanitizeId(teamId, 'team');
  const path = `teams/${safeTeamId}`;
  try {
    await updateDoc(doc(db, 'teams', safeTeamId), {
      stores: clampStores(stores),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadWorkspaceFromCloud(target: WorkspaceTarget): Promise<{
  brands: Brand[];
  claims: Claim[];
  creditUsages: CreditUsage[];
  attachmentsMap: HydratedAttachmentsMap;
}> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const filter = workspaceFilterConstraint(target);
  const prefix = workspacePathPrefix(target);

  const [brandDocs, claimDocs, usageDocs, attachmentDocs] = await Promise.all([
    withTransientRetry(() =>
      getDocs(query(collection(db, rootCol, rootId, 'brands'), filter, limit(200)))
    ).catch((error) => handleFirestoreError(error, OperationType.LIST, `${prefix}/brands`)),
    withTransientRetry(() =>
      getDocs(query(collection(db, rootCol, rootId, 'claims'), filter, limit(300)))
    ).catch((error) => handleFirestoreError(error, OperationType.LIST, `${prefix}/claims`)),
    withTransientRetry(() =>
      getDocs(query(collection(db, rootCol, rootId, 'creditUsages'), filter, limit(300)))
    ).catch((error) => handleFirestoreError(error, OperationType.LIST, `${prefix}/creditUsages`)),
    withTransientRetry(() =>
      getDocs(query(collection(db, rootCol, rootId, 'attachments'), filter, limit(400)))
    ).catch((error) => handleFirestoreError(error, OperationType.LIST, `${prefix}/attachments`)),
  ]);

  const brands = brandDocs.docs.map((d) => mapDocToBrand(d.id, d.data()));
  const rawClaims = claimDocs.docs.map((d) => mapDocToClaim(d.id, d.data()));
  const attachmentsMap = buildAttachmentsMap(attachmentDocs.docs);
  const claims = hydrateClaimsWithAttachments(rawClaims, attachmentsMap);
  const creditUsages = usageDocs.docs.map((d) => mapDocToCreditUsage(d.id, d.data()));

  return { brands, claims, creditUsages, attachmentsMap };
}

export function subscribePersonalWorkspace(
  uid: string,
  callbacks: {
    onBrands: (brands: Brand[]) => void;
    onClaims: (claims: Claim[], attachmentsMap: HydratedAttachmentsMap) => void;
    onCreditUsages: (usages: CreditUsage[]) => void;
    onError: (err: unknown) => void;
  }
): Unsubscribe {
  const safeUid = sanitizeId(uid, 'user');
  const filter = where('ownerId', '==', safeUid);

  let latestRawClaims: Claim[] = [];
  let latestAttachments: HydratedAttachmentsMap = new Map();
  let hasClaimsSnap = false;

  const emitClaims = () => {
    if (!hasClaimsSnap) return;
    callbacks.onClaims(
      hydrateClaimsWithAttachments(latestRawClaims, latestAttachments),
      latestAttachments
    );
  };

  const unsubBrands = onSnapshot(
    query(collection(db, 'users', safeUid, 'brands'), filter, limit(200)),
    (snap) => {
      callbacks.onBrands(snap.docs.map((d) => mapDocToBrand(d.id, d.data())));
    },
    callbacks.onError
  );

  const unsubClaims = onSnapshot(
    query(collection(db, 'users', safeUid, 'claims'), filter, limit(300)),
    (snap) => {
      latestRawClaims = snap.docs.map((d) => mapDocToClaim(d.id, d.data()));
      hasClaimsSnap = true;
      emitClaims();
    },
    callbacks.onError
  );

  const unsubAttachments = onSnapshot(
    query(collection(db, 'users', safeUid, 'attachments'), filter, limit(400)),
    (snap) => {
      latestAttachments = buildAttachmentsMap(snap.docs);
      emitClaims();
    },
    callbacks.onError
  );

  const unsubUsages = onSnapshot(
    query(collection(db, 'users', safeUid, 'creditUsages'), filter, limit(300)),
    (snap) => {
      callbacks.onCreditUsages(snap.docs.map((d) => mapDocToCreditUsage(d.id, d.data())));
    },
    callbacks.onError
  );

  return () => {
    unsubBrands();
    unsubClaims();
    unsubAttachments();
    unsubUsages();
  };
}

export function subscribeTeamWorkspace(
  teamId: string,
  callbacks: {
    onBrands: (brands: Brand[]) => void;
    onClaims: (claims: Claim[], attachmentsMap: HydratedAttachmentsMap) => void;
    onCreditUsages: (usages: CreditUsage[]) => void;
    onTeamInfo: (team: TeamInfo | null) => void;
    onMembers: (members: TeamMember[]) => void;
    onError: (err: unknown) => void;
  },
  viewer?: { uid?: string; email?: string | null }
): Unsubscribe {
  const safeTeamId = sanitizeId(teamId, 'team');
  const filter = where('teamId', '==', safeTeamId);
  const viewerUid = viewer?.uid || '';
  const isGlobalDevAdmin =
    (viewer?.email || '').trim().toLowerCase() === 'supermodadiasdavila@gmail.com';

  let latestRawClaims: Claim[] = [];
  let latestAttachments: HydratedAttachmentsMap = new Map();
  let hasClaimsSnap = false;
  let unsubClaims: Unsubscribe | null = null;
  let activeClaimsScopeKey: string | null = null;
  let latestTeamOwnerId = '';
  let latestTeamStores: string[] = [];
  let hasTeamSnap = false;
  let latestMembers: TeamMember[] = [];
  let hasMembersSnap = false;

  const normalizeStore = (val: string | undefined | null): string =>
    ((val || 'Loja Principal').trim() || 'Loja Principal').toLowerCase();

  const getAllowedStoresForViewer = (): string[] | null => {
    if (!viewerUid || isGlobalDevAdmin) return null;
    if (latestTeamOwnerId && latestTeamOwnerId === viewerUid) return null;
    if (!hasMembersSnap) return null;
    const selfMember = latestMembers.find((m) => m.uid === viewerUid);
    if (!selfMember || selfMember.role === 'owner' || selfMember.role === 'admin') return null;
    const allowed = Array.isArray(selfMember.allowedStores)
      ? selfMember.allowedStores.map((s) => s.trim()).filter(Boolean)
      : [];
    return allowed.length > 0 ? allowed : null;
  };

  const emitClaims = () => {
    if (!hasClaimsSnap) return;
    const hydrated = hydrateClaimsWithAttachments(latestRawClaims, latestAttachments);
    const allowedStores = getAllowedStoresForViewer();
    if (allowedStores && allowedStores.length > 0) {
      const allowedLower = new Set(allowedStores.map(normalizeStore));
      const activeStoresNorm = latestTeamStores.map(normalizeStore);
      const activeStoresLower = new Set(activeStoresNorm);
      const coversAllActiveStores =
        hasTeamSnap &&
        activeStoresNorm.length > 0 &&
        activeStoresNorm.every((s) => allowedLower.has(s));

      if (coversAllActiveStores) {
        callbacks.onClaims(hydrated, latestAttachments);
        return;
      }

      const primaryStoreNorm = activeStoresNorm[0] || '';
      const hasPrimaryAccess =
        hasTeamSnap && primaryStoreNorm !== '' && allowedLower.has(primaryStoreNorm);

      callbacks.onClaims(
        hydrated.filter((c) => {
          const claimStoreNorm = normalizeStore(c.storeName);
          if (allowedLower.has(claimStoreNorm)) return true;
          // Legacy/renamed store names (e.g. "Matriz" or "Loja Principal") remain visible
          // to collaborators authorized on the team's primary store without leaking other active stores.
          if (hasPrimaryAccess && !activeStoresLower.has(claimStoreNorm)) {
            return true;
          }
          return false;
        }),
        latestAttachments
      );
      return;
    }
    callbacks.onClaims(hydrated, latestAttachments);
  };

  // Attach claims listener immediately with single-field teamId filter (reliable across all roles & indexes)
  unsubClaims = onSnapshot(
    query(collection(db, 'teams', safeTeamId, 'claims'), filter, limit(300)),
    (snap) => {
      latestRawClaims = snap.docs.map((d) => mapDocToClaim(d.id, d.data()));
      hasClaimsSnap = true;
      emitClaims();
    },
    callbacks.onError
  );

  const syncClaimsScope = () => {
    if (!hasClaimsSnap) return;
    const allowedStores = getAllowedStoresForViewer();
    const teamKey = hasTeamSnap
      ? latestTeamStores.map(normalizeStore).join('|')
      : 'pending';
    const scopeKey =
      allowedStores && allowedStores.length > 0
        ? `stores:${allowedStores.map(normalizeStore).sort().join('|')}::team:${teamKey}`
        : `all::team:${teamKey}`;
    if (activeClaimsScopeKey !== scopeKey) {
      activeClaimsScopeKey = scopeKey;
      emitClaims();
    }
  };

  const unsubTeam = onSnapshot(
    doc(db, 'teams', safeTeamId),
    (snap) => {
      if (!snap.exists()) {
        callbacks.onTeamInfo(null);
        return;
      }
      const d = snap.data();
      latestTeamOwnerId = String(d.ownerId || '');
      const parsedStores =
        Array.isArray(d.stores) && d.stores.length > 0
          ? d.stores.map((s) => String(s).trim()).filter(Boolean)
          : ['Loja Principal'];
      latestTeamStores = parsedStores.length > 0 ? parsedStores : ['Loja Principal'];
      hasTeamSnap = true;
      callbacks.onTeamInfo({
        id: String(d.id || snap.id),
        name: String(d.name || 'Equipe da Loja'),
        ownerId: latestTeamOwnerId,
        inviteCode: String(d.inviteCode || ''),
        stores: latestTeamStores,
      });
      syncClaimsScope();
    },
    callbacks.onError
  );

  const unsubMembers = onSnapshot(
    query(collection(db, 'teams', safeTeamId, 'members'), filter, limit(50)),
    (snap) => {
      const members: TeamMember[] = snap.docs.map((d) => {
        const raw = d.data();
        const allowedStores = Array.isArray(raw.allowedStores)
          ? raw.allowedStores.map((s) => String(s).trim()).filter(Boolean)
          : undefined;
        return {
          uid: String(raw.uid || d.id),
          teamId: String(raw.teamId || safeTeamId),
          displayName: String(raw.displayName || 'Membro'),
          email: String(raw.email || ''),
          photoUrl: typeof raw.photoUrl === 'string' ? raw.photoUrl : undefined,
          role: raw.role === 'owner' ? 'owner' : raw.role === 'admin' ? 'admin' : 'member',
          ...(allowedStores && allowedStores.length > 0 ? { allowedStores } : {}),
        };
      });
      latestMembers = members;
      hasMembersSnap = true;
      callbacks.onMembers(members);
      syncClaimsScope();
    },
    callbacks.onError
  );

  const unsubBrands = onSnapshot(
    query(collection(db, 'teams', safeTeamId, 'brands'), filter, limit(200)),
    (snap) => {
      callbacks.onBrands(snap.docs.map((d) => mapDocToBrand(d.id, d.data())));
    },
    callbacks.onError
  );

  const unsubAttachments = onSnapshot(
    query(collection(db, 'teams', safeTeamId, 'attachments'), filter, limit(400)),
    (snap) => {
      latestAttachments = buildAttachmentsMap(snap.docs);
      emitClaims();
    },
    callbacks.onError
  );

  const unsubUsages = onSnapshot(
    query(collection(db, 'teams', safeTeamId, 'creditUsages'), filter, limit(300)),
    (snap) => {
      callbacks.onCreditUsages(snap.docs.map((d) => mapDocToCreditUsage(d.id, d.data())));
    },
    callbacks.onError
  );

  return () => {
    unsubTeam();
    unsubMembers();
    unsubBrands();
    if (unsubClaims) unsubClaims();
    unsubAttachments();
    unsubUsages();
  };
}

export async function saveBrandToCloud(
  target: WorkspaceTarget,
  brand: Brand,
  isExisting: boolean
): Promise<void> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const { safeId, payload } = toBrandPayload(target, brand, !isExisting);
  const path = `${rootCol}/${rootId}/brands/${safeId}`;
  try {
    if (isExisting) {
      const updatePayload = { ...payload };
      delete updatePayload.id;
      delete updatePayload.ownerId;
      delete updatePayload.teamId;
      await updateDoc(doc(db, rootCol, rootId, 'brands', safeId), updatePayload);
    } else {
      await setDoc(doc(db, rootCol, rootId, 'brands', safeId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function saveBrandsBatchToCloud(
  target: WorkspaceTarget,
  brands: Brand[]
): Promise<void> {
  if (brands.length === 0) return;
  const [rootCol, rootId] = workspaceRootSegments(target);
  const prefix = workspacePathPrefix(target);
  for (let i = 0; i < brands.length; i += 400) {
    const chunk = brands.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((b) => {
      const { safeId, payload } = toBrandPayload(target, b, true);
      batch.set(doc(db, rootCol, rootId, 'brands', safeId), payload);
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${prefix}/brands`);
    }
  }
}

export async function deleteBrandFromCloud(
  target: WorkspaceTarget,
  brandId: string
): Promise<void> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeId = sanitizeId(brandId, 'brand');
  const path = `${rootCol}/${rootId}/brands/${safeId}`;
  try {
    await deleteDoc(doc(db, rootCol, rootId, 'brands', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncClaimAttachmentsToCloud(
  target: WorkspaceTarget,
  claim: Claim
): Promise<AttachmentSyncResult> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeClaimId = sanitizeId(claim.id, 'claim');
  const safeOwnerId = sanitizeId(target.uid, 'user');
  const prefix = `${rootCol}/${rootId}/attachments`;
  const filter = workspaceFilterConstraint(target);

  // Query existing attachments for this claim so removed items are deleted
  let existingAttIds = new Set<string>();
  try {
    const existingSnap = await getDocs(
      query(
        collection(db, rootCol, rootId, 'attachments'),
        filter,
        where('claimId', '==', safeClaimId),
        limit(60)
      )
    );
    existingAttIds = new Set(existingSnap.docs.map((d) => d.id));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, prefix);
  }

  const desiredAttPayloads: Array<{ attId: string; payload: Record<string, unknown> }> = [];
  const skippedOversizedFiles: string[] = [];

  for (const photo of claim.photos || []) {
    const attId = sanitizeId(`att_ph_${photo.id}`, 'att_ph');
    const compactUrl = await ensureCompactDataUrl(photo.dataUrl, 700000);
    if (!compactUrl) {
      skippedOversizedFiles.push(photo.name || 'Foto');
      continue;
    }
    const mimeMatch = compactUrl.match(/^data:([^;]+);/);
    const payload: Record<string, unknown> = {
      id: attId,
      ownerId: safeOwnerId,
      claimId: safeClaimId,
      kind: 'photo',
      name: clampNonEmptyStr(photo.name, 160, 'evidencia.jpg'),
      mimeType: clampNonEmptyStr(mimeMatch?.[1], 120, 'image/jpeg'),
      dataUrl: compactUrl,
      updatedAt: serverTimestamp(),
    };
    if (target.kind === 'team') {
      payload.teamId = sanitizeId(target.teamId, 'team');
    }
    desiredAttPayloads.push({ attId, payload });
  }

  if (claim.nfdFile && claim.nfdFile.dataUrl) {
    const attId = sanitizeId(`att_nfd_${safeClaimId}`, 'att_nfd');
    const compactNfd = await ensureCompactDataUrl(claim.nfdFile.dataUrl, 720000);
    if (!compactNfd) {
      skippedOversizedFiles.push(claim.nfdFile.name || 'NFD');
    } else {
      const payload: Record<string, unknown> = {
        id: attId,
        ownerId: safeOwnerId,
        claimId: safeClaimId,
        kind: 'nfd',
        name: clampNonEmptyStr(claim.nfdFile.name, 160, 'NFD'),
        mimeType: clampNonEmptyStr(claim.nfdFile.type, 120, 'application/octet-stream'),
        dataUrl: compactNfd,
        updatedAt: serverTimestamp(),
      };
      if (target.kind === 'team') {
        payload.teamId = sanitizeId(target.teamId, 'team');
      }
      desiredAttPayloads.push({ attId, payload });
    }
  }

  if (claim.paymentFile && claim.paymentFile.dataUrl) {
    const attId = sanitizeId(`att_pay_${safeClaimId}`, 'att_pay');
    const compactPay = await ensureCompactDataUrl(claim.paymentFile.dataUrl, 720000);
    if (!compactPay) {
      skippedOversizedFiles.push(claim.paymentFile.name || 'Comprovante');
    } else {
      const mimeMatch = compactPay.match(/^data:([^;]+);/);
      const payload: Record<string, unknown> = {
        id: attId,
        ownerId: safeOwnerId,
        claimId: safeClaimId,
        kind: 'payment',
        name: clampNonEmptyStr(claim.paymentFile.name, 160, 'Comprovante'),
        mimeType: clampNonEmptyStr(
          mimeMatch?.[1] || claim.paymentFile.type,
          120,
          'application/octet-stream'
        ),
        dataUrl: compactPay,
        updatedAt: serverTimestamp(),
      };
      if (target.kind === 'team') {
        payload.teamId = sanitizeId(target.teamId, 'team');
      }
      desiredAttPayloads.push({ attId, payload });
    }
  }

  const desiredIdSet = new Set(desiredAttPayloads.map((item) => item.attId));
  const idsToDelete = Array.from(existingAttIds).filter((id) => !desiredIdSet.has(id));

  let syncedCount = 0;
  for (const { attId, payload } of desiredAttPayloads) {
    const ref = doc(db, rootCol, rootId, 'attachments', attId);
    const isExistingAtt = existingAttIds.has(attId);
    try {
      if (isExistingAtt) {
        await updateDoc(ref, {
          name: payload.name,
          mimeType: payload.mimeType,
          dataUrl: payload.dataUrl,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(ref, {
          ...payload,
          createdAt: serverTimestamp(),
        });
      }
      syncedCount += 1;
    } catch (error) {
      handleFirestoreError(error, isExistingAtt ? OperationType.UPDATE : OperationType.CREATE, `${prefix}/${attId}`);
    }
  }

  for (const oldId of idsToDelete) {
    try {
      await deleteDoc(doc(db, rootCol, rootId, 'attachments', oldId));
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, `${prefix}/${oldId}`);
    }
  }

  return { syncedCount, skippedOversizedFiles };
}

const CLAIM_REQUIRED_KEYS = [
  'id',
  'ownerId',
  'protocol',
  'originType',
  'storeName',
  'brandId',
  'product',
  'pairsCount',
  'unitValue',
  'value',
  'date',
  'status',
  'reason',
  'createdAt',
  'updatedAt',
];

const CLAIM_ALLOWED_KEYS = new Set([
  'id',
  'ownerId',
  'teamId',
  'updatedByName',
  'protocol',
  'originType',
  'storeName',
  'requester',
  'customerName',
  'customerPhone',
  'saleDate',
  'brandId',
  'setaCode',
  'product',
  'shoeSize',
  'pairsCount',
  'unitValue',
  'value',
  'originNfe',
  'date',
  'status',
  'physicalStatus',
  'trackingCode',
  'reason',
  'paymentMethod',
  'paymentRef',
  'nfdNumber',
  'notes',
  'photoCount',
  'hasNfdFile',
  'timeline',
  'deleteRequested',
  'deleteRequestReason',
  'deleteRequestedByUid',
  'deleteRequestedByName',
  'deleteRequestedAt',
  'createdAt',
  'updatedAt',
]);

async function diagnoseClaimSavePermissionDenied(
  target: WorkspaceTarget,
  safeClaimId: string,
  safeBrandId: string,
  payload: Record<string, unknown>,
  isExisting: boolean
): Promise<string> {
  const reasons: string[] = [];
  const currentUser = auth?.currentUser;
  if (!currentUser) {
    return 'Usuário não autenticado.';
  }

  try {
    const token = await currentUser.getIdTokenResult();
    if (token.claims.email_verified !== true) {
      reasons.push(`token sem email_verified (auth=${String(currentUser.emailVerified)})`);
    }
  } catch {
    reasons.push('não foi possível ler o token de login');
  }

  const [rootCol, rootId] = workspaceRootSegments(target);
  const storeName = String(payload.storeName ?? '');
  let roleInfo = '';
  let teamInfo = '';

  if (target.kind === 'team') {
    const safeTeamId = sanitizeId(target.teamId, 'team');
    const safeUid = sanitizeId(currentUser.uid, 'user');
    try {
      const teamSnap = await getDoc(doc(db, 'teams', safeTeamId));
      if (!teamSnap.exists()) {
        teamInfo = 'team=AUSENTE';
        reasons.push('documento da equipe não encontrado');
      } else {
        const td = teamSnap.data();
        const hasOwner = typeof td.ownerId === 'string' && td.ownerId.length > 0;
        const storesIsList = Array.isArray(td.stores);
        teamInfo = `owner=${hasOwner ? 'ok' : 'ausente'},stores=${storesIsList ? td.stores.length : typeof td.stores}`;
        if (!hasOwner) reasons.push('equipe sem ownerId');
      }
    } catch {
      teamInfo = 'team=ERRO';
    }

    try {
      const memberSnap = await getDoc(doc(db, 'teams', safeTeamId, 'members', safeUid));
      if (!memberSnap.exists()) {
        reasons.push('sua conta não está registrada como membro desta equipe');
      } else {
        const md = memberSnap.data();
        const rawRole = md.role;
        const role = typeof rawRole === 'string' ? rawRole : 'AUSENTE';
        roleInfo = `role=${role}`;
        const allowed = md.allowedStores;
        if (role === 'member') {
          if (allowed !== undefined && allowed !== null && !Array.isArray(allowed)) {
            reasons.push('allowedStores inválido no cadastro do membro');
          } else if (Array.isArray(allowed) && allowed.length > 0 && !allowed.includes(storeName)) {
            reasons.push(`loja "${storeName}" fora das permitidas (${allowed.map((s) => `"${String(s)}"`).join(', ')})`);
          }
        }
      }
    } catch {
      reasons.push('falha ao consultar seu vínculo de membro na equipe');
    }

    try {
      const brandSnap = await getDoc(doc(db, 'teams', safeTeamId, 'brands', safeBrandId));
      if (!brandSnap.exists()) {
        reasons.push(`marca "${safeBrandId}" não encontrada na equipe`);
      }
    } catch {
      reasons.push('falha ao verificar a marca na equipe');
    }

    if (String(payload.ownerId || '') !== currentUser.uid && !isExisting) {
      reasons.push('ownerId divergente da sessão atual');
    }
    if (String(payload.teamId || '') !== safeTeamId && !isExisting) {
      reasons.push('teamId divergente da equipe');
    }
  } else {
    try {
      const brandSnap = await getDoc(doc(db, rootCol, rootId, 'brands', safeBrandId));
      if (!brandSnap.exists()) {
        reasons.push(`marca "${safeBrandId}" não encontrada na conta pessoal`);
      }
    } catch {
      reasons.push('falha ao verificar a marca na conta pessoal');
    }
  }

  const idRegex = /^[a-zA-Z0-9_-]{1,128}$/;
  if (!idRegex.test(rootId)) reasons.push(`rootId inválido ("${rootId}")`);
  if (!idRegex.test(safeClaimId)) reasons.push(`claimId inválido ("${safeClaimId}")`);
  if (!idRegex.test(safeBrandId)) reasons.push(`brandId inválido ("${safeBrandId}")`);
  if (!isExisting) {
    const missingKeys = CLAIM_REQUIRED_KEYS.filter((k) => !(k in payload));
    if (missingKeys.length > 0) reasons.push(`chaves faltando: ${missingKeys.join(',')}`);
    const extraKeys = Object.keys(payload).filter((k) => !CLAIM_ALLOWED_KEYS.has(k));
    if (extraKeys.length > 0) reasons.push(`chaves extras: ${extraKeys.join(',')}`);
    if (payload.id !== safeClaimId) reasons.push(`id divergente ("${String(payload.id)}")`);
  }

  const strLimits: Array<[string, number, boolean]> = [
    ['protocol', 40, true],
    ['storeName', 80, true],
    ['product', 160, true],
    ['date', 20, true],
    ['reason', 120, true],
    ['updatedByName', 80, false],
    ['requester', 80, false],
    ['customerName', 100, false],
    ['customerPhone', 40, false],
    ['saleDate', 20, false],
    ['setaCode', 40, false],
    ['shoeSize', 40, false],
    ['originNfe', 60, false],
    ['physicalStatus', 100, false],
    ['trackingCode', 80, false],
    ['paymentMethod', 80, false],
    ['paymentRef', 120, false],
    ['nfdNumber', 40, false],
    ['notes', 2000, false],
  ];
  for (const [key, max, required] of strLimits) {
    if (!(key in payload)) continue;
    const v = payload[key];
    if (typeof v !== 'string') {
      reasons.push(`${key} tipo=${typeof v}`);
    } else if ((required && v.length < 1) || v.length > max) {
      reasons.push(`${key} tam=${v.length}`);
    }
  }

  if (payload.originType !== 'Estoque / Loja' && payload.originType !== 'Cliente / Garantia') {
    reasons.push(`originType="${String(payload.originType)}"`);
  }
  const pairs = Number(payload.pairsCount);
  if (!Number.isFinite(pairs) || pairs < 1 || pairs > 10000) reasons.push(`pairsCount=${String(payload.pairsCount)}`);
  const val = Number(payload.value);
  if (!Number.isFinite(val) || val < 0 || val > 10000000) reasons.push(`value=${String(payload.value)}`);
  const unit = Number(payload.unitValue);
  if (!Number.isFinite(unit) || unit < 0 || unit > 1000000) reasons.push(`unitValue=${String(payload.unitValue)}`);
  const status = String(payload.status ?? '');
  if (!CLAIM_STATUSES.includes(status as Claim['status'])) reasons.push(`status="${status}"`);
  if ('photoCount' in payload && (typeof payload.photoCount !== 'number' || payload.photoCount < 0 || payload.photoCount > 50)) {
    reasons.push(`photoCount=${String(payload.photoCount)}`);
  }
  if ('hasNfdFile' in payload && typeof payload.hasNfdFile !== 'boolean') {
    reasons.push(`hasNfdFile=${String(payload.hasNfdFile)}`);
  }
  if ('timeline' in payload) {
    const tl = payload.timeline;
    if (!Array.isArray(tl) || tl.length > 30) {
      reasons.push(`timeline inválida`);
    } else if (tl.length > 0) {
      const first = tl[0] as Record<string, unknown>;
      const fKeys = first && typeof first === 'object' ? Object.keys(first) : [];
      if (
        !first ||
        typeof first !== 'object' ||
        fKeys.length !== 2 ||
        typeof first.at !== 'string' ||
        first.at.length > 40 ||
        typeof first.text !== 'string' ||
        first.text.length > 240
      ) {
        reasons.push(`timeline[0] inválida`);
      }
    }
  }

  if (reasons.length === 0) {
    const meta = [roleInfo, teamInfo, `id=${safeClaimId}`].filter(Boolean).join(', ');
    return `${isExisting ? 'update' : 'create'} em ${rootCol}/${rootId}/claims recusado (loja="${storeName}", marca="${safeBrandId}", ${meta})`;
  }
  return reasons.join('; ');
}

export async function saveClaimToCloud(
  target: WorkspaceTarget,
  claim: Claim,
  isExisting: boolean,
  updatedByName?: string
): Promise<AttachmentSyncResult> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const { safeId, payload } = toClaimPayload(target, claim, !isExisting, updatedByName);
  const safeBrandId = sanitizeId(claim.brandId, 'brand');
  const path = `${rootCol}/${rootId}/claims/${safeId}`;
  try {
    await withAuthTokenRefreshRetry(async () => {
      if (isExisting) {
        const updatePayload = { ...payload };
        delete updatePayload.id;
        delete updatePayload.ownerId;
        delete updatePayload.teamId;
        delete updatePayload.protocol;
        await updateDoc(doc(db, rootCol, rootId, 'claims', safeId), updatePayload);
      } else {
        await setDoc(doc(db, rootCol, rootId, 'claims', safeId), payload);
      }
    });
  } catch (error) {
    if (isPermissionDeniedError(error)) {
      const diag = await diagnoseClaimSavePermissionDenied(target, safeId, safeBrandId, payload, isExisting).catch(
        () => ''
      );
      if (diag) {
        const baseMsg = error instanceof Error ? error.message : String(error);
        handleFirestoreError(
          new Error(`${baseMsg} [DIAG:${diag}]`),
          isExisting ? OperationType.UPDATE : OperationType.CREATE,
          path
        );
      }
    }
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }

  return syncClaimAttachmentsToCloud(target, claim);
}

export async function updateClaimPhotosInCloud(
  target: WorkspaceTarget,
  claim: Claim,
  updatedByName?: string
): Promise<AttachmentSyncResult> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeId = sanitizeId(claim.id, 'claim');
  const path = `${rootCol}/${rootId}/claims/${safeId}`;
  const patch: Record<string, unknown> = {
    photoCount: Math.min(50, Math.max(0, Array.isArray(claim.photos) ? claim.photos.length : 0)),
    timeline: clampTimeline(claim.timeline),
    updatedAt: serverTimestamp(),
  };
  const actor = clampStr(updatedByName ?? claim.updatedByName, 80);
  if (actor) {
    patch.updatedByName = actor;
  }
  try {
    await updateDoc(doc(db, rootCol, rootId, 'claims', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return syncClaimAttachmentsToCloud(target, claim);
}

export async function updateClaimNfdInCloud(
  target: WorkspaceTarget,
  claim: Claim,
  updatedByName?: string
): Promise<AttachmentSyncResult> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeId = sanitizeId(claim.id, 'claim');
  const path = `${rootCol}/${rootId}/claims/${safeId}`;
  const patch: Record<string, unknown> = {
    nfdNumber: clampStr(claim.nfdNumber, 40),
    hasNfdFile: Boolean(claim.nfdFile),
    timeline: clampTimeline(claim.timeline),
    updatedAt: serverTimestamp(),
  };
  const actor = clampStr(updatedByName ?? claim.updatedByName, 80);
  if (actor) {
    patch.updatedByName = actor;
  }
  try {
    await updateDoc(doc(db, rootCol, rootId, 'claims', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return syncClaimAttachmentsToCloud(target, claim);
}

export async function updateClaimPaymentFileInCloud(
  target: WorkspaceTarget,
  claim: Claim,
  updatedByName?: string
): Promise<AttachmentSyncResult> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeId = sanitizeId(claim.id, 'claim');
  const path = `${rootCol}/${rootId}/claims/${safeId}`;
  const patch: Record<string, unknown> = {
    timeline: clampTimeline(claim.timeline),
    updatedAt: serverTimestamp(),
  };
  const actor = clampStr(updatedByName ?? claim.updatedByName, 80);
  if (actor) {
    patch.updatedByName = actor;
  }
  try {
    await updateDoc(doc(db, rootCol, rootId, 'claims', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
  return syncClaimAttachmentsToCloud(target, claim);
}

export async function updateClaimPhysicalStatusInCloud(
  target: WorkspaceTarget,
  claimId: string,
  physicalStatus: string,
  timeline: TimelineEntry[],
  updatedByName?: string
): Promise<void> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeId = sanitizeId(claimId, 'claim');
  const path = `${rootCol}/${rootId}/claims/${safeId}`;
  const patch: Record<string, unknown> = {
    physicalStatus: clampStr(physicalStatus, 100),
    timeline: clampTimeline(timeline),
    updatedAt: serverTimestamp(),
  };
  const actor = clampStr(updatedByName, 80);
  if (actor) {
    patch.updatedByName = actor;
  }
  try {
    await updateDoc(doc(db, rootCol, rootId, 'claims', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateClaimTimelineInCloud(
  target: WorkspaceTarget,
  claimId: string,
  timeline: TimelineEntry[],
  updatedByName?: string
): Promise<void> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeId = sanitizeId(claimId, 'claim');
  const path = `${rootCol}/${rootId}/claims/${safeId}`;
  const patch: Record<string, unknown> = {
    timeline: clampTimeline(timeline),
    updatedAt: serverTimestamp(),
  };
  const actor = clampStr(updatedByName, 80);
  if (actor) {
    patch.updatedByName = actor;
  }
  try {
    await updateDoc(doc(db, rootCol, rootId, 'claims', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateClaimStatusInCloud(
  target: WorkspaceTarget,
  claimId: string,
  status: Claim['status'],
  timeline?: TimelineEntry[],
  updatedByName?: string
): Promise<void> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeId = sanitizeId(claimId, 'claim');
  const path = `${rootCol}/${rootId}/claims/${safeId}`;
  const patch: Record<string, unknown> = {
    status,
    updatedAt: serverTimestamp(),
  };
  if (timeline) {
    patch.timeline = clampTimeline(timeline);
  }
  if (updatedByName) {
    patch.updatedByName = clampStr(updatedByName, 80);
  }
  try {
    await updateDoc(doc(db, rootCol, rootId, 'claims', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function migrateClaimsStoreNameInCloud(
  target: WorkspaceTarget,
  claimIds: string[],
  newStoreName: string
): Promise<void> {
  if (claimIds.length === 0) return;
  const [rootCol, rootId] = workspaceRootSegments(target);
  const prefix = workspacePathPrefix(target);
  const cleanStore = clampNonEmptyStr(newStoreName, 80, 'Loja Principal');
  for (let i = 0; i < claimIds.length; i += 400) {
    const chunk = claimIds.slice(i, i + 400);
    const batch = writeBatch(db);
    chunk.forEach((rawId) => {
      const safeId = sanitizeId(rawId, 'claim');
      batch.update(doc(db, rootCol, rootId, 'claims', safeId), {
        storeName: cleanStore,
        updatedAt: serverTimestamp(),
      });
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `${prefix}/claims`);
    }
  }
}

export async function requestClaimDeletionInCloud(
  target: WorkspaceTarget,
  claimId: string,
  reason: string,
  requestedByUid: string,
  requestedByName: string,
  requestedAt: string,
  timeline: TimelineEntry[],
  updatedByName?: string
): Promise<void> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeId = sanitizeId(claimId, 'claim');
  const path = `${rootCol}/${rootId}/claims/${safeId}`;
  const patch: Record<string, unknown> = {
    deleteRequested: true,
    deleteRequestReason: clampStr(reason, 300),
    deleteRequestedByUid: clampStr(requestedByUid, 128),
    deleteRequestedByName: clampStr(requestedByName, 80),
    deleteRequestedAt: clampStr(requestedAt, 40),
    timeline: clampTimeline(timeline),
    updatedAt: serverTimestamp(),
  };
  if (updatedByName) {
    patch.updatedByName = clampStr(updatedByName, 80);
  }
  try {
    await updateDoc(doc(db, rootCol, rootId, 'claims', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function clearClaimDeletionRequestInCloud(
  target: WorkspaceTarget,
  claimId: string,
  timeline: TimelineEntry[],
  updatedByName?: string
): Promise<void> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeId = sanitizeId(claimId, 'claim');
  const path = `${rootCol}/${rootId}/claims/${safeId}`;
  const patch: Record<string, unknown> = {
    deleteRequested: false,
    deleteRequestReason: '',
    deleteRequestedByUid: '',
    deleteRequestedByName: '',
    deleteRequestedAt: '',
    timeline: clampTimeline(timeline),
    updatedAt: serverTimestamp(),
  };
  if (updatedByName) {
    patch.updatedByName = clampStr(updatedByName, 80);
  }
  try {
    await updateDoc(doc(db, rootCol, rootId, 'claims', safeId), patch);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export interface DeleteClaimResult {
  deletedAttachments: number;
  failedAttachments: number;
}

export async function deleteClaimFromCloud(
  target: WorkspaceTarget,
  claimId: string
): Promise<DeleteClaimResult> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeId = sanitizeId(claimId, 'claim');
  const filter = workspaceFilterConstraint(target);
  const path = `${rootCol}/${rootId}/claims/${safeId}`;

  let deletedAttachments = 0;
  let failedAttachments = 0;

  try {
    // Delete attachments in parallel chunks to avoid leaving orphans or blocking sequentially
    for (let pass = 0; pass < 5; pass++) {
      const attSnap = await getDocs(
        query(
          collection(db, rootCol, rootId, 'attachments'),
          filter,
          where('claimId', '==', safeId),
          limit(100)
        )
      );
      if (attSnap.empty) break;

      const results = await Promise.allSettled(
        attSnap.docs.map((attDoc) =>
          deleteDoc(doc(db, rootCol, rootId, 'attachments', attDoc.id))
        )
      );
      let passFailed = 0;
      for (const r of results) {
        if (r.status === 'fulfilled') deletedAttachments += 1;
        else {
          failedAttachments += 1;
          passFailed += 1;
        }
      }
      if (attSnap.size < 100 || passFailed === attSnap.size) break;
    }
  } catch {
    failedAttachments += 1;
  }

  try {
    await deleteDoc(doc(db, rootCol, rootId, 'claims', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }

  return { deletedAttachments, failedAttachments };
}

export async function saveCreditUsageToCloud(
  target: WorkspaceTarget,
  usage: CreditUsage,
  isExisting: boolean
): Promise<void> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const { safeId, payload } = toCreditUsagePayload(target, usage, !isExisting);
  const path = `${rootCol}/${rootId}/creditUsages/${safeId}`;
  try {
    if (isExisting) {
      const updatePayload = { ...payload };
      delete updatePayload.id;
      delete updatePayload.ownerId;
      delete updatePayload.teamId;
      await updateDoc(doc(db, rootCol, rootId, 'creditUsages', safeId), updatePayload);
    } else {
      await setDoc(doc(db, rootCol, rootId, 'creditUsages', safeId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCreditUsageFromCloud(
  target: WorkspaceTarget,
  usageId: string
): Promise<void> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const safeId = sanitizeId(usageId, 'usage');
  const path = `${rootCol}/${rootId}/creditUsages/${safeId}`;
  try {
    await deleteDoc(doc(db, rootCol, rootId, 'creditUsages', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncLocalWorkspaceToCloud(
  target: WorkspaceTarget,
  brands: Brand[],
  claims: Claim[],
  creditUsages: CreditUsage[],
  updatedByName?: string
): Promise<void> {
  const [rootCol, rootId] = workspaceRootSegments(target);
  const prefix = workspacePathPrefix(target);

  // Batch brands first so claim/usage exists(brandId) checks succeed
  const brandChunks: Brand[][] = [];
  for (let i = 0; i < brands.length; i += 400) {
    brandChunks.push(brands.slice(i, i + 400));
  }
  for (const chunk of brandChunks) {
    const batch = writeBatch(db);
    chunk.forEach((b) => {
      const { safeId, payload } = toBrandPayload(target, b, true);
      batch.set(doc(db, rootCol, rootId, 'brands', safeId), payload);
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${prefix}/brands`);
    }
  }

  const brandIdSet = new Set(brands.map((b) => sanitizeId(b.id, 'brand')));
  const validClaims = claims.filter((c) => brandIdSet.has(sanitizeId(c.brandId, 'brand')));
  const claimChunks: Claim[][] = [];
  for (let i = 0; i < validClaims.length; i += 400) {
    claimChunks.push(validClaims.slice(i, i + 400));
  }
  for (const chunk of claimChunks) {
    const batch = writeBatch(db);
    chunk.forEach((c) => {
      const { safeId, payload } = toClaimPayload(target, c, true, updatedByName);
      batch.set(doc(db, rootCol, rootId, 'claims', safeId), payload);
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${prefix}/claims`);
    }
  }

  for (const c of validClaims) {
    if ((c.photos && c.photos.length > 0) || c.nfdFile || c.paymentFile) {
      await syncClaimAttachmentsToCloud(target, c);
    }
  }

  const validUsages = creditUsages.filter((u) => brandIdSet.has(sanitizeId(u.brandId, 'brand')));
  const usageChunks: CreditUsage[][] = [];
  for (let i = 0; i < validUsages.length; i += 400) {
    usageChunks.push(validUsages.slice(i, i + 400));
  }
  for (const chunk of usageChunks) {
    const batch = writeBatch(db);
    chunk.forEach((u) => {
      const { safeId, payload } = toCreditUsagePayload(target, u, true);
      batch.set(doc(db, rootCol, rootId, 'creditUsages', safeId), payload);
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `${prefix}/creditUsages`);
    }
  }
}

// ==================== TEAM WORKSPACE MANAGEMENT ====================

export async function createTeamWorkspace(
  user: User,
  profile: UserProfileData,
  teamName: string,
  migrateCurrent?: {
    brands: Brand[];
    claims: Claim[];
    creditUsages: CreditUsage[];
    stores: string[];
  }
): Promise<TeamInfo> {
  const safeUid = sanitizeId(user.uid, 'user');
  const teamId = `team_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanName = clampNonEmptyStr(teamName, 80, 'Equipe da Loja');
  const inviteCode = generateInviteCode();
  const teamStores = clampStores(migrateCurrent?.stores || profile.stores || ['Loja Principal']);

  // 1. Create team root document first so subsequent member/invite rules can verify ownership via get()
  try {
    await setDoc(doc(db, 'teams', teamId), {
      id: teamId,
      name: cleanName,
      ownerId: safeUid,
      inviteCode,
      stores: teamStores,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teams/${teamId}`);
  }

  // 2. Add creator as owner member
  try {
    await setDoc(doc(db, 'teams', teamId, 'members', safeUid), {
      uid: safeUid,
      teamId,
      displayName: clampNonEmptyStr(profile.displayName || user.displayName, 80, 'Administrador'),
      email: clampNonEmptyStr(profile.email || user.email, 160, `${safeUid}@local.user`),
      photoUrl: clampStr(profile.photoUrl || user.photoURL || '', 500),
      role: 'owner',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teams/${teamId}/members/${safeUid}`);
  }

  // 3. Create active invite code lookup
  try {
    await setDoc(doc(db, 'teamInvites', inviteCode), {
      code: inviteCode,
      teamId,
      teamName: cleanName,
      ownerId: safeUid,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teamInvites/${inviteCode}`);
  }

  // 3b. Create owner-only leave authorization code
  try {
    await setDoc(doc(db, 'teams', teamId, 'private', 'security'), {
      leaveAuthCode: generateInviteCode(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teams/${teamId}/private/security`);
  }

  // 4. Migrate current workspace data if requested
  if (
    migrateCurrent &&
    (migrateCurrent.brands.length > 0 || migrateCurrent.claims.length > 0)
  ) {
    await syncLocalWorkspaceToCloud(
      { kind: 'team', teamId, uid: safeUid },
      migrateCurrent.brands,
      migrateCurrent.claims,
      migrateCurrent.creditUsages,
      profile.displayName
    );
  }

  // 5. Switch user's activeTeamId
  await updateUserProfileInCloud(safeUid, { activeTeamId: teamId });

  return {
    id: teamId,
    name: cleanName,
    ownerId: safeUid,
    inviteCode,
    stores: teamStores,
  };
}

export async function joinTeamByInviteCode(
  user: User,
  profile: UserProfileData,
  rawCode: string
): Promise<{ teamId: string; teamName: string }> {
  const safeUid = sanitizeId(user.uid, 'user');
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (code.length < 6 || code.length > 24) {
    throw new Error('Código de convite inválido. Verifique as letras e números.');
  }

  const inviteSnap = await getDoc(doc(db, 'teamInvites', code));
  if (!inviteSnap.exists()) {
    throw new Error('Código de convite não encontrado. Peça um código atualizado ao administrador da loja.');
  }

  const inviteData = inviteSnap.data();
  if (!inviteData.active || !inviteData.teamId) {
    throw new Error('Este código de convite foi desativado.');
  }

  const teamId = sanitizeId(String(inviteData.teamId), 'team');
  const teamName = String(inviteData.teamName || 'Equipe da Loja');

  // Check if already a member
  const memberRef = doc(db, 'teams', teamId, 'members', safeUid);
  const existingMember = await getDoc(memberRef);
  if (!existingMember.exists()) {
    try {
      await setDoc(memberRef, {
        uid: safeUid,
        teamId,
        displayName: clampNonEmptyStr(profile.displayName || user.displayName, 80, 'Colaborador'),
        email: clampNonEmptyStr(user.email || profile.email, 160, `${safeUid}@local.user`),
        photoUrl: clampStr(profile.photoUrl || user.photoURL || '', 500),
        role: 'member',
        inviteCode: code,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `teams/${teamId}/members/${safeUid}`);
    }
  }

  await updateUserProfileInCloud(safeUid, { activeTeamId: teamId });
  return { teamId, teamName };
}

export async function loadTeamInfoAndMembers(teamId: string): Promise<{
  team: TeamInfo | null;
  members: TeamMember[];
  notFound: boolean;
}> {
  const safeTeamId = sanitizeId(teamId, 'team');
  try {
    const teamSnap = await getDoc(doc(db, 'teams', safeTeamId));
    if (!teamSnap.exists()) {
      return { team: null, members: [], notFound: true };
    }
    const d = teamSnap.data();
    const membersSnap = await getDocs(
      query(
        collection(db, 'teams', safeTeamId, 'members'),
        where('teamId', '==', safeTeamId),
        limit(50)
      )
    );
    return {
      notFound: false,
      team: {
        id: String(d.id || teamSnap.id),
        name: String(d.name || 'Equipe da Loja'),
        ownerId: String(d.ownerId || ''),
        inviteCode: String(d.inviteCode || ''),
        stores: Array.isArray(d.stores) && d.stores.length > 0 ? d.stores.map(String) : ['Loja Principal'],
      },
      members: membersSnap.docs.map((m) => {
        const raw = m.data();
        const allowedStores = Array.isArray(raw.allowedStores)
          ? raw.allowedStores.map((s) => String(s).trim()).filter(Boolean)
          : undefined;
        return {
          uid: String(raw.uid || m.id),
          teamId: String(raw.teamId || safeTeamId),
          displayName: String(raw.displayName || 'Membro'),
          email: String(raw.email || ''),
          photoUrl: typeof raw.photoUrl === 'string' ? raw.photoUrl : undefined,
          role: raw.role === 'owner' ? 'owner' : raw.role === 'admin' ? 'admin' : 'member',
          ...(allowedStores && allowedStores.length > 0 ? { allowedStores } : {}),
        };
      }),
    };
  } catch {
    return { team: null, members: [], notFound: false };
  }
}

export async function regenerateTeamInviteCode(
  team: TeamInfo,
  ownerUid: string
): Promise<string> {
  const safeTeamId = sanitizeId(team.id, 'team');
  const safeOwner = sanitizeId(ownerUid, 'user');
  const newCode = generateInviteCode();

  if (team.inviteCode) {
    try {
      await deleteDoc(doc(db, 'teamInvites', team.inviteCode));
    } catch {
      // Ignore missing old invite
    }
  }

  try {
    await setDoc(doc(db, 'teamInvites', newCode), {
      code: newCode,
      teamId: safeTeamId,
      teamName: clampNonEmptyStr(team.name, 80, 'Equipe da Loja'),
      ownerId: safeOwner,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'teams', safeTeamId), {
      inviteCode: newCode,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teams/${safeTeamId}`);
  }

  return newCode;
}

export async function updateTeamMemberRole(
  teamId: string,
  memberUid: string,
  role: 'admin' | 'member'
): Promise<void> {
  const safeTeamId = sanitizeId(teamId, 'team');
  const safeMemberUid = sanitizeId(memberUid, 'user');
  const path = `teams/${safeTeamId}/members/${safeMemberUid}`;
  try {
    await updateDoc(doc(db, 'teams', safeTeamId, 'members', safeMemberUid), {
      role,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function updateTeamMemberStoresInCloud(
  teamId: string,
  memberUid: string,
  allowedStores: string[]
): Promise<void> {
  const safeTeamId = sanitizeId(teamId, 'team');
  const safeMemberUid = sanitizeId(memberUid, 'user');
  const cleaned = Array.from(
    new Set(
      allowedStores
        .map((s) => s.trim().slice(0, 80))
        .filter(Boolean)
    )
  ).slice(0, 30);
  const path = `teams/${safeTeamId}/members/${safeMemberUid}`;
  try {
    await updateDoc(doc(db, 'teams', safeTeamId, 'members', safeMemberUid), {
      allowedStores: cleaned,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function getOrCreateTeamLeaveCode(teamId: string): Promise<string> {
  const safeTeamId = sanitizeId(teamId, 'team');
  const secRef = doc(db, 'teams', safeTeamId, 'private', 'security');
  try {
    const snap = await getDoc(secRef);
    if (snap.exists()) {
      const existingCode = String(snap.data()?.leaveAuthCode || '').trim().toUpperCase();
      if (existingCode.length >= 6) return existingCode;
    }
    const newCode = generateInviteCode();
    if (snap.exists()) {
      await updateDoc(secRef, {
        leaveAuthCode: newCode,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(secRef, {
        leaveAuthCode: newCode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return newCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `teams/${safeTeamId}/private/security`);
  }
}

export async function regenerateTeamLeaveCode(teamId: string): Promise<string> {
  const safeTeamId = sanitizeId(teamId, 'team');
  const secRef = doc(db, 'teams', safeTeamId, 'private', 'security');
  const newCode = generateInviteCode();
  try {
    const snap = await getDoc(secRef);
    if (snap.exists()) {
      await updateDoc(secRef, {
        leaveAuthCode: newCode,
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(secRef, {
        leaveAuthCode: newCode,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return newCode;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teams/${safeTeamId}/private/security`);
  }
}

export async function leaveTeamWithAuthCode(
  teamId: string,
  memberUid: string,
  rawCode: string
): Promise<void> {
  const safeTeamId = sanitizeId(teamId, 'team');
  const safeMember = sanitizeId(memberUid, 'user');
  const code = rawCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');

  if (code.length < 6 || code.length > 24) {
    throw new Error('Informe um código de autorização válido (mínimo 6 letras/números).');
  }

  const authRef = doc(db, 'teams', safeTeamId, 'leaveAuthorizations', safeMember);
  try {
    await setDoc(authRef, {
      uid: safeMember,
      teamId: safeTeamId,
      code,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('permission') || msg.includes('PERMISSION_DENIED')) {
      throw new Error(
        'Código de autorização inválido ou ainda não gerado. Solicite o código atualizado ao administrador proprietário da equipe.'
      );
    }
    throw err;
  }

  const nextLeaveCode = (() => {
    let candidate = generateInviteCode();
    while (candidate === code) {
      candidate = generateInviteCode();
    }
    return candidate;
  })();

  const memberRef = doc(db, 'teams', safeTeamId, 'members', safeMember);
  const secRef = doc(db, 'teams', safeTeamId, 'private', 'security');
  try {
    const batch = writeBatch(db);
    batch.delete(memberRef);
    batch.update(secRef, {
      leaveAuthCode: nextLeaveCode,
      updatedAt: serverTimestamp(),
    });
    batch.delete(authRef);
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teams/${safeTeamId}/members/${safeMember}`);
  }

  await updateUserProfileInCloud(safeMember, { activeTeamId: '' });
}

export async function removeTeamMember(
  teamId: string,
  memberUid: string,
  currentUid: string
): Promise<void> {
  const safeTeamId = sanitizeId(teamId, 'team');
  const safeMember = sanitizeId(memberUid, 'user');
  try {
    await deleteDoc(doc(db, 'teams', safeTeamId, 'members', safeMember));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teams/${safeTeamId}/members/${safeMember}`);
  }

  if (safeMember === sanitizeId(currentUid, 'user')) {
    await updateUserProfileInCloud(currentUid, { activeTeamId: '' });
  }
}

/* ==================== GLOBAL OWNER / DEV PANEL ==================== */
export interface DevTeamSummary {
  id: string;
  name: string;
  ownerId: string;
  inviteCode: string;
  inviteActive: boolean | null;
  stores: string[];
  memberCount: number;
  members: TeamMember[];
  brandCount: number;
  claimCount: number;
  pendingDeleteCount: number;
  totalValue: number;
  statusCounts: Record<string, number>;
  updatedAtLabel: string;
}

export interface DevUserSummary {
  uid: string;
  displayName: string;
  email: string;
  storeName: string;
  roleTitle: string;
  stores: string[];
  activeTeamId: string;
  updatedAtLabel: string;
}

export interface DevDeleteRequestItem {
  teamId: string;
  teamName: string;
  claimId: string;
  protocol: string;
  product: string;
  storeName: string;
  value: number;
  requestedByName: string;
  reason: string;
  requestedAt: string;
}

function formatTimestampPtBr(raw: unknown): string {
  if (!raw || typeof raw !== 'object') return '—';
  const maybeTs = raw as { toDate?: () => Date };
  if (typeof maybeTs.toDate !== 'function') return '—';
  try {
    const dt = maybeTs.toDate();
    return `${dt.toLocaleDateString('pt-BR')} ${dt.toLocaleTimeString('pt-BR', {
      hour: '2-digit',
      minute: '2-digit',
    })}`;
  } catch {
    return '—';
  }
}

export async function loadDevOverviewFromCloud(): Promise<{
  teams: DevTeamSummary[];
  users: DevUserSummary[];
  deleteRequests: DevDeleteRequestItem[];
}> {
  const [teamsSnap, usersSnap] = await Promise.all([
    getDocs(query(collection(db, 'teams'), limit(50))).catch((error) =>
      handleFirestoreError(error, OperationType.LIST, 'teams')
    ),
    getDocs(query(collection(db, 'users'), limit(150))).catch((error) =>
      handleFirestoreError(error, OperationType.LIST, 'users')
    ),
  ]);

  const users: DevUserSummary[] = usersSnap.docs
    .map((d) => {
      const data = d.data();
      return {
        uid: String(data.uid || d.id),
        displayName: String(data.displayName || 'Usuário'),
        email: String(data.email || ''),
        storeName: String(data.storeName || 'Loja Principal'),
        roleTitle: String(data.roleTitle || 'Operador de Indenizações'),
        stores: Array.isArray(data.stores)
          ? data.stores.map((s) => String(s).trim()).filter(Boolean)
          : [],
        activeTeamId: String(data.activeTeamId || ''),
        updatedAtLabel: formatTimestampPtBr(data.updatedAt),
      };
    })
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'pt-BR'));

  const deleteRequests: DevDeleteRequestItem[] = [];

  const teams: DevTeamSummary[] = await Promise.all(
    teamsSnap.docs.map(async (d) => {
      const data = d.data();
      const teamId = String(data.id || d.id);
      const teamName = String(data.name || 'Equipe da Loja');
      const inviteCode = String(data.inviteCode || '');

      const [membersRes, brandsRes, claimsRes, inviteRes] = await Promise.all([
        getDocs(query(collection(db, 'teams', teamId, 'members'), limit(50))).catch(() => null),
        getDocs(query(collection(db, 'teams', teamId, 'brands'), limit(120))).catch(() => null),
        getDocs(query(collection(db, 'teams', teamId, 'claims'), limit(400))).catch(() => null),
        inviteCode
          ? getDoc(doc(db, 'teamInvites', inviteCode)).catch(() => null)
          : Promise.resolve(null),
      ]);

      const members: TeamMember[] = membersRes
        ? membersRes.docs
            .map((m): TeamMember => {
              const md = m.data();
              const role: TeamMember['role'] =
                md.role === 'owner' || md.role === 'admin' ? md.role : 'member';
              return {
                uid: String(md.uid || m.id),
                teamId: String(md.teamId || teamId),
                displayName: String(md.displayName || 'Membro'),
                email: String(md.email || ''),
                photoUrl: typeof md.photoUrl === 'string' ? md.photoUrl : undefined,
                role,
                allowedStores: Array.isArray(md.allowedStores)
                  ? md.allowedStores.map((s) => String(s).trim()).filter(Boolean)
                  : [],
              };
            })
            .sort((a, b) => {
              const order: Record<TeamMember['role'], number> = { owner: 0, admin: 1, member: 2 };
              if (order[a.role] !== order[b.role]) return order[a.role] - order[b.role];
              return a.displayName.localeCompare(b.displayName, 'pt-BR');
            })
        : [];

      const statusCounts: Record<string, number> = {};
      let claimCount = 0;
      let pendingDeleteCount = 0;
      let totalValue = 0;

      if (claimsRes) {
        claimCount = claimsRes.size;
        claimsRes.docs.forEach((docSnap) => {
          const cd = docSnap.data();
          totalValue += Number(cd.value) || 0;
          const status = String(cd.status || 'Em Análise');
          statusCounts[status] = (statusCounts[status] || 0) + 1;
          if (cd.deleteRequested === true) {
            pendingDeleteCount += 1;
            deleteRequests.push({
              teamId,
              teamName,
              claimId: String(cd.id || docSnap.id),
              protocol: String(cd.protocol || docSnap.id),
              product: String(cd.product || 'Sem produto'),
              storeName: String(cd.storeName || 'Loja Principal'),
              value: Number(cd.value) || 0,
              requestedByName: String(cd.deleteRequestedByName || 'Colaborador'),
              reason: String(cd.deleteRequestReason || ''),
              requestedAt: String(cd.deleteRequestedAt || ''),
            });
          }
        });
      }

      const inviteActive: boolean | null =
        inviteRes && inviteRes.exists() ? inviteRes.data().active === true : null;

      return {
        id: teamId,
        name: teamName,
        ownerId: String(data.ownerId || ''),
        inviteCode,
        inviteActive,
        stores:
          Array.isArray(data.stores) && data.stores.length > 0
            ? data.stores.map((s) => String(s).trim()).filter(Boolean)
            : ['Loja Principal'],
        memberCount: members.length,
        members,
        brandCount: brandsRes ? brandsRes.size : 0,
        claimCount,
        pendingDeleteCount,
        totalValue,
        statusCounts,
        updatedAtLabel: formatTimestampPtBr(data.updatedAt),
      };
    })
  );

  teams.sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
  deleteRequests.sort((a, b) => (b.requestedAt || '').localeCompare(a.requestedAt || ''));

  return { teams, users, deleteRequests };
}

export async function updateTeamNameInCloud(
  teamId: string,
  inviteCode: string,
  newName: string
): Promise<void> {
  const safeTeamId = sanitizeId(teamId, 'team');
  const cleanName = clampNonEmptyStr(newName, 80, 'Equipe da Loja');
  try {
    await updateDoc(doc(db, 'teams', safeTeamId), {
      name: cleanName,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teams/${safeTeamId}`);
  }
  if (inviteCode) {
    try {
      const invRef = doc(db, 'teamInvites', inviteCode);
      const snap = await getDoc(invRef);
      if (snap.exists()) {
        await updateDoc(invRef, {
          teamName: cleanName,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      // Non-fatal if invite doc needs separate sync
    }
  }
}

export async function setTeamInviteActiveInCloud(
  team: Pick<DevTeamSummary, 'id' | 'name' | 'ownerId' | 'inviteCode'>,
  active: boolean
): Promise<void> {
  if (!team.inviteCode) {
    throw new Error('Esta equipe não possui código de convite configurado.');
  }
  const safeTeamId = sanitizeId(team.id, 'team');
  const safeOwnerId = sanitizeId(team.ownerId, 'user');
  const invRef = doc(db, 'teamInvites', team.inviteCode);
  try {
    const snap = await getDoc(invRef);
    if (snap.exists()) {
      await updateDoc(invRef, {
        active,
        teamName: clampNonEmptyStr(team.name, 80, 'Equipe da Loja'),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(invRef, {
        code: team.inviteCode,
        teamId: safeTeamId,
        teamName: clampNonEmptyStr(team.name, 80, 'Equipe da Loja'),
        ownerId: safeOwnerId,
        active,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teamInvites/${team.inviteCode}`);
  }
}

export async function syncAllTeamInvitesInCloud(
  teams: DevTeamSummary[]
): Promise<{ synced: number; skipped: number }> {
  let synced = 0;
  let skipped = 0;
  for (const team of teams) {
    if (!team.inviteCode || !team.ownerId) {
      skipped += 1;
      continue;
    }
    const invRef = doc(db, 'teamInvites', team.inviteCode);
    const snap = await getDoc(invRef).catch(() => null);
    if (!snap || !snap.exists()) {
      try {
        await setDoc(invRef, {
          code: team.inviteCode,
          teamId: sanitizeId(team.id, 'team'),
          teamName: clampNonEmptyStr(team.name, 80, 'Equipe da Loja'),
          ownerId: sanitizeId(team.ownerId, 'user'),
          active: true,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        synced += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, `teamInvites/${team.inviteCode}`);
      }
    } else if (snap.data().teamName !== team.name) {
      try {
        await updateDoc(invRef, {
          teamName: clampNonEmptyStr(team.name, 80, 'Equipe da Loja'),
          updatedAt: serverTimestamp(),
        });
        synced += 1;
      } catch {
        skipped += 1;
      }
    } else {
      skipped += 1;
    }
  }
  return { synced, skipped };
}

export async function renameTeamStoreAndMigrateClaims(
  teamId: string,
  oldName: string,
  newName: string,
  nextStores: string[]
): Promise<number> {
  const safeTeamId = sanitizeId(teamId, 'team');
  await updateTeamStoresInCloud(safeTeamId, nextStores);
  const claimsSnap = await getDocs(
    query(collection(db, 'teams', safeTeamId, 'claims'), limit(400))
  ).catch(() => null);
  if (!claimsSnap) return 0;
  const oldNorm = oldName.trim().toLowerCase();
  const matchingIds = claimsSnap.docs
    .filter((d) => String(d.data().storeName || '').trim().toLowerCase() === oldNorm)
    .map((d) => d.id);
  if (matchingIds.length === 0) return 0;
  const target: WorkspaceTarget = { kind: 'team', teamId: safeTeamId, uid: '' };
  await migrateClaimsStoreNameInCloud(target, matchingIds, newName);
  return matchingIds.length;
}

export async function assignUserToTeamAsDev(
  user: Pick<DevUserSummary, 'uid' | 'displayName' | 'email'>,
  team: Pick<DevTeamSummary, 'id' | 'inviteCode'>,
  role: 'admin' | 'member'
): Promise<void> {
  const safeTeamId = sanitizeId(team.id, 'team');
  const safeUid = sanitizeId(user.uid, 'user');
  const memberRef = doc(db, 'teams', safeTeamId, 'members', safeUid);
  const existing = await getDoc(memberRef).catch(() => null);

  try {
    if (existing && existing.exists()) {
      const existingRole = existing.data().role;
      if (existingRole !== 'owner') {
        await updateDoc(memberRef, {
          role,
          displayName: clampNonEmptyStr(user.displayName, 80, 'Membro'),
          updatedAt: serverTimestamp(),
        });
      }
    } else {
      const payload: Record<string, unknown> = {
        uid: safeUid,
        teamId: safeTeamId,
        displayName: clampNonEmptyStr(user.displayName, 80, 'Membro'),
        email: clampNonEmptyStr(user.email, 160, 'sem-email@local'),
        role,
        joinedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      };
      if (team.inviteCode) {
        payload.inviteCode = team.inviteCode;
      }
      await setDoc(memberRef, payload);
    }
    await updateDoc(doc(db, 'users', safeUid), {
      activeTeamId: safeTeamId,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `teams/${safeTeamId}/members/${safeUid}`);
  }
}

export async function detachUserFromTeamAsDev(
  userUid: string,
  teamId: string
): Promise<void> {
  const safeUid = sanitizeId(userUid, 'user');
  if (teamId) {
    const safeTeamId = sanitizeId(teamId, 'team');
    const memberRef = doc(db, 'teams', safeTeamId, 'members', safeUid);
    const snap = await getDoc(memberRef).catch(() => null);
    if (snap && snap.exists() && snap.data().role !== 'owner') {
      await deleteDoc(memberRef).catch(() => undefined);
    }
  }
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      activeTeamId: '',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}`);
  }
}

export async function updateUserAdminFieldsInCloud(
  uid: string,
  updates: { displayName: string; roleTitle: string; storeName: string }
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  try {
    await updateDoc(doc(db, 'users', safeUid), {
      displayName: clampNonEmptyStr(updates.displayName, 80, 'Usuário'),
      roleTitle: clampNonEmptyStr(updates.roleTitle, 50, 'Operador de Indenizações'),
      storeName: clampNonEmptyStr(updates.storeName, 80, 'Loja Principal'),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${safeUid}`);
  }
}

export async function deleteUserProfileDocInCloud(uid: string): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  try {
    await deleteDoc(doc(db, 'users', safeUid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${safeUid}`);
  }
}

async function deleteSubcollectionDocs(pathSegments: [string, string, string]): Promise<void> {
  const [col, id, sub] = pathSegments;
  const snap = await getDocs(query(collection(db, col, id, sub), limit(450))).catch(() => null);
  if (!snap || snap.empty) return;
  for (let i = 0; i < snap.docs.length; i += 400) {
    const batch = writeBatch(db);
    snap.docs.slice(i, i + 400).forEach((d) => batch.delete(d.ref));
    await batch.commit();
  }
}

export async function deleteTeamWorkspaceInCloud(
  teamId: string,
  inviteCode?: string
): Promise<void> {
  const safeTeamId = sanitizeId(teamId, 'team');
  try {
    await Promise.all([
      deleteSubcollectionDocs(['teams', safeTeamId, 'attachments']),
      deleteSubcollectionDocs(['teams', safeTeamId, 'claims']),
      deleteSubcollectionDocs(['teams', safeTeamId, 'brands']),
      deleteSubcollectionDocs(['teams', safeTeamId, 'creditUsages']),
      deleteSubcollectionDocs(['teams', safeTeamId, 'members']),
    ]);
    await deleteDoc(doc(db, 'teams', safeTeamId, 'private', 'security')).catch(() => undefined);
    if (inviteCode) {
      await deleteDoc(doc(db, 'teamInvites', inviteCode)).catch(() => undefined);
    }
    await deleteDoc(doc(db, 'teams', safeTeamId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `teams/${safeTeamId}`);
  }
}

export async function createTeamAsDevInCloud(
  devUser: { uid: string; displayName: string; email: string },
  teamName: string,
  initialStores: string[]
): Promise<TeamInfo> {
  const safeUid = sanitizeId(devUser.uid, 'user');
  const teamId = `team_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const cleanName = clampNonEmptyStr(teamName, 80, 'Nova Equipe');
  const inviteCode = generateInviteCode();
  const teamStores = clampStores(initialStores.length > 0 ? initialStores : ['Loja Principal']);

  try {
    await setDoc(doc(db, 'teams', teamId), {
      id: teamId,
      name: cleanName,
      ownerId: safeUid,
      inviteCode,
      stores: teamStores,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'teams', teamId, 'members', safeUid), {
      uid: safeUid,
      teamId,
      displayName: clampNonEmptyStr(devUser.displayName, 80, 'Administrador'),
      email: clampNonEmptyStr(devUser.email, 160, `${safeUid}@local.user`),
      role: 'owner',
      joinedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'teamInvites', inviteCode), {
      code: inviteCode,
      teamId,
      teamName: cleanName,
      ownerId: safeUid,
      active: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'teams', teamId, 'private', 'security'), {
      leaveAuthCode: generateInviteCode(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `teams/${teamId}`);
  }

  return {
    id: teamId,
    name: cleanName,
    ownerId: safeUid,
    inviteCode,
    stores: teamStores,
  };
}

export interface DevPersonalWorkspaceSummary {
  uid: string;
  brandCount: number;
  claimCount: number;
  creditUsageCount: number;
  totalValue: number;
  rawBackup: Record<string, unknown>;
}

export async function transferTeamOwnershipAsDev(
  teamId: string,
  inviteCode: string,
  oldOwnerUid: string,
  newOwnerUid: string
): Promise<void> {
  const safeTeamId = sanitizeId(teamId, 'team');
  const safeOld = sanitizeId(oldOwnerUid, 'user');
  const safeNew = sanitizeId(newOwnerUid, 'user');
  if (safeOld === safeNew) return;

  try {
    await updateDoc(doc(db, 'teams', safeTeamId), {
      ownerId: safeNew,
      updatedAt: serverTimestamp(),
    });
    if (inviteCode) {
      const invRef = doc(db, 'teamInvites', inviteCode);
      const invSnap = await getDoc(invRef).catch(() => null);
      if (invSnap && invSnap.exists()) {
        await updateDoc(invRef, {
          ownerId: safeNew,
          updatedAt: serverTimestamp(),
        });
      }
    }
    const newMemberRef = doc(db, 'teams', safeTeamId, 'members', safeNew);
    const oldMemberRef = doc(db, 'teams', safeTeamId, 'members', safeOld);
    const [newSnap, oldSnap] = await Promise.all([
      getDoc(newMemberRef).catch(() => null),
      getDoc(oldMemberRef).catch(() => null),
    ]);
    if (newSnap && newSnap.exists()) {
      await updateDoc(newMemberRef, { role: 'owner', updatedAt: serverTimestamp() });
    }
    if (oldSnap && oldSnap.exists()) {
      await updateDoc(oldMemberRef, { role: 'admin', updatedAt: serverTimestamp() });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `teams/${safeTeamId}`);
  }
}

export async function loadUserPersonalSummaryAsDev(
  uid: string
): Promise<DevPersonalWorkspaceSummary> {
  const safeUid = sanitizeId(uid, 'user');
  const [brandsSnap, claimsSnap, usagesSnap] = await Promise.all([
    getDocs(query(collection(db, 'users', safeUid, 'brands'), limit(150))).catch(() => null),
    getDocs(query(collection(db, 'users', safeUid, 'claims'), limit(350))).catch(() => null),
    getDocs(query(collection(db, 'users', safeUid, 'creditUsages'), limit(200))).catch(() => null),
  ]);

  const brands = brandsSnap ? brandsSnap.docs.map((d) => d.data()) : [];
  const claims = claimsSnap ? claimsSnap.docs.map((d) => d.data()) : [];
  const creditUsages = usagesSnap ? usagesSnap.docs.map((d) => d.data()) : [];
  const totalValue = claims.reduce((sum, c) => sum + (Number(c.value) || 0), 0);

  return {
    uid: safeUid,
    brandCount: brands.length,
    claimCount: claims.length,
    creditUsageCount: creditUsages.length,
    totalValue,
    rawBackup: {
      exportedAt: new Date().toISOString(),
      scope: 'personal',
      uid: safeUid,
      brands,
      claims,
      creditUsages,
    },
  };
}

export async function exportDevTeamBackupData(teamId: string): Promise<Record<string, unknown>> {
  const safeTeamId = sanitizeId(teamId, 'team');
  const [teamSnap, membersSnap, brandsSnap, claimsSnap, usagesSnap] = await Promise.all([
    getDoc(doc(db, 'teams', safeTeamId)),
    getDocs(query(collection(db, 'teams', safeTeamId, 'members'), limit(100))),
    getDocs(query(collection(db, 'teams', safeTeamId, 'brands'), limit(200))),
    getDocs(query(collection(db, 'teams', safeTeamId, 'claims'), limit(500))),
    getDocs(query(collection(db, 'teams', safeTeamId, 'creditUsages'), limit(300))),
  ]);

  return {
    exportedAt: new Date().toISOString(),
    scope: 'team',
    team: teamSnap.exists() ? teamSnap.data() : { id: safeTeamId },
    members: membersSnap.docs.map((d) => d.data()),
    brands: brandsSnap.docs.map((d) => d.data()),
    claims: claimsSnap.docs.map((d) => d.data()),
    creditUsages: usagesSnap.docs.map((d) => d.data()),
  };
}

export async function exportDevGlobalBackupData(
  teams: DevTeamSummary[],
  users: DevUserSummary[]
): Promise<Record<string, unknown>> {
  const teamPayloads = await Promise.all(
    teams.map((t) => exportDevTeamBackupData(t.id).catch(() => ({ id: t.id, error: true })))
  );
  return {
    exportedAt: new Date().toISOString(),
    scope: 'global',
    totals: {
      teams: teams.length,
      users: users.length,
      claims: teams.reduce((sum, t) => sum + t.claimCount, 0),
      totalValue: teams.reduce((sum, t) => sum + t.totalValue, 0),
    },
    users,
    teams: teamPayloads,
  };
}

export async function findOwnedTeamId(ownerUid: string): Promise<string | null> {
  const safeUid = sanitizeId(ownerUid, 'user');
  try {
    const snap = await getDocs(
      query(collection(db, 'teams'), where('ownerId', '==', safeUid), limit(1))
    );
    if (snap.empty) return null;
    const first = snap.docs[0];
    return String(first.data().id || first.id);
  } catch {
    return null;
  }
}




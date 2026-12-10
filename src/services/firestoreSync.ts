import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { db, handleFirestoreError, OperationType } from '../firebase';
import type { Brand, Claim, CreditUsage, ThemeMode, UserProfileData } from '../types/indemnity';

function sanitizeId(raw: string, fallbackPrefix: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 128);
  return cleaned || `${fallbackPrefix}_${Date.now()}`;
}

function clampStr(val: string | undefined, maxLen: number): string {
  return (val || '').trim().slice(0, maxLen);
}

function clampNonEmptyStr(val: string | undefined, maxLen: number, fallback: string): string {
  const trimmed = clampStr(val, maxLen);
  return trimmed || fallback.slice(0, maxLen);
}

function clampStores(stores: string[]): string[] {
  const valid = stores
    .map((s) => clampStr(s, 80))
    .filter(Boolean)
    .slice(0, 30);
  return valid.length > 0 ? valid : ['Matriz'];
}

function toBrandPayload(uid: string, brand: Brand, isCreate: boolean) {
  const safeId = sanitizeId(brand.id, 'brand');
  const sla = Math.min(365, Math.max(1, Math.round(Number(brand.slaDays) || 15)));
  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId: uid,
    name: clampNonEmptyStr(brand.name, 100, 'Fabricante'),
    setaCode: clampStr(brand.setaCode, 40),
    cnpj: clampStr(brand.cnpj, 32),
    segment: clampStr(brand.segment, 80),
    slaDays: sla,
    channelType: clampStr(brand.channelType, 60),
    whatsapp: clampStr(brand.whatsapp, 40),
    email: clampStr(brand.email, 160),
    website: clampStr(brand.website, 240),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return { safeId, payload };
}

function toClaimPayload(uid: string, claim: Claim, isCreate: boolean) {
  const safeId = sanitizeId(claim.id, 'claim');
  const safeBrandId = sanitizeId(claim.brandId, 'brand');
  const pairsCount = Math.min(10000, Math.max(1, Math.round(Number(claim.pairsCount) || 1)));
  const unitValue = Math.min(1000000, Math.max(0, Number(claim.unitValue) || 0));
  const value = Math.min(10000000, Math.max(0, Number(claim.value) || 0));

  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId: uid,
    protocol: clampNonEmptyStr(claim.protocol, 40, `IND-${Date.now()}`),
    originType:
      claim.originType === 'Cliente / Garantia' ? 'Cliente / Garantia' : 'Estoque / Loja',
    storeName: clampNonEmptyStr(claim.storeName, 80, 'Matriz'),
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
    status: claim.status || 'Em Análise',
    physicalStatus: clampStr(claim.physicalStatus, 100),
    trackingCode: clampStr(claim.trackingCode, 80),
    reason: clampNonEmptyStr(claim.reason, 120, 'Defeito de fabricação'),
    paymentMethod: clampStr(claim.paymentMethod, 80),
    paymentRef: clampStr(claim.paymentRef, 120),
    nfdNumber: clampStr(claim.nfdNumber, 40),
    notes: clampStr(claim.notes, 2000),
    photoCount: Math.min(50, Math.max(0, Array.isArray(claim.photos) ? claim.photos.length : 0)),
    hasNfdFile: Boolean(claim.nfdFile),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return { safeId, payload };
}

function toCreditUsagePayload(uid: string, usage: CreditUsage, isCreate: boolean) {
  const safeId = sanitizeId(usage.id, 'usage');
  const safeBrandId = sanitizeId(usage.brandId, 'brand');
  const amount = Math.min(10000000, Math.max(0.01, Number(usage.amount) || 0.01));
  const payload: Record<string, unknown> = {
    id: safeId,
    ownerId: uid,
    brandId: safeBrandId,
    amount,
    date: clampNonEmptyStr(usage.date, 20, new Date().toISOString().slice(0, 10)),
    ref: clampNonEmptyStr(usage.ref, 120, 'Abatimento'),
    updatedAt: serverTimestamp(),
  };
  if (isCreate) {
    payload.createdAt = serverTimestamp();
  }
  return { safeId, payload };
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
      storeName: String(data.storeName || 'Matriz'),
      roleTitle: String(data.roleTitle || 'Operador de Indenizações'),
      theme: data.theme === 'dark' ? 'dark' : 'light',
      stores: Array.isArray(data.stores) && data.stores.length > 0 ? data.stores.map(String) : ['Matriz'],
    };
  }

  const fallbackName = clampNonEmptyStr(
    user.displayName || user.email?.split('@')[0],
    80,
    'Usuário'
  );
  const storeName = clampNonEmptyStr(defaults?.storeName, 80, 'Matriz');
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
  };
}

export async function updateUserProfileInCloud(
  uid: string,
  patch: Partial<Pick<UserProfileData, 'displayName' | 'storeName' | 'roleTitle' | 'theme' | 'stores'>>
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
    updateFields.storeName = clampNonEmptyStr(patch.storeName, 80, 'Matriz');
  }
  if (patch.roleTitle !== undefined) {
    updateFields.roleTitle = clampNonEmptyStr(patch.roleTitle, 50, 'Operador de Indenizações');
  }
  if (patch.theme !== undefined) {
    updateFields.theme = patch.theme === 'dark' ? 'dark' : 'light';
  }
  if (patch.stores !== undefined) {
    updateFields.stores = clampStores(patch.stores);
  }

  try {
    await updateDoc(doc(db, 'users', safeUid), updateFields);
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function loadUserWorkspaceFromCloud(uid: string): Promise<{
  brands: Brand[];
  claims: Claim[];
  creditUsages: CreditUsage[];
}> {
  const safeUid = sanitizeId(uid, 'user');

  let brandDocs;
  const brandsPath = `users/${safeUid}/brands`;
  try {
    brandDocs = await getDocs(
      query(collection(db, 'users', safeUid, 'brands'), where('ownerId', '==', safeUid), limit(200))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, brandsPath);
  }

  let claimDocs;
  const claimsPath = `users/${safeUid}/claims`;
  try {
    claimDocs = await getDocs(
      query(collection(db, 'users', safeUid, 'claims'), where('ownerId', '==', safeUid), limit(300))
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, claimsPath);
  }

  let usageDocs;
  const usagesPath = `users/${safeUid}/creditUsages`;
  try {
    usageDocs = await getDocs(
      query(
        collection(db, 'users', safeUid, 'creditUsages'),
        where('ownerId', '==', safeUid),
        limit(300)
      )
    );
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, usagesPath);
  }

  const brands: Brand[] = brandDocs.docs.map((d) => {
    const raw = d.data();
    return {
      id: String(raw.id || d.id),
      name: String(raw.name || ''),
      setaCode: String(raw.setaCode || ''),
      cnpj: String(raw.cnpj || ''),
      segment: String(raw.segment || ''),
      slaDays: Number(raw.slaDays || 15),
      channelType: String(raw.channelType || ''),
      whatsapp: String(raw.whatsapp || ''),
      email: String(raw.email || ''),
      website: String(raw.website || ''),
    };
  });

  const claims: Claim[] = claimDocs.docs.map((d) => {
    const raw = d.data();
    return {
      id: String(raw.id || d.id),
      protocol: String(raw.protocol || ''),
      originType:
        raw.originType === 'Cliente / Garantia' ? 'Cliente / Garantia' : 'Estoque / Loja',
      storeName: String(raw.storeName || 'Matriz'),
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
      notes: String(raw.notes || ''),
      photos: [],
      timeline: [
        {
          at: String(raw.date || new Date().toLocaleDateString('pt-BR')),
          text: 'Sincronizado na conta do usuário',
        },
      ],
    };
  });

  const creditUsages: CreditUsage[] = usageDocs.docs.map((d) => {
    const raw = d.data();
    return {
      id: String(raw.id || d.id),
      brandId: String(raw.brandId || ''),
      amount: Number(raw.amount || 0),
      date: String(raw.date || ''),
      ref: String(raw.ref || ''),
    };
  });

  return { brands, claims, creditUsages };
}

export async function saveBrandToCloud(
  uid: string,
  brand: Brand,
  isExisting: boolean
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const { safeId, payload } = toBrandPayload(safeUid, brand, !isExisting);
  const path = `users/${safeUid}/brands/${safeId}`;
  try {
    if (isExisting) {
      const updatePayload = { ...payload };
      delete updatePayload.id;
      delete updatePayload.ownerId;
      await updateDoc(doc(db, 'users', safeUid, 'brands', safeId), updatePayload);
    } else {
      await setDoc(doc(db, 'users', safeUid, 'brands', safeId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteBrandFromCloud(uid: string, brandId: string): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const safeId = sanitizeId(brandId, 'brand');
  const path = `users/${safeUid}/brands/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'brands', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveClaimToCloud(
  uid: string,
  claim: Claim,
  isExisting: boolean
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const { safeId, payload } = toClaimPayload(safeUid, claim, !isExisting);
  const path = `users/${safeUid}/claims/${safeId}`;
  try {
    if (isExisting) {
      const updatePayload = { ...payload };
      delete updatePayload.id;
      delete updatePayload.ownerId;
      delete updatePayload.protocol;
      await updateDoc(doc(db, 'users', safeUid, 'claims', safeId), updatePayload);
    } else {
      await setDoc(doc(db, 'users', safeUid, 'claims', safeId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function updateClaimStatusInCloud(
  uid: string,
  claimId: string,
  status: Claim['status']
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const safeId = sanitizeId(claimId, 'claim');
  const path = `users/${safeUid}/claims/${safeId}`;
  try {
    await updateDoc(doc(db, 'users', safeUid, 'claims', safeId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteClaimFromCloud(uid: string, claimId: string): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const safeId = sanitizeId(claimId, 'claim');
  const path = `users/${safeUid}/claims/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'claims', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function saveCreditUsageToCloud(
  uid: string,
  usage: CreditUsage,
  isExisting: boolean
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const { safeId, payload } = toCreditUsagePayload(safeUid, usage, !isExisting);
  const path = `users/${safeUid}/creditUsages/${safeId}`;
  try {
    if (isExisting) {
      const updatePayload = { ...payload };
      delete updatePayload.id;
      delete updatePayload.ownerId;
      await updateDoc(doc(db, 'users', safeUid, 'creditUsages', safeId), updatePayload);
    } else {
      await setDoc(doc(db, 'users', safeUid, 'creditUsages', safeId), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isExisting ? OperationType.UPDATE : OperationType.CREATE, path);
  }
}

export async function deleteCreditUsageFromCloud(uid: string, usageId: string): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');
  const safeId = sanitizeId(usageId, 'usage');
  const path = `users/${safeUid}/creditUsages/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', safeUid, 'creditUsages', safeId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function syncLocalWorkspaceToCloud(
  uid: string,
  brands: Brand[],
  claims: Claim[],
  creditUsages: CreditUsage[]
): Promise<void> {
  const safeUid = sanitizeId(uid, 'user');

  // Batch brands first so claim/usage exists(brandId) checks succeed
  const brandChunks: Brand[][] = [];
  for (let i = 0; i < brands.length; i += 400) {
    brandChunks.push(brands.slice(i, i + 400));
  }
  for (const chunk of brandChunks) {
    const batch = writeBatch(db);
    chunk.forEach((b) => {
      const { safeId, payload } = toBrandPayload(safeUid, b, true);
      batch.set(doc(db, 'users', safeUid, 'brands', safeId), payload);
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/brands`);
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
      const { safeId, payload } = toClaimPayload(safeUid, c, true);
      batch.set(doc(db, 'users', safeUid, 'claims', safeId), payload);
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/claims`);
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
      const { safeId, payload } = toCreditUsagePayload(safeUid, u, true);
      batch.set(doc(db, 'users', safeUid, 'creditUsages', safeId), payload);
    });
    try {
      await batch.commit();
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, `users/${safeUid}/creditUsages`);
    }
  }
}

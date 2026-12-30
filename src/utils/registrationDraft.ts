export interface RegistrationMeta {
  displayName: string;
  storeName: string;
  stores: string[];
  mode: 'stores' | 'invite';
  teamName?: string;
  inviteCode?: string;
  email?: string;
}

const DRAFT_STORAGE_KEY = 'ti_pending_reg_draft_v1';

export function normalizeStoreList(rawStores: string[], fallbackPrimary = 'Loja Principal'): {
  storeName: string;
  stores: string[];
} {
  const seen = new Set<string>();
  const cleaned: string[] = [];
  for (const item of rawStores) {
    const trimmed = String(item || '').trim().slice(0, 80);
    if (!trimmed) continue;
    const key = trimmed.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    cleaned.push(trimmed);
    if (cleaned.length >= 30) break;
  }
  const safeFallback = String(fallbackPrimary || '').trim().slice(0, 80) || 'Loja Principal';
  if (cleaned.length === 0) {
    return { storeName: safeFallback, stores: [safeFallback] };
  }
  const matchedPrimary = cleaned.find(
    (s) => s.toLowerCase() === safeFallback.toLowerCase()
  );
  return {
    storeName: matchedPrimary || cleaned[0],
    stores: cleaned,
  };
}

export function savePendingRegistrationDraft(meta: RegistrationMeta): void {
  try {
    localStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(meta));
  } catch {
    // Ignore storage quota or privacy-mode errors
  }
}

export function loadPendingRegistrationDraft(
  expectedEmail?: string | null
): RegistrationMeta | null {
  try {
    const raw = localStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RegistrationMeta> | null;
    if (!parsed || typeof parsed !== 'object') return null;

    if (expectedEmail && parsed.email) {
      if (parsed.email.trim().toLowerCase() !== expectedEmail.trim().toLowerCase()) {
        return null;
      }
    }

    const mode: 'stores' | 'invite' = parsed.mode === 'invite' ? 'invite' : 'stores';
    const rawStores = Array.isArray(parsed.stores)
      ? parsed.stores.map((s) => String(s))
      : parsed.storeName
        ? [String(parsed.storeName)]
        : ['Loja Principal'];
    const { storeName, stores } = normalizeStoreList(
      rawStores,
      typeof parsed.storeName === 'string' ? parsed.storeName : 'Loja Principal'
    );

    return {
      displayName: String(parsed.displayName || '').trim().slice(0, 80),
      storeName,
      stores,
      mode,
      teamName: typeof parsed.teamName === 'string' ? parsed.teamName.trim().slice(0, 80) : '',
      inviteCode:
        typeof parsed.inviteCode === 'string'
          ? parsed.inviteCode.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 24)
          : '',
      email: typeof parsed.email === 'string' ? parsed.email.trim() : undefined,
    };
  } catch {
    return null;
  }
}

export function clearPendingRegistrationDraft(): void {
  try {
    localStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
}

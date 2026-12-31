import type {
  AppPersistedState,
  Brand,
  Claim,
  CreditUsage,
} from '../types/indemnity';

const DB_NAME = 'TratativaIndenizacoesDB';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const STATE_KEY = 'main_data';
const LEGACY_STORAGE_KEY = 'tratativa_calcados_liquid_v1';

export const UNKNOWN_BRAND_FALLBACK: Brand = {
  id: 'unknown',
  name: 'Marca Removida',
  setaCode: '',
  cnpj: '',
  segment: 'Calçados',
  slaDays: 15,
  channelType: 'Não informado',
  whatsapp: '',
  email: '',
  website: '',
  repName: '',
  repPhone: '',
  brandNotes: '',
};

let dbInstance: IDBDatabase | null = null;

function openAppDatabase(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      resolve(null);
      return;
    }
    if (dbInstance) {
      resolve(dbInstance);
      return;
    }
    try {
      const request = window.indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = (event) => {
        dbInstance = (event.target as IDBOpenDBRequest).result;
        resolve(dbInstance);
      };
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export const DEFAULT_DEV_PROFILE = {
  githubUser: 'RyannBreston',
  repoName: 'tratativa-indenizacoes',
  branchName: 'main',
  devTitle: 'Dev',
};

function normalizeDevProfile(savedProfile?: Partial<typeof DEFAULT_DEV_PROFILE>) {
  const merged = { ...DEFAULT_DEV_PROFILE, ...(savedProfile || {}) };
  if (
    !merged.githubUser ||
    merged.githubUser === 'supermodadiasdavila' ||
    merged.githubUser === 'seu-usuario'
  ) {
    merged.githubUser = DEFAULT_DEV_PROFILE.githubUser;
  }
  return merged;
}

function getScopedStateKey(uid?: string): string {
  return uid ? `${STATE_KEY}_user_${uid}` : STATE_KEY;
}

function getScopedLocalStorageKey(uid?: string): string {
  return uid ? `${LEGACY_STORAGE_KEY}_user_${uid}` : LEGACY_STORAGE_KEY;
}

export async function loadAppState(uid?: string): Promise<AppPersistedState> {
  const fallback: AppPersistedState = {
    brands: [],
    claims: [],
    stores: ['Loja Principal'],
    creditUsages: [],
    theme: 'light',
    devProfile: { ...DEFAULT_DEV_PROFILE },
  };

  const stateKey = getScopedStateKey(uid);
  const localKey = getScopedLocalStorageKey(uid);

  const db = await openAppDatabase();
  if (db) {
    try {
      const saved = await new Promise<Partial<AppPersistedState> | null>((resolve) => {
        const tx = db.transaction(STORE_NAME, 'readonly');
        const store = tx.objectStore(STORE_NAME);
        const req = store.get(stateKey);
        req.onsuccess = () => resolve((req.result as Partial<AppPersistedState>) || null);
        req.onerror = () => resolve(null);
      });
      if (saved && typeof saved === 'object') {
        return {
          brands: Array.isArray(saved.brands) ? saved.brands : [],
          claims: Array.isArray(saved.claims) ? saved.claims : [],
          stores: Array.isArray(saved.stores) && saved.stores.length > 0 ? saved.stores : ['Loja Principal'],
          creditUsages: Array.isArray(saved.creditUsages) ? saved.creditUsages : [],
          theme: saved.theme === 'dark' ? 'dark' : 'light',
          devProfile: normalizeDevProfile(saved.devProfile),
          updatedAt: saved.updatedAt,
        };
      }
    } catch {
      // Fallback to localStorage below
    }
  }

  try {
    const legacyRaw = window.localStorage.getItem(localKey);
    if (legacyRaw) {
      const parsed = JSON.parse(legacyRaw) as Partial<AppPersistedState>;
      return {
        brands: Array.isArray(parsed.brands) ? parsed.brands : [],
        claims: Array.isArray(parsed.claims) ? parsed.claims : [],
        stores: Array.isArray(parsed.stores) && parsed.stores.length > 0 ? parsed.stores : ['Loja Principal'],
        creditUsages: Array.isArray(parsed.creditUsages) ? parsed.creditUsages : [],
        theme: parsed.theme === 'dark' ? 'dark' : 'light',
        devProfile: normalizeDevProfile(parsed.devProfile),
      };
    }
  } catch {
    // Ignore parse error
  }

  return fallback;
}

export async function saveAppState(state: AppPersistedState, uid?: string): Promise<boolean> {
  const payload: AppPersistedState = {
    ...state,
    updatedAt: new Date().toISOString(),
  };

  const stateKey = getScopedStateKey(uid);
  const localKey = getScopedLocalStorageKey(uid);

  let persisted = false;
  const db = await openAppDatabase();
  if (db) {
    try {
      await new Promise<boolean>((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const req = store.put(payload, stateKey);
        req.onsuccess = () => resolve(true);
        req.onerror = () => reject(req.error);
      });
      persisted = true;
    } catch {
      persisted = false;
    }
  }

  if (!persisted) {
    try {
      window.localStorage.setItem(localKey, JSON.stringify(payload));
      persisted = true;
    } catch {
      persisted = false;
    }
  }

  return persisted;
}

export function formatCurrency(val: number | string | undefined): string {
  return Number(val || 0).toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatDateBR(isoDate?: string): string {
  if (!isoDate) return '—';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  return `${parts[2]}/${parts[1]}/${parts[0]}`;
}

export function formatNowTimestampBR(): string {
  const now = new Date();
  return `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  })}`;
}

export function escapeHtml(str: string | number | undefined | null): string {
  if (str === undefined || str === null) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function maskCnpj(value: string): string {
  let digits = (value || '').replace(/\D/g, '').slice(0, 14);
  if (digits.length > 12) {
    digits = digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{1,2}).*/, '$1.$2.$3/$4-$5');
  } else if (digits.length > 8) {
    digits = digits.replace(/^(\d{2})(\d{3})(\d{3})(\d{1,4}).*/, '$1.$2.$3/$4');
  } else if (digits.length > 5) {
    digits = digits.replace(/^(\d{2})(\d{3})(\d{1,3}).*/, '$1.$2.$3');
  } else if (digits.length > 2) {
    digits = digits.replace(/^(\d{2})(\d{1,3}).*/, '$1.$2');
  }
  return digits;
}

export function getBrandById(brands: Brand[], id: string): Brand {
  return brands.find((b) => b.id === id) || UNKNOWN_BRAND_FALLBACK;
}

export function getSkuRecurrenceMap(claims: Claim[]): Record<string, number> {
  const now = new Date();
  const map: Record<string, number> = {};
  claims.forEach((c) => {
    const key = (c.setaCode || c.product || '').trim().toUpperCase();
    if (!key) return;
    const d = c.date ? new Date(`${c.date}T12:00:00`) : now;
    const daysAgo = Math.floor((now.getTime() - d.getTime()) / (1000 * 60 * 60 * 24));
    if (daysAgo <= 30) {
      map[key] = (map[key] || 0) + 1;
    }
  });
  return map;
}

export function getClaimLotAlertCount(
  claim: Claim,
  recurrenceMap: Record<string, number>
): number {
  const key = (claim.setaCode || claim.product || '').trim().toUpperCase();
  if (!key) return 0;
  return recurrenceMap[key] || 0;
}

export function countBusinessDaysBetween(startDateStr: string, endDateObj: Date): number {
  if (!startDateStr) return 0;
  const start = new Date(`${startDateStr}T12:00:00`);
  const end = new Date(
    endDateObj.getFullYear(),
    endDateObj.getMonth(),
    endDateObj.getDate(),
    12,
    0,
    0
  );
  if (Number.isNaN(start.getTime()) || end <= start) return 0;
  let count = 0;
  const cur = new Date(start);
  while (cur < end) {
    cur.setDate(cur.getDate() + 1);
    const day = cur.getDay();
    if (day !== 0 && day !== 6) count++;
  }
  return count;
}

export interface ClaimSlaInfo {
  isOverdue: boolean;
  isDueToday: boolean;
  daysLeft: number;
  overdueDays: number;
  label: string;
}

export function getClaimSlaInfo(claim: Claim, brand: Brand): ClaimSlaInfo {
  const slaLimit = Number(brand?.slaDays) || 15;
  if (
    claim.status === 'Aprovada' ||
    claim.status === 'Paga / Creditada' ||
    claim.status === 'Recusada' ||
    claim.status === 'Descarte'
  ) {
    return {
      isOverdue: false,
      isDueToday: false,
      daysLeft: 0,
      overdueDays: 0,
      label: `SLA ${slaLimit}d (Concluída)`,
    };
  }
  const elapsed = countBusinessDaysBetween(claim.date, new Date());
  const remaining = slaLimit - elapsed;

  if (remaining < 0) {
    const overdue = Math.abs(remaining);
    return {
      isOverdue: true,
      isDueToday: false,
      daysLeft: 0,
      overdueDays: overdue,
      label: `Atrasada há ${overdue}d úteis`,
    };
  }
  if (remaining === 0) {
    return {
      isOverdue: false,
      isDueToday: true,
      daysLeft: 0,
      overdueDays: 0,
      label: 'SLA vence hoje',
    };
  }
  return {
    isOverdue: false,
    isDueToday: false,
    daysLeft: remaining,
    overdueDays: 0,
    label: `No prazo (${remaining}d restantes)`,
  };
}

export interface BrandRealSlaStats {
  avgDays: number | null;
  sampleSize: number;
  onTimeCount: number;
  onTimeRate: number | null;
}

function parsePtBrDateToDate(raw?: string): Date | null {
  if (!raw) return null;
  const match = raw.match(/(\d{2})\/(\d{2})\/(\d{4})/);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const parsed = new Date(year, month - 1, day, 12, 0, 0);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed;
}

export function getBrandRealSlaStats(
  brand: Brand,
  claims: Claim[]
): BrandRealSlaStats {
  const slaLimit = Number(brand?.slaDays) || 15;
  const finalized = claims.filter(
    (c) =>
      c.brandId === brand.id &&
      (c.status === 'Aprovada' ||
        c.status === 'Paga / Creditada' ||
        c.status === 'Recusada' ||
        c.status === 'Descarte')
  );

  let totalDays = 0;
  let sampleSize = 0;
  let onTimeCount = 0;

  for (const c of finalized) {
    if (!c.date) continue;
    const timeline = Array.isArray(c.timeline) ? c.timeline : [];
    const resolutionEntry =
      timeline.find((t) =>
        /aprovada|paga|creditada|recusada|descarte|status alterado/i.test(t.text || '')
      ) || timeline[0];
    const endDate = parsePtBrDateToDate(resolutionEntry?.at);
    if (!endDate) continue;
    const startDate = new Date(`${c.date}T12:00:00`);
    if (Number.isNaN(startDate.getTime()) || endDate < startDate) continue;

    const businessDays = countBusinessDaysBetween(c.date, endDate);
    totalDays += businessDays;
    sampleSize += 1;
    if (businessDays <= slaLimit) onTimeCount += 1;
  }

  if (sampleSize === 0) {
    return {
      avgDays: null,
      sampleSize: 0,
      onTimeCount: 0,
      onTimeRate: null,
    };
  }

  return {
    avgDays: Math.round((totalDays / sampleSize) * 10) / 10,
    sampleSize,
    onTimeCount,
    onTimeRate: Math.round((onTimeCount / sampleSize) * 100),
  };
}

export interface BrandCreditSummary {
  totalApproved: number;
  paidPixDirectly: number;
  loggedUsed: number;
  totalUsed: number;
  availableBalance: number;
  usages: CreditUsage[];
}

export function getBrandCreditSummary(
  brandId: string,
  claims: Claim[],
  creditUsages: CreditUsage[]
): BrandCreditSummary {
  const brandApprovedClaims = claims.filter(
    (c) =>
      c.brandId === brandId &&
      (c.status === 'Aprovada' || c.status === 'Paga / Creditada')
  );
  const totalApproved = brandApprovedClaims.reduce((s, c) => s + (Number(c.value) || 0), 0);
  const paidPixDirectly = brandApprovedClaims
    .filter((c) => c.paymentMethod === 'Pago em PIX')
    .reduce((s, c) => s + (Number(c.value) || 0), 0);

  const brandUsages = creditUsages.filter((u) => u.brandId === brandId);
  const loggedUsed = brandUsages.reduce((s, u) => s + (Number(u.amount) || 0), 0);
  const totalUsed = paidPixDirectly + loggedUsed;
  const availableBalance = Math.max(0, totalApproved - totalUsed);

  return {
    totalApproved,
    paidPixDirectly,
    loggedUsed,
    totalUsed,
    availableBalance,
    usages: brandUsages,
  };
}

export interface ParsedNfdXml {
  nNf: string;
  serie: string;
  destCnpj: string;
  destName: string;
  cnpjMatch: boolean | null;
}

export function parseNfdXml(xmlString: string, expectedBrandCnpj?: string): ParsedNfdXml | null {
  try {
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlString, 'text/xml');
    if (xmlDoc.querySelector('parsererror')) return null;

    const nNfEl = xmlDoc.getElementsByTagName('nNF')[0];
    const serieEl = xmlDoc.getElementsByTagName('serie')[0];
    const nNf = nNfEl ? (nNfEl.textContent || '').trim() : '';
    const serie = serieEl ? (serieEl.textContent || '').trim() : '';

    const destEl = xmlDoc.getElementsByTagName('dest')[0];
    let destCnpj = '';
    let destName = '';
    if (destEl) {
      const cnpjEl = destEl.getElementsByTagName('CNPJ')[0];
      const xNomeEl = destEl.getElementsByTagName('xNome')[0];
      destCnpj = cnpjEl ? (cnpjEl.textContent || '').replace(/\D/g, '') : '';
      destName = xNomeEl ? (xNomeEl.textContent || '').trim() : '';
    }

    const expectedDigits = (expectedBrandCnpj || '').replace(/\D/g, '');
    let cnpjMatch: boolean | null = null;
    if (expectedDigits && destCnpj) {
      cnpjMatch = expectedDigits === destCnpj;
    }

    return { nNf, serie, destCnpj, destName, cnpjMatch };
  } catch {
    return null;
  }
}

export function compressImageFile(
  file: File,
  maxDimension = 1024,
  quality = 0.8
): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.onerror = reject;
      img.src = String(e.target?.result || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

export function ensureCompactDataUrl(
  dataUrl: string,
  maxLength = 700000
): Promise<string | null> {
  if (!dataUrl) return Promise.resolve(null);
  if (dataUrl.length <= maxLength) return Promise.resolve(dataUrl);
  if (!dataUrl.startsWith('data:image/')) return Promise.resolve(null);

  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const steps: Array<[number, number]> = [
        [960, 0.72],
        [760, 0.62],
        [600, 0.55],
      ];
      for (const [maxDim, quality] of steps) {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width > height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) continue;
        ctx.drawImage(img, 0, 0, width, height);
        const out = canvas.toDataURL('image/jpeg', quality);
        if (out.length <= maxLength) {
          resolve(out);
          return;
        }
      }
      resolve(null);
    };
    img.onerror = () => resolve(null);
    img.src = dataUrl;
  });
}

export async function copyTextToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // Fallback to execCommand
  }

  const textarea = document.createElement('textarea');
  textarea.value = text;
  textarea.style.position = 'fixed';
  textarea.style.opacity = '0';
  document.body.appendChild(textarea);
  textarea.select();
  let ok = false;
  try {
    ok = document.execCommand('copy');
  } catch {
    ok = false;
  }
  document.body.removeChild(textarea);
  return ok;
}

export function openExternalLinkSafe(url: string): void {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

export function buildClaimWhatsAppMessage(claim: Claim, brand: Brand): string {
  const setaTxt = claim.setaCode ? ` | Cód. SETA: *${claim.setaCode}*` : '';
  const sizeTxt = claim.shoeSize ? ` | Grade: ${claim.shoeSize}` : '';
  const pairsTxt = `${claim.pairsCount || 1} par(es)`;
  const nfeTxt = claim.originNfe ? `\n• NF-e Compra: ${claim.originNfe}` : '';
  const nfdTxt = claim.nfdNumber ? `\n• NFD Emitida: ${claim.nfdNumber}` : '';
  return (
    `Olá, equipe *${brand.name}*! Tudo bem?\n` +
    `Gostaria de acompanhar a tratativa de indenização de calçado:\n\n` +
    `• Protocolo: *${claim.protocol}*${setaTxt}\n` +
    `• Loja: *${claim.storeName || 'Loja Principal'}*\n` +
    `• Modelo: *${claim.product}*${sizeTxt}\n` +
    `• Quantidade: *${pairsTxt}* | Valor: *${formatCurrency(claim.value)}*\n` +
    `• Defeito: ${claim.reason}${nfeTxt}${nfdTxt}\n` +
    `• Status atual: *${claim.status}*\n\n` +
    `Aguardamos posicionamento. Obrigado!`
  );
}

export function buildSetaFiscalMirrorText(claim: Claim, brand: Brand): string {
  const unitVal = claim.unitValue || claim.value / (claim.pairsCount || 1);
  return [
    `=== ESPELHO FISCAL NFD (SISTEMA SETA) ===`,
    `Loja/Filial: ${claim.storeName || 'Loja Principal'}`,
    `Fabricante: ${brand.name} | CNPJ: ${brand.cnpj || 'Não cadastrado'} | Cód. Fornecedor SETA: ${brand.setaCode || '—'}`,
    `Protocolo Indenização: ${claim.protocol}`,
    `Código Item SETA: ${claim.setaCode || '—'}`,
    `Produto / Ref.: ${claim.product} ${claim.shoeSize ? '(Grade: ' + claim.shoeSize + ')' : ''}`,
    `Quantidade: ${claim.pairsCount || 1} par(es)`,
    `Valor Unitário: ${formatCurrency(unitVal)}`,
    `Valor Total NFD: ${formatCurrency(claim.value)}`,
    `NF-e de Compra (Origem): ${claim.originNfe || 'Informar NF-e'}`,
    `Motivo / Natureza: Devolução por defeito de fabricação (${claim.reason})`,
    `Ressarcimento Acordado: ${claim.paymentMethod || 'Aguardando definição'} ${claim.paymentRef ? '(' + claim.paymentRef + ')' : ''}`,
  ].join('\n');
}

export function buildClaimSummaryText(claim: Claim, brand: Brand): string {
  return (
    `TRATATIVA DE INDENIZAÇÃO — ${claim.protocol}\n` +
    `Loja: ${claim.storeName || 'Loja Principal'} | Solicitante: ${claim.requester || '—'}\n` +
    `Fabricante: ${brand.name} | CNPJ: ${brand.cnpj || '—'} | Cód. Forn. SETA: ${brand.setaCode || '—'}\n` +
    `Código Item SETA: ${claim.setaCode || '—'}\n` +
    `Calçado: ${claim.product} ${claim.shoeSize ? '(Grade: ' + claim.shoeSize + ')' : ''}\n` +
    `Quantidade: ${claim.pairsCount || 1} par(es) | Valor: ${formatCurrency(claim.value)}\n` +
    `NF-e Origem: ${claim.originNfe || '—'} | NFD: ${claim.nfdNumber || 'Pendente'}\n` +
    `Defeito: ${claim.reason}\n` +
    `Status: ${claim.status} | Destino Físico: ${claim.physicalStatus || 'Aguardando coleta na loja'}\n` +
    `Ressarcimento: ${claim.paymentMethod || 'Aguardando definição'} ${claim.paymentRef ? '(' + claim.paymentRef + ')' : ''}`
  );
}

export function triggerSingleDocumentPrint(htmlContent: string): void {
  const container = document.getElementById('singlePrintDocumentContainer');
  if (!container) return;
  container.innerHTML = htmlContent;
  document.body.classList.add('print-single-mode');
  window.setTimeout(() => {
    window.print();
    window.setTimeout(() => {
      document.body.classList.remove('print-single-mode');
      container.innerHTML = '';
    }, 400);
  }, 120);
}

export function buildBoxLabelHtml(claim: Claim, brand: Brand): string {
  return `
    <div style="max-width: 420px; margin: 16px auto; border: 3px solid #0f172a; border-radius: 14px; padding: 18px; font-family: 'Plus Jakarta Sans', sans-serif; color: #0f172a;">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:2px solid #0f172a; padding-bottom:8px; margin-bottom:10px;">
        <div>
          <div style="font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:1px;">IDENTIFICAÇÃO DE AVARIA / INDENIZAÇÃO</div>
          <div style="font-size:20px; font-weight:900;">${escapeHtml(claim.protocol)}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:10px; font-weight:700;">LOJA / FILIAL</div>
          <div style="font-size:13px; font-weight:800;">${escapeHtml(claim.storeName || 'Loja Principal')}</div>
        </div>
      </div>
      <div style="background:#f1f5f9; border:1.5px solid #0f172a; border-radius:8px; padding:8px 12px; margin-bottom:10px; display:flex; justify-content:space-between; align-items:center;">
        <div>
          <div style="font-size:9px; font-weight:800; text-transform:uppercase;">CÓDIGO SETA</div>
          <div style="font-size:22px; font-weight:900; font-family:monospace;">${escapeHtml(claim.setaCode || 'SEM CÓDIGO')}</div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:9px; font-weight:800; text-transform:uppercase;">QUANTIDADE</div>
          <div style="font-size:18px; font-weight:900;">${claim.pairsCount || 1} PAR(ES)</div>
        </div>
      </div>
      <div style="font-size:12px; line-height:1.55;">
        <div><strong>FABRICANTE:</strong> ${escapeHtml(brand.name)} ${brand.cnpj ? '(' + escapeHtml(brand.cnpj) + ')' : ''}</div>
        <div><strong>MODELO / REF.:</strong> ${escapeHtml(claim.product)}</div>
        <div><strong>NUMERAÇÃO / GRADE:</strong> ${escapeHtml(claim.shoeSize || '—')}</div>
        <div><strong>DEFEITO:</strong> ${escapeHtml(claim.reason)}</div>
        <div><strong>ORIGEM:</strong> ${escapeHtml(claim.originType || 'Estoque / Loja')} ${claim.customerName ? '— Cliente: ' + escapeHtml(claim.customerName) : ''}</div>
        <div><strong>NF-e COMPRA:</strong> ${escapeHtml(claim.originNfe || '—')} &nbsp;|&nbsp; <strong>NFD:</strong> ${escapeHtml(claim.nfdNumber || 'Pendente')}</div>
        <div><strong>STATUS:</strong> ${escapeHtml(claim.status)} &nbsp;|&nbsp; <strong>DATA:</strong> ${formatDateBR(claim.date)}</div>
      </div>
      <div style="margin-top:12px; padding-top:8px; border-top:1px dashed #64748b; font-size:10px; display:flex; justify-content:space-between;">
        <span>Resp.: ${escapeHtml(claim.requester || 'Loja')}</span>
        <span>Tratativa de Indenizações • SETA</span>
      </div>
    </div>
  `;
}

export function buildDossierHtml(claim: Claim, brand: Brand): string {
  const photos = Array.isArray(claim.photos) ? claim.photos : [];
  const unitVal = claim.unitValue || claim.value / (claim.pairsCount || 1);
  return `
    <div style="max-width: 780px; margin: 0 auto; font-family: 'Plus Jakarta Sans', sans-serif; color: #0f172a; padding: 16px;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0f172a; padding-bottom:12px; margin-bottom:16px;">
        <div>
          <div style="font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:1.2px; color:#0284c7;">DOSSIÊ TÉCNICO DE INDENIZAÇÃO DE CALÇADOS</div>
          <h1 style="font-size:22px; font-weight:900; margin:4px 0;">Protocolo ${escapeHtml(claim.protocol)}</h1>
          <div style="font-size:12px; color:#475569;">Loja/Filial: <strong>${escapeHtml(claim.storeName || 'Loja Principal')}</strong> • Data: <strong>${formatDateBR(claim.date)}</strong> • Solicitante: <strong>${escapeHtml(claim.requester || '—')}</strong></div>
        </div>
        <div style="text-align:right;">
          <div style="font-size:11px; font-weight:700; text-transform:uppercase; color:#475569;">Status</div>
          <div style="font-size:15px; font-weight:900; color:#0f172a;">${escapeHtml(claim.status)}</div>
          <div style="font-size:16px; font-weight:900; color:#059669; margin-top:4px;">${formatCurrency(claim.value)}</div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px; margin-bottom:16px;">
        <div style="border:1px solid #cbd5e1; border-radius:10px; padding:12px;">
          <div style="font-size:10px; font-weight:800; text-transform:uppercase; color:#64748b; margin-bottom:6px;">Dados da Fabricante</div>
          <div style="font-size:13px; font-weight:800;">${escapeHtml(brand.name)}</div>
          <div style="font-size:11px; margin-top:3px;">CNPJ: <strong>${escapeHtml(brand.cnpj || '—')}</strong></div>
          <div style="font-size:11px;">Cód. Fornecedor SETA: <strong>${escapeHtml(brand.setaCode || '—')}</strong></div>
          <div style="font-size:11px;">Canal Tratativa: <strong>${escapeHtml(brand.channelType || '—')}</strong></div>
        </div>
        <div style="border:1px solid #cbd5e1; border-radius:10px; padding:12px;">
          <div style="font-size:10px; font-weight:800; text-transform:uppercase; color:#64748b; margin-bottom:6px;">Identificação do Produto &amp; Fiscal</div>
          <div style="font-size:13px; font-weight:800;">${escapeHtml(claim.product)}</div>
          <div style="font-size:11px; margin-top:3px;">Cód. SETA Item: <strong>${escapeHtml(claim.setaCode || '—')}</strong> | Grade: <strong>${escapeHtml(claim.shoeSize || '—')}</strong></div>
          <div style="font-size:11px;">Qtd.: <strong>${claim.pairsCount || 1} par(es)</strong> | Unit.: <strong>${formatCurrency(unitVal)}</strong></div>
          <div style="font-size:11px;">NF-e Origem: <strong>${escapeHtml(claim.originNfe || '—')}</strong> | NFD: <strong>${escapeHtml(claim.nfdNumber || 'Pendente')}</strong></div>
        </div>
      </div>

      <div style="border:1px solid #cbd5e1; border-radius:10px; padding:12px; margin-bottom:16px; background:#f8fafc;">
        <div style="font-size:11px;"><strong>Defeito / Avaria Constatada:</strong> ${escapeHtml(claim.reason)}</div>
        <div style="font-size:11px; margin-top:4px;"><strong>Origem:</strong> ${escapeHtml(claim.originType || 'Estoque / Loja')} ${claim.customerName ? '(Cliente: ' + escapeHtml(claim.customerName) + ')' : ''}</div>
        <div style="font-size:11px; margin-top:4px;"><strong>Destino Físico:</strong> ${escapeHtml(claim.physicalStatus || 'Aguardando coleta na loja')} ${claim.trackingCode ? '• Rastreio: ' + escapeHtml(claim.trackingCode) : ''}</div>
        <div style="font-size:11px; margin-top:4px;"><strong>Ressarcimento Acordado:</strong> ${escapeHtml(claim.paymentMethod || 'Aguardando definição')} ${claim.paymentRef ? '(' + escapeHtml(claim.paymentRef) + ')' : ''}</div>
        ${claim.notes ? `<div style="font-size:11px; margin-top:6px;"><strong>Observações Técnicas:</strong> ${escapeHtml(claim.notes)}</div>` : ''}
      </div>

      <div>
        <div style="font-size:11px; font-weight:800; text-transform:uppercase; color:#475569; margin-bottom:8px;">Evidências Fotográficas da Avaria (${photos.length} foto(s))</div>
        ${
          photos.length === 0
            ? `<div style="border:1px dashed #cbd5e1; padding:18px; text-align:center; font-size:12px; color:#64748b; border-radius:10px;">Nenhuma fotografia anexada a este protocolo.</div>`
            : `<div style="display:grid; grid-template-columns: 1fr 1fr; gap:12px;">
                ${photos
                  .map((p, i) => {
                    const rawSrc = typeof p.dataUrl === 'string' ? p.dataUrl.trim() : '';
                    const isSafeImg =
                      /^data:image\/[a-zA-Z0-9.+-]+;base64,/i.test(rawSrc) ||
                      /^https:\/\//i.test(rawSrc);
                    const imgHtml = isSafeImg
                      ? `<img src="${escapeHtml(rawSrc)}" style="width:100%; max-height:240px; object-fit:contain; border-radius:6px;" />`
                      : `<div style="padding:20px; font-size:10px; color:#64748b;">Prévia indisponível</div>`;
                    return `
                    <div style="border:1px solid #cbd5e1; border-radius:10px; padding:6px; text-align:center; break-inside:avoid;">
                      ${imgHtml}
                      <div style="font-size:10px; color:#475569; margin-top:4px;">Foto ${i + 1} — ${escapeHtml(p.name || 'Evidência')}</div>
                    </div>`;
                  })
                  .join('')}
              </div>`
        }
      </div>
    </div>
  `;
}

export function buildWarrantyReceiptHtml(claim: Claim, brand: Brand): string {
  const renderCopy = (viaLabel: string) => `
    <div style="border:2px solid #0f172a; border-radius:12px; padding:16px; margin-bottom:18px; font-family:'Plus Jakarta Sans', sans-serif; color:#0f172a; break-inside:avoid;">
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1.5px solid #0f172a; padding-bottom:8px; margin-bottom:10px;">
        <div>
          <div style="font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:1px; color:#0284c7;">PROTOCOLO DE ATENDIMENTO DE GARANTIA (CDC)</div>
          <div style="font-size:17px; font-weight:900;">${escapeHtml(claim.storeName || 'Loja Principal')} — Protocolo ${escapeHtml(claim.protocol)}</div>
        </div>
        <div style="text-align:right;">
          <span style="display:inline-block; padding:3px 10px; border:1.5px solid #0f172a; border-radius:999px; font-size:10px; font-weight:800; text-transform:uppercase;">${viaLabel}</span>
          <div style="font-size:11px; margin-top:3px;">Data: <strong>${formatDateBR(claim.date)}</strong></div>
        </div>
      </div>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:10px; font-size:12px; margin-bottom:10px;">
        <div>
          <div><strong>Cliente:</strong> ${escapeHtml(claim.customerName || 'Não informado')}</div>
          <div><strong>Telefone / WhatsApp:</strong> ${escapeHtml(claim.customerPhone || '—')}</div>
          <div><strong>Data da Compra:</strong> ${formatDateBR(claim.saleDate)}</div>
        </div>
        <div>
          <div><strong>Marca / Fabricante:</strong> ${escapeHtml(brand.name)}</div>
          <div><strong>Calçado / Ref.:</strong> ${escapeHtml(claim.product)} ${claim.shoeSize ? '(Num. ' + escapeHtml(claim.shoeSize) + ')' : ''}</div>
          <div><strong>Cód. SETA:</strong> ${escapeHtml(claim.setaCode || '—')} &nbsp;|&nbsp; <strong>Valor:</strong> ${formatCurrency(claim.value)}</div>
        </div>
      </div>

      <div style="background:#f8fafc; border:1px solid #cbd5e1; border-radius:8px; padding:8px 10px; font-size:11px; margin-bottom:10px;">
        <div><strong>Defeito Relatado para Análise Técnica:</strong> ${escapeHtml(claim.reason)}</div>
        ${claim.notes ? `<div style="margin-top:3px;"><strong>Observações do Recebimento:</strong> ${escapeHtml(claim.notes)}</div>` : ''}
      </div>

      <p style="font-size:10px; color:#475569; line-height:1.4; margin-bottom:14px;">
        Nos termos do Art. 18 do Código de Defesa do Consumidor (Lei nº 8.078/90), o fornecedor dispõe do prazo legal de até <strong>30 (trinta) dias corridos</strong> a contar desta data para análise técnica e solução do vício apontado.
      </p>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:24px; padding-top:12px; font-size:11px; text-align:center;">
        <div>
          <div style="border-top:1px solid #0f172a; padding-top:4px;">Assinatura do Responsável (${escapeHtml(claim.storeName || 'Loja')})</div>
        </div>
        <div>
          <div style="border-top:1px solid #0f172a; padding-top:4px;">Assinatura do Cliente (${escapeHtml(claim.customerName || 'Portador')})</div>
        </div>
      </div>
    </div>
  `;

  return `
    <div style="max-width:780px; margin:0 auto; padding:10px;">
      ${renderCopy('1ª VIA — VIA DO CLIENTE')}
      <div style="border-top:1px dashed #94a3b8; margin:14px 0; text-align:center; font-size:9px; color:#64748b;">✂ RECORTE AQUI</div>
      ${renderCopy('2ª VIA — VIA DA LOJA (CONTROLE INTERNO)')}
    </div>
  `;
}

export function buildPickupManifestHtml(params: {
  manifestNum: string;
  carrier: string;
  driver: string;
  doc: string;
  plate: string;
  selectedClaims: Claim[];
  brands: Brand[];
}): string {
  const { manifestNum, carrier, driver, doc, plate, selectedClaims, brands } = params;
  const totalPairs = selectedClaims.reduce((s, c) => s + (Number(c.pairsCount) || 1), 0);
  const totalVal = selectedClaims.reduce((s, c) => s + (Number(c.value) || 0), 0);

  const rowsHtml = selectedClaims
    .map((c, idx) => {
      const brand = getBrandById(brands, c.brandId);
      return `
        <tr>
          <td style="border:1px solid #cbd5e1; padding:6px 8px;">${idx + 1}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 8px; font-weight:700;">${escapeHtml(c.protocol)}<br><span style="font-size:10px; color:#475569;">${escapeHtml(c.storeName || 'Loja Principal')}</span></td>
          <td style="border:1px solid #cbd5e1; padding:6px 8px; font-family:monospace; font-weight:700;">${escapeHtml(c.setaCode || '—')}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 8px;"><strong>${escapeHtml(brand.name)}</strong><br><span style="font-size:10px;">${escapeHtml(c.product)}</span></td>
          <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:center; font-weight:700;">${c.pairsCount || 1}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 8px;">${escapeHtml(c.nfdNumber || 'Sem NFD')}</td>
          <td style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right; font-weight:700;">${formatCurrency(c.value)}</td>
        </tr>
      `;
    })
    .join('');

  return `
    <div style="max-width:800px; margin:0 auto; padding:16px; font-family:'Plus Jakarta Sans', sans-serif; color:#0f172a;">
      <div style="display:flex; justify-content:space-between; align-items:flex-start; border-bottom:2px solid #0f172a; padding-bottom:10px; margin-bottom:14px;">
        <div>
          <div style="font-size:10px; font-weight:800; text-transform:uppercase; letter-spacing:1px; color:#0284c7;">COMPROVANTE DE EXPEDIÇÃO / RETIRADA DE MERCADORIA</div>
          <h1 style="font-size:20px; font-weight:900; margin:3px 0;">Romaneio de Coleta — ${escapeHtml(manifestNum)}</h1>
          <div style="font-size:11px; color:#475569;">Emitido em ${formatNowTimestampBR()}</div>
        </div>
        <div style="text-align:right; font-size:12px;">
          <div><strong>Volumes / Itens:</strong> ${selectedClaims.length} tratativa(s)</div>
          <div><strong>Total de Pares:</strong> ${totalPairs} par(es)</div>
          <div style="font-size:14px; font-weight:900; color:#059669;">Valor Total: ${formatCurrency(totalVal)}</div>
        </div>
      </div>

      <div style="border:1px solid #cbd5e1; border-radius:10px; padding:10px 14px; background:#f8fafc; margin-bottom:14px; font-size:12px; display:grid; grid-template-columns:1fr 1fr; gap:8px;">
        <div><strong>Transportadora / Representante:</strong> ${escapeHtml(carrier)}</div>
        <div><strong>Motorista / Portador:</strong> ${escapeHtml(driver || '________________________________')}</div>
        <div><strong>RG / CPF:</strong> ${escapeHtml(doc || '__________________________')}</div>
        <div><strong>Placa / Obs.:</strong> ${escapeHtml(plate || '__________________________')}</div>
      </div>

      <table style="width:100%; border-collapse:collapse; font-size:11px; margin-bottom:18px;">
        <thead>
          <tr style="background:#f1f5f9; text-align:left;">
            <th style="border:1px solid #cbd5e1; padding:6px 8px;">#</th>
            <th style="border:1px solid #cbd5e1; padding:6px 8px;">Protocolo / Loja</th>
            <th style="border:1px solid #cbd5e1; padding:6px 8px;">Cód. SETA</th>
            <th style="border:1px solid #cbd5e1; padding:6px 8px;">Fabricante / Produto</th>
            <th style="border:1px solid #cbd5e1; padding:6px 8px; text-align:center;">Pares</th>
            <th style="border:1px solid #cbd5e1; padding:6px 8px;">NFD</th>
            <th style="border:1px solid #cbd5e1; padding:6px 8px; text-align:right;">Valor</th>
          </tr>
        </thead>
        <tbody>${rowsHtml}</tbody>
      </table>

      <p style="font-size:11px; color:#334155; margin-bottom:26px;">
        Declaro ter conferido e retirado os volumes/calçados descritos neste romaneio em perfeitas condições de embalagem para transporte e devolução às respectivas fabricantes.
      </p>

      <div style="display:grid; grid-template-columns:1fr 1fr; gap:32px; font-size:11px; text-align:center; padding-top:10px;">
        <div><div style="border-top:1px solid #0f172a; padding-top:5px;">Assinatura do Expedidor (Loja)</div></div>
        <div><div style="border-top:1px solid #0f172a; padding-top:5px;">Assinatura do Motorista / Representante</div></div>
      </div>
    </div>
  `;
}

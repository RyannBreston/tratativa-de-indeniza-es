import {
  BRAND_SEGMENTS,
  CHANNEL_TYPES,
  type Brand,
} from '../types/indemnity';
import { maskCnpj } from './storage';

const CSV_HEADERS = [
  'Nome',
  'Codigo_SETA',
  'CNPJ',
  'Segmento',
  'SLA_Dias',
  'Canal',
  'WhatsApp',
  'Email',
  'Site',
  'Representante',
  'Tel_Representante',
  'Regras',
] as const;

const MAX_IMPORT_ROWS = 200;

function neutralizeCsvCell(raw: string | number | undefined | null): string {
  const str = String(raw ?? '').replace(/\r?\n/g, ' ').trim();
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (safe.includes(';') || safe.includes('"') || safe.includes(',')) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportBrandsToCsv(brands: Brand[]): void {
  const lines = [
    CSV_HEADERS.join(';'),
    ...brands.map((b) =>
      [
        neutralizeCsvCell(b.name),
        neutralizeCsvCell(b.setaCode),
        neutralizeCsvCell(b.cnpj),
        neutralizeCsvCell(b.segment),
        neutralizeCsvCell(b.slaDays || 15),
        neutralizeCsvCell(b.channelType),
        neutralizeCsvCell(b.whatsapp),
        neutralizeCsvCell(b.email),
        neutralizeCsvCell(b.website),
        neutralizeCsvCell(b.repName || ''),
        neutralizeCsvCell(b.repPhone || ''),
        neutralizeCsvCell(b.brandNotes || ''),
      ].join(';')
    ),
  ];

  const blob = new Blob([`\uFEFF${lines.join('\r\n')}`], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const today = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.download = `marcas-indenizacoes-${today}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function normalizeHeader(raw: string): string {
  return raw
    .replace(/^\uFEFF/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = [];
  let current = '';
  let inQuotes = false;

  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  result.push(current.trim());
  return result;
}

function normalizeImportedUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed.slice(0, 240);
  if (!trimmed.includes(' ') && trimmed.includes('.')) {
    return `https://${trimmed}`.slice(0, 240);
  }
  return '';
}

function stripFormulaPrefix(raw: string): string {
  return raw.startsWith("'") && /^[=+\-@\t\r]/.test(raw.slice(1))
    ? raw.slice(1)
    : raw;
}

export interface BrandCsvImportPlan {
  toCreate: Array<Omit<Brand, 'id'>>;
  skippedDuplicates: number;
  skippedInvalid: number;
  truncatedCount: number;
}

export function parseBrandCsvImport(
  csvText: string,
  existingBrands: Brand[]
): { plan: BrandCsvImportPlan; error?: string } {
  const rawLines = csvText
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (rawLines.length < 2) {
    return {
      plan: { toCreate: [], skippedDuplicates: 0, skippedInvalid: 0, truncatedCount: 0 },
      error: 'O arquivo CSV precisa ter um cabeçalho e pelo menos uma linha de marca.',
    };
  }

  const headerLine = rawLines[0];
  const semicolonCount = (headerLine.match(/;/g) || []).length;
  const commaCount = (headerLine.match(/,/g) || []).length;
  const delimiter = semicolonCount >= commaCount ? ';' : ',';

  const headers = parseCsvLine(headerLine, delimiter).map(normalizeHeader);

  const findIndex = (candidates: string[]) =>
    headers.findIndex((h) => candidates.includes(h));

  const idxName = findIndex(['nome', 'marca', 'fabricante', 'nomedamarca', 'razaosocial']);
  if (idxName === -1) {
    return {
      plan: { toCreate: [], skippedDuplicates: 0, skippedInvalid: 0, truncatedCount: 0 },
      error: 'Coluna "Nome" (ou "Marca"/"Fabricante") não encontrada no cabeçalho do CSV.',
    };
  }

  const idxSeta = findIndex(['codigoseta', 'codseta', 'seta', 'codigo', 'codfornecedor']);
  const idxCnpj = findIndex(['cnpj', 'cnpjfabricante']);
  const idxSegment = findIndex(['segmento', 'categoria']);
  const idxSla = findIndex(['sladias', 'sla', 'prazo', 'prazosla']);
  const idxChannel = findIndex(['canal', 'canaltratativa', 'channeltype']);
  const idxWhatsapp = findIndex(['whatsapp', 'zap', 'sac', 'telefone']);
  const idxEmail = findIndex(['email', 'e-mail']);
  const idxWebsite = findIndex(['site', 'portal', 'website', 'url']);
  const idxRepName = findIndex(['representante', 'nomerepresentante', 'rep']);
  const idxRepPhone = findIndex(['telrepresentante', 'whatsapprepresentante', 'telefonerepresentante', 'repphone']);
  const idxNotes = findIndex(['regras', 'observacoes', 'obs', 'notas', 'brandnotes']);

  const dataLines = rawLines.slice(1);
  const truncatedCount = Math.max(0, dataLines.length - MAX_IMPORT_ROWS);
  const limitedLines = dataLines.slice(0, MAX_IMPORT_ROWS);

  const seenNames = new Set(existingBrands.map((b) => b.name.trim().toLowerCase()));
  const seenCnpjs = new Set(
    existingBrands
      .map((b) => (b.cnpj || '').replace(/\D/g, ''))
      .filter((d) => d.length === 14)
  );

  const toCreate: Array<Omit<Brand, 'id'>> = [];
  let skippedDuplicates = 0;
  let skippedInvalid = 0;

  const pick = (cols: string[], idx: number) =>
    idx >= 0 && idx < cols.length ? stripFormulaPrefix(cols[idx].trim()) : '';

  for (const line of limitedLines) {
    const cols = parseCsvLine(line, delimiter);
    const name = pick(cols, idxName).slice(0, 100);
    if (!name) {
      skippedInvalid += 1;
      continue;
    }

    const rawCnpj = pick(cols, idxCnpj);
    const cnpjDigits = rawCnpj.replace(/\D/g, '');
    const formattedCnpj = cnpjDigits.length === 14 ? maskCnpj(cnpjDigits) : rawCnpj.slice(0, 32);

    const lowerName = name.toLowerCase();
    if (seenNames.has(lowerName) || (cnpjDigits.length === 14 && seenCnpjs.has(cnpjDigits))) {
      skippedDuplicates += 1;
      continue;
    }

    const rawSla = parseInt(pick(cols, idxSla).replace(/\D/g, ''), 10);
    const slaDays = Number.isFinite(rawSla) ? Math.min(365, Math.max(1, rawSla)) : 15;

    const rawSegment = pick(cols, idxSegment);
    const segment =
      BRAND_SEGMENTS.find((s) => s.toLowerCase() === rawSegment.toLowerCase()) ||
      rawSegment.slice(0, 80) ||
      BRAND_SEGMENTS[0];

    const rawChannel = pick(cols, idxChannel);
    const channelType =
      CHANNEL_TYPES.find((c) => c.toLowerCase() === rawChannel.toLowerCase()) ||
      rawChannel.slice(0, 60) ||
      CHANNEL_TYPES[0];

    seenNames.add(lowerName);
    if (cnpjDigits.length === 14) seenCnpjs.add(cnpjDigits);

    toCreate.push({
      name,
      setaCode: pick(cols, idxSeta).toUpperCase().slice(0, 40),
      cnpj: formattedCnpj,
      segment,
      slaDays,
      channelType,
      whatsapp: pick(cols, idxWhatsapp).slice(0, 40),
      email: pick(cols, idxEmail).slice(0, 160),
      website: normalizeImportedUrl(pick(cols, idxWebsite)),
      repName: pick(cols, idxRepName).slice(0, 100),
      repPhone: pick(cols, idxRepPhone).slice(0, 40),
      brandNotes: pick(cols, idxNotes).slice(0, 600),
    });
  }

  return {
    plan: {
      toCreate,
      skippedDuplicates,
      skippedInvalid,
      truncatedCount,
    },
  };
}

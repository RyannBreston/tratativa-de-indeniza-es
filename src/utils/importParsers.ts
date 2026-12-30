import type { Brand, Claim, CreditUsage } from '../types/indemnity';

export interface ParsedBackupResult {
  brands: Brand[];
  claims: Claim[];
  stores: string[];
  creditUsages: CreditUsage[];
  warnings: string[];
}

export function parseBackupJsonText(rawText: string): ParsedBackupResult {
  const trimmed = (rawText || '').trim();
  if (!trimmed) {
    throw new Error('O arquivo JSON está vazio.');
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(trimmed);
  } catch (err) {
    const detail = err instanceof Error ? err.message : 'sintaxe inválida';
    throw new Error(`JSON inválido (${detail}). Verifique se o arquivo não foi alterado.`);
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Estrutura de backup inválida: era esperado um objeto JSON.');
  }

  const obj = parsed as Record<string, unknown>;
  if (!Array.isArray(obj.brands)) {
    throw new Error('Campo obrigatório "brands" ausente ou inválido no backup.');
  }
  if (!Array.isArray(obj.claims)) {
    throw new Error('Campo obrigatório "claims" ausente ou inválido no backup.');
  }

  const warnings: string[] = [];

  const validBrands = obj.brands.filter((item, idx): item is Brand => {
    const ok =
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as Brand).id === 'string' &&
      Boolean((item as Brand).id.trim()) &&
      typeof (item as Brand).name === 'string' &&
      Boolean((item as Brand).name.trim());
    if (!ok) warnings.push(`Marca #${idx + 1} ignorada (sem id ou nome).`);
    return ok;
  });

  const validClaims = obj.claims.filter((item, idx): item is Claim => {
    const ok =
      Boolean(item) &&
      typeof item === 'object' &&
      typeof (item as Claim).id === 'string' &&
      Boolean((item as Claim).id.trim()) &&
      typeof (item as Claim).brandId === 'string' &&
      Boolean((item as Claim).brandId.trim());
    if (!ok) warnings.push(`Tratativa #${idx + 1} ignorada (sem id ou brandId).`);
    return ok;
  });

  const stores =
    Array.isArray(obj.stores) && obj.stores.length > 0
      ? obj.stores.filter((s): s is string => typeof s === 'string' && Boolean(s.trim()))
      : ['Loja Principal'];

  const creditUsages = Array.isArray(obj.creditUsages)
    ? obj.creditUsages.filter((u, idx): u is CreditUsage => {
        const ok =
          Boolean(u) &&
          typeof u === 'object' &&
          typeof (u as CreditUsage).id === 'string' &&
          typeof (u as CreditUsage).brandId === 'string';
        if (!ok) warnings.push(`Crédito #${idx + 1} ignorado (formato inválido).`);
        return ok;
      })
    : [];

  if (validBrands.length === 0 && obj.brands.length > 0) {
    throw new Error('Nenhuma marca válida foi encontrada no arquivo de backup.');
  }
  if (validClaims.length === 0 && obj.claims.length > 0) {
    throw new Error('Nenhuma tratativa válida foi encontrada no arquivo de backup.');
  }

  return {
    brands: validBrands,
    claims: validClaims,
    stores: stores.length > 0 ? stores : ['Loja Principal'],
    creditUsages,
    warnings,
  };
}

export interface ParsedSetaCsvResult {
  nextBrands: Brand[];
  nextStores: string[];
  importedClaims: Claim[];
  skippedLines: string[];
}

export function parseSetaCsvText(
  rawText: string,
  existingBrands: Brand[],
  existingStores: string[],
  existingClaimsCount: number,
  nowTimestampLabel: string
): ParsedSetaCsvResult {
  const lines = (rawText || '')
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .map((l) => l.trim());

  const nonEmptyEntries = lines
    .map((text, idx) => ({ text, lineNumber: idx + 1 }))
    .filter((entry) => entry.text.length > 0);

  if (nonEmptyEntries.length < 2) {
    throw new Error(
      'Arquivo CSV vazio ou sem linhas de dados abaixo do cabeçalho.'
    );
  }

  const headerText = nonEmptyEntries[0].text;
  const sep = headerText.includes(';') ? ';' : ',';
  const nextBrands = [...existingBrands];
  const nextStores = [...existingStores];
  const importedClaims: Claim[] = [];
  const skippedLines: string[] = [];

  for (let i = 1; i < nonEmptyEntries.length; i++) {
    const { text: line, lineNumber } = nonEmptyEntries[i];
    const cols = line
      .split(sep)
      .map((c) => c.replace(/^"|"$/g, '').trim());

    if (cols.length < 3) {
      skippedLines.push(
        `Linha ${lineNumber}: menos de 3 colunas (${cols.length} encontrada(s)).`
      );
      continue;
    }

    const setaCode = (cols[0] || '').toUpperCase();
    const brandName = cols[1] || '';
    const product = cols[2] || '';
    if (!brandName && !product) {
      skippedLines.push(`Linha ${lineNumber}: marca e produto estão em branco.`);
      continue;
    }

    const resolvedBrandName = brandName || 'Marca Importada SETA';
    const resolvedProduct = product || 'Calçado Importado SETA';
    const shoeSize = cols[3] || '';
    const pairsCount = Math.max(1, parseInt(cols[4], 10) || 1);
    const rawVal = String(cols[5] || '0')
      .replace(/\./g, '')
      .replace(',', '.')
      .replace(/[^\d.-]/g, '');
    const parsedVal = parseFloat(rawVal);
    if (cols[5] && Number.isNaN(parsedVal)) {
      skippedLines.push(
        `Linha ${lineNumber}: valor "${cols[5]}" inválido (usado R$ 0,01).`
      );
    }
    const totalValue = Math.max(0.01, Number.isFinite(parsedVal) ? parsedVal : 0.01);
    const reason = cols[6] || 'Descolamento de solado';
    const originNfe = cols[7] || '';
    const storeName = cols[8] || nextStores[0] || 'Loja Principal';

    if (!nextStores.includes(storeName)) nextStores.push(storeName);

    let brandObj = nextBrands.find(
      (b) => b.name.toLowerCase() === resolvedBrandName.toLowerCase()
    );
    if (!brandObj) {
      brandObj = {
        id: `brand-${Date.now()}-${i}`,
        name: resolvedBrandName,
        setaCode: '',
        cnpj: '',
        segment: 'Calçados Femininos',
        slaDays: 15,
        channelType: 'WhatsApp',
        whatsapp: '',
        email: '',
        website: '',
      };
      nextBrands.push(brandObj);
    }

    const protocol = `IND-${new Date().getFullYear()}-${String(
      existingClaimsCount + importedClaims.length + 1
    ).padStart(4, '0')}`;

    importedClaims.push({
      id: `clm-${Date.now()}-${i}`,
      protocol,
      originType: 'Estoque / Loja',
      storeName,
      requester: 'Importação CSV SETA',
      customerName: '',
      customerPhone: '',
      saleDate: '',
      brandId: brandObj.id,
      setaCode,
      product: resolvedProduct,
      shoeSize,
      pairsCount,
      unitValue: Number((totalValue / pairsCount).toFixed(2)),
      value: totalValue,
      originNfe,
      date: new Date().toISOString().split('T')[0],
      status: 'Em Análise',
      physicalStatus: 'Aguardando coleta na loja',
      trackingCode: '',
      reason,
      paymentMethod: 'Aguardando definição',
      paymentRef: '',
      nfdNumber: '',
      nfdFile: null,
      notes: 'Tratativa importada automaticamente via CSV do sistema SETA.',
      photos: [],
      timeline: [
        {
          at: nowTimestampLabel,
          text: 'Tratativa importada via planilha CSV (SETA).',
        },
      ],
    });
  }

  return {
    nextBrands,
    nextStores,
    importedClaims,
    skippedLines,
  };
}

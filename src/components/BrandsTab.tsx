import React, { useDeferredValue, useMemo, useState } from 'react';
import {
  Lock,
  Search,
  Send,
  AlertTriangle,
  RotateCcw,
  Plus,
  ExternalLink,
  Copy,
  Check,
  Mail,
  MessageCircle,
  Download,
  Upload,
  UserRound,
  FileText,
} from 'lucide-react';
import {
  BRAND_SEGMENTS,
  type Brand,
  type Claim,
  type CreditUsage,
} from '../types/indemnity';
import {
  copyTextToClipboard,
  formatCurrency,
  getBrandCreditSummary,
  getBrandRealSlaStats,
  getClaimSlaInfo,
} from '../utils/storage';
import {
  exportBrandsToCsv,
  parseBrandCsvImport,
  type BrandCsvImportPlan,
} from '../utils/brandCsv';
import { ChannelBadge } from './Badges';

type BrandSortKey = 'name' | 'pending' | 'balance' | 'total' | 'overdue';
type BrandQuickFilter = 'all' | 'pending' | 'overdue' | 'balance';

function getSafeHttpUrl(raw: string): string | null {
  const trimmed = (raw || '').trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed)
    ? trimmed
    : !trimmed.includes(' ') && trimmed.includes('.')
      ? `https://${trimmed}`
      : '';
  if (!candidate) return null;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function getWhatsAppHref(raw: string): string | null {
  const digits = (raw || '').replace(/\D/g, '');
  if (digits.length < 10) return null;
  const normalized = digits.startsWith('55') ? digits : `55${digits}`;
  return `https://wa.me/${normalized}`;
}

interface BrandsTabProps {
  brands: Brand[];
  claims: Claim[];
  creditUsages: CreditUsage[];
  onFilterDashboardByBrand: (brandId: string) => void;
  onOpenBrandModal?: () => void;
  onImportBrands?: (newBrands: Array<Omit<Brand, 'id'>>) => void;
  onEditBrand: (brandId: string) => void;
  onDeleteBrand: (brandId: string) => void;
  canManageDeletes?: boolean;
  onOpenBatchChargeModal: (brandId: string) => void;
  onNotify?: (msg: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}

export const BrandsTab: React.FC<BrandsTabProps> = ({
  brands,
  claims,
  creditUsages,
  onFilterDashboardByBrand,
  onOpenBrandModal,
  onImportBrands,
  onEditBrand,
  onDeleteBrand,
  canManageDeletes = true,
  onOpenBatchChargeModal,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const deferredSearchQuery = useDeferredValue(searchQuery);
  const [segmentFilter, setSegmentFilter] = useState<string>('ALL');
  const [quickFilter, setQuickFilter] = useState<BrandQuickFilter>('all');
  const [sortBy, setSortBy] = useState<BrandSortKey>('name');
  const [copiedCnpjId, setCopiedCnpjId] = useState<string | null>(null);
  const [copiedContactKey, setCopiedContactKey] = useState<string | null>(null);
  const [importPlan, setImportPlan] = useState<BrandCsvImportPlan | null>(null);
  const [importFileName, setImportFileName] = useState('');

  const handleCopyContact = async (key: string, value: string, label: string) => {
    await copyTextToClipboard(value);
    setCopiedContactKey(key);
    onNotify?.(`${label} copiado!`, 'success');
    window.setTimeout(
      () => setCopiedContactKey((prev) => (prev === key ? null : prev)),
      1800
    );
  };

  const enrichedBrands = useMemo(() => {
    const claimsByBrand = new Map<string, Claim[]>();
    for (const c of claims) {
      const bucket = claimsByBrand.get(c.brandId);
      if (bucket) {
        bucket.push(c);
      } else {
        claimsByBrand.set(c.brandId, [c]);
      }
    }

    return brands.map((b) => {
      const brandClaims = claimsByBrand.get(b.id) || [];
      const approvedClaims = brandClaims.filter(
        (c) => c.status === 'Aprovada' || c.status === 'Paga / Creditada'
      );
      const pendingClaims = brandClaims.filter(
        (c) => c.status === 'Em Análise' || c.status === 'Pendente'
      );
      const overdueClaims = pendingClaims.filter(
        (c) => getClaimSlaInfo(c, b).isOverdue
      );
      const totalVal = brandClaims.reduce(
        (s, c) => s + (Number(c.value) || 0),
        0
      );
      const creditSummary = getBrandCreditSummary(b.id, claims, creditUsages);
      const realSla = getBrandRealSlaStats(b, brandClaims);

      return {
        brand: b,
        brandClaims,
        approvedClaims,
        pendingClaims,
        overdueClaims,
        totalVal,
        creditSummary,
        realSla,
      };
    });
  }, [brands, claims, creditUsages]);

  const overview = useMemo(() => {
    const withPending = enrichedBrands.filter((r) => r.pendingClaims.length > 0).length;
    const withOverdue = enrichedBrands.filter((r) => r.overdueClaims.length > 0).length;
    const totalAvailableCredit = enrichedBrands.reduce(
      (s, r) => s + r.creditSummary.availableBalance,
      0
    );
    return { withPending, withOverdue, totalAvailableCredit };
  }, [enrichedBrands]);

  const brandRows = useMemo(() => {
    const query = deferredSearchQuery.trim().toLowerCase();
    const queryDigits = query.replace(/\D/g, '');

    return enrichedBrands
      .filter((row) => {
        const b = row.brand;
        if (segmentFilter !== 'ALL' && b.segment !== segmentFilter) return false;
        if (quickFilter === 'pending' && row.pendingClaims.length === 0) return false;
        if (quickFilter === 'overdue' && row.overdueClaims.length === 0) return false;
        if (quickFilter === 'balance' && row.creditSummary.availableBalance <= 0.01) {
          return false;
        }
        if (!query) return true;
        const matchName = b.name.toLowerCase().includes(query);
        const matchSeta = (b.setaCode || '').toLowerCase().includes(query);
        const matchCnpjText = (b.cnpj || '').toLowerCase().includes(query);
        const matchCnpjDigits =
          Boolean(queryDigits) &&
          (b.cnpj || '').replace(/\D/g, '').includes(queryDigits);
        const matchRep = (b.repName || '').toLowerCase().includes(query);
        const matchNotes = (b.brandNotes || '').toLowerCase().includes(query);
        return matchName || matchSeta || matchCnpjText || matchCnpjDigits || matchRep || matchNotes;
      })
      .sort((a, b) => {
        if (sortBy === 'pending') {
          return (
            b.pendingClaims.length - a.pendingClaims.length ||
            b.overdueClaims.length - a.overdueClaims.length ||
            a.brand.name.localeCompare(b.brand.name)
          );
        }
        if (sortBy === 'balance') {
          return (
            b.creditSummary.availableBalance -
              a.creditSummary.availableBalance ||
            a.brand.name.localeCompare(b.brand.name)
          );
        }
        if (sortBy === 'total') {
          return (
            b.totalVal - a.totalVal || a.brand.name.localeCompare(b.brand.name)
          );
        }
        if (sortBy === 'overdue') {
          return (
            b.overdueClaims.length - a.overdueClaims.length ||
            b.pendingClaims.length - a.pendingClaims.length ||
            a.brand.name.localeCompare(b.brand.name)
          );
        }
        return a.brand.name.localeCompare(b.brand.name);
      });
  }, [enrichedBrands, deferredSearchQuery, segmentFilter, quickFilter, sortBy]);

  const hasActiveFilter =
    Boolean(searchQuery.trim()) ||
    segmentFilter !== 'ALL' ||
    quickFilter !== 'all' ||
    sortBy !== 'name';

  const handleCopyCnpj = async (brand: Brand) => {
    if (!brand.cnpj) return;
    const ok = await copyTextToClipboard(brand.cnpj);
    if (ok) {
      setCopiedCnpjId(brand.id);
      onNotify?.(`CNPJ de ${brand.name} copiado!`, 'success');
      window.setTimeout(() => {
        setCopiedCnpjId((curr) => (curr === brand.id ? null : curr));
      }, 1800);
    }
  };

  const handleExportCsv = () => {
    if (brands.length === 0) {
      onNotify?.('Nenhuma marca cadastrada para exportar.', 'warning');
      return;
    }
    exportBrandsToCsv(brands);
    onNotify?.(`${brands.length} marca(s) exportada(s) em CSV.`, 'success');
  };

  const handleImportFileSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      onNotify?.('O arquivo CSV deve ter no máximo 2 MB.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = (ev) => {
      const content = String(ev.target?.result || '');
      const { plan, error } = parseBrandCsvImport(content, brands);
      if (error) {
        onNotify?.(error, 'warning');
        return;
      }
      setImportFileName(file.name);
      setImportPlan(plan);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleConfirmImport = () => {
    if (!importPlan || importPlan.toCreate.length === 0 || !onImportBrands) return;
    onImportBrands(importPlan.toCreate);
    setImportPlan(null);
    setImportFileName('');
  };

  return (
    <section className="space-y-6 view-animate">
      <div className="liquid-glass p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              Marcas de Calçados Indenizadas
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Consulte CNPJ, Código SETA, SLA real, representante, regras da marca e CSV em lote.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <span className="text-xs font-semibold text-sky-700 dark:text-sky-300 tabular-nums whitespace-nowrap mr-1">
              {brandRows.length} de {brands.length} marca(s)
            </span>
            {brands.length > 0 && (
              <button
                type="button"
                onClick={handleExportCsv}
                className="apple-btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exportar CSV</span>
              </button>
            )}
            {onImportBrands && (
              <label className="apple-btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer">
                <Upload className="w-3.5 h-3.5" />
                <span>Importar CSV</span>
                <input
                  type="file"
                  accept=".csv,text/csv"
                  className="hidden"
                  onChange={handleImportFileSelected}
                />
              </label>
            )}
            {onOpenBrandModal && (
              <button
                type="button"
                onClick={onOpenBrandModal}
                className="apple-btn-primary px-3.5 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Nova Marca</span>
              </button>
            )}
          </div>
        </div>

        {importPlan && (
          <div className="p-4 rounded-2xl bg-sky-500/10 border border-sky-400/35 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs space-y-0.5">
              <p className="font-bold text-sky-900 dark:text-sky-200">
                Prévia de importação: {importFileName}
              </p>
              <p className="text-slate-700 dark:text-slate-300 tabular-nums">
                <strong>{importPlan.toCreate.length}</strong> nova(s) marca(s) para adicionar
                {importPlan.skippedDuplicates > 0 &&
                  ` · ${importPlan.skippedDuplicates} duplicada(s) ignorada(s)`}
                {importPlan.skippedInvalid > 0 &&
                  ` · ${importPlan.skippedInvalid} linha(s) inválida(s)`}
                {importPlan.truncatedCount > 0 &&
                  ` · ${importPlan.truncatedCount} linha(s) além do limite de 200`}
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => {
                  setImportPlan(null);
                  setImportFileName('');
                }}
                className="apple-btn-secondary px-3 py-1.5 text-xs font-medium"
              >
                Cancelar
              </button>
              {importPlan.toCreate.length > 0 && (
                <button
                  type="button"
                  onClick={handleConfirmImport}
                  className="apple-btn-primary px-3.5 py-1.5 text-xs font-semibold"
                >
                  Confirmar ({importPlan.toCreate.length})
                </button>
              )}
            </div>
          </div>
        )}

        {brands.length > 0 && (
          <>
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 dark:divide-white/10 pt-3 border-t border-slate-200/80 dark:border-white/10">
              <button
                type="button"
                onClick={() => setQuickFilter('all')}
                className={`py-2 lg:py-0 lg:pr-4 text-left transition hover:opacity-85 ${
                  quickFilter === 'all' ? '' : 'opacity-70'
                }`}
              >
                <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 block">
                  Total cadastradas
                </span>
                <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {brands.length}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setQuickFilter((prev) => (prev === 'pending' ? 'all' : 'pending'))
                }
                className={`py-2 lg:py-0 lg:px-4 text-left transition hover:opacity-85 ${
                  quickFilter === 'pending' ? 'underline decoration-amber-500 decoration-2 underline-offset-4' : ''
                }`}
              >
                <span className="text-[11px] font-medium text-amber-700 dark:text-amber-300 block">
                  Com pendências
                </span>
                <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {overview.withPending}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setQuickFilter((prev) => (prev === 'overdue' ? 'all' : 'overdue'))
                }
                className={`py-2 lg:py-0 lg:px-4 text-left transition hover:opacity-85 ${
                  quickFilter === 'overdue' ? 'underline decoration-rose-500 decoration-2 underline-offset-4' : ''
                }`}
              >
                <span className="text-[11px] font-medium text-rose-700 dark:text-rose-300 block">
                  SLA vencido
                </span>
                <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {overview.withOverdue}
                </span>
              </button>
              <button
                type="button"
                onClick={() =>
                  setQuickFilter((prev) => (prev === 'balance' ? 'all' : 'balance'))
                }
                className={`py-2 lg:py-0 lg:pl-4 text-left transition hover:opacity-85 ${
                  quickFilter === 'balance' ? 'underline decoration-emerald-500 decoration-2 underline-offset-4' : ''
                }`}
              >
                <span className="text-[11px] font-medium text-emerald-700 dark:text-emerald-300 block">
                  Saldo livre créditos
                </span>
                <span className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                  {formatCurrency(overview.totalAvailableCredit)}
                </span>
              </button>
            </div>

            <div className="flex flex-col lg:flex-row items-stretch lg:items-center gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar por nome, CNPJ ou código SETA..."
                  className="glass-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={segmentFilter}
                  onChange={(e) => setSegmentFilter(e.target.value)}
                  aria-label="Filtrar por segmento"
                  className="glass-input px-3 py-2 text-xs sm:text-sm"
                >
                  <option value="ALL">Todos os Segmentos</option>
                  {BRAND_SEGMENTS.map((seg) => (
                    <option key={seg} value={seg}>
                      {seg}
                    </option>
                  ))}
                </select>

                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as BrandSortKey)}
                  aria-label="Ordenar marcas"
                  className="glass-input px-3 py-2 text-xs sm:text-sm"
                >
                  <option value="name">Ordem: A–Z</option>
                  <option value="pending">Ordenar: Mais pendências</option>
                  <option value="overdue">Ordenar: Maior atraso SLA</option>
                  <option value="balance">Ordenar: Maior saldo crédito</option>
                  <option value="total">Ordenar: Maior montante total</option>
                </select>

                {hasActiveFilter && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setSegmentFilter('ALL');
                      setQuickFilter('all');
                      setSortBy('name');
                    }}
                    className="apple-btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Limpar</span>
                  </button>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: 'Todas' },
                  { id: 'pending', label: `Com pendências (${overview.withPending})` },
                  { id: 'overdue', label: `SLA vencido (${overview.withOverdue})` },
                  { id: 'balance', label: 'Com saldo de crédito' },
                ] as const
              ).map((item) => {
                const active = quickFilter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setQuickFilter(item.id)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition border tabular-nums ${
                      active
                        ? 'bg-sky-600 text-white border-sky-600 shadow-sm'
                        : 'bg-white/50 dark:bg-white/5 border-slate-300/40 dark:border-white/10 text-slate-600 dark:text-slate-300 hover:bg-white/80 dark:hover:bg-white/10'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>
          </>
        )}
      </div>

      {brands.length === 0 ? (
        <div className="liquid-glass p-12 text-center space-y-3">
          <p className="text-base font-bold">Nenhuma marca de calçados cadastrada</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cadastre seus fabricantes com CNPJ, Código SETA e contatos oficiais para acelerar as tratativas.
          </p>
          {onOpenBrandModal && (
            <button
              type="button"
              onClick={onOpenBrandModal}
              className="apple-btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 mt-1"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Primeira Marca</span>
            </button>
          )}
        </div>
      ) : brandRows.length === 0 ? (
        <div className="liquid-glass p-10 text-center space-y-2">
          <p className="text-base font-bold">Nenhuma marca encontrada</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Ajuste a busca ou os filtros selecionados para visualizar outras marcas.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {brandRows.map(
            ({
              brand: b,
              brandClaims,
              approvedClaims,
              pendingClaims,
              overdueClaims,
              totalVal,
              creditSummary,
              realSla,
            }) => {
              const waHref = getWhatsAppHref(b.whatsapp);
              const repWaHref = getWhatsAppHref(b.repPhone || '');
              const safeWebUrl = getSafeHttpUrl(b.website);
              const hasEmail = Boolean(b.email && b.email.includes('@'));
              const slaIsLate =
                realSla.avgDays !== null && realSla.avgDays > (Number(b.slaDays) || 15);

              return (
                <div
                  key={b.id}
                  className="liquid-glass liquid-glass-hover p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap text-[11px]">
                          <span className="font-semibold text-sky-600 dark:text-sky-400">
                            {b.segment}
                          </span>
                          {b.setaCode && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-mono font-bold">SETA {b.setaCode}</span>
                            </>
                          )}
                        </div>
                        <h3 className="text-lg font-bold mt-0.5 truncate">{b.name}</h3>
                        <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5 inline-flex items-center gap-1.5">
                          <span>
                            CNPJ:{' '}
                            <strong className="text-slate-700 dark:text-slate-200">
                              {b.cnpj || 'Não informado'}
                            </strong>
                          </span>
                          {b.cnpj && (
                            <button
                              type="button"
                              onClick={() => void handleCopyCnpj(b)}
                              title="Copiar CNPJ"
                              aria-label={`Copiar CNPJ de ${b.name}`}
                              className="text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition"
                            >
                              {copiedCnpjId === b.id ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                          )}
                        </p>
                      </div>
                      <div className="text-right shrink-0 space-y-1">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums block">
                          Meta {b.slaDays}d
                        </span>
                        {realSla.avgDays !== null && (
                          <span
                            title={`SLA médio real baseado em ${realSla.sampleSize} tratativa(s) concluída(s) (${realSla.onTimeRate}% no prazo)`}
                            className={`text-[11px] font-bold tabular-nums block ${
                              slaIsLate
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            Real {realSla.avgDays}d
                          </span>
                        )}
                        {overdueClaims.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{overdueClaims.length} atrasada(s)</span>
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Caminho da Tratativa */}
                    <div className="p-3 rounded-2xl bg-slate-900/5 dark:bg-white/5 space-y-1.5 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-slate-500">
                          Caminho da Tratativa:
                        </span>
                        <ChannelBadge channelType={b.channelType} />
                      </div>
                      {b.whatsapp && (
                        <p className="text-slate-700 dark:text-slate-300 truncate flex items-center justify-between gap-2">
                          <span className="truncate">
                            <span className="font-semibold">WhatsApp:</span> {b.whatsapp}
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyContact(`wa-${b.id}`, b.whatsapp, 'WhatsApp')
                              }
                              title="Copiar WhatsApp"
                              aria-label={`Copiar WhatsApp de ${b.name}`}
                              className="text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition"
                            >
                              {copiedContactKey === `wa-${b.id}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {waHref && (
                              <a
                                href={waHref}
                                target="_blank"
                                rel="noopener noreferrer"
                                title="Abrir conversa no WhatsApp"
                                className="text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 font-semibold"
                              >
                                <MessageCircle className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </span>
                        </p>
                      )}
                      {b.email && (
                        <p className="text-slate-700 dark:text-slate-300 truncate flex items-center justify-between gap-2">
                          <span className="truncate">
                            <span className="font-semibold">E-mail:</span> {b.email}
                          </span>
                          <span className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyContact(`em-${b.id}`, b.email, 'E-mail')
                              }
                              title="Copiar E-mail"
                              aria-label={`Copiar e-mail de ${b.name}`}
                              className="text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition"
                            >
                              {copiedContactKey === `em-${b.id}` ? (
                                <Check className="w-3.5 h-3.5 text-emerald-600" />
                              ) : (
                                <Copy className="w-3.5 h-3.5" />
                              )}
                            </button>
                            {hasEmail && (
                              <a
                                href={`mailto:${encodeURIComponent(b.email)}`}
                                title="Enviar e-mail"
                                className="text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 font-semibold"
                              >
                                <Mail className="w-3.5 h-3.5" />
                              </a>
                            )}
                          </span>
                        </p>
                      )}
                      {b.website && (
                        <p className="text-slate-700 dark:text-slate-300 truncate flex items-center justify-between gap-2">
                          <span className="truncate">
                            <span className="font-semibold">Site:</span> {b.website}
                          </span>
                          {safeWebUrl && (
                            <a
                              href={safeWebUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Abrir portal da fabricante"
                              className="text-indigo-600 dark:text-indigo-400 hover:underline inline-flex items-center gap-1 shrink-0 font-semibold"
                            >
                              <ExternalLink className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </p>
                      )}
                      {!b.whatsapp && !b.email && !b.website && (
                        <p className="text-[11px] text-slate-400 italic">
                          Nenhum contato cadastrado. Clique em Editar para completar.
                        </p>
                      )}
                      {(b.repName || b.repPhone) && (
                        <p className="text-slate-700 dark:text-slate-300 pt-1.5 mt-1 border-t border-slate-300/30 dark:border-white/10 truncate flex items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1 truncate">
                            <UserRound className="w-3 h-3 text-slate-500 shrink-0" />
                            <span className="font-semibold">Rep.:</span>{' '}
                            {[b.repName, b.repPhone].filter(Boolean).join(' · ')}
                          </span>
                          {repWaHref && (
                            <a
                              href={repWaHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              title="Chamar representante no WhatsApp"
                              className="text-emerald-600 dark:text-emerald-400 hover:underline inline-flex items-center gap-1 shrink-0 font-semibold"
                            >
                              <MessageCircle className="w-3.5 h-3.5" />
                            </a>
                          )}
                        </p>
                      )}
                    </div>

                    {b.brandNotes && (
                      <div className="p-2.5 rounded-2xl bg-sky-500/8 border border-sky-400/25 text-[11px] text-slate-700 dark:text-slate-200 flex items-start gap-2">
                        <FileText className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                        <span className="leading-snug line-clamp-3">{b.brandNotes}</span>
                      </div>
                    )}

                    {pendingClaims.length > 0 && (
                      <button
                        type="button"
                        onClick={() => onOpenBatchChargeModal(b.id)}
                        className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-amber-400/35 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>Cobrar {pendingClaims.length} Pendência(s) em Lote</span>
                      </button>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-300/40 dark:border-white/10 space-y-3">
                    {creditSummary.availableBalance > 0.01 && (
                      <div className="px-3 py-1.5 rounded-xl bg-indigo-500/10 border border-indigo-400/25 flex items-center justify-between gap-2 text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 tabular-nums">
                        <span>Crédito parado para abater</span>
                        <span>{formatCurrency(creditSummary.availableBalance)}</span>
                      </div>
                    )}

                    <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                      <div>
                        <span className="text-slate-500 block text-[11px]">Aprovadas</span>
                        <span className="font-bold">
                          {approvedClaims.length} de {brandClaims.length}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 block text-[11px]">Saldo Crédito</span>
                        <span className="font-bold text-indigo-600 dark:text-indigo-400">
                          {formatCurrency(creditSummary.availableBalance)}
                        </span>
                      </div>
                      <div className="text-right">
                        <span className="text-slate-500 block text-[11px]">Montante Total</span>
                        <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                          {formatCurrency(totalVal)}
                        </span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onFilterDashboardByBrand(b.id)}
                        className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300"
                      >
                        Ver Tratativas
                      </button>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onEditBrand(b.id)}
                          className="apple-btn-secondary px-3 py-1.5 text-xs font-medium"
                        >
                          Editar
                        </button>
                        {canManageDeletes ? (
                          <button
                            type="button"
                            onClick={() => onDeleteBrand(b.id)}
                            className="apple-btn-secondary px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                          >
                            Excluir
                          </button>
                        ) : (
                          <span
                            title="Somente o administrador da equipe pode excluir marcas"
                            className="px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-slate-400 dark:text-slate-500 border border-slate-300/40 dark:border-white/10 inline-flex items-center gap-1"
                          >
                            <Lock className="w-3 h-3" />
                            <span>ADM</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              );
            }
          )}
        </div>
      )}
    </section>
  );
};

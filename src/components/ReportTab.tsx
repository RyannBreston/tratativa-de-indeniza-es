import React, { useMemo, useState } from 'react';
import { Download, Printer, RotateCcw } from 'lucide-react';
import {
  DEFECT_REASONS,
  PHYSICAL_STATUSES,
  type Brand,
  type Claim,
} from '../types/indemnity';
import {
  formatCurrency,
  formatDateBR,
  getBrandById,
  getClaimSlaInfo,
} from '../utils/storage';
import { StatusBadge } from './Badges';
import { RecoveryVsLossCard } from './RecoveryVsLossCard';
import { TeamProductivityCard } from './TeamProductivityCard';
import { BrandPerformanceCard } from './BrandPerformanceCard';
import { StoreComparisonCard } from './StoreComparisonCard';
import { DefectBreakdownCard } from './DefectBreakdownCard';
import { MonthlyComparisonCard } from './MonthlyComparisonCard';

interface ReportTabProps {
  brands: Brand[];
  claims: Claim[];
  stores: string[];
  reportStatusFilter: string;
  onReportStatusFilterChange: (val: string) => void;
  onNotify: (msg: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}

export const ReportTab: React.FC<ReportTabProps> = ({
  brands,
  claims,
  stores,
  reportStatusFilter,
  onReportStatusFilterChange,
  onNotify,
}) => {
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [originFilter, setOriginFilter] = useState('ALL');
  const [physicalStatusFilter, setPhysicalStatusFilter] = useState('ALL');
  const [defectFilter, setDefectFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const availableDefects = useMemo(() => {
    const set = new Set<string>(DEFECT_REASONS);
    claims.forEach((c) => {
      if (c.reason && c.reason.trim()) set.add(c.reason.trim());
    });
    return Array.from(set);
  }, [claims]);

  const filteredList = useMemo(() => {
    return claims
      .filter((c) => {
        const payMethod = c.paymentMethod || 'Aguardando definição';
        const storeName = c.storeName || 'Loja Principal';
        const originType = c.originType || 'Estoque / Loja';
        const physicalStatus = c.physicalStatus || 'Aguardando coleta na loja';
        if (storeFilter !== 'ALL' && storeName !== storeFilter) return false;
        if (brandFilter !== 'ALL' && c.brandId !== brandFilter) return false;
        if (originFilter !== 'ALL' && originType !== originFilter) return false;
        if (physicalStatusFilter !== 'ALL' && physicalStatus !== physicalStatusFilter) return false;
        if (defectFilter !== 'ALL' && (c.reason || '').trim() !== defectFilter) return false;
        if (reportStatusFilter !== 'ALL' && c.status !== reportStatusFilter) return false;
        if (paymentFilter !== 'ALL' && payMethod !== paymentFilter) return false;
        if (dateFrom && c.date < dateFrom) return false;
        if (dateTo && c.date > dateTo) return false;
        return true;
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [
    claims,
    storeFilter,
    brandFilter,
    originFilter,
    physicalStatusFilter,
    defectFilter,
    reportStatusFilter,
    paymentFilter,
    dateFrom,
    dateTo,
  ]);

  const summary = useMemo(() => {
    const totalVal = filteredList.reduce((s, c) => s + (Number(c.value) || 0), 0);
    const totalPairs = filteredList.reduce(
      (s, c) => s + (Number(c.pairsCount) || 1),
      0
    );
    const approvedList = filteredList.filter(
      (c) => c.status === 'Aprovada' || c.status === 'Paga / Creditada'
    );
    const approvedVal = approvedList.reduce((s, c) => s + (Number(c.value) || 0), 0);
    const nfdCount = filteredList.filter(
      (c) => Boolean(c.nfdFile) || Boolean(c.nfdNumber)
    ).length;

    return { totalVal, totalPairs, approvedVal, nfdCount };
  }, [filteredList]);

  const paymentTypes = [
    'Abatimento em duplicatas pago',
    'Desconto no próximo pedido',
    'Pago em PIX',
    'Aguardando definição',
  ];

  const handleExportCsv = () => {
    if (filteredList.length === 0) {
      onNotify('Não há registros para exportar no filtro atual.', 'warning');
      return;
    }

    const headers = [
      'Protocolo',
      'Loja / Filial',
      'Origem',
      'Cliente',
      'Data',
      'Codigo SETA Item',
      'Marca',
      'CNPJ Fabricante',
      'Codigo SETA Marca',
      'Canal Tratativa',
      'Calcado / Modelo',
      'Numeracao / Grade',
      'Qtd Pares',
      'NF-e Origem',
      'Defeito / Motivo',
      'Destino Fisico',
      'Rastreio',
      'NFD',
      'Forma de Pagamento',
      'Referencia Pagamento',
      'Status',
      'Valor (BRL)',
    ];

    const rows = filteredList.map((c) => {
      const brand = getBrandById(brands, c.brandId);
      return [
        c.protocol,
        c.storeName || 'Loja Principal',
        c.originType || 'Estoque / Loja',
        c.customerName || '',
        formatDateBR(c.date),
        c.setaCode || '',
        brand.name,
        brand.cnpj || '',
        brand.setaCode || '',
        brand.channelType || '',
        c.product,
        c.shoeSize || '',
        c.pairsCount || 1,
        c.originNfe || '',
        c.reason,
        c.physicalStatus || '',
        c.trackingCode || '',
        c.nfdNumber || '',
        c.paymentMethod || 'Aguardando definição',
        c.paymentRef || '',
        c.status,
        Number(c.value || 0).toFixed(2).replace('.', ','),
      ]
        .map((val) => `"${String(val).replace(/"/g, '""')}"`)
        .join(';');
    });

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `relatorio_tratativa_indenizacoes_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify('Relatório CSV exportado com sucesso!', 'success');
  };

  const handlePrintExecutive = () => {
    document.body.classList.remove('print-single-mode');
    window.print();
  };

  const now = new Date();

  const hasActiveFilters =
    storeFilter !== 'ALL' ||
    brandFilter !== 'ALL' ||
    originFilter !== 'ALL' ||
    physicalStatusFilter !== 'ALL' ||
    defectFilter !== 'ALL' ||
    reportStatusFilter !== 'ALL' ||
    paymentFilter !== 'ALL' ||
    Boolean(dateFrom) ||
    Boolean(dateTo);

  const handleClearFilters = () => {
    setStoreFilter('ALL');
    setBrandFilter('ALL');
    setOriginFilter('ALL');
    setPhysicalStatusFilter('ALL');
    setDefectFilter('ALL');
    onReportStatusFilterChange('ALL');
    setPaymentFilter('ALL');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <section className="space-y-6 view-animate">
      {/* Controls (Hidden on Print) */}
      <div className="liquid-glass p-5 sm:p-6 no-print space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h2 className="text-lg sm:text-xl font-bold">
              Relatório Executivo de Tratativa de Indenizações
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Filtre por loja, marca, status, forma de pagamento e período para exportar CSV ou imprimir PDF.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleClearFilters}
                className="apple-btn-secondary px-3.5 py-2 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Limpar Filtros</span>
              </button>
            )}
            <button
              type="button"
              onClick={handleExportCsv}
              className="apple-btn-secondary px-4 py-2 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-4 h-4 text-emerald-600" />
              <span>Exportar CSV</span>
            </button>
            <button
              type="button"
              onClick={handlePrintExecutive}
              className="apple-btn-primary px-4 py-2 text-xs sm:text-sm font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Printer className="w-4 h-4" />
              <span>Imprimir / Salvar PDF</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-2 border-t border-slate-300/40 dark:border-white/10">
          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Origem
            </label>
            <select
              value={originFilter}
              onChange={(e) => setOriginFilter(e.target.value)}
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todas as Origens</option>
              <option value="Estoque / Loja">Estoque / Loja</option>
              <option value="Cliente / Garantia">Garantia CDC (Cliente)</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Loja / Filial
            </label>
            <select
              value={storeFilter}
              onChange={(e) => setStoreFilter(e.target.value)}
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todas as Lojas</option>
              {stores.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Marca
            </label>
            <select
              value={brandFilter}
              onChange={(e) => setBrandFilter(e.target.value)}
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todas as Marcas</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.setaCode ? ` (SETA: ${b.setaCode})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Status
            </label>
            <select
              value={reportStatusFilter}
              onChange={(e) => onReportStatusFilterChange(e.target.value)}
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todos os Status</option>
              <option value="Aprovada">Somente Aprovadas</option>
              <option value="Paga / Creditada">Pagas / Creditadas</option>
              <option value="Em Análise">Em Análise</option>
              <option value="Pendente">Pendentes</option>
              <option value="Recusada">Recusadas</option>
              <option value="Descarte">Descarte</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Destino Físico
            </label>
            <select
              value={physicalStatusFilter}
              onChange={(e) => setPhysicalStatusFilter(e.target.value)}
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todos os Destinos</option>
              {PHYSICAL_STATUSES.map((ps) => (
                <option key={ps} value={ps}>
                  {ps}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Defeito / Motivo
            </label>
            <select
              value={defectFilter}
              onChange={(e) => setDefectFilter(e.target.value)}
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todos os Defeitos</option>
              {availableDefects.map((df) => (
                <option key={df} value={df}>
                  {df}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Forma de Pagamento
            </label>
            <select
              value={paymentFilter}
              onChange={(e) => setPaymentFilter(e.target.value)}
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todas Formas Pgto</option>
              <option value="Abatimento em duplicatas pago">Abatimento em duplicatas pago</option>
              <option value="Desconto no próximo pedido">Desconto no próximo pedido</option>
              <option value="Pago em PIX">Pago em PIX</option>
              <option value="Aguardando definição">Aguardando definição</option>
            </select>
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Data Inicial
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            />
          </div>

          <div>
            <label className="block text-[11px] font-semibold text-slate-500 mb-1">
              Data Final
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            />
          </div>
        </div>
      </div>

      {/* Printable Report Sheet */}
      <div className="liquid-glass p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-slate-300/50 dark:border-white/15">
          <div>
            <p className="text-xs font-bold text-sky-600 dark:text-sky-400">
              Relatório Oficial de Auditoria &amp; Ressarcimento Calçadista
            </p>
            <h3 className="text-xl sm:text-2xl font-extrabold mt-0.5">
              Tratativa de Indenizações — Consolidado
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
              Emitido em {now.toLocaleDateString('pt-BR')} às{' '}
              {now.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })} ·{' '}
              {filteredList.length} registro(s) consolidado(s)
            </p>
          </div>
          <span className="text-xs font-semibold text-slate-600 dark:text-slate-300">
            Sistema SETA · Calçados &amp; NFD
          </span>
        </div>

        {/* Summary KPIs */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="p-4 rounded-2xl bg-slate-900/5 dark:bg-white/5">
            <span className="text-[11px] font-semibold text-slate-500 block">
              Qtd. / Pares
            </span>
            <span className="text-xl font-extrabold mt-0.5 block tabular-nums">
              {filteredList.length} proc. · {summary.totalPairs} par(es)
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-slate-900/5 dark:bg-white/5">
            <span className="text-[11px] font-semibold text-slate-500 block">
              Valor Total Filtrado
            </span>
            <span className="text-xl font-extrabold mt-0.5 block tabular-nums">
              {formatCurrency(summary.totalVal)}
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-emerald-500/10">
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 block">
              Total Aprovado / Pago
            </span>
            <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 block tabular-nums">
              {formatCurrency(summary.approvedVal)}
            </span>
          </div>
          <div className="p-4 rounded-2xl bg-indigo-500/10">
            <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 block">
              NFDs Emitidas
            </span>
            <span className="text-xl font-extrabold text-indigo-600 dark:text-indigo-400 mt-0.5 block tabular-nums">
              {summary.nfdCount} NFD(s)
            </span>
          </div>
        </div>

        {/* Recovery vs Loss Comparison */}
        <RecoveryVsLossCard claims={filteredList} compact />

        {/* Current Month vs Previous Month Comparison */}
        <MonthlyComparisonCard claims={filteredList} />

        {/* Brand Performance Summary */}
        <BrandPerformanceCard brands={brands} claims={filteredList} />

        {/* Store Performance Comparison */}
        <StoreComparisonCard brands={brands} claims={filteredList} stores={stores} />

        {/* Defect Incidence Ranking */}
        <DefectBreakdownCard claims={filteredList} />

        {/* Team Collaborator Productivity */}
        <TeamProductivityCard claims={filteredList} />

        {/* Payment Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {paymentTypes.map((pt) => {
            const subList = filteredList.filter(
              (c) => (c.paymentMethod || 'Aguardando definição') === pt
            );
            const subSum = subList.reduce((s, c) => s + (Number(c.value) || 0), 0);
            return (
              <div
                key={pt}
                className="p-3 rounded-xl border border-slate-300/40 dark:border-white/10 bg-white/40 dark:bg-white/5 flex items-center justify-between gap-2 text-xs"
              >
                <span className="font-semibold truncate">
                  {pt} ({subList.length})
                </span>
                <span className="font-extrabold shrink-0 tabular-nums">
                  {formatCurrency(subSum)}
                </span>
              </div>
            );
          })}
        </div>

        {/* Detailed Table */}
        <div className="overflow-x-auto rounded-2xl border border-slate-300/40 dark:border-white/10">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-900/5 dark:bg-white/5 text-[11px] font-bold text-slate-600 dark:text-slate-300">
                <th className="py-3 px-3.5">Protocolo / Loja</th>
                <th className="py-3 px-3.5">Cód. SETA</th>
                <th className="py-3 px-3.5">Marca / CNPJ</th>
                <th className="py-3 px-3.5">Calçado / Qtd / Defeito</th>
                <th className="py-3 px-3.5">NFD / Físico</th>
                <th className="py-3 px-3.5">Forma de Pagamento</th>
                <th className="py-3 px-3.5">Status / SLA</th>
                <th className="py-3 px-3.5 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200/60 dark:divide-white/10 text-xs sm:text-sm">
              {filteredList.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-slate-500 text-sm">
                    Nenhum registro de indenização disponível para os filtros selecionados.
                  </td>
                </tr>
              ) : (
                filteredList.map((c) => {
                  const brand = getBrandById(brands, c.brandId);
                  const slaInfo = getClaimSlaInfo(c, brand);
                  return (
                    <tr
                      key={c.id}
                      className="print-break-inside hover:bg-white/40 dark:hover:bg-white/5 transition"
                    >
                      <td className="py-3 px-3.5 font-semibold whitespace-nowrap">
                        {c.protocol}
                        <span className="block text-[11px] font-normal text-slate-500 tabular-nums">
                          {c.storeName || 'Loja Principal'} · {formatDateBR(c.date)}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 font-mono text-xs font-bold whitespace-nowrap">
                        {c.setaCode || '—'}
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="font-semibold">{brand.name}</div>
                        <div className="text-[11px] font-mono text-slate-500">
                          {brand.cnpj ? `CNPJ: ${brand.cnpj}` : 'CNPJ não inf.'}
                        </div>
                      </td>
                      <td className="py-3 px-3.5">
                        <div className="font-medium">{c.product}</div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {c.pairsCount || 1} par(es)
                          {c.shoeSize ? ` · Grade: ${c.shoeSize}` : ''} · {c.reason}
                        </div>
                      </td>
                      <td className="py-3 px-3.5 text-xs">
                        <span className="font-semibold block">
                          {c.nfdNumber || 'Sem NFD'}
                        </span>
                        <span className="text-[11px] text-slate-500 block">
                          {c.physicalStatus || 'Aguardando coleta'}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-xs">
                        <div className="font-semibold">
                          {c.paymentMethod || 'Aguardando definição'}
                        </div>
                        {c.paymentRef && (
                          <div className="text-[11px] text-slate-500">
                            Ref.: {c.paymentRef}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3.5">
                        <StatusBadge status={c.status} />
                        <span className="block text-[10px] text-slate-500 mt-1 tabular-nums">
                          {slaInfo.label}
                        </span>
                      </td>
                      <td className="py-3 px-3.5 text-right font-bold whitespace-nowrap tabular-nums">
                        {formatCurrency(c.value)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
};

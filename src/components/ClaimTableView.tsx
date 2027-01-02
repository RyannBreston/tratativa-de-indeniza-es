import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  Check,
  Eye,
  MessageCircle,
  Printer,
  Receipt,
} from 'lucide-react';
import type { Brand, Claim } from '../types/indemnity';
import {
  formatCurrency,
  formatDateBR,
  getClaimLotAlertCount,
  getClaimSlaInfo,
  UNKNOWN_BRAND_FALLBACK,
} from '../utils/storage';
import { SlaBadge, StatusBadge } from './Badges';

type SortColumn = 'date' | 'brand' | 'store' | 'value' | 'status' | 'sla';

interface ClaimTableViewProps {
  claims: Claim[];
  brands: Brand[];
  skuMap: Record<string, number>;
  selectedIdSet: Set<string>;
  activeClaimId: string | null;
  onToggleSelect: (claimId: string) => void;
  onSelectAll: () => void;
  onClearSelection: () => void;
  onOpenDetail: (claimId: string) => void;
  onSendWhatsApp: (claimId: string) => void;
  onPrintBoxLabel: (claimId: string) => void;
}

const ClaimTableViewInner: React.FC<ClaimTableViewProps> = ({
  claims,
  brands,
  skuMap,
  selectedIdSet,
  activeClaimId,
  onToggleSelect,
  onSelectAll,
  onClearSelection,
  onOpenDetail,
  onSendWhatsApp,
  onPrintBoxLabel,
}) => {
  const [sortCol, setSortCol] = useState<SortColumn>('date');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const handleSort = (col: SortColumn) => {
    if (sortCol === col) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortCol(col);
      setSortDir(col === 'value' || col === 'date' || col === 'sla' ? 'desc' : 'asc');
    }
  };

  const brandMap = useMemo(() => {
    const map = new Map<string, Brand>();
    for (const b of brands) {
      map.set(b.id, b);
    }
    return map;
  }, [brands]);

  const rows = useMemo(() => {
    const mapped = claims.map((claim) => {
      const brand = brandMap.get(claim.brandId) ?? UNKNOWN_BRAND_FALLBACK;
      const slaInfo = getClaimSlaInfo(claim, brand);
      const lotCount = getClaimLotAlertCount(claim, skuMap);
      return { claim, brand, slaInfo, lotCount };
    });

    const mult = sortDir === 'asc' ? 1 : -1;
    return mapped.sort((a, b) => {
      if (sortCol === 'brand') {
        return a.brand.name.localeCompare(b.brand.name) * mult;
      }
      if (sortCol === 'store') {
        return (a.claim.storeName || 'Loja Principal').localeCompare(b.claim.storeName || 'Loja Principal') * mult;
      }
      if (sortCol === 'value') {
        return ((Number(a.claim.value) || 0) - (Number(b.claim.value) || 0)) * mult;
      }
      if (sortCol === 'status') {
        return a.claim.status.localeCompare(b.claim.status) * mult;
      }
      if (sortCol === 'sla') {
        const scoreA = a.slaInfo.isOverdue
          ? 1000 + a.slaInfo.overdueDays
          : a.slaInfo.isDueToday
            ? 500
            : a.slaInfo.daysLeft > 0
              ? 100 - a.slaInfo.daysLeft
              : -1;
        const scoreB = b.slaInfo.isOverdue
          ? 1000 + b.slaInfo.overdueDays
          : b.slaInfo.isDueToday
            ? 500
            : b.slaInfo.daysLeft > 0
              ? 100 - b.slaInfo.daysLeft
              : -1;
        return (scoreA - scoreB) * mult;
      }
      return (a.claim.date || '').localeCompare(b.claim.date || '') * mult;
    });
  }, [claims, brandMap, skuMap, sortCol, sortDir]);

  const tableTotals = useMemo(() => {
    let totalValue = 0;
    let totalPairs = 0;
    let overdueCount = 0;
    let missingNfdCount = 0;
    for (const { claim, slaInfo } of rows) {
      totalValue += Number(claim.value) || 0;
      totalPairs += Number(claim.pairsCount) || 1;
      if (slaInfo.isOverdue) overdueCount += 1;
      if (
        (claim.status === 'Aprovada' || claim.status === 'Paga / Creditada') &&
        !claim.nfdNumber &&
        !claim.nfdFile
      ) {
        missingNfdCount += 1;
      }
    }
    return { totalValue, totalPairs, overdueCount, missingNfdCount };
  }, [rows]);

  const allSelected =
    claims.length > 0 && claims.every((c) => selectedIdSet.has(c.id));

  const renderSortIcon = (col: SortColumn) => {
    if (sortCol !== col) {
      return <ArrowUpDown className="w-3 h-3 opacity-40" />;
    }
    return sortDir === 'asc' ? (
      <ArrowUp className="w-3 h-3 text-sky-600 dark:text-sky-400" />
    ) : (
      <ArrowDown className="w-3 h-3 text-sky-600 dark:text-sky-400" />
    );
  };

  if (claims.length === 0) {
    return (
      <div className="liquid-glass p-10 text-center space-y-2">
        <p className="text-base font-bold">Nenhuma tratativa para exibir na tabela</p>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Ajuste a busca ou os filtros acima para visualizar os registros.
        </p>
      </div>
    );
  }

  return (
    <div className="liquid-glass overflow-hidden view-animate">
      <div className="overflow-x-auto touch-scroll-x lg:max-h-[70vh] lg:overflow-y-auto">
        <table className="w-full text-left border-collapse text-xs">
          <thead className="sticky top-0 z-10 backdrop-blur-md">
            <tr className="bg-slate-100/90 dark:bg-slate-900/90 border-b border-slate-300/45 dark:border-white/10 text-[11px] font-bold text-slate-600 dark:text-slate-300">
              <th className="py-2.5 pl-4 pr-2 w-10">
                <button
                  type="button"
                  onClick={() => (allSelected ? onClearSelection() : onSelectAll())}
                  aria-pressed={allSelected}
                  aria-label={allSelected ? 'Desmarcar todas' : 'Selecionar todas'}
                  className="p-1.5 -m-1.5 inline-flex items-center justify-center"
                >
                  <span
                    className={`w-4 h-4 rounded flex items-center justify-center border transition ${
                      allSelected
                        ? 'bg-sky-500 border-sky-500 text-white'
                        : 'bg-white/70 dark:bg-slate-900/60 border-slate-300 dark:border-white/25 text-transparent hover:border-sky-400'
                    }`}
                  >
                    <Check className="w-3 h-3 stroke-[3]" />
                  </span>
                </button>
              </th>
              <th className="py-2.5 px-2 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('date')}
                  className="inline-flex items-center gap-1 hover:text-sky-600 dark:hover:text-sky-400 transition"
                >
                  <span>Protocolo / Data</span>
                  {renderSortIcon('date')}
                </button>
              </th>
              <th className="py-2.5 px-2 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('brand')}
                  className="inline-flex items-center gap-1 hover:text-sky-600 dark:hover:text-sky-400 transition"
                >
                  <span>Marca / Produto</span>
                  {renderSortIcon('brand')}
                </button>
              </th>
              <th className="py-2.5 px-2 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('store')}
                  className="inline-flex items-center gap-1 hover:text-sky-600 dark:hover:text-sky-400 transition"
                >
                  <span>Loja</span>
                  {renderSortIcon('store')}
                </button>
              </th>
              <th className="py-2.5 px-2 whitespace-nowrap hidden xl:table-cell">
                Defeito
              </th>
              <th className="py-2.5 px-2 whitespace-nowrap hidden lg:table-cell">
                NFD / Pgto
              </th>
              <th className="py-2.5 px-2 text-right whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('value')}
                  className="inline-flex items-center gap-1 hover:text-sky-600 dark:hover:text-sky-400 transition"
                >
                  <span>Valor / Pares</span>
                  {renderSortIcon('value')}
                </button>
              </th>
              <th className="py-2.5 px-2 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('status')}
                  className="inline-flex items-center gap-1 hover:text-sky-600 dark:hover:text-sky-400 transition"
                >
                  <span>Status</span>
                  {renderSortIcon('status')}
                </button>
              </th>
              <th className="py-2.5 px-2 whitespace-nowrap">
                <button
                  type="button"
                  onClick={() => handleSort('sla')}
                  className="inline-flex items-center gap-1 hover:text-sky-600 dark:hover:text-sky-400 transition"
                >
                  <span>SLA</span>
                  {renderSortIcon('sla')}
                </button>
              </th>
              <th className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap">
                Ações
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-300/25 dark:divide-white/5">
            {rows.map(({ claim: c, brand, slaInfo, lotCount }) => {
              const isSelected = selectedIdSet.has(c.id);
              const isActive = activeClaimId === c.id;
              return (
                <tr
                  key={c.id}
                  onClick={() => onOpenDetail(c.id)}
                  className={`cursor-pointer transition-colors ${
                    isSelected
                      ? 'bg-sky-500/12 dark:bg-sky-500/15'
                      : isActive
                        ? 'bg-sky-500/8 dark:bg-white/10'
                        : 'hover:bg-white/55 dark:hover:bg-white/5'
                  }`}
                >
                  <td
                    className="py-2.5 pl-4 pr-2"
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleSelect(c.id);
                    }}
                  >
                    <button
                      type="button"
                      aria-pressed={isSelected}
                      aria-label={`Selecionar ${c.protocol}`}
                      className="p-1.5 -m-1.5 inline-flex items-center justify-center"
                    >
                      <span
                        className={`w-4 h-4 rounded flex items-center justify-center border transition ${
                          isSelected
                            ? 'bg-sky-500 border-sky-500 text-white'
                            : 'bg-white/70 dark:bg-slate-900/60 border-slate-300 dark:border-white/25 text-transparent hover:border-sky-400'
                        }`}
                      >
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    </button>
                  </td>

                  <td className="py-2.5 px-2 whitespace-nowrap">
                    <div className="font-mono font-bold text-sky-700 dark:text-sky-300 flex items-center gap-1.5">
                      <span>{c.protocol}</span>
                      {c.nfdNumber && (
                        <span title={`NFD ${c.nfdNumber}`}>
                          <Receipt className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      {formatDateBR(c.date)}
                    </div>
                  </td>

                  <td className="py-2.5 px-2 min-w-[200px] max-w-[280px]">
                    <div className="font-bold text-slate-900 dark:text-white truncate">
                      {brand.name}
                      {c.setaCode && (
                        <span className="ml-1.5 font-mono text-[10px] font-normal text-slate-500">
                          {c.setaCode}
                        </span>
                      )}
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate flex items-center gap-1.5">
                      <span className="truncate">{c.product}</span>
                      {lotCount >= 3 && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-orange-500/20 text-orange-800 dark:text-orange-300 shrink-0 leading-none">
                          Lote ({lotCount})
                        </span>
                      )}
                      {c.deleteRequested && (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-500/20 text-rose-700 dark:text-rose-300 shrink-0 leading-none">
                          Excl.
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="py-2.5 px-2 whitespace-nowrap text-slate-600 dark:text-slate-300 font-medium">
                    {c.storeName || 'Loja Principal'}
                  </td>

                  <td className="py-2.5 px-2 max-w-[190px] truncate text-slate-600 dark:text-slate-300 hidden xl:table-cell">
                    {c.reason}
                  </td>

                  <td className="py-2.5 px-2 whitespace-nowrap hidden lg:table-cell">
                    <div className="flex flex-col gap-0.5 max-w-[160px]">
                      <span
                        className={`text-[11px] truncate ${
                          c.nfdNumber || c.nfdFile
                            ? 'font-semibold text-indigo-700 dark:text-indigo-300'
                            : c.status === 'Aprovada' || c.status === 'Paga / Creditada'
                              ? 'font-semibold text-amber-800 dark:text-amber-300'
                              : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {c.nfdNumber ? `NFD ${c.nfdNumber}` : c.nfdFile ? 'NFD anexada' : 'Sem NFD'}
                      </span>
                      <span className="text-[10px] text-slate-500 dark:text-slate-400 truncate flex items-center gap-1">
                        <span className="truncate">
                          {c.paymentMethod && c.paymentMethod !== 'Aguardando definição'
                            ? c.paymentMethod
                            : 'Pgto pendente'}
                        </span>
                        {c.paymentFile && (
                          <span
                            title={`Comprovante anexado: ${c.paymentFile.name}`}
                            className="shrink-0 text-[9px] font-bold text-emerald-700 dark:text-emerald-300 bg-emerald-500/12 border border-emerald-400/30 rounded px-1 py-0.5 leading-none"
                          >
                            PIX/Dup
                          </span>
                        )}
                      </span>
                    </div>
                  </td>

                  <td className="py-2.5 px-2 text-right whitespace-nowrap tabular-nums">
                    <div className="font-extrabold text-emerald-700 dark:text-emerald-300">
                      {formatCurrency(c.value)}
                    </div>
                    <div className="text-[10px] text-slate-500">
                      {c.pairsCount || 1} par(es)
                    </div>
                  </td>

                  <td className="py-2.5 px-2 whitespace-nowrap">
                    <StatusBadge status={c.status} />
                  </td>

                  <td className="py-2.5 px-2 whitespace-nowrap">
                    <SlaBadge slaInfo={slaInfo} />
                  </td>

                  <td
                    className="py-2.5 pl-2 pr-4 text-right whitespace-nowrap"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="inline-flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => onOpenDetail(c.id)}
                        title="Ver detalhes"
                        aria-label={`Ver detalhes de ${c.protocol}`}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-sky-500/15 text-sky-700 dark:text-sky-300 transition"
                      >
                        <Eye className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onSendWhatsApp(c.id)}
                        title={slaInfo.isOverdue ? 'Cobrar vencida no WhatsApp' : 'Enviar WhatsApp'}
                        aria-label={`Enviar WhatsApp de ${c.protocol}`}
                        className={
                          slaInfo.isOverdue
                            ? 'h-8 px-2.5 rounded-lg inline-flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold shadow-sm shadow-emerald-600/20 transition'
                            : 'w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 transition'
                        }
                      >
                        <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                        {slaInfo.isOverdue && <span>Cobrar</span>}
                      </button>
                      <button
                        type="button"
                        onClick={() => onPrintBoxLabel(c.id)}
                        title="Imprimir etiqueta da caixa"
                        aria-label={`Imprimir etiqueta de ${c.protocol}`}
                        className="w-8 h-8 rounded-lg inline-flex items-center justify-center hover:bg-slate-500/15 text-slate-600 dark:text-slate-300 transition"
                      >
                        <Printer className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="px-4 py-2.5 bg-slate-900/4 dark:bg-white/4 border-t border-slate-300/35 dark:border-white/10 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-300">
        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 tabular-nums">
          <span className="font-semibold text-slate-800 dark:text-slate-100">
            {rows.length} tratativa(s)
          </span>
          <span aria-hidden="true">·</span>
          <span>{tableTotals.totalPairs} par(es)</span>
          {tableTotals.overdueCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-rose-600 dark:text-rose-400">
                {tableTotals.overdueCount} vencida(s)
              </span>
            </>
          )}
          {tableTotals.missingNfdCount > 0 && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-semibold text-amber-700 dark:text-amber-300">
                {tableTotals.missingNfdCount} aprovada(s) sem NFD
              </span>
            </>
          )}
        </div>
        <div className="font-extrabold text-xs text-emerald-700 dark:text-emerald-300 tabular-nums">
          Total: {formatCurrency(tableTotals.totalValue)}
        </div>
      </div>
    </div>
  );
};

export const ClaimTableView = React.memo(ClaimTableViewInner);

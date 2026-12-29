import React, { useMemo } from 'react';
import { Tag } from 'lucide-react';
import type { Brand, Claim } from '../types/indemnity';
import { formatCurrency, getBrandById, getBrandRealSlaStats } from '../utils/storage';

interface BrandPerformanceCardProps {
  brands: Brand[];
  claims: Claim[];
}

interface BrandSummaryRow {
  brandId: string;
  name: string;
  setaCode: string;
  slaGoal: number;
  realAvgSla: number | null;
  realSlaSample: number;
  count: number;
  pairs: number;
  pendingCount: number;
  recoveredCount: number;
  lossCount: number;
  totalValue: number;
  recoveredValue: number;
  approvalRate: number;
}

export const BrandPerformanceCard: React.FC<BrandPerformanceCardProps> = ({
  brands,
  claims,
}) => {
  const { rows, maxValue } = useMemo(() => {
    const map = new Map<string, BrandSummaryRow>();

    for (const c of claims) {
      const brand = getBrandById(brands, c.brandId);
      const key = c.brandId || 'unknown';
      let row = map.get(key);
      if (!row) {
        const slaStats = getBrandRealSlaStats(brand, claims);
        row = {
          brandId: key,
          name: brand.name,
          setaCode: brand.setaCode || '',
          slaGoal: Number(brand.slaDays) || 15,
          realAvgSla: slaStats.avgDays,
          realSlaSample: slaStats.sampleSize,
          count: 0,
          pairs: 0,
          pendingCount: 0,
          recoveredCount: 0,
          lossCount: 0,
          totalValue: 0,
          recoveredValue: 0,
          approvalRate: 0,
        };
        map.set(key, row);
      }

      const val = Number(c.value) || 0;
      const pairs = Number(c.pairsCount) || 1;
      row.count += 1;
      row.pairs += pairs;
      row.totalValue += val;

      if (c.status === 'Aprovada' || c.status === 'Paga / Creditada') {
        row.recoveredCount += 1;
        row.recoveredValue += val;
      } else if (c.status === 'Recusada' || c.status === 'Descarte') {
        row.lossCount += 1;
      } else {
        row.pendingCount += 1;
      }
    }

    const list = Array.from(map.values())
      .map((r) => {
        const finalized = r.recoveredCount + r.lossCount;
        return {
          ...r,
          approvalRate:
            finalized > 0 ? Math.round((r.recoveredCount / finalized) * 100) : 0,
        };
      })
      .sort((a, b) => b.totalValue - a.totalValue || b.count - a.count);

    const max = Math.max(...list.map((r) => r.totalValue), 1);
    return { rows: list, maxValue: max };
  }, [brands, claims]);

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/4 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 mt-0.5">
            <Tag className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold">Resumo por Marca / Fabricante</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Volume solicitado, aprovações, recusas/descartes e taxa de aprovação por marca (filtro atual)
            </p>
          </div>
        </div>

        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
          {rows.length} marca(s)
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
          Nenhuma tratativa no filtro atual para consolidar por marca.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300/40 dark:border-white/10 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3">Marca / SETA</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Proc. / Pares</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Pendentes</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Aprov./Pagas</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Recus./Desc.</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Recuperado</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">SLA (Real/Meta)</th>
                <th className="py-2 pl-2 text-right whitespace-nowrap">Taxa Aprov.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300/25 dark:divide-white/5">
              {rows.map((row) => {
                const barWidth = Math.max(
                  4,
                  Math.round((row.totalValue / maxValue) * 100)
                );
                return (
                  <tr
                    key={row.brandId}
                    className="hover:bg-white/45 dark:hover:bg-white/5 transition-colors"
                  >
                    <td className="py-2.5 pr-3 min-w-[180px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {row.name}
                          {row.setaCode && (
                            <span className="ml-1.5 font-mono text-[10px] font-normal text-slate-500">
                              SETA {row.setaCode}
                            </span>
                          )}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {formatCurrency(row.totalValue)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-900/8 dark:bg-white/10 overflow-hidden mt-1">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-sky-500 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap">
                      <span className="font-bold">{row.count}</span>
                      <span className="text-slate-500"> · {row.pairs}p</span>
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-amber-700 dark:text-amber-300 font-semibold">
                      {row.pendingCount}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-emerald-700 dark:text-emerald-300 font-semibold">
                      {row.recoveredCount}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-rose-600 dark:text-rose-400 font-semibold">
                      {row.lossCount}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums font-bold text-emerald-700 dark:text-emerald-300">
                      {formatCurrency(row.recoveredValue)}
                    </td>
                    <td
                      title={
                        row.realSlaSample > 0
                          ? `Média de ${row.realAvgSla}d úteis em ${row.realSlaSample} tratativa(s) concluída(s)`
                          : 'Nenhuma tratativa concluída com data válida'
                      }
                      className="py-2.5 px-2 text-right tabular-nums whitespace-nowrap font-semibold"
                    >
                      {row.realAvgSla !== null ? (
                        <span
                          className={
                            row.realAvgSla > row.slaGoal
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-300'
                          }
                        >
                          {row.realAvgSla}d
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                      <span className="text-slate-400"> / {row.slaGoal}d</span>
                    </td>
                    <td className="py-2.5 pl-2 text-right tabular-nums font-bold">
                      {row.recoveredCount + row.lossCount > 0
                        ? `${row.approvalRate}%`
                        : '—'}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

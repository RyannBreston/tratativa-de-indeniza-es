import React, { useMemo } from 'react';
import { AlertCircle } from 'lucide-react';
import type { Claim } from '../types/indemnity';
import { formatCurrency } from '../utils/storage';

interface DefectBreakdownCardProps {
  claims: Claim[];
}

interface DefectRow {
  reason: string;
  count: number;
  pairs: number;
  recoveredCount: number;
  lossCount: number;
  totalValue: number;
  approvalRate: number;
}

export const DefectBreakdownCard: React.FC<DefectBreakdownCardProps> = ({
  claims,
}) => {
  const { rows, maxCount } = useMemo(() => {
    const map = new Map<string, DefectRow>();

    for (const c of claims) {
      const label = (c.reason || 'Não informado').trim();
      let row = map.get(label);
      if (!row) {
        row = {
          reason: label,
          count: 0,
          pairs: 0,
          recoveredCount: 0,
          lossCount: 0,
          totalValue: 0,
          approvalRate: 0,
        };
        map.set(label, row);
      }

      const val = Number(c.value) || 0;
      const pairs = Number(c.pairsCount) || 1;
      row.count += 1;
      row.pairs += pairs;
      row.totalValue += val;

      if (c.status === 'Aprovada' || c.status === 'Paga / Creditada') {
        row.recoveredCount += 1;
      } else if (c.status === 'Recusada' || c.status === 'Descarte') {
        row.lossCount += 1;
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
      .sort((a, b) => b.count - a.count || b.totalValue - a.totalValue);

    const max = Math.max(...list.map((r) => r.count), 1);
    return { rows: list, maxCount: max };
  }, [claims]);

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/4 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-amber-500/15 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0 mt-0.5">
            <AlertCircle className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold">Ranking por Defeito / Motivo</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Incidência dos defeitos registrados, pares afetados, valor e taxa de aprovação (filtro atual)
            </p>
          </div>
        </div>

        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
          {rows.length} tipo(s)
        </span>
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
          Nenhuma tratativa no filtro atual para consolidar por defeito.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300/40 dark:border-white/10 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3">Defeito / Motivo</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Ocorrências</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Pares</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Aprov./Pagas</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Recus./Desc.</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Valor Total</th>
                <th className="py-2 pl-2 text-right whitespace-nowrap">Taxa Aprov.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300/25 dark:divide-white/5">
              {rows.map((row) => {
                const barWidth = Math.max(
                  4,
                  Math.round((row.count / maxCount) * 100)
                );
                return (
                  <tr
                    key={row.reason}
                    className="hover:bg-white/45 dark:hover:bg-white/5 transition-colors"
                  >
                    <td className="py-2.5 pr-3 min-w-[200px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {row.reason}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-900/8 dark:bg-white/10 overflow-hidden mt-1">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-amber-500 to-rose-500 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                          style={{ width: `${barWidth}%` }}
                        />
                      </div>
                    </td>
                    <td className="py-2.5 px-2 text-right font-bold tabular-nums">
                      {row.count}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {row.pairs}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums font-semibold text-emerald-700 dark:text-emerald-300">
                      {row.recoveredCount}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums font-semibold text-rose-600 dark:text-rose-400">
                      {row.lossCount}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums font-bold">
                      {formatCurrency(row.totalValue)}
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

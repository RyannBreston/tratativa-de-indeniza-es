import React, { useMemo } from 'react';
import { TrendingUp, TrendingDown, Clock } from 'lucide-react';
import type { Claim } from '../types/indemnity';
import { formatCurrency } from '../utils/storage';

interface RecoveryVsLossCardProps {
  claims: Claim[];
  compact?: boolean;
}

export const RecoveryVsLossCard: React.FC<RecoveryVsLossCardProps> = ({
  claims,
  compact = false,
}) => {
  const stats = useMemo(() => {
    const recovered = claims.filter(
      (c) => c.status === 'Aprovada' || c.status === 'Paga / Creditada'
    );
    const refused = claims.filter((c) => c.status === 'Recusada');
    const discarded = claims.filter((c) => c.status === 'Descarte');
    const inProgress = claims.filter(
      (c) => c.status === 'Em Análise' || c.status === 'Pendente'
    );

    const sumVal = (list: Claim[]) =>
      list.reduce((s, c) => s + (Number(c.value) || 0), 0);
    const sumPairs = (list: Claim[]) =>
      list.reduce((s, c) => s + (Number(c.pairsCount) || 1), 0);

    const recoveredValue = sumVal(recovered);
    const refusedValue = sumVal(refused);
    const discardedValue = sumVal(discarded);
    const lossValue = refusedValue + discardedValue;
    const inProgressValue = sumVal(inProgress);

    const recoveredPairs = sumPairs(recovered);
    const refusedPairs = sumPairs(refused);
    const discardedPairs = sumPairs(discarded);
    const lossPairs = refusedPairs + discardedPairs;
    const inProgressPairs = sumPairs(inProgress);

    const finalizedValue = recoveredValue + lossValue;
    const totalValue = finalizedValue + inProgressValue;

    const recoveredOfTotalPct =
      totalValue > 0 ? (recoveredValue / totalValue) * 100 : 0;
    const lossOfTotalPct = totalValue > 0 ? (lossValue / totalValue) * 100 : 0;
    const inProgressOfTotalPct =
      totalValue > 0 ? (inProgressValue / totalValue) * 100 : 0;

    const recoveryRate =
      finalizedValue > 0
        ? Math.round((recoveredValue / finalizedValue) * 100)
        : 0;
    const lossRate = finalizedValue > 0 ? 100 - recoveryRate : 0;

    return {
      recoveredCount: recovered.length,
      recoveredValue,
      recoveredPairs,
      refusedCount: refused.length,
      refusedValue,
      refusedPairs,
      discardedCount: discarded.length,
      discardedValue,
      discardedPairs,
      lossCount: refused.length + discarded.length,
      lossValue,
      lossPairs,
      inProgressCount: inProgress.length,
      inProgressValue,
      inProgressPairs,
      finalizedValue,
      totalValue,
      recoveredOfTotalPct,
      lossOfTotalPct,
      inProgressOfTotalPct,
      recoveryRate,
      lossRate,
    };
  }, [claims]);

  return (
    <div
      className={
        compact
          ? 'p-4 sm:p-5 rounded-xl bg-slate-50/70 dark:bg-white/4 border border-slate-200/80 dark:border-white/10 space-y-4'
          : 'liquid-glass p-5 space-y-4'
      }
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className={compact ? 'text-sm font-bold text-slate-900 dark:text-white' : 'text-sm sm:text-base font-bold text-slate-900 dark:text-white'}>
            Recuperado vs perda
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Comparativo entre indenizações recuperadas e prejuízos encerrados
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold tabular-nums">
          <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-300">
            <TrendingUp className="w-3.5 h-3.5" />
            <span>Recuperação: {stats.recoveryRate}%</span>
          </span>
          <span aria-hidden="true" className="text-slate-300 dark:text-slate-600">·</span>
          <span className="inline-flex items-center gap-1 text-rose-700 dark:text-rose-300">
            <TrendingDown className="w-3.5 h-3.5" />
            <span>Perda: {stats.lossRate}%</span>
          </span>
        </div>
      </div>

      {/* Stacked comparison bar */}
      <div className="space-y-1.5">
        <div className="w-full h-2.5 rounded-full bg-slate-900/6 dark:bg-white/10 overflow-hidden flex gap-0.5">
          {stats.totalValue === 0 ? (
            <div className="h-full w-full bg-slate-300/40 dark:bg-white/10" />
          ) : (
            <>
              {stats.recoveredOfTotalPct > 0 && (
                <div
                  className="h-full bg-emerald-600 dark:bg-emerald-500 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${stats.recoveredOfTotalPct}%` }}
                  title={`Recuperado: ${formatCurrency(stats.recoveredValue)} (${Math.round(stats.recoveredOfTotalPct)}%)`}
                />
              )}
              {stats.inProgressOfTotalPct > 0 && (
                <div
                  className="h-full bg-amber-500 dark:bg-amber-400 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${stats.inProgressOfTotalPct}%` }}
                  title={`Em andamento: ${formatCurrency(stats.inProgressValue)} (${Math.round(stats.inProgressOfTotalPct)}%)`}
                />
              )}
              {stats.lossOfTotalPct > 0 && (
                <div
                  className="h-full bg-rose-600 dark:bg-rose-500 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${stats.lossOfTotalPct}%` }}
                  title={`Perda (Recusada + Descarte): ${formatCurrency(stats.lossValue)} (${Math.round(stats.lossOfTotalPct)}%)`}
                />
              )}
            </>
          )}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
          <span>
            Base finalizada: <strong className="text-slate-700 dark:text-slate-200 font-semibold">{formatCurrency(stats.finalizedValue)}</strong>
          </span>
          <span>
            Total geral: <strong className="text-slate-700 dark:text-slate-200 font-semibold">{formatCurrency(stats.totalValue)}</strong>
          </span>
        </div>
      </div>

      {/* Breakdown strip divided with hairlines (no nested boxed cards) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 dark:divide-white/10 pt-3 border-t border-slate-200/80 dark:border-white/10">
        <div className="py-2 sm:py-0 sm:pr-4 space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-700 dark:text-emerald-300">
            <TrendingUp className="w-3.5 h-3.5 shrink-0" />
            <span>Recuperado</span>
          </div>
          <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(stats.recoveredValue)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.recoveredCount} proc. · {stats.recoveredPairs} par(es) · {Math.round(stats.recoveredOfTotalPct)}%
          </p>
        </div>

        <div className="py-2 sm:py-0 sm:px-4 space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-amber-700 dark:text-amber-300">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>Em análise / pendente</span>
          </div>
          <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(stats.inProgressValue)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            {stats.inProgressCount} proc. · {stats.inProgressPairs} par(es) · {Math.round(stats.inProgressOfTotalPct)}%
          </p>
        </div>

        <div className="py-2 sm:py-0 sm:pl-4 space-y-0.5">
          <div className="flex items-center gap-1.5 text-xs font-medium text-rose-700 dark:text-rose-300">
            <TrendingDown className="w-3.5 h-3.5 shrink-0" />
            <span>Perda (recusada / descarte)</span>
          </div>
          <p className="text-lg font-bold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(stats.lossValue)}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
            Rec.: {formatCurrency(stats.refusedValue)} · Desc.: {formatCurrency(stats.discardedValue)}
          </p>
        </div>
      </div>
    </div>
  );
};

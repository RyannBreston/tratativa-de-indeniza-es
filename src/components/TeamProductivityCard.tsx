import React, { useMemo } from 'react';
import { Users, MessageSquareText } from 'lucide-react';
import type { Claim } from '../types/indemnity';
import { formatCurrency } from '../utils/storage';

interface TeamProductivityCardProps {
  claims: Claim[];
}

interface CollaboratorRow {
  name: string;
  count: number;
  pairs: number;
  recoveredCount: number;
  lossCount: number;
  inProgressCount: number;
  totalValue: number;
  recoveredValue: number;
  commentsCount: number;
  recoveryRate: number;
}

export const TeamProductivityCard: React.FC<TeamProductivityCardProps> = ({
  claims,
}) => {
  const { rows, maxCount, totalComments } = useMemo(() => {
    const map = new Map<string, CollaboratorRow>();

    const ensureRow = (rawName: string): CollaboratorRow => {
      const clean = rawName.trim() || 'Não informado';
      const key = clean.toLowerCase();
      let existing = map.get(key);
      if (!existing) {
        existing = {
          name: clean,
          count: 0,
          pairs: 0,
          recoveredCount: 0,
          lossCount: 0,
          inProgressCount: 0,
          totalValue: 0,
          recoveredValue: 0,
          commentsCount: 0,
          recoveryRate: 0,
        };
        map.set(key, existing);
      }
      return existing;
    };

    let allComments = 0;

    for (const c of claims) {
      const ownerLabel = (c.requester || c.updatedByName || 'Não informado').trim();
      const row = ensureRow(ownerLabel);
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
        row.inProgressCount += 1;
      }

      if (Array.isArray(c.timeline)) {
        for (const entry of c.timeline) {
          const text = String(entry?.text || '');
          const bracketMatch = text.match(/^\[([^\]]{1,60})\]:\s+/);
          if (bracketMatch) {
            const author = bracketMatch[1].trim();
            if (author) {
              ensureRow(author).commentsCount += 1;
              allComments += 1;
            }
          }
        }
      }
    }

    const list = Array.from(map.values())
      .map((r) => {
        const finalizedCount = r.recoveredCount + r.lossCount;
        return {
          ...r,
          recoveryRate:
            finalizedCount > 0
              ? Math.round((r.recoveredCount / finalizedCount) * 100)
              : 0,
        };
      })
      .sort(
        (a, b) =>
          b.count - a.count ||
          b.recoveredValue - a.recoveredValue ||
          b.commentsCount - a.commentsCount
      );

    const max = Math.max(...list.map((r) => r.count), 1);
    return { rows: list, maxCount: max, totalComments: allComments };
  }, [claims]);

  return (
    <div className="p-4 sm:p-5 rounded-2xl bg-slate-900/4 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0 mt-0.5">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-sm font-bold">
              Produtividade por Colaborador
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Volume de tratativas, recuperação e comentários registrados no histórico (filtro atual)
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums">
          <span>{rows.length} colaborador(es)</span>
          <span className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300">
            <MessageSquareText className="w-3.5 h-3.5" />
            <span>{totalComments} comentário(s)</span>
          </span>
        </div>
      </div>

      {rows.length === 0 ? (
        <p className="text-xs text-slate-500 dark:text-slate-400 py-4 text-center">
          Nenhuma tratativa no filtro atual para calcular a produtividade da equipe.
        </p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-300/40 dark:border-white/10 text-[11px] font-bold text-slate-500 dark:text-slate-400">
                <th className="py-2 pr-3">Colaborador</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Tratativas</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Pares</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Aprov./Pagas</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Recus./Desc.</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Comentários</th>
                <th className="py-2 px-2 text-right whitespace-nowrap">Recuperado</th>
                <th className="py-2 pl-2 text-right whitespace-nowrap">Taxa Recup.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300/25 dark:divide-white/5">
              {rows.map((row) => {
                const barWidth = Math.max(4, Math.round((row.count / maxCount) * 100));
                return (
                  <tr
                    key={row.name}
                    className="hover:bg-white/45 dark:hover:bg-white/5 transition-colors"
                  >
                    <td className="py-2.5 pr-3 min-w-[180px]">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-slate-900 dark:text-white truncate">
                          {row.name}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                          {formatCurrency(row.totalValue)}
                        </span>
                      </div>
                      <div className="w-full h-1.5 rounded-full bg-slate-900/8 dark:bg-white/10 overflow-hidden mt-1">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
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
                    <td className="py-2.5 px-2 text-right tabular-nums text-sky-700 dark:text-sky-300 font-semibold">
                      {row.commentsCount}
                    </td>
                    <td className="py-2.5 px-2 text-right tabular-nums font-bold text-emerald-700 dark:text-emerald-300">
                      {formatCurrency(row.recoveredValue)}
                    </td>
                    <td className="py-2.5 pl-2 text-right tabular-nums font-bold">
                      {row.recoveredCount + row.lossCount > 0 ? `${row.recoveryRate}%` : '—'}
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

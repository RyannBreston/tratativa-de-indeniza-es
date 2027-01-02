import React, { useMemo } from 'react';
import { ArrowDownRight, ArrowUpRight, CalendarRange, Minus } from 'lucide-react';
import type { Claim } from '../types/indemnity';
import { formatCurrency } from '../utils/storage';

interface MonthlyComparisonCardProps {
  claims: Claim[];
}

interface MonthStats {
  label: string;
  count: number;
  pairs: number;
  totalValue: number;
  approvedValue: number;
  avgTicket: number;
}

function getMonthKey(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatMonthLabel(date: Date): string {
  const raw = date.toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function computeStats(list: Claim[], label: string): MonthStats {
  const count = list.length;
  const pairs = list.reduce((s, c) => s + (Number(c.pairsCount) || 1), 0);
  const totalValue = list.reduce((s, c) => s + (Number(c.value) || 0), 0);
  const approvedValue = list
    .filter((c) => c.status === 'Aprovada' || c.status === 'Paga / Creditada')
    .reduce((s, c) => s + (Number(c.value) || 0), 0);
  const avgTicket = count > 0 ? totalValue / count : 0;
  return { label, count, pairs, totalValue, approvedValue, avgTicket };
}

function renderDelta(current: number, previous: number, goodWhenUp: boolean) {
  if (previous <= 0) {
    if (current <= 0) {
      return (
        <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-400">
          <Minus className="w-3 h-3" />
          <span>Estável</span>
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-sky-600 dark:text-sky-400">
        <ArrowUpRight className="w-3 h-3" />
        <span>Novo</span>
      </span>
    );
  }

  const pct = Math.round(((current - previous) / previous) * 100);
  if (pct === 0) {
    return (
      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-400">
        <Minus className="w-3 h-3" />
        <span>0%</span>
      </span>
    );
  }

  const isUp = pct > 0;
  const isPositive = goodWhenUp ? isUp : !isUp;
  const colorClass = isPositive
    ? 'text-emerald-600 dark:text-emerald-400'
    : 'text-rose-600 dark:text-rose-400';

  return (
    <span className={`inline-flex items-center gap-0.5 text-[11px] font-bold tabular-nums ${colorClass}`}>
      {isUp ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
      <span>{isUp ? `+${pct}%` : `${pct}%`}</span>
    </span>
  );
}

export const MonthlyComparisonCard: React.FC<MonthlyComparisonCardProps> = ({ claims }) => {
  const { current, previous } = useMemo(() => {
    const now = new Date();
    const curDate = new Date(now.getFullYear(), now.getMonth(), 1);
    const prevDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);

    const curKey = getMonthKey(curDate);
    const prevKey = getMonthKey(prevDate);

    const curList = claims.filter((c) => (c.date || '').startsWith(curKey));
    const prevList = claims.filter((c) => (c.date || '').startsWith(prevKey));

    return {
      current: computeStats(curList, formatMonthLabel(curDate)),
      previous: computeStats(prevList, formatMonthLabel(prevDate)),
    };
  }, [claims]);

  if (current.count === 0 && previous.count === 0) {
    return null;
  }

  const metrics = [
    {
      label: 'Tratativas',
      cur: String(current.count),
      prev: `${previous.count} no mês ant.`,
      delta: renderDelta(current.count, previous.count, false),
    },
    {
      label: 'Volume Total',
      cur: formatCurrency(current.totalValue),
      prev: `${formatCurrency(previous.totalValue)} ant.`,
      delta: renderDelta(current.totalValue, previous.totalValue, false),
    },
    {
      label: 'Aprovado / Pago',
      cur: formatCurrency(current.approvedValue),
      prev: `${formatCurrency(previous.approvedValue)} ant.`,
      delta: renderDelta(current.approvedValue, previous.approvedValue, true),
    },
    {
      label: 'Ticket Médio',
      cur: formatCurrency(current.avgTicket),
      prev: `${formatCurrency(previous.avgTicket)} ant.`,
      delta: renderDelta(current.avgTicket, previous.avgTicket, false),
    },
  ];

  return (
    <div className="liquid-glass p-5 space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-2.5">
        <div className="flex items-start gap-2.5">
          <span className="w-8 h-8 rounded-xl bg-sky-500/12 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0 mt-0.5">
            <CalendarRange className="w-4 h-4" />
          </span>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
              Comparativo mensal
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {current.label} vs. {previous.label}
            </p>
          </div>
        </div>
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
          {current.pairs} par(es) este mês
        </span>
      </div>

      <div className="grid grid-cols-2 lg:grid-cols-4 pt-3 border-t border-slate-200/80 dark:border-white/10">
        {metrics.map((m, idx) => {
          const cellBorder = [
            idx === 0
              ? 'pr-3 sm:pr-4 pb-3 lg:pb-0 lg:pr-4 border-b lg:border-b-0 border-r border-slate-200/80 dark:border-white/10'
              : '',
            idx === 1
              ? 'pl-3 sm:pl-4 pb-3 lg:pb-0 lg:px-4 border-b lg:border-b-0 lg:border-r border-slate-200/80 dark:border-white/10'
              : '',
            idx === 2
              ? 'pr-3 sm:pr-4 pt-3 lg:pt-0 lg:px-4 border-r border-slate-200/80 dark:border-white/10'
              : '',
            idx === 3 ? 'pl-3 sm:pl-4 pt-3 lg:pt-0 lg:pl-4' : '',
          ].join(' ');
          return (
            <div key={m.label} className={`space-y-1 min-w-0 ${cellBorder}`}>
              <div className="flex flex-wrap items-center justify-between gap-1">
                <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  {m.label}
                </span>
                {m.delta}
              </div>
              <p className="text-base sm:text-lg font-bold text-slate-900 dark:text-white tabular-nums truncate">
                {m.cur}
              </p>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums truncate">
                {m.prev}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
};

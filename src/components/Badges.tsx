import React from 'react';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileText,
  ShoppingCart,
  Zap,
  Hourglass,
  MessageCircle,
  Mail,
  Globe,
  XCircle,
  Search,
  Trash2,
} from 'lucide-react';
import type { ClaimStatus } from '../types/indemnity';
import type { ClaimSlaInfo } from '../utils/storage';

export const StatusBadge: React.FC<{ status: ClaimStatus | string }> = ({ status }) => {
  switch (status) {
    case 'Aprovada':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-400/30 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Aprovada</span>
        </span>
      );
    case 'Paga / Creditada':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-sky-500/15 text-sky-700 dark:text-sky-300 border border-sky-400/30 whitespace-nowrap">
          <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
          <span>Paga / Creditada</span>
        </span>
      );
    case 'Em Análise':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/30 whitespace-nowrap">
          <Search className="w-3.5 h-3.5 shrink-0" />
          <span>Em Análise</span>
        </span>
      );
    case 'Pendente':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-orange-500/15 text-orange-700 dark:text-orange-300 border border-orange-400/30 whitespace-nowrap">
          <Clock className="w-3.5 h-3.5 shrink-0" />
          <span>Pendente</span>
        </span>
      );
    case 'Recusada':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-400/30 whitespace-nowrap">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          <span>Recusada</span>
        </span>
      );
    case 'Descarte':
      return (
        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-slate-500/15 text-slate-700 dark:text-slate-300 border border-slate-400/30 whitespace-nowrap">
          <Trash2 className="w-3.5 h-3.5 shrink-0" />
          <span>Descarte</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-semibold bg-slate-500/15 text-slate-700 dark:text-slate-300 whitespace-nowrap">
          {status}
        </span>
      );
  }
};

export const PaymentBadge: React.FC<{ paymentMethod?: string }> = ({
  paymentMethod = 'Aguardando definição',
}) => {
  switch (paymentMethod) {
    case 'Abatimento em duplicatas pago':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border border-indigo-400/25">
          <FileText className="w-3 h-3 shrink-0" />
          <span>Abatimento em duplicatas pago</span>
        </span>
      );
    case 'Desconto no próximo pedido':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/12 text-amber-700 dark:text-amber-300 border border-amber-400/25">
          <ShoppingCart className="w-3 h-3 shrink-0" />
          <span>Desconto no próximo pedido</span>
        </span>
      );
    case 'Pago em PIX':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-teal-500/12 text-teal-700 dark:text-teal-300 border border-teal-400/25">
          <Zap className="w-3 h-3 shrink-0" />
          <span>Pago em PIX</span>
        </span>
      );
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-400/20">
          <Hourglass className="w-3 h-3 shrink-0" />
          <span>Aguardando definição</span>
        </span>
      );
  }
};

export const ChannelBadge: React.FC<{ channelType?: string }> = ({
  channelType = 'WhatsApp',
}) => {
  const hasWa = channelType.includes('WhatsApp');
  const hasSite = channelType.includes('Site');
  const hasEmail = channelType.includes('E-mail');

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
        hasWa
          ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-400/25'
          : hasSite
            ? 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-400/25'
            : 'bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-400/25'
      }`}
    >
      {hasWa && <MessageCircle className="w-3 h-3 shrink-0" />}
      {hasEmail && <Mail className="w-3 h-3 shrink-0" />}
      {hasSite && <Globe className="w-3 h-3 shrink-0" />}
      <span>{channelType}</span>
    </span>
  );
};

export const SlaBadge: React.FC<{ slaInfo: ClaimSlaInfo }> = ({ slaInfo }) => {
  if (!slaInfo || (!slaInfo.isOverdue && !slaInfo.isDueToday && slaInfo.daysLeft === 0)) {
    return null;
  }
  if (slaInfo.isOverdue) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-rose-500/15 text-rose-700 dark:text-rose-300 border border-rose-400/35 tabular-nums">
        <AlertTriangle className="w-3 h-3 shrink-0" />
        <span>Atrasada há {slaInfo.overdueDays}d</span>
      </span>
    );
  }
  if (slaInfo.isDueToday) {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-400/35">
        <Clock className="w-3 h-3 shrink-0" />
        <span>Vence hoje</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-slate-500/10 text-slate-600 dark:text-slate-300 border border-slate-400/20 tabular-nums">
      <Clock className="w-3 h-3 shrink-0" />
      <span>Restam {slaInfo.daysLeft}d</span>
    </span>
  );
};

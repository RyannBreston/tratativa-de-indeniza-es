import React from 'react';
import { MessageCircle, Printer, AlertTriangle, Receipt, Check, ChevronRight } from 'lucide-react';
import type { Brand, Claim } from '../types/indemnity';
import {
  formatCurrency,
  formatDateBR,
  getBrandById,
  getClaimLotAlertCount,
  getClaimSlaInfo,
} from '../utils/storage';
import { PaymentBadge, SlaBadge, StatusBadge } from './Badges';
import { SafeImage } from './SafeImage';

const STAGGER_DELAY_CLASSES = [
  '[animation-delay:0ms]',
  '[animation-delay:25ms]',
  '[animation-delay:50ms]',
  '[animation-delay:75ms]',
  '[animation-delay:100ms]',
  '[animation-delay:125ms]',
  '[animation-delay:150ms]',
] as const;

const PHOTO_DELAY_CLASSES = [
  'delay-0',
  'delay-50',
  'delay-100',
] as const;

interface ClaimCardProps {
  claim: Claim;
  brand?: Brand;
  brands: Brand[];
  skuMap: Record<string, number>;
  index?: number;
  isSelected?: boolean;
  isActive?: boolean;
  onToggleSelect?: (claimId: string) => void;
  onOpenDetail: (claimId: string) => void;
  onSendWhatsApp: (claimId: string) => void;
  onPrintBoxLabel: (claimId: string) => void;
}

const ClaimCardInner: React.FC<ClaimCardProps> = ({
  claim,
  brand: brandProp,
  brands,
  skuMap,
  index = 0,
  isSelected = false,
  isActive = false,
  onToggleSelect,
  onOpenDetail,
  onSendWhatsApp,
  onPrintBoxLabel,
}) => {
  const brand = brandProp ?? getBrandById(brands, claim.brandId);
  const photos = Array.isArray(claim.photos) ? claim.photos : [];
  const hasNfd = Boolean(claim.nfdFile) || Boolean(claim.nfdNumber);
  const slaInfo = getClaimSlaInfo(claim, brand);
  const isCustomerOrigin = claim.originType === 'Cliente / Garantia';
  const lotCount = getClaimLotAlertCount(claim, skuMap);
  const isHighlighted = isSelected || isActive;
  const staggerClass =
    STAGGER_DELAY_CLASSES[Math.min(Math.max(index, 0), STAGGER_DELAY_CLASSES.length - 1)];

  return (
    <article
      onClick={() => onOpenDetail(claim.id)}
      aria-selected={isHighlighted}
      className={`liquid-glass claim-card-perf group relative overflow-hidden p-5 flex flex-col justify-between gap-3.5 cursor-pointer animate-claim-enter ${staggerClass} transition-[transform,box-shadow,border-color,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] motion-reduce:animate-none motion-reduce:transition-colors motion-reduce:hover:translate-y-0 ${
        isHighlighted
          ? '-translate-y-0.5 border-sky-400/80 dark:border-sky-400/80 ring-2 ring-sky-400/35 bg-gradient-to-br from-sky-50/95 to-sky-100/85 dark:from-cyan-900/25 dark:to-blue-900/30 shadow-[0_20px_44px_-12px_rgba(14,165,233,0.28)] dark:shadow-[0_22px_50px_-12px_rgba(14,165,233,0.36)] hover:border-sky-500/95 hover:ring-sky-400/50 hover:shadow-[0_26px_54px_-12px_rgba(14,165,233,0.36)] dark:hover:shadow-[0_28px_56px_-12px_rgba(14,165,233,0.44)]'
          : 'hover:border-sky-400/55 dark:hover:border-sky-400/50 hover:shadow-[0_22px_46px_-14px_rgba(14,165,233,0.22),0_12px_26px_-12px_rgba(15,23,42,0.14)] dark:hover:shadow-[0_24px_52px_-12px_rgba(14,165,233,0.26),0_16px_36px_-12px_rgba(0,0,0,0.72)]'
      }`}
    >
      {/* Tailwind Liquid Glass Hover Sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 dark:via-sky-300/10 to-transparent opacity-0 transition-[transform,opacity] duration-500 ease-out group-hover:translate-x-full group-hover:opacity-100 motion-reduce:hidden"
      />

      {/* Top Highlight Indicator Bar */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 left-0 right-0 h-1 origin-center bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isHighlighted
            ? 'opacity-100 scale-x-100'
            : 'opacity-0 scale-x-75 group-hover:opacity-85 group-hover:scale-x-100'
        }`}
      />

      <div className="space-y-2.5 relative">
        {/* Top Metadata Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
            {onToggleSelect && (
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggleSelect(claim.id);
                }}
                aria-pressed={isSelected}
                aria-label={isSelected ? 'Remover seleção da tratativa' : 'Selecionar tratativa para destaque'}
                title={isSelected ? 'Desmarcar tratativa' : 'Selecionar tratativa'}
                className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all duration-200 ease-out shrink-0 ${
                  isSelected
                    ? 'bg-gradient-to-br from-sky-500 to-blue-600 border-sky-500 text-white shadow-sm scale-105'
                    : 'bg-white/70 dark:bg-slate-900/60 border-slate-300/80 dark:border-white/20 text-transparent opacity-60 group-hover:opacity-100 group-hover:border-sky-400 hover:scale-110 active:scale-95'
                }`}
              >
                <Check className="w-3 h-3 stroke-[3]" />
              </button>
            )}
            <span
              className={`font-mono font-bold transition-colors duration-200 ${
                isHighlighted
                  ? 'text-sky-700 dark:text-sky-300'
                  : 'text-sky-700 dark:text-sky-300 group-hover:text-sky-600 dark:group-hover:text-sky-200'
              }`}
            >
              {claim.protocol}
            </span>
            <span aria-hidden="true">·</span>
            <span className="font-semibold">{claim.storeName || 'Matriz'}</span>
            <span aria-hidden="true">·</span>
            <span className={isCustomerOrigin ? 'font-semibold text-purple-700 dark:text-purple-300' : ''}>
              {isCustomerOrigin ? 'Garantia CDC' : 'Estoque'}
            </span>
            {claim.setaCode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono font-bold">SETA {claim.setaCode}</span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {isActive && (
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-500/18 text-sky-700 dark:text-sky-200 border border-sky-400/35 transition-all duration-200">
                Em foco
              </span>
            )}
            <StatusBadge status={claim.status} />
          </div>
        </div>

        {/* Pending Delete Request Banner */}
        {claim.deleteRequested && (
          <div className="px-2.5 py-1.5 rounded-xl bg-rose-500/15 border border-rose-400/40 text-[11px] font-bold text-rose-800 dark:text-rose-200 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 truncate">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Exclusão solicitada</span>
            </span>
            {claim.deleteRequestedByName && (
              <span className="text-[10px] font-semibold opacity-80 shrink-0 truncate max-w-[110px]">
                {claim.deleteRequestedByName}
              </span>
            )}
          </div>
        )}

        {/* Lot Alert Banner */}
        {lotCount >= 3 && (
          <div className="px-2.5 py-1.5 rounded-xl bg-orange-500/15 border border-orange-400/35 text-[11px] font-bold text-orange-800 dark:text-orange-200 flex items-center justify-between gap-2 transition-colors duration-200 group-hover:bg-orange-500/20">
            <span className="inline-flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5" />
              <span>Alerta de Lote Defeituoso</span>
            </span>
            <span className="tabular-nums">{lotCount} ocorrências em 30d</span>
          </div>
        )}

        {/* Brand, Model & Details */}
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold truncate transition-colors duration-200 group-hover:text-slate-700 dark:group-hover:text-slate-200">
              {brand.name}
            </span>
            <span className="shrink-0 tabular-nums">{formatDateBR(claim.date)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-0.5">
            <h3
              className={`text-sm sm:text-base font-bold leading-snug transition-colors duration-200 line-clamp-1 ${
                isHighlighted
                  ? 'text-sky-700 dark:text-sky-300'
                  : 'group-hover:text-sky-600 dark:group-hover:text-sky-400'
              }`}
            >
              {claim.product}
            </h3>
            <ChevronRight
              className={`w-4 h-4 shrink-0 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                isHighlighted
                  ? 'text-sky-600 dark:text-sky-300 opacity-100 translate-x-0'
                  : 'text-sky-500 opacity-0 -translate-x-2 group-hover:opacity-100 group-hover:translate-x-0'
              }`}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
            {claim.shoeSize && (
              <span className="font-semibold text-slate-700 dark:text-slate-300">
                Grade: {claim.shoeSize} ·{' '}
              </span>
            )}
            <span className="font-semibold text-slate-700 dark:text-slate-300 tabular-nums">
              {claim.pairsCount || 1} par(es)
            </span>{' '}
            · {claim.reason}
          </p>
          {isCustomerOrigin && claim.customerName && (
            <p className="text-[11px] text-purple-700 dark:text-purple-300 font-medium mt-0.5 truncate">
              Cliente: {claim.customerName}
              {claim.customerPhone ? ` (${claim.customerPhone})` : ''}
            </p>
          )}
        </div>

        {/* SLA, NFD, Physical & Payment */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <SlaBadge slaInfo={slaInfo} />
          <span
            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border transition-colors duration-200 ${
              hasNfd
                ? 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-400/25'
                : 'bg-slate-500/10 text-slate-500 dark:text-slate-400 border-slate-400/20'
            }`}
          >
            <Receipt className="w-3 h-3 shrink-0" />
            <span>{hasNfd ? `NFD ${claim.nfdNumber || 'Anexada'}` : 'Sem NFD'}</span>
          </span>
          <PaymentBadge paymentMethod={claim.paymentMethod} />
        </div>
        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
          Destino: {claim.physicalStatus || 'Aguardando coleta na loja'}
        </p>
      </div>

      {/* Footer: Photos, Quick Actions & Value */}
      <div className="relative pt-3 border-t border-slate-300/40 dark:border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {photos.slice(0, 3).map((p, idx) => (
            <SafeImage
              key={p.id}
              src={p.dataUrl}
              alt="Foto avaria"
              loading="lazy"
              decoding="async"
              className={`w-8 h-8 rounded-lg object-cover border border-white/60 shadow-sm transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] ${PHOTO_DELAY_CLASSES[idx] || 'delay-0'} group-hover:scale-105 group-hover:-translate-y-0.5`}
              fallbackClassName="w-8 h-8 rounded-lg shrink-0"
            />
          ))}
          {photos.length > 3 && (
            <span className="w-8 h-8 rounded-lg bg-white/50 dark:bg-white/10 text-[11px] font-bold flex items-center justify-center tabular-nums transition-all duration-300 delay-150 group-hover:scale-105 group-hover:-translate-y-0.5">
              +{photos.length - 3}
            </span>
          )}
          {photos.length === 0 && (
            <span className="text-[11px] text-slate-400 italic">Sem fotos</span>
          )}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSendWhatsApp(claim.id);
            }}
            title="Cobrar no WhatsApp"
            className="p-2 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 transition-all duration-200 ease-out hover:scale-110 active:scale-95"
          >
            <MessageCircle className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPrintBoxLabel(claim.id);
            }}
            title="Imprimir Etiqueta da Caixa"
            className="p-2 rounded-lg bg-sky-500/12 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 transition-all duration-200 ease-out hover:scale-110 active:scale-95"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
          <span className="text-sm sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400 pl-1 tabular-nums transition-transform duration-200 ease-out group-hover:scale-[1.03]">
            {formatCurrency(claim.value)}
          </span>
        </div>
      </div>
    </article>
  );
};

export const ClaimCard = React.memo(ClaimCardInner);

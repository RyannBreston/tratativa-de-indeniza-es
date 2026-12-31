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
import { SlaBadge, StatusBadge } from './Badges';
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
      className={`liquid-glass claim-card-perf group relative overflow-hidden p-4 sm:p-5 flex flex-col justify-between gap-3 cursor-pointer animate-claim-enter ${staggerClass} transition-[transform,box-shadow,border-color,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] motion-reduce:animate-none motion-reduce:transition-colors motion-reduce:hover:translate-y-0 ${
        isHighlighted
          ? '-translate-y-0.5 border-sky-400/80 dark:border-sky-400/80 ring-2 ring-sky-400/35 bg-gradient-to-br from-sky-50/90 to-sky-100/75 dark:from-cyan-900/25 dark:to-blue-900/30 shadow-[0_20px_44px_-12px_rgba(14,165,233,0.28)] dark:shadow-[0_22px_50px_-12px_rgba(14,165,233,0.36)]'
          : 'hover:border-sky-400/55 dark:hover:border-sky-400/50 hover:shadow-[0_20px_42px_-14px_rgba(14,165,233,0.20),0_12px_24px_-12px_rgba(15,23,42,0.14)] dark:hover:shadow-[0_22px_48px_-12px_rgba(14,165,233,0.24),0_16px_34px_-12px_rgba(0,0,0,0.7)]'
      }`}
    >
      {/* Liquid Glass Hover Sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/30 dark:via-sky-300/10 to-transparent opacity-0 transition-[transform,opacity] duration-500 ease-out group-hover:translate-x-full group-hover:opacity-100 motion-reduce:hidden"
      />

      {/* Top Highlight Indicator Bar */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 left-0 right-0 h-0.5 origin-center bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
          isHighlighted
            ? 'opacity-100 scale-x-100'
            : 'opacity-0 scale-x-75 group-hover:opacity-80 group-hover:scale-x-100'
        }`}
      />

      <div className="space-y-2.5 relative">
        {/* Top Metadata Row */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 min-w-0">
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
                className="p-1.5 -m-1.5 flex items-center justify-center shrink-0"
              >
                <span
                  className={`w-[18px] h-[18px] sm:w-4 sm:h-4 rounded flex items-center justify-center border transition-all ${
                    isSelected
                      ? 'bg-sky-600 border-sky-600 text-white'
                      : 'bg-white dark:bg-slate-900 border-slate-300 dark:border-white/20 text-transparent hover:border-sky-500'
                  }`}
                >
                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                </span>
              </button>
            )}
            <span className="font-mono font-semibold text-slate-700 dark:text-slate-200">
              {claim.protocol}
            </span>
            <span aria-hidden="true">·</span>
            <span className="truncate">{claim.storeName || 'Loja Principal'}</span>
            {claim.setaCode && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono">SETA {claim.setaCode}</span>
              </>
            )}
            {isCustomerOrigin && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-semibold text-purple-700 dark:text-purple-300">
                  Garantia CDC
                </span>
              </>
            )}
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            <StatusBadge status={claim.status} />
          </div>
        </div>

        {/* Critical Alert Banners */}
        {claim.deleteRequested && (
          <div className="px-2.5 py-1.5 rounded-lg bg-rose-500/10 border border-rose-400/30 text-[11px] font-semibold text-rose-700 dark:text-rose-200 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 truncate">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span className="truncate">Exclusão solicitada</span>
            </span>
            {claim.deleteRequestedByName && (
              <span className="text-[10px] opacity-80 shrink-0 truncate max-w-[110px]">
                {claim.deleteRequestedByName}
              </span>
            )}
          </div>
        )}

        {lotCount >= 3 && (
          <div className="px-2.5 py-1.5 rounded-lg bg-orange-500/10 border border-orange-400/30 text-[11px] font-semibold text-orange-800 dark:text-orange-200 flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
              <span>Alerta de lote</span>
            </span>
            <span className="tabular-nums">{lotCount}x em 30d</span>
          </div>
        )}

        {/* Brand, Model & Summary */}
        <div>
          <div className="flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span className="font-semibold text-sky-700 dark:text-sky-300 truncate">
              {brand.name}
            </span>
            <span className="shrink-0 tabular-nums">{formatDateBR(claim.date)}</span>
          </div>
          <div className="flex items-center justify-between gap-2 mt-0.5">
            <h3
              className={`text-sm sm:text-[15px] font-bold leading-snug text-slate-900 dark:text-white transition-colors line-clamp-1 ${
                isHighlighted
                  ? 'text-sky-700 dark:text-sky-300'
                  : 'group-hover:text-sky-700 dark:group-hover:text-sky-300'
              }`}
            >
              {claim.product}
            </h3>
            <ChevronRight
              className={`w-4 h-4 shrink-0 transition-transform duration-200 ${
                isHighlighted
                  ? 'text-sky-600 dark:text-sky-300 translate-x-0.5'
                  : 'text-slate-300 dark:text-slate-600 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:translate-x-0.5'
              }`}
            />
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 line-clamp-1">
            {claim.shoeSize && (
              <>
                <span>Tam. {claim.shoeSize}</span>
                <span aria-hidden="true"> · </span>
              </>
            )}
            <span className="font-medium text-slate-700 dark:text-slate-200 tabular-nums">
              {claim.pairsCount || 1} par(es)
            </span>
            <span aria-hidden="true"> · </span>
            <span>{claim.reason}</span>
          </p>
          {isCustomerOrigin && claim.customerName && (
            <p className="text-[11px] text-purple-700 dark:text-purple-300 font-medium mt-0.5 truncate">
              Cliente: {claim.customerName}
              {claim.customerPhone ? ` · ${claim.customerPhone}` : ''}
            </p>
          )}
        </div>

        {/* Quiet Inline Metadata Row (SLA + NFD + Payment) */}
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 pt-0.5">
          {slaInfo.isOverdue || slaInfo.isDueToday ? (
            <SlaBadge slaInfo={slaInfo} />
          ) : slaInfo.daysLeft > 0 ? (
            <span className="tabular-nums">SLA: {slaInfo.daysLeft}d</span>
          ) : null}
          {(slaInfo.isOverdue || slaInfo.isDueToday || slaInfo.daysLeft > 0) && (
            <span aria-hidden="true">·</span>
          )}
          <span
            className={`inline-flex items-center gap-1 ${
              hasNfd ? 'font-medium text-indigo-700 dark:text-indigo-300' : ''
            }`}
          >
            <Receipt className="w-3 h-3 shrink-0" />
            <span>{hasNfd ? `NFD ${claim.nfdNumber || 'anexada'}` : 'Sem NFD'}</span>
          </span>
          {claim.paymentMethod && claim.paymentMethod !== 'Aguardando definição' && (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate font-medium text-slate-600 dark:text-slate-300">
                {claim.paymentMethod}
              </span>
            </>
          )}
        </div>
      </div>

      {/* Footer: Photos, Value & Quick Actions */}
      <div className="relative pt-3 border-t border-slate-300/35 dark:border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 min-w-0">
          {photos.slice(0, 3).map((p, idx) => (
            <SafeImage
              key={p.id}
              src={p.dataUrl}
              alt="Foto avaria"
              loading="lazy"
              decoding="async"
              className={`w-7 h-7 rounded-md object-cover border border-slate-200/80 dark:border-white/15 transition-transform duration-200 ${PHOTO_DELAY_CLASSES[idx] || 'delay-0'} group-hover:scale-105`}
              fallbackClassName="w-7 h-7 rounded-md shrink-0"
            />
          ))}
          {photos.length > 3 && (
            <span className="w-7 h-7 rounded-md bg-slate-100 dark:bg-white/10 text-[10px] font-bold text-slate-600 dark:text-slate-300 flex items-center justify-center tabular-nums">
              +{photos.length - 3}
            </span>
          )}
          {photos.length === 0 && (
            <span className="text-[11px] text-slate-400 dark:text-slate-500">Sem fotos</span>
          )}
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onSendWhatsApp(claim.id);
            }}
            title={slaInfo.isOverdue ? 'Cobrar vencida no WhatsApp' : 'Cobrar no WhatsApp'}
            aria-label={`Cobrar ${claim.protocol} no WhatsApp`}
            className={
              slaInfo.isOverdue
                ? 'h-9 sm:h-8 px-2.5 rounded-lg inline-flex items-center gap-1 bg-emerald-600/95 hover:bg-emerald-700 text-white text-[11px] font-semibold shadow-sm shadow-emerald-600/20 active:scale-95 transition-all'
                : 'w-9 h-9 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-emerald-700 dark:text-emerald-300 hover:bg-emerald-500/12 active:scale-95 transition-colors'
            }
          >
            <MessageCircle className={slaInfo.isOverdue ? 'w-3.5 h-3.5 shrink-0' : 'w-4 h-4'} />
            {slaInfo.isOverdue && <span>Cobrar</span>}
          </button>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onPrintBoxLabel(claim.id);
            }}
            title="Imprimir Etiqueta da Caixa"
            aria-label={`Imprimir etiqueta de ${claim.protocol}`}
            className="w-9 h-9 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-white/10 active:scale-95 transition-colors"
          >
            <Printer className="w-4 h-4" />
          </button>
          <span className="text-sm sm:text-[15px] font-bold text-slate-900 dark:text-white pl-1.5 tabular-nums">
            {formatCurrency(claim.value)}
          </span>
        </div>
      </div>
    </article>
  );
};

export const ClaimCard = React.memo(ClaimCardInner);

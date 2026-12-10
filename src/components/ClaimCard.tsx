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

interface ClaimCardProps {
  claim: Claim;
  brands: Brand[];
  skuMap: Record<string, number>;
  isSelected?: boolean;
  isActive?: boolean;
  onToggleSelect?: (claimId: string) => void;
  onOpenDetail: (claimId: string) => void;
  onSendWhatsApp: (claimId: string) => void;
  onPrintBoxLabel: (claimId: string) => void;
}

export const ClaimCard: React.FC<ClaimCardProps> = ({
  claim,
  brands,
  skuMap,
  isSelected = false,
  isActive = false,
  onToggleSelect,
  onOpenDetail,
  onSendWhatsApp,
  onPrintBoxLabel,
}) => {
  const brand = getBrandById(brands, claim.brandId);
  const photos = Array.isArray(claim.photos) ? claim.photos : [];
  const hasNfd = Boolean(claim.nfdFile) || Boolean(claim.nfdNumber);
  const slaInfo = getClaimSlaInfo(claim, brand);
  const isCustomerOrigin = claim.originType === 'Cliente / Garantia';
  const lotCount = getClaimLotAlertCount(claim, skuMap);
  const isHighlighted = isSelected || isActive;

  return (
    <article
      onClick={() => onOpenDetail(claim.id)}
      aria-selected={isHighlighted}
      className={`liquid-glass claim-card-interactive claim-card-enter p-5 flex flex-col justify-between gap-3.5 cursor-pointer group ${
        isHighlighted ? 'claim-card-selected' : ''
      }`}
    >
      {/* Top Highlight Indicator Bar */}
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-sky-500 via-blue-500 to-indigo-500 transition-all duration-300 ${
          isHighlighted
            ? 'opacity-100 scale-x-100'
            : 'opacity-0 scale-x-75 group-hover:opacity-75 group-hover:scale-x-100'
        }`}
      />

      <div className="space-y-2.5">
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
                className={`w-5 h-5 rounded-md border flex items-center justify-center transition-all duration-200 shrink-0 ${
                  isSelected
                    ? 'bg-gradient-to-br from-sky-500 to-blue-600 border-sky-500 text-white shadow-sm scale-105'
                    : 'bg-white/70 dark:bg-slate-900/60 border-slate-300/80 dark:border-white/20 text-transparent opacity-60 group-hover:opacity-100 group-hover:border-sky-400 hover:scale-110'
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
              <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-sky-500/18 text-sky-700 dark:text-sky-200 border border-sky-400/35">
                Em foco
              </span>
            )}
            <StatusBadge status={claim.status} />
          </div>
        </div>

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
            <span className="font-semibold truncate">{brand.name}</span>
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
              className={`w-4 h-4 shrink-0 transition-all duration-300 ${
                isHighlighted
                  ? 'text-sky-600 dark:text-sky-300 opacity-100 translate-x-0'
                  : 'text-sky-500 opacity-0 -translate-x-1.5 group-hover:opacity-100 group-hover:translate-x-0'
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
      <div className="pt-3 border-t border-slate-300/40 dark:border-white/10 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5">
          {photos.slice(0, 3).map((p) => (
            <img
              key={p.id}
              src={p.dataUrl}
              alt="Foto avaria"
              referrerPolicy="no-referrer"
              className="w-8 h-8 rounded-lg object-cover border border-white/60 shadow-sm transition-transform duration-300 ease-out group-hover:scale-105"
            />
          ))}
          {photos.length > 3 && (
            <span className="w-8 h-8 rounded-lg bg-white/50 dark:bg-white/10 text-[11px] font-bold flex items-center justify-center tabular-nums transition-transform duration-300 group-hover:scale-105">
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
            className="p-2 rounded-lg bg-emerald-500/12 hover:bg-emerald-500/25 text-emerald-700 dark:text-emerald-300 transition-all duration-200 hover:scale-110 active:scale-95"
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
            className="p-2 rounded-lg bg-sky-500/12 hover:bg-sky-500/25 text-sky-700 dark:text-sky-300 transition-all duration-200 hover:scale-110 active:scale-95"
          >
            <Printer className="w-3.5 h-3.5" />
          </button>
          <span className="text-sm sm:text-base font-extrabold text-emerald-600 dark:text-emerald-400 pl-1 tabular-nums transition-transform duration-200 group-hover:scale-[1.03]">
            {formatCurrency(claim.value)}
          </span>
        </div>
      </div>
    </article>
  );
};

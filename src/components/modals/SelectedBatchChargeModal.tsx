import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  MessageCircle,
  Pencil,
  X,
} from 'lucide-react';
import type { Brand, Claim } from '../../types/indemnity';
import {
  copyTextToClipboard,
  formatCurrency,
  getBrandById,
} from '../../utils/storage';
import { useModalA11y } from '../../hooks/useModalA11y';

interface SelectedBatchChargeModalProps {
  isOpen: boolean;
  claimIds: string[];
  claims: Claim[];
  brands: Brand[];
  onClose: () => void;
  onSendBrandWhatsApp: (brandId: string, brandClaimIds: string[], message: string) => void;
  onCopyBrandMessage: (brandId: string, brandClaimIds: string[], message: string) => void;
  onNotify: (msg: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}

interface BrandGroup {
  brand: Brand;
  claims: Claim[];
  totalValue: number;
  totalPairs: number;
  hasPhone: boolean;
  defaultMessage: string;
}

function buildBrandMessage(brand: Brand, groupClaims: Claim[], totalPairs: number, totalValue: number): string {
  const storesInGroup = new Set(groupClaims.map((c) => c.storeName || 'Loja Principal'));
  const showStore = storesInGroup.size > 1;
  const lines = groupClaims
    .map((c, idx) => {
      const storePart = showStore ? ` | ${c.storeName || 'Loja Principal'}` : '';
      return `${idx + 1}. *${c.protocol}*${storePart} | Cód. SETA: ${c.setaCode || '—'} | ${c.product} (${c.pairsCount || 1} par) — ${formatCurrency(c.value)} [${c.status}]`;
    })
    .join('\n');

  return (
    `Olá, equipe *${brand.name}*! Tudo bem?\n` +
    `Segue o consolidado das *${groupClaims.length} tratativa(s) selecionada(s)* (${totalPairs} par(es) · Total: *${formatCurrency(totalValue)}*):\n\n` +
    `${lines}\n\n` +
    `Poderiam nos dar um retorno sobre o andamento e previsão de aprovação/pagamento? Obrigado!`
  );
}

export const SelectedBatchChargeModal: React.FC<SelectedBatchChargeModalProps> = ({
  isOpen,
  claimIds,
  claims,
  brands,
  onClose,
  onSendBrandWhatsApp,
  onCopyBrandMessage,
  onNotify,
}) => {
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen);
  const [editedMessages, setEditedMessages] = useState<Record<string, string>>({});
  const [editingBrandId, setEditingBrandId] = useState<string | null>(null);
  const [expandedItemsBrandIds, setExpandedItemsBrandIds] = useState<Record<string, boolean>>({});
  const [sentBrandStatus, setSentBrandStatus] = useState<Record<string, 'wa' | 'copy'>>({});

  useEffect(() => {
    if (!isOpen) {
      setEditedMessages({});
      setEditingBrandId(null);
      setExpandedItemsBrandIds({});
      setSentBrandStatus({});
    }
  }, [isOpen]);

  const groups = useMemo<BrandGroup[]>(() => {
    if (!isOpen || claimIds.length === 0) return [];
    const idSet = new Set(claimIds);
    const map = new Map<string, Claim[]>();

    for (const c of claims) {
      if (!idSet.has(c.id)) continue;
      const key = c.brandId || '__unknown__';
      const arr = map.get(key) ?? [];
      arr.push(c);
      map.set(key, arr);
    }

    const result: BrandGroup[] = [];
    for (const [brandKey, list] of map.entries()) {
      const brand = getBrandById(brands, brandKey);
      const totalValue = list.reduce((s, c) => s + (Number(c.value) || 0), 0);
      const totalPairs = list.reduce((s, c) => s + (Number(c.pairsCount) || 1), 0);
      const rawPhone = (brand.whatsapp || '').replace(/\D/g, '');
      result.push({
        brand,
        claims: list,
        totalValue,
        totalPairs,
        hasPhone: rawPhone.length >= 10,
        defaultMessage: buildBrandMessage(brand, list, totalPairs, totalValue),
      });
    }

    return result.sort((a, b) => b.totalValue - a.totalValue);
  }, [isOpen, claimIds, claims, brands]);

  const grandTotals = useMemo(() => {
    let totalClaims = 0;
    let totalPairs = 0;
    let totalValue = 0;
    for (const g of groups) {
      totalClaims += g.claims.length;
      totalPairs += g.totalPairs;
      totalValue += g.totalValue;
    }
    const handledBrands = Object.keys(sentBrandStatus).length;
    return { totalClaims, totalPairs, totalValue, handledBrands };
  }, [groups, sentBrandStatus]);

  if (!isOpen || groups.length === 0) return null;

  const handleCopyAllSummary = () => {
    const sections = groups.map((g, idx) => {
      const items = g.claims
        .map(
          (c) =>
            `  - ${c.protocol} | ${c.product} (${c.storeName || 'Loja Principal'}) — ${formatCurrency(c.value)} [${c.status}]`
        )
        .join('\n');
      return `${idx + 1}. *${g.brand.name}* — ${g.claims.length} trat. · ${formatCurrency(g.totalValue)}\n${items}`;
    });
    const text =
      `Resumo de cobrança agrupado por marca\n` +
      `${grandTotals.totalClaims} tratativa(s) · ${groups.length} marca(s) · ${grandTotals.totalPairs} par(es) · Total: *${formatCurrency(grandTotals.totalValue)}*\n\n` +
      sections.join('\n\n');
    void copyTextToClipboard(text).then((ok) => {
      if (ok) {
        onNotify('Resumo geral de cobrança copiado!', 'success');
      } else {
        onNotify('Não foi possível copiar o resumo geral.', 'warning');
      }
    });
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[60] flex items-center justify-center p-3 sm:p-4 bg-slate-950/55 backdrop-blur-md overflow-y-auto"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Cobrança WhatsApp agrupada por marca"
        tabIndex={-1}
        className="liquid-glass-modal modal-panel-animate w-full max-w-2xl max-h-[90dvh] my-auto flex flex-col overflow-hidden outline-none"
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 px-5 py-4 sm:px-6 border-b border-slate-300/40 dark:border-white/10 shrink-0">
          <div className="min-w-0">
            <span className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
              Cobrança WhatsApp em Lote
            </span>
            <h3 className="text-base sm:text-lg font-bold text-slate-900 dark:text-white mt-0.5">
              Agrupada por marca selecionada
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
              {grandTotals.totalClaims} tratativa(s) · {groups.length} marca(s) · {grandTotals.totalPairs} par(es) · Total:{' '}
              <strong className="text-emerald-700 dark:text-emerald-300">
                {formatCurrency(grandTotals.totalValue)}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar cobrança agrupada"
            className="p-2 rounded-full hover:bg-slate-500/10 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Progress & Copy All Bar */}
        <div className="px-5 py-2.5 sm:px-6 bg-slate-900/4 dark:bg-white/4 border-b border-slate-300/30 dark:border-white/8 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
            {grandTotals.handledBrands > 0
              ? `${grandTotals.handledBrands} de ${groups.length} marca(s) acionada(s) nesta sessão`
              : `Cada botão envia apenas os itens selecionados da respectiva marca`}
          </span>
          <button
            type="button"
            onClick={handleCopyAllSummary}
            className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <Copy className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Copiar resumo geral</span>
          </button>
        </div>

        {/* Brand Groups List */}
        <div className="px-5 py-4 sm:px-6 overflow-y-auto flex-1 divide-y divide-slate-300/35 dark:divide-white/10">
          {groups.map((g) => {
            const groupKey = g.brand.id;
            const groupIds = g.claims.map((c) => c.id);
            const currentMsg = editedMessages[groupKey] ?? g.defaultMessage;
            const isEditing = editingBrandId === groupKey;
            const isExpanded = Boolean(expandedItemsBrandIds[groupKey]) || groups.length === 1;
            const sentState = sentBrandStatus[groupKey];

            return (
              <div key={groupKey} className="py-4 first:pt-0 last:pb-0 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white truncate">
                        {g.brand.name}
                      </h4>
                      {sentState && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/15 text-emerald-800 dark:text-emerald-300">
                          <Check className="w-3 h-3" />
                          <span>{sentState === 'wa' ? 'WhatsApp aberto' : 'Copiada'}</span>
                        </span>
                      )}
                      {!g.hasPhone && (
                        <span className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-500/15 text-amber-800 dark:text-amber-300">
                          Sem WhatsApp (será copiada)
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      {g.claims.length} tratativa(s) · {g.totalPairs} par(es) ·{' '}
                      <strong className="text-slate-800 dark:text-slate-100">
                        {formatCurrency(g.totalValue)}
                      </strong>
                      {g.hasPhone && g.brand.whatsapp ? ` · ${g.brand.whatsapp}` : ''}
                    </p>
                  </div>

                  <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setSentBrandStatus((prev) => ({ ...prev, [groupKey]: 'copy' }));
                        onCopyBrandMessage(groupKey, groupIds, currentMsg);
                      }}
                      className="apple-btn-secondary flex-1 sm:flex-initial justify-center min-h-[40px] sm:min-h-0 px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                    >
                      <Copy className="w-3.5 h-3.5 shrink-0" />
                      <span>Copiar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSentBrandStatus((prev) => ({
                          ...prev,
                          [groupKey]: g.hasPhone ? 'wa' : 'copy',
                        }));
                        onSendBrandWhatsApp(groupKey, groupIds, currentMsg);
                      }}
                      className="flex-1 sm:flex-initial justify-center min-h-[40px] sm:min-h-0 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-emerald-600/25 transition whitespace-nowrap"
                    >
                      <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                      <span>{g.hasPhone ? 'Enviar WhatsApp' : 'Copiar msg'}</span>
                    </button>
                  </div>
                </div>

                {/* Inline toggle controls */}
                <div className="flex flex-wrap items-center gap-3 text-[11px] font-semibold">
                  {groups.length > 1 && (
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedItemsBrandIds((prev) => ({
                          ...prev,
                          [groupKey]: !prev[groupKey],
                        }))
                      }
                      className="inline-flex items-center gap-1 text-slate-600 dark:text-slate-300 hover:text-sky-700 dark:hover:text-sky-300 transition"
                    >
                      {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                      <span>{isExpanded ? 'Ocultar itens' : `Ver ${g.claims.length} item(ns)`}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() =>
                      setEditingBrandId((prev) => (prev === groupKey ? null : groupKey))
                    }
                    className="inline-flex items-center gap-1 text-sky-700 dark:text-sky-300 hover:underline"
                  >
                    <Pencil className="w-3 h-3" />
                    <span>{isEditing ? 'Fechar edição' : 'Editar mensagem'}</span>
                  </button>
                </div>

                {isExpanded && (
                  <ul className="space-y-1 pl-3 border-l-2 border-slate-300/60 dark:border-white/15 text-xs">
                    {g.claims.map((c) => (
                      <li
                        key={c.id}
                        className="flex flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-slate-600 dark:text-slate-300"
                      >
                        <span className="min-w-0 truncate">
                          <strong className="font-mono text-slate-800 dark:text-slate-100">
                            {c.protocol}
                          </strong>
                          {' · '}
                          {c.product}
                          <span className="text-slate-400"> ({c.storeName || 'Loja Principal'})</span>
                        </span>
                        <span className="shrink-0 font-semibold text-slate-800 dark:text-slate-100 tabular-nums">
                          {formatCurrency(c.value)}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}

                {isEditing && (
                  <div className="space-y-1.5 pt-1">
                    <label className="block text-[11px] font-semibold text-slate-500 dark:text-slate-400">
                      Mensagem personalizada para {g.brand.name}
                    </label>
                    <textarea
                      rows={6}
                      value={currentMsg}
                      onChange={(e) =>
                        setEditedMessages((prev) => ({
                          ...prev,
                          [groupKey]: e.target.value,
                        }))
                      }
                      className="glass-input w-full p-3 text-xs leading-relaxed"
                    />
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="glass-sticky-footer px-5 pt-3.5 sm:px-6 flex items-center justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="apple-btn-secondary px-4 py-2 text-xs font-semibold min-h-[40px] sm:min-h-0"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};

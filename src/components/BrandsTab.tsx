import React from 'react';
import { Lock, Send } from 'lucide-react';
import type { Brand, Claim, CreditUsage } from '../types/indemnity';
import { formatCurrency, getBrandCreditSummary } from '../utils/storage';
import { ChannelBadge } from './Badges';

interface BrandsTabProps {
  brands: Brand[];
  claims: Claim[];
  creditUsages: CreditUsage[];
  onFilterDashboardByBrand: (brandId: string) => void;
  onEditBrand: (brandId: string) => void;
  onDeleteBrand: (brandId: string) => void;
  canManageDeletes?: boolean;
  onOpenBatchChargeModal: (brandId: string) => void;
}

export const BrandsTab: React.FC<BrandsTabProps> = ({
  brands,
  claims,
  creditUsages,
  onFilterDashboardByBrand,
  onEditBrand,
  onDeleteBrand,
  canManageDeletes = true,
  onOpenBatchChargeModal,
}) => {
  return (
    <section className="space-y-6 view-animate">
      <div className="liquid-glass p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Marcas de Calçados Indenizadas
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Consulte CNPJ, Código SETA, canal de tratativa (WhatsApp, E-mail, Site) e faça cobranças em lote.
          </p>
        </div>
        <span className="text-xs font-semibold text-sky-700 dark:text-sky-300 self-start sm:self-auto tabular-nums">
          {brands.length} fabricante(s) cadastrado(s)
        </span>
      </div>

      {brands.length === 0 ? (
        <div className="liquid-glass p-12 text-center space-y-2">
          <p className="text-base font-bold">Nenhuma marca de calçados cadastrada</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Clique no botão <strong>&quot;Cadastrar Marca&quot;</strong> no cabeçalho superior para adicionar seu primeiro fabricante.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {brands.map((b) => {
            const brandClaims = claims.filter((c) => c.brandId === b.id);
            const approvedClaims = brandClaims.filter(
              (c) => c.status === 'Aprovada' || c.status === 'Paga / Creditada'
            );
            const pendingClaims = brandClaims.filter(
              (c) => c.status === 'Em Análise' || c.status === 'Pendente'
            );
            const totalVal = brandClaims.reduce(
              (s, c) => s + (Number(c.value) || 0),
              0
            );
            const creditSummary = getBrandCreditSummary(b.id, claims, creditUsages);

            return (
              <div
                key={b.id}
                className="liquid-glass liquid-glass-hover p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap text-[11px]">
                        <span className="font-semibold text-sky-600 dark:text-sky-400">
                          {b.segment}
                        </span>
                        {b.setaCode && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="font-mono font-bold">SETA {b.setaCode}</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-lg font-bold mt-0.5">{b.name}</h3>
                      <p className="text-xs font-mono text-slate-500 dark:text-slate-400 mt-0.5">
                        CNPJ:{' '}
                        <strong className="text-slate-700 dark:text-slate-200">
                          {b.cnpj || 'Não informado'}
                        </strong>
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 shrink-0 tabular-nums">
                      SLA {b.slaDays}d
                    </span>
                  </div>

                  {/* Caminho da Tratativa */}
                  <div className="p-3 rounded-2xl bg-slate-900/5 dark:bg-white/5 space-y-1.5 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Caminho da Tratativa:
                      </span>
                      <ChannelBadge channelType={b.channelType} />
                    </div>
                    {b.whatsapp && (
                      <p className="text-slate-700 dark:text-slate-300 truncate">
                        <span className="font-semibold">WhatsApp:</span> {b.whatsapp}
                      </p>
                    )}
                    {b.email && (
                      <p className="text-slate-700 dark:text-slate-300 truncate">
                        <span className="font-semibold">E-mail:</span> {b.email}
                      </p>
                    )}
                    {b.website && (
                      <p className="text-slate-700 dark:text-slate-300 truncate">
                        <span className="font-semibold">Site:</span> {b.website}
                      </p>
                    )}
                  </div>

                  {pendingClaims.length > 0 && (
                    <button
                      type="button"
                      onClick={() => onOpenBatchChargeModal(b.id)}
                      className="w-full py-2 px-3 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 text-amber-800 dark:text-amber-200 border border-amber-400/35 text-xs font-bold flex items-center justify-center gap-1.5 transition"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Cobrar {pendingClaims.length} Pendência(s) em Lote</span>
                    </button>
                  )}
                </div>

                <div className="pt-3 border-t border-slate-300/40 dark:border-white/10 space-y-3">
                  <div className="grid grid-cols-3 gap-2 text-xs tabular-nums">
                    <div>
                      <span className="text-slate-500 block text-[11px]">Aprovadas</span>
                      <span className="font-bold">
                        {approvedClaims.length} de {brandClaims.length}
                      </span>
                    </div>
                    <div>
                      <span className="text-slate-500 block text-[11px]">Saldo Crédito</span>
                      <span className="font-bold text-indigo-600 dark:text-indigo-400">
                        {formatCurrency(creditSummary.availableBalance)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-slate-500 block text-[11px]">Montante Total</span>
                      <span className="font-extrabold text-emerald-600 dark:text-emerald-400">
                        {formatCurrency(totalVal)}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => onFilterDashboardByBrand(b.id)}
                      className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300"
                    >
                      Ver Tratativas
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => onEditBrand(b.id)}
                        className="apple-btn-secondary px-3 py-1.5 text-xs font-medium"
                      >
                        Editar
                      </button>
                      {canManageDeletes ? (
                        <button
                          type="button"
                          onClick={() => onDeleteBrand(b.id)}
                          className="apple-btn-secondary px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400"
                        >
                          Excluir
                        </button>
                      ) : (
                        <span
                          title="Somente o administrador da equipe pode excluir marcas"
                          className="px-2.5 py-1.5 rounded-xl text-[11px] font-medium text-slate-400 dark:text-slate-500 border border-slate-300/40 dark:border-white/10 inline-flex items-center gap-1"
                        >
                          <Lock className="w-3 h-3" />
                          <span>ADM</span>
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

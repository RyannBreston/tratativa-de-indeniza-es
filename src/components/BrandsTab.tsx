import React, { useMemo, useState } from 'react';
import { Lock, Search, Send, AlertTriangle, RotateCcw } from 'lucide-react';
import type { Brand, Claim, CreditUsage } from '../types/indemnity';
import {
  formatCurrency,
  getBrandCreditSummary,
  getClaimSlaInfo,
} from '../utils/storage';
import { ChannelBadge } from './Badges';

type BrandSortKey = 'name' | 'pending' | 'balance' | 'total' | 'overdue';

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
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<BrandSortKey>('name');

  const brandRows = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const queryDigits = query.replace(/\D/g, '');

    return brands
      .map((b) => {
        const brandClaims = claims.filter((c) => c.brandId === b.id);
        const approvedClaims = brandClaims.filter(
          (c) => c.status === 'Aprovada' || c.status === 'Paga / Creditada'
        );
        const pendingClaims = brandClaims.filter(
          (c) => c.status === 'Em Análise' || c.status === 'Pendente'
        );
        const overdueClaims = pendingClaims.filter(
          (c) => getClaimSlaInfo(c, b).isOverdue
        );
        const totalVal = brandClaims.reduce(
          (s, c) => s + (Number(c.value) || 0),
          0
        );
        const creditSummary = getBrandCreditSummary(b.id, claims, creditUsages);

        return {
          brand: b,
          brandClaims,
          approvedClaims,
          pendingClaims,
          overdueClaims,
          totalVal,
          creditSummary,
        };
      })
      .filter(({ brand: b }) => {
        if (!query) return true;
        const matchName = b.name.toLowerCase().includes(query);
        const matchSeta = (b.setaCode || '').toLowerCase().includes(query);
        const matchCnpjText = (b.cnpj || '').toLowerCase().includes(query);
        const matchCnpjDigits =
          Boolean(queryDigits) &&
          (b.cnpj || '').replace(/\D/g, '').includes(queryDigits);
        return matchName || matchSeta || matchCnpjText || matchCnpjDigits;
      })
      .sort((a, b) => {
        if (sortBy === 'pending') {
          return (
            b.pendingClaims.length - a.pendingClaims.length ||
            b.overdueClaims.length - a.overdueClaims.length ||
            a.brand.name.localeCompare(b.brand.name)
          );
        }
        if (sortBy === 'balance') {
          return (
            b.creditSummary.availableBalance -
              a.creditSummary.availableBalance ||
            a.brand.name.localeCompare(b.brand.name)
          );
        }
        if (sortBy === 'total') {
          return (
            b.totalVal - a.totalVal || a.brand.name.localeCompare(b.brand.name)
          );
        }
        if (sortBy === 'overdue') {
          return (
            b.overdueClaims.length - a.overdueClaims.length ||
            b.pendingClaims.length - a.pendingClaims.length ||
            a.brand.name.localeCompare(b.brand.name)
          );
        }
        return a.brand.name.localeCompare(b.brand.name);
      });
  }, [brands, claims, creditUsages, searchQuery, sortBy]);

  const hasActiveFilter = Boolean(searchQuery.trim()) || sortBy !== 'name';

  return (
    <section className="space-y-6 view-animate">
      <div className="liquid-glass p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
              Marcas de Calçados Indenizadas
            </h2>
            <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
              Consulte CNPJ, Código SETA, canal de tratativa (WhatsApp, E-mail, Site) e faça cobranças em lote.
            </p>
          </div>
          <span className="text-xs font-semibold text-sky-700 dark:text-sky-300 self-start sm:self-auto tabular-nums">
            {brandRows.length} de {brands.length} fabricante(s)
          </span>
        </div>

        {brands.length > 0 && (
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-3 border-t border-slate-300/40 dark:border-white/10">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Buscar por nome, CNPJ ou código SETA..."
                className="glass-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm"
              />
            </div>

            <div className="flex items-center gap-2">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as BrandSortKey)}
                aria-label="Ordenar marcas"
                className="glass-input px-3 py-2 text-xs sm:text-sm flex-1 sm:flex-none"
              >
                <option value="name">Ordem: A–Z</option>
                <option value="pending">Ordenar: Mais pendências</option>
                <option value="overdue">Ordenar: Maior atraso SLA</option>
                <option value="balance">Ordenar: Maior saldo crédito</option>
                <option value="total">Ordenar: Maior montante total</option>
              </select>

              {hasActiveFilter && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSortBy('name');
                  }}
                  className="apple-btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Limpar</span>
                </button>
              )}
            </div>
          </div>
        )}
      </div>

      {brands.length === 0 ? (
        <div className="liquid-glass p-12 text-center space-y-2">
          <p className="text-base font-bold">Nenhuma marca de calçados cadastrada</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Clique no botão <strong>&quot;Cadastrar Marca&quot;</strong> no cabeçalho superior para adicionar seu primeiro fabricante.
          </p>
        </div>
      ) : brandRows.length === 0 ? (
        <div className="liquid-glass p-10 text-center space-y-2">
          <p className="text-base font-bold">Nenhuma marca encontrada</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Nenhuma marca corresponde à busca &quot;{searchQuery}&quot;.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {brandRows.map(
            ({
              brand: b,
              brandClaims,
              approvedClaims,
              pendingClaims,
              overdueClaims,
              totalVal,
              creditSummary,
            }) => {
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
                      <div className="text-right shrink-0 space-y-1">
                        <span className="text-xs font-semibold text-slate-600 dark:text-slate-300 tabular-nums block">
                          SLA {b.slaDays}d
                        </span>
                        {overdueClaims.length > 0 && (
                          <span className="inline-flex items-center gap-1 text-[10px] font-bold text-rose-700 dark:text-rose-300 tabular-nums">
                            <AlertTriangle className="w-3 h-3" />
                            <span>{overdueClaims.length} atrasada(s)</span>
                          </span>
                        )}
                      </div>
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
            }
          )}
        </div>
      )}
    </section>
  );
};

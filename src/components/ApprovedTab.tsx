import React, { useMemo, useState } from 'react';
import {
  FileText,
  ShoppingCart,
  Zap,
  Hourglass,
  CreditCard,
  X,
  Plus,
  Lock,
  Pencil,
  Download,
} from 'lucide-react';
import type { Brand, Claim, CreditUsage } from '../types/indemnity';
import {
  formatCurrency,
  formatDateBR,
  getBrandCreditSummary,
  getSkuRecurrenceMap,
} from '../utils/storage';
import { ClaimCard } from './ClaimCard';

interface ApprovedTabProps {
  brands: Brand[];
  claims: Claim[];
  creditUsages: CreditUsage[];
  activeClaimId?: string | null;
  onGoToApprovedReport: () => void;
  onOpenCreditUsageModal: (preselectedBrandId?: string) => void;
  onEditCreditUsage?: (usage: CreditUsage) => void;
  onDeleteCreditUsage: (usageId: string) => void;
  canManageDeletes?: boolean;
  onOpenDetailModal: (claimId: string) => void;
  onSendWhatsApp: (claimId: string) => void;
  onPrintBoxLabel: (claimId: string) => void;
  onNotify?: (msg: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}

export const ApprovedTab: React.FC<ApprovedTabProps> = ({
  brands,
  claims,
  creditUsages,
  activeClaimId = null,
  onGoToApprovedReport,
  onOpenCreditUsageModal,
  onEditCreditUsage,
  onDeleteCreditUsage,
  canManageDeletes = true,
  onOpenDetailModal,
  onSendWhatsApp,
  onPrintBoxLabel,
  onNotify,
}) => {
  const [onlyWithBalance, setOnlyWithBalance] = useState(false);
  const approvedClaims = useMemo(
    () =>
      claims.filter(
        (c) => c.status === 'Aprovada' || c.status === 'Paga / Creditada'
      ),
    [claims]
  );

  const totalApprovedAmount = useMemo(
    () => approvedClaims.reduce((s, c) => s + (Number(c.value) || 0), 0),
    [approvedClaims]
  );

  const skuMap = useMemo(() => getSkuRecurrenceMap(claims), [claims]);

  const brandSummaries = useMemo(
    () =>
      brands.map((b) => ({
        brand: b,
        summary: getBrandCreditSummary(b.id, claims, creditUsages),
      })),
    [brands, claims, creditUsages]
  );

  const walletTotals = useMemo(() => {
    const totalApproved = brandSummaries.reduce((s, r) => s + r.summary.totalApproved, 0);
    const totalUsed = brandSummaries.reduce((s, r) => s + r.summary.totalUsed, 0);
    const availableBalance = totalApproved - totalUsed;
    return { totalApproved, totalUsed, availableBalance };
  }, [brandSummaries]);

  const visibleBrandSummaries = useMemo(
    () =>
      onlyWithBalance
        ? brandSummaries.filter((r) => r.summary.availableBalance > 0.01)
        : brandSummaries,
    [brandSummaries, onlyWithBalance]
  );

  const paymentMethods = [
    {
      key: 'Abatimento em duplicatas pago',
      label: 'Abatimento em Duplicatas Pago',
      icon: <FileText className="w-4 h-4 text-indigo-500" />,
      accent: 'text-indigo-600 dark:text-indigo-400',
    },
    {
      key: 'Desconto no próximo pedido',
      label: 'Desconto no Próximo Pedido',
      icon: <ShoppingCart className="w-4 h-4 text-amber-500" />,
      accent: 'text-amber-600 dark:text-amber-400',
    },
    {
      key: 'Pago em PIX',
      label: 'Pago em PIX',
      icon: <Zap className="w-4 h-4 text-teal-500" />,
      accent: 'text-teal-600 dark:text-teal-400',
    },
    {
      key: 'Aguardando definição',
      label: 'Aguardando Definição',
      icon: <Hourglass className="w-4 h-4 text-slate-500" />,
      accent: 'text-slate-600 dark:text-slate-300',
    },
  ];

  const handleExportCreditLedgerCsv = () => {
    if (brands.length === 0) {
      onNotify?.('Cadastre uma marca antes de exportar o extrato de créditos.', 'warning');
      return;
    }

    const headers = [
      'Marca',
      'Codigo SETA',
      'CNPJ',
      'Tipo',
      'Data',
      'Referencia / Pedido',
      'Valor (BRL)',
    ];

    const formatCsvNum = (n: number) => Number(n || 0).toFixed(2).replace('.', ',');
    const rows: string[] = [];

    for (const { brand: b, summary } of brandSummaries) {
      if (summary.totalApproved <= 0 && summary.usages.length === 0) continue;

      rows.push(
        [
          b.name,
          b.setaCode || '',
          b.cnpj || '',
          'SALDO_APROVADO',
          '',
          'Total de créditos aprovados',
          formatCsvNum(summary.totalApproved),
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(';')
      );

      for (const u of summary.usages) {
        rows.push(
          [
            b.name,
            b.setaCode || '',
            b.cnpj || '',
            'ABATIMENTO',
            formatDateBR(u.date),
            u.ref,
            formatCsvNum(-Math.abs(Number(u.amount) || 0)),
          ]
            .map((v) => `"${String(v).replace(/"/g, '""')}"`)
            .join(';')
        );
      }

      if (summary.paidPixDirectly > 0) {
        rows.push(
          [
            b.name,
            b.setaCode || '',
            b.cnpj || '',
            'PAGO_PIX',
            '',
            'Pagamentos diretos via PIX',
            formatCsvNum(-Math.abs(summary.paidPixDirectly)),
          ]
            .map((v) => `"${String(v).replace(/"/g, '""')}"`)
            .join(';')
        );
      }

      rows.push(
        [
          b.name,
          b.setaCode || '',
          b.cnpj || '',
          'SALDO_LIVRE',
          '',
          'Saldo disponível para abatimento',
          formatCsvNum(summary.availableBalance),
        ]
          .map((v) => `"${String(v).replace(/"/g, '""')}"`)
          .join(';')
      );
    }

    if (rows.length === 0) {
      onNotify?.('Não há créditos ou abatimentos para exportar.', 'warning');
      return;
    }

    const csvContent = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `extrato_carteira_creditos_${new Date()
      .toISOString()
      .slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify?.('Extrato da carteira exportado em CSV com sucesso!', 'success');
  };

  return (
    <section className="space-y-6 view-animate">
      <div className="liquid-glass p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-300 mb-1">
            Homologadas &amp; Ressarcidas
          </p>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Indenizações Aprovadas &amp; Carteira de Créditos
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400 mt-0.5">
            Controle de ressarcimentos aprovados, NFD emitidas e saldo livre de créditos por fabricante.
          </p>
        </div>
        <div className="flex items-center gap-4 shrink-0">
          <div className="text-right">
            <p className="text-xs text-slate-500 dark:text-slate-400">Montante Aprovado</p>
            <p className="text-2xl sm:text-3xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {formatCurrency(totalApprovedAmount)}
            </p>
          </div>
          <button
            type="button"
            onClick={onGoToApprovedReport}
            className="apple-btn-primary px-4 py-2.5 text-xs sm:text-sm font-semibold whitespace-nowrap"
          >
            Gerar Relatório
          </button>
        </div>
      </div>

      {/* Consolidado por Forma de Pagamento */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {paymentMethods.map((pm) => {
          const list = approvedClaims.filter(
            (c) => (c.paymentMethod || 'Aguardando definição') === pm.key
          );
          const sumVal = list.reduce((s, c) => s + (Number(c.value) || 0), 0);
          return (
            <div key={pm.key} className="liquid-glass p-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs gap-2">
                <span className="font-semibold text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5 truncate">
                  {pm.icon}
                  <span className="truncate">{pm.label}</span>
                </span>
                <span className="text-[11px] font-bold text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                  {list.length}
                </span>
              </div>
              <p className={`text-lg font-extrabold ${pm.accent} tabular-nums`}>
                {formatCurrency(sumVal)}
              </p>
            </div>
          );
        })}
      </div>

      {/* Carteira de Créditos por Marca */}
      <div className="liquid-glass p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base sm:text-lg font-bold flex items-center gap-2">
              <CreditCard className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              <span>Carteira de Créditos por Fabricante (Abatimentos &amp; Pedidos)</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Acompanhe quanto de crédito aprovado já foi descontado em pedidos/duplicatas e qual o saldo livre disponível.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
            <button
              type="button"
              onClick={handleExportCreditLedgerCsv}
              className="apple-btn-secondary px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5 text-emerald-600" />
              <span>Exportar Extrato CSV</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenCreditUsageModal()}
              className="apple-btn-primary px-4 py-2 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Registrar Abatimento / Uso de Crédito</span>
            </button>
          </div>
        </div>

        {brands.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-300/35 dark:border-white/10">
            <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
              <div>
                <span className="text-[10px] font-semibold text-slate-500 block">
                  Crédito Total Aprovado
                </span>
                <span className="font-extrabold text-slate-900 dark:text-white">
                  {formatCurrency(walletTotals.totalApproved)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-semibold text-slate-500 block">
                  Total Abatido / PIX
                </span>
                <span className="font-extrabold text-indigo-600 dark:text-indigo-400">
                  {formatCurrency(walletTotals.totalUsed)}
                </span>
              </div>
              <div>
                <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300 block">
                  Saldo Livre Geral
                </span>
                <span className="font-extrabold text-emerald-700 dark:text-emerald-300">
                  {formatCurrency(walletTotals.availableBalance)}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOnlyWithBalance((v) => !v)}
              className={`apple-btn-secondary px-3 py-1.5 text-xs font-semibold transition ${
                onlyWithBalance ? 'ring-2 ring-emerald-500 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300' : ''
              }`}
            >
              {onlyWithBalance ? 'Mostrando com saldo' : 'Somente com saldo'}
            </button>
          </div>
        )}

        {brands.length === 0 ? (
          <p className="text-xs text-slate-500">
            Cadastre marcas e aprove tratativas para visualizar os saldos de crédito por fabricante.
          </p>
        ) : visibleBrandSummaries.length === 0 ? (
          <p className="text-xs text-slate-500 py-3 text-center">
            Nenhum fabricante possui saldo livre no momento.
          </p>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visibleBrandSummaries.map(({ brand: b, summary }) => {
              const usedPct =
                summary.totalApproved > 0
                  ? Math.min(
                      100,
                      Math.round((summary.totalUsed / summary.totalApproved) * 100)
                    )
                  : 0;

              return (
                <div
                  key={b.id}
                  className="p-4 rounded-2xl bg-white/65 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 space-y-2.5 flex flex-col justify-between"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-bold truncate">{b.name}</span>
                      <button
                        type="button"
                        onClick={() => onOpenCreditUsageModal(b.id)}
                        className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline shrink-0"
                      >
                        + Abater
                      </button>
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-[11px] tabular-nums">
                      <div className="p-2 rounded-xl bg-slate-900/5 dark:bg-white/5">
                        <span className="block text-[10px] text-slate-500">Aprovado</span>
                        <span className="font-bold">{formatCurrency(summary.totalApproved)}</span>
                      </div>
                      <div className="p-2 rounded-xl bg-slate-900/5 dark:bg-white/5">
                        <span className="block text-[10px] text-slate-500">Abatido/PIX</span>
                        <span className="font-bold text-indigo-600 dark:text-indigo-400">
                          {formatCurrency(summary.totalUsed)}
                        </span>
                      </div>
                      <div className="p-2 rounded-xl bg-emerald-500/12">
                        <span className="block text-[10px] text-emerald-700 dark:text-emerald-300 font-semibold">
                          Saldo Livre
                        </span>
                        <span className="font-extrabold text-emerald-700 dark:text-emerald-300">
                          {formatCurrency(summary.availableBalance)}
                        </span>
                      </div>
                    </div>
                    <div className="w-full h-1.5 rounded-full bg-slate-900/10 dark:bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-emerald-500"
                        style={{ width: `${usedPct}%` }}
                      />
                    </div>
                  </div>

                  {summary.usages.length > 0 ? (
                    <div className="pt-2 border-t border-slate-200/60 dark:border-white/10 space-y-1 max-h-24 overflow-y-auto">
                      {summary.usages.map((u) => (
                        <div
                          key={u.id}
                          className="flex items-center justify-between text-[11px] text-slate-600 dark:text-slate-300 gap-2"
                        >
                          <span className="truncate">
                            · {u.ref} ({formatDateBR(u.date)})
                          </span>
                          <span className="font-semibold shrink-0 inline-flex items-center gap-1.5 tabular-nums">
                            {formatCurrency(u.amount)}
                            {onEditCreditUsage && (
                              <button
                                type="button"
                                onClick={() => onEditCreditUsage(u)}
                                title="Editar abatimento"
                                aria-label={`Editar abatimento ${u.ref}`}
                                className="text-sky-600 dark:text-sky-400 hover:text-sky-700 dark:hover:text-sky-300"
                              >
                                <Pencil className="w-3 h-3" />
                              </button>
                            )}
                            {canManageDeletes ? (
                              <button
                                type="button"
                                onClick={() => onDeleteCreditUsage(u.id)}
                                title="Remover abatimento"
                                aria-label={`Remover abatimento ${u.ref}`}
                                className="text-rose-500 hover:text-rose-700"
                              >
                                <X className="w-3 h-3" />
                              </button>
                            ) : (
                              <span title="Somente o administrador da equipe pode remover abatimentos">
                                <Lock className="w-2.5 h-2.5 text-slate-400" />
                              </span>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-slate-400 italic">
                      Nenhum abatimento manual lançado.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Approved Cards Grid */}
      {approvedClaims.length === 0 ? (
        <div className="liquid-glass p-12 text-center space-y-2">
          <p className="text-base font-bold">
            Nenhuma indenização aprovada até o momento
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Assim que uma tratativa for aprovada, ela aparecerá aqui com controle de NFD e forma de pagamento.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {approvedClaims.map((c, idx) => (
            <ClaimCard
              key={c.id}
              claim={c}
              brands={brands}
              skuMap={skuMap}
              index={idx}
              isActive={activeClaimId === c.id}
              onOpenDetail={onOpenDetailModal}
              onSendWhatsApp={onSendWhatsApp}
              onPrintBoxLabel={onPrintBoxLabel}
            />
          ))}
        </div>
      )}
    </section>
  );
};

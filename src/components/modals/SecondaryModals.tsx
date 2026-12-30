import React, { useEffect, useState } from 'react';
import { AlertTriangle, Check, Lock, Pencil, Truck, CreditCard, Copy, MessageCircle, X } from 'lucide-react';
import type { Brand, Claim, CreditUsage } from '../../types/indemnity';
import { useModalA11y } from '../../hooks/useModalA11y';
import { SafeImage } from '../SafeImage';
import {
  formatCurrency,
  getBrandById,
  getBrandCreditSummary,
} from '../../utils/storage';

/* ==================== 1. LIGHTBOX MODAL ==================== */
export const LightboxModal: React.FC<{
  src: string | null;
  caption: string;
  onClose: () => void;
}> = ({ src, caption, onClose }) => {
  const dialogRef = useModalA11y<HTMLDivElement>(Boolean(src));
  if (!src) return null;
  return (
    <div
      onClick={onClose}
      className="modal-overlay fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-lg"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={caption || 'Evidência fotográfica'}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="max-w-4xl w-full flex flex-col items-center gap-3 outline-none"
      >
        <div className="w-full flex items-center justify-between text-white px-2">
          <span className="text-xs sm:text-sm font-medium text-white/90">
            {caption || 'Evidência Fotográfica'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-semibold transition"
          >
            Fechar (ESC)
          </button>
        </div>
        <SafeImage
          src={src}
          alt={caption || 'Evidência ampliada'}
          className="max-h-[80vh] w-auto rounded-2xl shadow-2xl border border-white/20 object-contain"
          fallbackClassName="w-64 h-48 rounded-2xl"
          fallbackLabel="Não foi possível carregar a imagem"
        />
      </div>
    </div>
  );
};

/* ==================== 2. RESET CONFIRM MODAL ==================== */
export const ResetConfirmModal: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
}> = ({ isOpen, onClose, onConfirm }) => {
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen);
  if (!isOpen) return null;
  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-md"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Confirmar zerar dados"
        tabIndex={-1}
        className="liquid-glass-modal modal-panel-animate w-full max-w-md p-6 space-y-4 outline-none"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold">Zerar todos os dados?</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Esta ação remove todas as marcas, tratativas, créditos, NFD e fotos salvas.
            </p>
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="apple-btn-secondary px-4 py-2 text-xs font-medium"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold transition"
          >
            Sim, limpar tudo
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 3. STORES MODAL ==================== */
export const StoresModal: React.FC<{
  isOpen: boolean;
  stores: string[];
  canManageStores?: boolean;
  onClose: () => void;
  onAddStore: (name: string) => void;
  onRenameStore?: (oldName: string, newName: string) => void;
  onRemoveStore: (name: string) => void;
}> = ({
  isOpen,
  stores,
  canManageStores = true,
  onClose,
  onAddStore,
  onRenameStore,
  onRemoveStore,
}) => {
  const [newName, setNewName] = useState('');
  const [editingStore, setEditingStore] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen);
  if (!isOpen) return null;

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canManageStores || !newName.trim()) return;
    onAddStore(newName.trim());
    setNewName('');
  };

  const commitRename = (oldName: string) => {
    const clean = editingDraft.trim().slice(0, 80);
    if (!clean || clean === oldName) {
      setEditingStore(null);
      return;
    }
    onRenameStore?.(oldName, clean);
    setEditingStore(null);
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-md"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Gerenciar lojas e filiais"
        tabIndex={-1}
        className="liquid-glass-modal modal-panel-animate w-full max-w-md p-6 space-y-4 outline-none"
      >
        <div className="flex items-center justify-between pb-2 border-b border-slate-300/40 dark:border-white/10">
          <div>
            <h3 className="text-base font-bold">Gerenciar Lojas / Filiais</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Cadastre suas unidades para separar etiquetas e relatórios
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-500/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {canManageStores ? (
          <form onSubmit={handleAdd} className="flex items-center gap-2">
            <input
              type="text"
              value={newName}
              maxLength={80}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ex: Filial Shopping Centro"
              className="glass-input flex-1 px-3.5 py-2 text-xs sm:text-sm"
            />
            <button
              type="submit"
              className="apple-btn-primary px-4 py-2 text-xs font-semibold"
            >
              Adicionar
            </button>
          </form>
        ) : (
          <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-400/30 text-xs text-sky-900 dark:text-sky-100 flex items-center gap-2">
            <Lock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>
              Somente o administrador proprietário pode adicionar, renomear ou remover lojas da equipe.
            </span>
          </div>
        )}

        <div className="space-y-2 max-h-60 overflow-y-auto">
          {stores.map((st, idx) => {
            const isEditingThis = editingStore === st;
            return (
              <div
                key={st}
                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/60 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 text-xs"
              >
                {isEditingThis && canManageStores ? (
                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                    <input
                      type="text"
                      autoFocus
                      maxLength={80}
                      value={editingDraft}
                      onChange={(e) => setEditingDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          commitRename(st);
                        } else if (e.key === 'Escape') {
                          setEditingStore(null);
                        }
                      }}
                      className="glass-input flex-1 min-w-0 px-2.5 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => commitRename(st)}
                      title="Salvar nome"
                      aria-label="Salvar nome"
                      className="apple-btn-primary p-1.5 shrink-0"
                    >
                      <Check className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingStore(null)}
                      title="Cancelar"
                      aria-label="Cancelar"
                      className="apple-btn-secondary p-1.5 shrink-0"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ) : (
                  <>
                    <span className="font-semibold truncate">{st}</span>
                    <div className="flex items-center gap-2 shrink-0">
                      {canManageStores && onRenameStore && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingStore(st);
                            setEditingDraft(st);
                          }}
                          title={`Renomear ${st}`}
                          className="text-sky-600 dark:text-sky-400 hover:underline font-semibold inline-flex items-center gap-1"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Editar</span>
                        </button>
                      )}
                      {idx > 0 ? (
                        canManageStores && (
                          <button
                            type="button"
                            onClick={() => onRemoveStore(st)}
                            className="text-rose-600 dark:text-rose-400 hover:underline font-semibold"
                          >
                            Remover
                          </button>
                        )
                      ) : (
                        <span className="text-[10px] text-slate-400 font-bold">Padrão</span>
                      )}
                    </div>
                  </>
                )}
              </div>
            );
          })}
        </div>

        <div className="flex justify-end pt-2 border-t border-slate-300/40 dark:border-white/10">
          <button
            type="button"
            onClick={onClose}
            className="apple-btn-secondary px-4 py-1.5 text-xs font-semibold"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 4. BATCH CHARGE MODAL ==================== */
export const BatchChargeModal: React.FC<{
  brand: Brand | null;
  claims: Claim[];
  onClose: () => void;
  onCopyMessage: (brandId: string, message: string) => void;
  onSendWhatsApp: (brandId: string, message: string) => void;
}> = ({ brand, claims, onClose, onCopyMessage, onSendWhatsApp }) => {
  const [message, setMessage] = useState('');
  const dialogRef = useModalA11y<HTMLDivElement>(Boolean(brand));

  const pendingClaims = brand
    ? claims.filter(
        (c) =>
          c.brandId === brand.id &&
          (c.status === 'Em Análise' || c.status === 'Pendente')
      )
    : [];

  const totalVal = pendingClaims.reduce((s, c) => s + (Number(c.value) || 0), 0);
  const totalPairs = pendingClaims.reduce(
    (s, c) => s + (Number(c.pairsCount) || 1),
    0
  );

  useEffect(() => {
    if (!brand) return;
    const itemsLines = pendingClaims
      .map(
        (c, idx) =>
          `${idx + 1}. *${c.protocol}* | Cód. SETA: ${c.setaCode || '—'} | ${
            c.product
          } (${c.pairsCount || 1} par) — ${formatCurrency(c.value)} [${
            c.status
          }]`
      )
      .join('\n');

    setMessage(
      `Olá, equipe *${brand.name}*! Tudo bem?\n` +
        `Segue o consolidado das *${pendingClaims.length} tratativa(s) de indenização* em aberto (${totalPairs} pares · Total: *${formatCurrency(totalVal)}*):\n\n` +
        `${itemsLines}\n\n` +
        `Poderiam nos atualizar sobre a aprovação e liberação para emissão da NFD? Obrigado!`
    );
  }, [brand?.id, claims]);

  if (!brand) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-md overflow-y-auto"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Cobrança consolidada ${brand.name}`}
        tabIndex={-1}
        className="liquid-glass-modal modal-panel-animate w-full max-w-xl p-6 space-y-4 my-auto outline-none"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-300/40 dark:border-white/10">
          <div>
            <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400">
              Cobrança Consolidada em Lote
            </span>
            <h3 className="text-lg font-bold mt-0.5">{brand.name}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {pendingClaims.length} pendência(s) · {totalPairs} par(es) · Total:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {formatCurrency(totalVal)}
              </strong>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-full hover:bg-slate-500/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold mb-1.5">
            Mensagem Consolidada (editável antes do envio)
          </label>
          <textarea
            rows={8}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="glass-input w-full p-3.5 text-xs sm:text-sm leading-relaxed"
          />
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2 border-t border-slate-300/40 dark:border-white/10">
          <button
            type="button"
            onClick={() => onCopyMessage(brand.id, message)}
            className="apple-btn-secondary px-4 py-2 text-xs font-semibold flex items-center gap-1.5"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copiar Mensagem (E-mail / Site)</span>
          </button>
          <button
            type="button"
            onClick={() => onSendWhatsApp(brand.id, message)}
            className="apple-btn-primary px-5 py-2 text-xs font-semibold flex items-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Enviar no WhatsApp</span>
          </button>
        </div>
      </div>
    </div>
  );
};

/* ==================== 5. PICKUP MANIFEST MODAL ==================== */
export const PickupManifestModal: React.FC<{
  isOpen: boolean;
  claims: Claim[];
  brands: Brand[];
  onClose: () => void;
  onGeneratePrint: (params: {
    carrier: string;
    driver: string;
    doc: string;
    plate: string;
    selectedIds: string[];
    autoUpdateStatus: boolean;
  }) => void;
  onNotify: (msg: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}> = ({ isOpen, claims, brands, onClose, onGeneratePrint, onNotify }) => {
  const [carrier, setCarrier] = useState('');
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen);
  const [driver, setDriver] = useState('');
  const [doc, setDoc] = useState('');
  const [plate, setPlate] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [autoUpdateStatus, setAutoUpdateStatus] = useState(true);

  const eligibleClaims = claims.filter(
    (c) => c.status !== 'Recusada' && c.status !== 'Descarte'
  );

  useEffect(() => {
    if (!isOpen) return;
    setCarrier('');
    setDriver('');
    setDoc('');
    setPlate('');
    setAutoUpdateStatus(true);
    const preChecked = eligibleClaims
      .filter(
        (c) =>
          (c.physicalStatus || '').includes('Aguardando coleta') &&
          (c.status === 'Aprovada' || c.status === 'Paga / Creditada')
      )
      .map((c) => c.id);
    setSelectedIds(preChecked);
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleAll = () => {
    if (selectedIds.length === eligibleClaims.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(eligibleClaims.map((c) => c.id));
    }
  };

  const toggleOne = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const handlePrint = () => {
    if (selectedIds.length === 0) {
      onNotify(
        'Selecione pelo menos uma tratativa para constar no romaneio.',
        'warning'
      );
      return;
    }
    if (!carrier.trim()) {
      onNotify(
        'Informe a transportadora ou representante responsável pela coleta.',
        'warning'
      );
      return;
    }
    onGeneratePrint({
      carrier: carrier.trim(),
      driver: driver.trim(),
      doc: doc.trim(),
      plate: plate.trim(),
      selectedIds,
      autoUpdateStatus,
    });
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-md overflow-y-auto"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Romaneio de coleta"
        tabIndex={-1}
        className="liquid-glass-modal modal-panel-animate w-full max-w-2xl p-6 space-y-4 my-auto outline-none"
      >
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-300/40 dark:border-white/10">
          <div>
            <h3 className="text-lg font-bold flex items-center gap-2">
              <Truck className="w-5 h-5 text-sky-600 dark:text-sky-400" />
              <span>Gerar Romaneio de Coleta / Expedição</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Selecione as caixas/tratativas que estão saindo da loja e imprima o comprovante assinado
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-500/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Transportadora / Representante *
            </label>
            <input
              type="text"
              value={carrier}
              onChange={(e) => setCarrier(e.target.value)}
              placeholder="Ex: Transp. Expresso / Rep. João"
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Nome do Motorista / Portador
            </label>
            <input
              type="text"
              value={driver}
              onChange={(e) => setDriver(e.target.value)}
              placeholder="Ex: Marcos Antônio"
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              RG / CPF do Portador
            </label>
            <input
              type="text"
              value={doc}
              onChange={(e) => setDoc(e.target.value)}
              placeholder="Ex: 12.345.678-9"
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Placa do Veículo / Observação
            </label>
            <input
              type="text"
              value={plate}
              onChange={(e) => setPlate(e.target.value)}
              placeholder="Ex: ABC-1D23 · 4 volumes"
              className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold text-slate-500">
              Tratativas Disponíveis para Coleta
            </span>
            <button
              type="button"
              onClick={toggleAll}
              className="text-xs font-semibold text-sky-600 dark:text-sky-400 hover:underline"
            >
              Marcar / Desmarcar Todas
            </button>
          </div>
          <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
            {eligibleClaims.map((c) => {
              const brand = getBrandById(brands, c.brandId);
              const checked = selectedIds.includes(c.id);
              return (
                <label
                  key={c.id}
                  className="flex items-center justify-between gap-3 p-2.5 rounded-xl bg-white/60 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 cursor-pointer hover:border-sky-400 transition text-xs"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleOne(c.id)}
                      className="rounded text-sky-600"
                    />
                    <div className="min-w-0">
                      <div className="font-bold truncate">
                        {c.protocol} · {brand.name}{' '}
                        {c.setaCode ? `(${c.setaCode})` : ''}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate tabular-nums">
                        {c.product} · {c.pairsCount || 1} par(es) · NFD:{' '}
                        {c.nfdNumber || 'Pendente'}
                      </div>
                    </div>
                  </div>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 shrink-0 tabular-nums">
                    {formatCurrency(c.value)}
                  </span>
                </label>
              );
            })}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-300/40 dark:border-white/10">
          <label className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={autoUpdateStatus}
              onChange={(e) => setAutoUpdateStatus(e.target.checked)}
              className="rounded text-sky-600"
            />
            <span>
              Atualizar destino físico das selecionadas para &quot;Coletado / Enviado&quot;
            </span>
          </label>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="apple-btn-secondary px-4 py-2 text-xs font-medium"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handlePrint}
              className="apple-btn-primary px-5 py-2 text-xs font-semibold"
            >
              Imprimir Romaneio Assinado
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ==================== 6. CREDIT USAGE MODAL ==================== */
export const CreditUsageModal: React.FC<{
  isOpen: boolean;
  preselectedBrandId: string | null;
  editingUsage?: CreditUsage | null;
  brands: Brand[];
  claims: Claim[];
  creditUsages: CreditUsage[];
  onClose: () => void;
  onSave: (payload: Omit<CreditUsage, 'id'>, editingId?: string | null) => void;
  onNotify: (msg: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}> = ({
  isOpen,
  preselectedBrandId,
  editingUsage = null,
  brands,
  claims,
  creditUsages,
  onClose,
  onSave,
  onNotify,
}) => {
  const [brandId, setBrandId] = useState('');
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen);
  const [amount, setAmount] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [ref, setRef] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingUsage) {
      setBrandId(editingUsage.brandId);
      setAmount(String(editingUsage.amount ?? ''));
      setDate(editingUsage.date || new Date().toISOString().split('T')[0]);
      setRef(editingUsage.ref || '');
    } else {
      setBrandId(preselectedBrandId || brands[0]?.id || '');
      setAmount('');
      setDate(new Date().toISOString().split('T')[0]);
      setRef('');
    }
  }, [isOpen, preselectedBrandId, editingUsage, brands]);

  if (!isOpen) return null;

  const isEditing = Boolean(editingUsage);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedAmount = parseFloat(amount);
    if (!brandId || Number.isNaN(parsedAmount) || parsedAmount <= 0 || !ref.trim()) {
      onNotify(
        'Preencha a marca, o valor abatido e a referência do pedido/duplicata.',
        'warning'
      );
      return;
    }
    onSave(
      {
        brandId,
        amount: parsedAmount,
        date,
        ref: ref.trim(),
      },
      editingUsage?.id || null
    );
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[60] flex items-center justify-center p-4 bg-slate-950/50 backdrop-blur-md"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={editingUsage ? 'Editar abatimento de crédito' : 'Registrar abatimento de crédito'}
        tabIndex={-1}
        className="liquid-glass-modal modal-panel-animate w-full max-w-md p-6 space-y-4 outline-none"
      >
        <div className="flex items-center justify-between pb-2 border-b border-slate-300/40 dark:border-white/10">
          <div>
            <h3 className="text-base font-bold flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>
                {isEditing
                  ? 'Editar Abatimento / Uso de Crédito'
                  : 'Registrar Abatimento / Uso de Crédito'}
              </span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isEditing
                ? 'Corrija o fabricante, valor, data ou referência deste lançamento'
                : 'Baixe o crédito aprovado utilizado em um pedido ou boleto'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-full hover:bg-slate-500/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Fabricante / Marca *
            </label>
            <select
              value={brandId}
              onChange={(e) => setBrandId(e.target.value)}
              className="glass-input w-full px-3.5 py-2 text-xs sm:text-sm"
            >
              {brands.map((b) => {
                const summary = getBrandCreditSummary(b.id, claims, creditUsages);
                return (
                  <option key={b.id} value={b.id}>
                    {b.name} (Saldo livre: {formatCurrency(summary.availableBalance)})
                  </option>
                );
              })}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Valor Abatido (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0,00"
                className="glass-input w-full px-3.5 py-2 text-xs sm:text-sm font-bold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">
                Data do Abatimento *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="glass-input w-full px-3.5 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>
          <div>
            <label className="block text-xs font-semibold mb-1">
              Referência (Pedido, Duplicata ou Boleto) *
            </label>
            <input
              type="text"
              value={ref}
              onChange={(e) => setRef(e.target.value)}
              placeholder="Ex: Desconto no Pedido #4510 / Dup. 901"
              className="glass-input w-full px-3.5 py-2 text-xs sm:text-sm"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-300/40 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="apple-btn-secondary px-4 py-2 text-xs font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="apple-btn-primary px-4 py-2 text-xs font-semibold"
            >
              {isEditing ? 'Atualizar Abatimento' : 'Salvar Abatimento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

/* ==================== 7. DUPLICATE WARNING MODAL ==================== */
export const DuplicateWarningModal: React.FC<{
  duplicateClaim: Claim | null;
  brands: Brand[];
  onClose: () => void;
  onConfirmForce: () => void;
}> = ({ duplicateClaim, brands, onClose, onConfirmForce }) => {
  const dialogRef = useModalA11y<HTMLDivElement>(Boolean(duplicateClaim));
  if (!duplicateClaim) return null;
  const brand = getBrandById(brands, duplicateClaim.brandId);

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[70] flex items-center justify-center p-4 bg-slate-950/60 backdrop-blur-md"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Aviso de tratativa duplicada"
        tabIndex={-1}
        className="liquid-glass-modal modal-panel-animate w-full max-w-md p-6 space-y-4 outline-none"
      >
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-600 dark:text-amber-300 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold">Possível Duplicidade Detectada</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Já existe um protocolo semelhante registrado no sistema.
            </p>
          </div>
        </div>
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-xs space-y-1">
          <div className="font-bold text-amber-900 dark:text-amber-200">
            {duplicateClaim.protocol} · {brand.name}
          </div>
          <div>
            Cód. SETA: <strong>{duplicateClaim.setaCode || '—'}</strong> · Produto:{' '}
            {duplicateClaim.product}
          </div>
          <div className="tabular-nums">
            Valor: <strong>{formatCurrency(duplicateClaim.value)}</strong> · NFD:{' '}
            {duplicateClaim.nfdNumber || '—'}
          </div>
        </div>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="apple-btn-secondary px-4 py-2 text-xs font-semibold"
          >
            Cancelar / Revisar
          </button>
          <button
            type="button"
            onClick={onConfirmForce}
            className="apple-btn-primary px-4 py-2 text-xs font-semibold"
          >
            Salvar Mesmo Assim
          </button>
        </div>
      </div>
    </div>
  );
};

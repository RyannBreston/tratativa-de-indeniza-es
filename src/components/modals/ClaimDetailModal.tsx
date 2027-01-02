import React, { useState } from 'react';
import { useModalA11y } from '../../hooks/useModalA11y';
import { SafeImage } from '../SafeImage';
import {
  X,
  MessageCircle,
  Copy,
  CopyPlus,
  Receipt,
  Printer,
  FileText,
  ShieldCheck,
  Send,
  AlertTriangle,
  CheckCircle2,
  Camera,
  ImagePlus,
  Lock,
  Trash2,
  ChevronLeft,
  ChevronRight,
  Paperclip,
  Loader2,
} from 'lucide-react';
import {
  CLAIM_STATUSES,
  PAYMENT_METHODS,
  PHYSICAL_STATUSES,
  type Brand,
  type Claim,
  type ClaimPhoto,
  type ClaimStatus,
  type NfdFile,
} from '../../types/indemnity';
import {
  compressImageFile,
  formatCurrency,
  formatDateBR,
  getBrandById,
  getClaimLotAlertCount,
  getClaimSlaInfo,
  getSkuRecurrenceMap,
  parseNfdXml,
} from '../../utils/storage';
import { ChannelBadge, PaymentBadge, SlaBadge, StatusBadge } from '../Badges';

interface ClaimDetailModalProps {
  claim: Claim | null;
  brands: Brand[];
  allClaims: Claim[];
  onClose: () => void;
  onEdit: (claimId: string) => void;
  onDuplicate: (claimId: string) => void;
  onDelete: (claimId: string) => void;
  canDeleteDirectly: boolean;
  canEditStore?: boolean;
  currentUserUid?: string;
  onRequestDelete: (claimId: string, reason: string) => void;
  onClearDeleteRequest: (claimId: string, isAdminReject: boolean) => void;
  onQuickStatusChange: (claimId: string, status: ClaimStatus) => void;
  onQuickPhysicalStatusChange: (claimId: string, physicalStatus: string) => void;
  onQuickPaymentChange: (claimId: string, paymentMethod: string) => void;
  onAttachNfd: (claimId: string, nfdFile: NfdFile, nfdNumber?: string) => void;
  onAttachPaymentFile?: (claimId: string, file: NfdFile) => void;
  onRemovePaymentFile?: (claimId: string) => void;
  onNavigatePrev?: () => void;
  onNavigateNext?: () => void;
  positionLabel?: string;
  onAddPhotos?: (claimId: string, newPhotos: ClaimPhoto[]) => void;
  onRemovePhoto?: (claimId: string, photoId: string) => void;
  onAppendTimeline: (claimId: string, text: string) => void;
  onOpenLightbox: (src: string, caption: string) => void;
  onSendWhatsApp: (claimId: string) => void;
  onCopySummary: (claimId: string) => void;
  onCopySetaMirror: (claimId: string) => void;
  onPrintBoxLabel: (claimId: string) => void;
  onPrintDossier: (claimId: string) => void;
  onPrintWarrantyReceipt: (claimId: string) => void;
  onSendCustomerWarrantyWhatsApp: (claimId: string) => void;
  onNotify: (msg: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}

export const ClaimDetailModal: React.FC<ClaimDetailModalProps> = ({
  claim,
  brands,
  allClaims,
  onClose,
  onEdit,
  onDuplicate,
  onDelete,
  canDeleteDirectly,
  canEditStore = true,
  currentUserUid = '',
  onRequestDelete,
  onClearDeleteRequest,
  onQuickStatusChange,
  onQuickPhysicalStatusChange,
  onQuickPaymentChange,
  onAttachNfd,
  onAttachPaymentFile,
  onRemovePaymentFile,
  onNavigatePrev,
  onNavigateNext,
  positionLabel,
  onAddPhotos,
  onRemovePhoto,
  onAppendTimeline,
  onOpenLightbox,
  onSendWhatsApp,
  onCopySummary,
  onCopySetaMirror,
  onPrintBoxLabel,
  onPrintDossier,
  onPrintWarrantyReceipt,
  onSendCustomerWarrantyWhatsApp,
  onNotify,
}) => {
  const [timelineNote, setTimelineNote] = useState('');
  const [isDeleteRequestFormOpen, setIsDeleteRequestFormOpen] = useState(false);
  const [deleteReasonInput, setDeleteReasonInput] = useState('');
  const [confirmDeletePhotoId, setConfirmDeletePhotoId] = useState<string | null>(null);
  const [isCompressingPhotos, setIsCompressingPhotos] = useState(false);
  const [isUploadingPayment, setIsUploadingPayment] = useState(false);
  const dialogRef = useModalA11y<HTMLDivElement>(Boolean(claim));

  React.useEffect(() => {
    setConfirmDeletePhotoId(null);
    setIsDeleteRequestFormOpen(false);
    setDeleteReasonInput('');
  }, [claim?.id]);

  React.useEffect(() => {
    if (!claim || (!onNavigatePrev && !onNavigateNext)) return;
    const handleNavKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const tag = (document.activeElement?.tagName || '').toUpperCase();
      if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return;
      if (e.key === 'j' || e.key === 'J' || e.key === 'ArrowDown') {
        if (onNavigateNext) {
          e.preventDefault();
          onNavigateNext();
        }
      } else if (e.key === 'k' || e.key === 'K' || e.key === 'ArrowUp') {
        if (onNavigatePrev) {
          e.preventDefault();
          onNavigatePrev();
        }
      }
    };
    window.addEventListener('keydown', handleNavKey);
    return () => window.removeEventListener('keydown', handleNavKey);
  }, [claim, onNavigatePrev, onNavigateNext]);

  if (!claim) return null;

  const brand = getBrandById(brands, claim.brandId);
  const photos = Array.isArray(claim.photos) ? claim.photos : [];
  const timeline = Array.isArray(claim.timeline) ? claim.timeline : [];
  const hasNfd = Boolean(claim.nfdFile) || Boolean(claim.nfdNumber);
  const slaInfo = getClaimSlaInfo(claim, brand);
  const isCustomerOrigin = claim.originType === 'Cliente / Garantia';
  const lotCount = getClaimLotAlertCount(claim, getSkuRecurrenceMap(allClaims));

  const handleAuditNfdUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      onNotify('O arquivo da NFD deve ter no máximo 8 MB.', 'warning');
      return;
    }

    const isXml =
      file.name.toLowerCase().endsWith('.xml') || file.type.includes('xml');
    let parsedNfdNumber = '';

    const readDataUrl = () => {
      const reader = new FileReader();
      reader.onload = (ev) => {
        onAttachNfd(
          claim.id,
          {
            name: file.name,
            type: file.type || 'application/octet-stream',
            dataUrl: String(ev.target?.result || ''),
          },
          parsedNfdNumber || file.name.replace(/\.[^/.]+$/, '')
        );
      };
      reader.readAsDataURL(file);
    };

    if (isXml) {
      const textReader = new FileReader();
      textReader.onload = (ev) => {
        const parsed = parseNfdXml(String(ev.target?.result || ''), brand.cnpj);
        if (parsed && parsed.nNf) {
          parsedNfdNumber = `NFD ${parsed.nNf}${
            parsed.serie ? ' - Série ' + parsed.serie : ''
          }`;
          if (parsed.cnpjMatch === false) {
            onNotify(
              `Alerta XML: CNPJ destinatário (${parsed.destCnpj}) diverge da marca!`,
              'warning'
            );
          } else {
            onNotify(`XML lido: NFD ${parsed.nNf} vinculada!`, 'success');
          }
        }
        readDataUrl();
      };
      textReader.readAsText(file);
    } else {
      readDataUrl();
    }
    e.target.value = '';
  };

  const handleAddNote = (e: React.FormEvent) => {
    e.preventDefault();
    if (!timelineNote.trim()) return;
    onAppendTimeline(claim.id, timelineNote.trim());
    setTimelineNote('');
  };

  const handlePaymentReceiptUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !onAttachPaymentFile) return;
    if (file.size > 8 * 1024 * 1024) {
      onNotify('O comprovante deve ter no máximo 8 MB.', 'warning');
      return;
    }
    setIsUploadingPayment(true);
    try {
      let dataUrl = '';
      let mimeType = file.type || 'application/octet-stream';
      if (file.type.startsWith('image/')) {
        dataUrl = await compressImageFile(file, 1100, 0.8);
        mimeType = 'image/jpeg';
      } else {
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = (ev) => resolve(String(ev.target?.result || ''));
          reader.onerror = () => reject(new Error('Falha ao ler o arquivo'));
          reader.readAsDataURL(file);
        });
      }
      if (!dataUrl) {
        onNotify('Não foi possível ler o comprovante selecionado.', 'error');
        return;
      }
      onAttachPaymentFile(claim.id, {
        name: file.name,
        type: mimeType,
        dataUrl,
      });
    } catch {
      onNotify('Não foi possível processar o comprovante.', 'error');
    } finally {
      setIsUploadingPayment(false);
    }
  };

  const handleDetailPhotosSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).filter((f) =>
      f.type.startsWith('image/')
    );
    e.target.value = '';
    if (files.length === 0 || !onAddPhotos) return;
    setIsCompressingPhotos(true);
    try {
      const results = await Promise.allSettled(
        files.map(async (f, idx) => {
          const dataUrl = await compressImageFile(f, 960, 0.76);
          return {
            id: `ph-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
            name: f.name,
            dataUrl,
          } satisfies ClaimPhoto;
        })
      );
      const processed = results
        .filter((r): r is PromiseFulfilledResult<ClaimPhoto> => r.status === 'fulfilled')
        .map((r) => r.value);
      if (processed.length > 0) {
        onAddPhotos(claim.id, processed);
      } else {
        onNotify('Não foi possível processar as imagens selecionadas.', 'warning');
      }
    } finally {
      setIsCompressingPhotos(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-4 lg:p-0 lg:items-stretch lg:justify-end bg-slate-950/55 backdrop-blur-md overflow-y-auto lg:overflow-hidden"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={`Detalhes da tratativa ${claim.protocol}`}
        tabIndex={-1}
        className="liquid-glass-modal drawer-panel-animate w-full max-w-2xl lg:max-w-[660px] lg:h-full lg:max-h-[100dvh] lg:rounded-none lg:rounded-l-[26px] lg:border-r-0 lg:border-y-0 my-auto lg:my-0 flex flex-col lg:overflow-hidden outline-none"
      >
        {/* Header */}
        <div className="lg:sticky lg:top-0 lg:z-10 flex items-start justify-between gap-3 px-5 pt-4 pb-4 sm:px-7 sm:pt-6 border-b border-slate-300/40 dark:border-white/10 lg:bg-white/75 lg:dark:bg-slate-950/75 lg:backdrop-blur-xl lg:rounded-tl-[26px] shrink-0">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-sky-700 dark:text-sky-300">
                {claim.protocol}
              </span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span className="text-xs font-semibold">
                {claim.storeName || 'Loja Principal'}
              </span>
              <span aria-hidden="true" className="text-slate-400">
                ·
              </span>
              <span
                className={`text-xs font-semibold ${
                  isCustomerOrigin ? 'text-purple-700 dark:text-purple-300' : ''
                }`}
              >
                {isCustomerOrigin ? 'Garantia Cliente' : 'Estoque'}
              </span>
              {claim.setaCode && (
                <>
                  <span aria-hidden="true" className="text-slate-400">
                    ·
                  </span>
                  <span className="text-xs font-mono font-bold">
                    SETA: {claim.setaCode}
                  </span>
                </>
              )}
              <StatusBadge status={claim.status} />
              <SlaBadge slaInfo={slaInfo} />
            </div>
            <h3 className="text-lg sm:text-xl font-bold mt-2">{claim.product}</h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Fabricante: <strong>{brand.name}</strong>
              {brand.cnpj && (
                <>
                  {' '}
                  · CNPJ: <strong className="font-mono">{brand.cnpj}</strong>
                </>
              )}
              {brand.setaCode && (
                <>
                  {' '}
                  · Cód. Forn. SETA: <strong>{brand.setaCode}</strong>
                </>
              )}{' '}
              · Data: <strong className="tabular-nums">{formatDateBR(claim.date)}</strong>
              {claim.updatedByName && (
                <>
                  {' '}
                  · Atualizado por: <strong>{claim.updatedByName}</strong>
                </>
              )}
            </p>
          </div>
          <div className="flex items-center gap-1 shrink-0">
            {(onNavigatePrev || onNavigateNext || positionLabel) && (
              <div className="flex items-center gap-0.5 mr-0.5 px-0.5 py-0.5 rounded-xl bg-slate-500/10 border border-slate-300/35 dark:border-white/10">
                <button
                  type="button"
                  onClick={onNavigatePrev}
                  disabled={!onNavigatePrev}
                  title="Tratativa anterior (↑ ou K)"
                  aria-label="Tratativa anterior"
                  className="p-1.5 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 transition disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                {positionLabel && (
                  <span className="text-[11px] font-mono font-semibold text-slate-600 dark:text-slate-300 px-1 tabular-nums">
                    {positionLabel}
                  </span>
                )}
                <button
                  type="button"
                  onClick={onNavigateNext}
                  disabled={!onNavigateNext}
                  title="Próxima tratativa (↓ ou J)"
                  aria-label="Próxima tratativa"
                  className="p-1.5 rounded-lg hover:bg-white/60 dark:hover:bg-white/10 transition disabled:opacity-30 disabled:cursor-not-allowed"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar modal"
              className="p-2 rounded-full hover:bg-slate-500/10 transition shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Scrollable Body */}
        <div className="px-5 py-4 sm:px-7 sm:py-5 space-y-5 flex-1 lg:overflow-y-auto">

        {!canEditStore && (
          <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-400/30 text-xs text-sky-900 dark:text-sky-100 flex items-center gap-2">
            <Lock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>
              <strong>Acesso restrito:</strong> sua conta não tem permissão para acessar registros de{' '}
              <strong>{claim.storeName || 'Loja Principal'}</strong>.
            </span>
          </div>
        )}

        {claim.deleteRequested && (
          <div className="p-3.5 rounded-2xl bg-rose-500/12 border border-rose-400/40 text-xs text-rose-900 dark:text-rose-100 space-y-2.5">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div className="flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
                <div className="space-y-0.5">
                  <p className="font-bold">
                    Solicitação de exclusão pendente de autorização do administrador
                  </p>
                  <p className="text-[11px] opacity-90">
                    Solicitado por{' '}
                    <strong>{claim.deleteRequestedByName || 'Membro da equipe'}</strong>
                    {claim.deleteRequestedAt ? ` em ${claim.deleteRequestedAt}` : ''}
                    {claim.deleteRequestReason ? ` · Motivo: "${claim.deleteRequestReason}"` : ''}
                  </p>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {canDeleteDirectly ? (
                  <>
                    <button
                      type="button"
                      onClick={() => onClearDeleteRequest(claim.id, true)}
                      className="apple-btn-secondary px-3 py-1.5 text-[11px] font-semibold"
                    >
                      Recusar Solicitação
                    </button>
                    <button
                      type="button"
                      onClick={() => onDelete(claim.id)}
                      className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Autorizar e Excluir</span>
                    </button>
                  </>
                ) : (
                  currentUserUid &&
                  claim.deleteRequestedByUid === currentUserUid && (
                    <button
                      type="button"
                      onClick={() => onClearDeleteRequest(claim.id, false)}
                      className="apple-btn-secondary px-3 py-1.5 text-[11px] font-semibold"
                    >
                      Cancelar Solicitação
                    </button>
                  )
                )}
              </div>
            </div>
          </div>
        )}

        {lotCount >= 3 && (
          <div className="p-3 rounded-2xl bg-orange-500/15 border border-orange-400/35 text-xs font-bold text-orange-800 dark:text-orange-200 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              Alerta de Reincidência de Lote: este SKU/Modelo possui {lotCount} tratativas nos últimos 30 dias.
            </span>
          </div>
        )}

        {/* Quick Actions Bar */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSendWhatsApp(claim.id)}
            className="apple-btn-primary px-3.5 py-2 text-xs font-semibold flex items-center gap-1.5"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Cobrar no WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={() => onCopySummary(claim.id)}
            className="apple-btn-secondary px-3 py-2 text-xs font-semibold flex items-center gap-1"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copiar Resumo</span>
          </button>
          <button
            type="button"
            onClick={() => onCopySetaMirror(claim.id)}
            className="apple-btn-secondary px-3 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 flex items-center gap-1"
          >
            <Receipt className="w-3.5 h-3.5" />
            <span>Espelho Fiscal SETA</span>
          </button>
          <button
            type="button"
            onClick={() => onPrintBoxLabel(claim.id)}
            className="apple-btn-secondary px-3 py-2 text-xs font-semibold flex items-center gap-1"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Etiqueta Caixa</span>
          </button>
          <button
            type="button"
            onClick={() => onPrintDossier(claim.id)}
            className="apple-btn-secondary px-3 py-2 text-xs font-semibold flex items-center gap-1"
          >
            <FileText className="w-3.5 h-3.5" />
            <span>Dossiê PDF</span>
          </button>
          {isCustomerOrigin && (
            <>
              <button
                type="button"
                onClick={() => onPrintWarrantyReceipt(claim.id)}
                className="apple-btn-secondary px-3 py-2 text-xs font-semibold text-purple-700 dark:text-purple-300 flex items-center gap-1"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Protocolo Garantia (CDC)</span>
              </button>
              <button
                type="button"
                onClick={() => onSendCustomerWarrantyWhatsApp(claim.id)}
                className="apple-btn-secondary px-3 py-2 text-xs font-semibold text-purple-700 dark:text-purple-300 flex items-center gap-1"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Avisar Cliente</span>
              </button>
            </>
          )}
        </div>

        {isCustomerOrigin && (
          <div className="p-3.5 rounded-2xl bg-purple-500/10 border border-purple-400/25 text-xs space-y-1">
            <span className="font-bold text-purple-800 dark:text-purple-200 block">
              Atendimento de Garantia ao Consumidor (CDC)
            </span>
            <span>
              Cliente: <strong>{claim.customerName || '—'}</strong> · WhatsApp:{' '}
              <strong>{claim.customerPhone || '—'}</strong> · Compra:{' '}
              <strong className="tabular-nums">{formatDateBR(claim.saleDate)}</strong>
            </span>
          </div>
        )}

        {/* Brand Channel */}
        <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-400/25 text-xs flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="font-bold text-sky-700 dark:text-sky-300">
              Caminho da Tratativa:
            </span>
            <ChannelBadge channelType={brand.channelType} />
          </div>
          <span className="text-slate-600 dark:text-slate-300">
            {[
              brand.whatsapp ? `WhatsApp: ${brand.whatsapp}` : '',
              brand.email ? `E-mail: ${brand.email}` : '',
              brand.website ? `Site: ${brand.website}` : '',
            ]
              .filter(Boolean)
              .join(' · ') || 'Canal registrado no cadastro da marca'}
          </span>
        </div>

        {/* Summary Metrics */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
          <div className="p-3.5 rounded-2xl bg-white/50 dark:bg-white/5">
            <span className="text-slate-500 block">
              Valor Total ({claim.pairsCount || 1} par)
            </span>
            <span className="text-base font-extrabold text-emerald-600 dark:text-emerald-400 mt-0.5 block tabular-nums">
              {formatCurrency(claim.value)}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/50 dark:bg-white/5">
            <span className="text-slate-500 block">Grade / NF-e Compra</span>
            <span className="font-bold mt-0.5 block truncate">
              {claim.shoeSize || '—'} · {claim.originNfe || 'Sem NF-e'}
            </span>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/50 dark:bg-white/5">
            <span className="text-slate-500 block">Defeito / Motivo</span>
            <span className="font-bold mt-0.5 block truncate">{claim.reason}</span>
          </div>
          <div className="p-3.5 rounded-2xl bg-white/50 dark:bg-white/5">
            <span className="text-slate-500 block">Solicitante / Prazo</span>
            <span className="font-bold mt-0.5 block truncate">
              {claim.requester || 'Loja'} · {slaInfo.label}
            </span>
          </div>
        </div>

        {/* Physical Status */}
        <div className="p-3.5 rounded-2xl bg-cyan-500/8 border border-cyan-400/25 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            <label
              htmlFor="detailQuickPhysicalStatusSelect"
              className="font-bold text-cyan-800 dark:text-cyan-200 whitespace-nowrap"
            >
              Destino Físico do Calçado:
            </label>
            <select
              id="detailQuickPhysicalStatusSelect"
              disabled={!canEditStore}
              value={claim.physicalStatus || 'Aguardando coleta na loja'}
              onChange={(e) => {
                const next = e.target.value;
                if (next !== (claim.physicalStatus || 'Aguardando coleta na loja')) {
                  onQuickPhysicalStatusChange(claim.id, next);
                }
              }}
              className="glass-input px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {PHYSICAL_STATUSES.map((ps) => (
                <option key={ps} value={ps}>
                  {ps}
                </option>
              ))}
            </select>
          </div>
          {claim.trackingCode && (
            <span className="font-mono font-bold text-slate-700 dark:text-slate-200">
              Rastreio: {claim.trackingCode}
            </span>
          )}
        </div>

        {/* Financial Payment */}
        <div className="p-4 rounded-2xl bg-emerald-500/8 border border-emerald-400/25 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-emerald-700 dark:text-emerald-300 block">
                Forma de Pagamento / Ressarcimento
              </span>
              <div className="mt-1 flex flex-wrap items-center gap-2">
                <PaymentBadge paymentMethod={claim.paymentMethod} />
                {claim.paymentRef && (
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                    Ref.: {claim.paymentRef}
                  </span>
                )}
              </div>
            </div>
            <select
              disabled={!canEditStore}
              value={claim.paymentMethod || 'Aguardando definição'}
              onChange={(e) => onQuickPaymentChange(claim.id, e.target.value)}
              className="glass-input px-3 py-1.5 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {PAYMENT_METHODS.map((pm) => (
                <option key={pm} value={pm}>
                  {pm}
                </option>
              ))}
            </select>
          </div>

          <div className="pt-2.5 border-t border-emerald-400/20 flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <span className="text-[11px] font-bold text-emerald-800 dark:text-emerald-200 flex items-center gap-1.5">
                <Paperclip className="w-3.5 h-3.5 shrink-0" />
                <span>Comprovante (PIX / Duplicata)</span>
              </span>
              <span className="text-[11px] text-slate-600 dark:text-slate-300 block truncate max-w-[260px]">
                {claim.paymentFile
                  ? claim.paymentFile.name
                  : 'Nenhum comprovante anexado ainda.'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              {claim.paymentFile && (
                <>
                  <a
                    href={claim.paymentFile.dataUrl}
                    download={claim.paymentFile.name}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="apple-btn-secondary px-3 py-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
                  >
                    Abrir comprovante
                  </a>
                  {canEditStore && onRemovePaymentFile && (
                    <button
                      type="button"
                      onClick={() => onRemovePaymentFile(claim.id)}
                      title="Remover comprovante"
                      aria-label="Remover comprovante"
                      className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </>
              )}
              {canEditStore && onAttachPaymentFile && (
                <label
                  className={`apple-btn-primary px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5 ${
                    isUploadingPayment ? 'opacity-70 pointer-events-none' : 'cursor-pointer'
                  }`}
                >
                  {isUploadingPayment && <Loader2 className="w-3 h-3 animate-spin" />}
                  <span>
                    {isUploadingPayment
                      ? 'Enviando...'
                      : claim.paymentFile
                        ? 'Substituir'
                        : '+ Anexar comprovante'}
                  </span>
                  <input
                    type="file"
                    accept=".pdf,image/*"
                    className="hidden"
                    onChange={handlePaymentReceiptUpload}
                  />
                </label>
              )}
            </div>
          </div>
        </div>

        {/* NFD Section */}
        <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-400/25 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <span className="text-xs font-bold text-indigo-700 dark:text-indigo-300 block">
                Nota Fiscal de Devolução (NFD)
              </span>
              <span className="text-xs text-slate-600 dark:text-slate-300">
                {hasNfd ? (
                  <>
                    Número:{' '}
                    <strong>{claim.nfdNumber || 'Informado no anexo'}</strong>
                  </>
                ) : (
                  'Nenhuma NFD anexada ainda a esta tratativa.'
                )}
              </span>
            </div>
            <div className="flex items-center gap-2">
              {claim.nfdFile && (
                <a
                  href={claim.nfdFile.dataUrl}
                  download={claim.nfdFile.name}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold text-indigo-700 dark:text-indigo-300"
                >
                  Abrir NFD ({claim.nfdFile.name})
                </a>
              )}
              {canEditStore && (
                <label className="apple-btn-primary px-3.5 py-1.5 text-xs font-semibold cursor-pointer">
                  <span>{claim.nfdFile ? 'Substituir NFD' : '+ Anexar NFD'}</span>
                  <input
                    type="file"
                    accept=".pdf,.xml,image/*"
                    className="hidden"
                    onChange={handleAuditNfdUpload}
                  />
                </label>
              )}
            </div>
          </div>
        </div>

        {claim.notes && (
          <div className="p-4 rounded-2xl bg-white/50 dark:bg-white/5 text-xs sm:text-sm leading-relaxed">
            <span className="font-bold block text-xs text-slate-500 mb-1">
              Observações Técnicas
            </span>
            {claim.notes}
          </div>
        )}

        {/* Photos */}
        <div className="space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h4 className="text-xs font-bold text-slate-500">
                Evidências Fotográficas ({photos.length})
              </h4>
              <span className="text-[11px] text-slate-400">
                Clique na foto para ampliar · Fotos sincronizadas na nuvem
              </span>
            </div>
            {canEditStore && onAddPhotos && (
              <div className="flex items-center gap-2">
                {isCompressingPhotos && (
                  <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 inline-flex items-center gap-1">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Comprimindo...</span>
                  </span>
                )}
                <label
                  className={`apple-btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 ${
                    isCompressingPhotos ? 'opacity-65 pointer-events-none' : 'cursor-pointer'
                  }`}
                >
                  <Camera className="w-3.5 h-3.5" />
                  <span>Câmera</span>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={handleDetailPhotosSelected}
                  />
                </label>
                <label
                  className={`apple-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 ${
                    isCompressingPhotos ? 'opacity-65 pointer-events-none' : 'cursor-pointer'
                  }`}
                >
                  <ImagePlus className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                  <span>Galeria</span>
                  <input
                    type="file"
                    accept="image/*"
                    multiple
                    className="hidden"
                    onChange={handleDetailPhotosSelected}
                  />
                </label>
              </div>
            )}
          </div>
          {photos.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-4 text-center rounded-2xl bg-white/30 dark:bg-white/5">
              Nenhuma fotografia anexada.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              {photos.map((p, idx) => {
                const isConfirmingDelete = confirmDeletePhotoId === p.id;
                return (
                  <div
                    key={p.id}
                    onClick={() => {
                      if (isConfirmingDelete) return;
                      onOpenLightbox(p.dataUrl, `${claim.protocol} — Foto ${idx + 1}`);
                    }}
                    className={`group relative rounded-2xl overflow-hidden aspect-video border border-white/60 shadow ${
                      isConfirmingDelete ? 'cursor-default' : 'cursor-zoom-in'
                    }`}
                  >
                    <SafeImage
                      src={p.dataUrl}
                      alt={`Evidência ${idx + 1}`}
                      loading="lazy"
                      decoding="async"
                      className={`w-full h-full object-cover transition duration-300 ${
                        isConfirmingDelete ? 'scale-105 blur-[2px] brightness-50' : 'group-hover:scale-105'
                      }`}
                      fallbackClassName="w-full h-full"
                      fallbackLabel="Foto indisponível"
                    />
                    {canEditStore && onRemovePhoto && !isConfirmingDelete && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          setConfirmDeletePhotoId(p.id);
                        }}
                        title="Remover foto"
                        aria-label="Remover foto"
                        className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600/90 text-white flex items-center justify-center opacity-90 sm:opacity-0 sm:group-hover:opacity-100 focus-visible:opacity-100 transition shadow hover:bg-rose-700"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                    {isConfirmingDelete && canEditStore && onRemovePhoto ? (
                      <div
                        role="alertdialog"
                        aria-label="Confirmar exclusão da imagem"
                        onClick={(e) => e.stopPropagation()}
                        className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center justify-center gap-2 p-2.5 text-center"
                      >
                        <p className="text-[11px] font-bold text-white leading-tight">
                          Excluir esta imagem?
                        </p>
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeletePhotoId(null);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 text-white text-[11px] font-semibold transition"
                          >
                            Não
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setConfirmDeletePhotoId(null);
                              onRemovePhoto(claim.id, p.id);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-bold transition shadow-sm"
                          >
                            Excluir
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition flex items-end p-2 pointer-events-none">
                        <span className="text-[11px] text-white font-medium">
                          Ampliar evidência
                        </span>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Timeline */}
        <div className="p-4 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold text-slate-600 dark:text-slate-300">
              Linha do Tempo / Comentários &amp; Auditoria
            </h4>
            <span className="text-[11px] text-slate-400 tabular-nums">
              {timeline.length} registro(s)
            </span>
          </div>
          {canEditStore && (
            <form onSubmit={handleAddNote} className="flex items-center gap-2">
              <input
                type="text"
                value={timelineNote}
                onChange={(e) => setTimelineNote(e.target.value)}
                placeholder="Escreva um comentário livre ou atualização de cobrança..."
                maxLength={200}
                className="glass-input flex-1 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="apple-btn-primary px-3.5 py-2 text-xs font-semibold shrink-0"
              >
                Comentar
              </button>
            </form>
          )}
          <div className="space-y-2 max-h-36 overflow-y-auto pr-1">
            {timeline.length === 0 ? (
              <p className="text-[11px] text-slate-400 italic">
                Nenhum registro na linha do tempo ainda.
              </p>
            ) : (
              timeline.map((item, idx) => (
                <div key={`${item.at}-${idx}`} className="flex items-start gap-2 text-xs">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500 mt-1.5 shrink-0" />
                  <div>
                    <span className="font-mono text-[10px] font-bold text-slate-500 dark:text-slate-400 mr-1.5 tabular-nums">
                      {item.at}
                    </span>
                    <span className="text-slate-700 dark:text-slate-200">{item.text}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Inline Delete Request Form for Non-Admin Members */}
        {canEditStore && !canDeleteDirectly && isDeleteRequestFormOpen && !claim.deleteRequested && (
          <div className="p-3.5 rounded-2xl bg-rose-500/8 border border-rose-400/30 space-y-2.5">
            <div className="space-y-1">
              <label
                htmlFor="deleteRequestReasonInput"
                className="block text-xs font-bold text-rose-800 dark:text-rose-200"
              >
                Motivo da solicitação de exclusão
              </label>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Somente o administrador da equipe pode concluir a exclusão. Descreva o motivo para agilizar a autorização.
              </p>
            </div>
            <input
              id="deleteRequestReasonInput"
              type="text"
              value={deleteReasonInput}
              onChange={(e) => setDeleteReasonInput(e.target.value)}
              placeholder="Ex: Tratativa duplicada, erro no lançamento..."
              maxLength={300}
              className="glass-input w-full px-3 py-2 text-xs"
            />
            <div className="flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => {
                  setIsDeleteRequestFormOpen(false);
                  setDeleteReasonInput('');
                }}
                className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  onRequestDelete(claim.id, deleteReasonInput.trim());
                  setIsDeleteRequestFormOpen(false);
                  setDeleteReasonInput('');
                }}
                className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition inline-flex items-center gap-1.5"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Enviar Solicitação</span>
              </button>
            </div>
          </div>
        )}

        </div>

        {/* Footer Actions */}
        <div className="glass-sticky-footer lg:rounded-none lg:rounded-bl-[26px] flex flex-wrap items-center justify-between gap-2.5 px-5 pt-3.5 sm:px-7 shrink-0">
          <div className="flex flex-wrap items-center gap-2">
            {canEditStore && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onEdit(claim.id);
                }}
                className="apple-btn-secondary px-3.5 py-2 text-xs font-semibold"
              >
                Editar Dados
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                onClose();
                onDuplicate(claim.id);
              }}
              className="apple-btn-secondary px-3.5 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1.5"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              <span>Duplicar</span>
            </button>
            {canDeleteDirectly ? (
              <button
                type="button"
                onClick={() => onDelete(claim.id)}
                className="apple-btn-secondary px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400"
              >
                Excluir
              </button>
            ) : !canEditStore ? null : claim.deleteRequested ? (
              <span className="px-3 py-2 rounded-xl text-xs font-semibold bg-rose-500/12 text-rose-700 dark:text-rose-300 border border-rose-400/30 inline-flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Aguardando ADM</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={() => setIsDeleteRequestFormOpen((v) => !v)}
                className="apple-btn-secondary px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Solicitar Exclusão</span>
              </button>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <label
                htmlFor="detailQuickStatusSelect"
                className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap"
              >
                Status:
              </label>
              <select
                id="detailQuickStatusSelect"
                disabled={!canEditStore}
                value={claim.status}
                onChange={(e) => {
                  const next = e.target.value as ClaimStatus;
                  if (next !== claim.status) {
                    onQuickStatusChange(claim.id, next);
                  }
                }}
                className="glass-input px-2.5 py-1.5 text-xs font-semibold disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {CLAIM_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
            {claim.status !== 'Aprovada' && claim.status !== 'Paga / Creditada' ? (
              canEditStore && (
                <button
                  type="button"
                  onClick={() => onQuickStatusChange(claim.id, 'Aprovada')}
                  className="apple-btn-primary px-4 py-2 text-xs font-semibold flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>Aprovar Indenização</span>
                </button>
              )
            ) : (
              <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-500/10">
                <CheckCircle2 className="w-3.5 h-3.5" />
                <span>Indenização Homologada</span>
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

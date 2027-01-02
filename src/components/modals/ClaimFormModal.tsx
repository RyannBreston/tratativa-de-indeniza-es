import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Camera, CheckCircle2, ChevronDown, ChevronUp, FileText, ImagePlus, Loader2, Plus, X, Zap } from 'lucide-react';
import {
  CLAIM_STATUSES,
  DEFECT_REASONS,
  PAYMENT_METHODS,
  PHYSICAL_STATUSES,
  type Brand,
  type Claim,
  type ClaimOriginType,
  type ClaimPhoto,
  type ClaimStatus,
  type NfdFile,
} from '../../types/indemnity';
import {
  compressImageFile,
  formatCurrency,
  getBrandById,
  parseNfdXml,
} from '../../utils/storage';
import { ChannelBadge } from '../Badges';
import { SafeImage } from '../SafeImage';
import { useModalA11y } from '../../hooks/useModalA11y';

export interface ClaimFormPayload {
  originType: ClaimOriginType;
  storeName: string;
  requester: string;
  customerName: string;
  customerPhone: string;
  saleDate: string;
  brandId: string;
  setaCode: string;
  product: string;
  shoeSize: string;
  pairsCount: number;
  unitValue: number;
  value: number;
  originNfe: string;
  date: string;
  status: ClaimStatus;
  physicalStatus: string;
  trackingCode: string;
  reason: string;
  paymentMethod: string;
  paymentRef: string;
  nfdNumber: string;
  nfdFile: NfdFile | null;
  notes: string;
  photos: ClaimPhoto[];
}

interface ClaimFormModalProps {
  isOpen: boolean;
  editingClaim: Claim | null;
  brands: Brand[];
  claims: Claim[];
  stores: string[];
  editableStores?: string[];
  duplicateDraft?: Partial<Claim> | null;
  newlyCreatedBrandId: string | null;
  onClose: () => void;
  onOpenStoresModal: () => void;
  onOpenBrandModal?: () => void;
  onSubmit: (
    payload: ClaimFormPayload,
    editingId: string | null,
    keepOpenForNext?: boolean
  ) => boolean | void;
  onNotify: (msg: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}

export const ClaimFormModal: React.FC<ClaimFormModalProps> = ({
  isOpen,
  editingClaim,
  brands,
  claims,
  stores,
  editableStores,
  duplicateDraft = null,
  newlyCreatedBrandId,
  onClose,
  onOpenStoresModal,
  onOpenBrandModal,
  onSubmit,
  onNotify,
}) => {
  const selectableStores = useMemo(
    () => (editableStores && editableStores.length > 0 ? editableStores : stores),
    [editableStores, stores]
  );
  const [originType, setOriginType] = useState<ClaimOriginType>('Estoque / Loja');
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen);
  const [storeName, setStoreName] = useState(selectableStores[0] || 'Loja Principal');
  const [requester, setRequester] = useState('');
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [saleDate, setSaleDate] = useState('');
  const [brandId, setBrandId] = useState('');
  const [setaCode, setSetaCode] = useState('');
  const [setaHint, setSetaHint] = useState('');
  const [product, setProduct] = useState('');
  const [shoeSize, setShoeSize] = useState('');
  const [pairsCount, setPairsCount] = useState<number>(1);
  const [unitValue, setUnitValue] = useState<string>('');
  const [totalValue, setTotalValue] = useState<string>('');
  const [originNfe, setOriginNfe] = useState('');
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [status, setStatus] = useState<ClaimStatus>('Em Análise');
  const [physicalStatus, setPhysicalStatus] = useState<string>(
    'Aguardando coleta na loja'
  );
  const [trackingCode, setTrackingCode] = useState('');
  const [reason, setReason] = useState<string>(DEFECT_REASONS[0]);
  const [defectQuery, setDefectQuery] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<string>('Aguardando definição');
  const [paymentRef, setPaymentRef] = useState('');
  const [nfdNumber, setNfdNumber] = useState('');
  const [nfdFile, setNfdFile] = useState<NfdFile | null>(null);
  const [notes, setNotes] = useState('');
  const [discardReason, setDiscardReason] = useState('');
  const [photos, setPhotos] = useState<ClaimPhoto[]>([]);
  const [confirmDeletePhotoId, setConfirmDeletePhotoId] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [isCompressingPhotos, setIsCompressingPhotos] = useState(false);
  const [quickAddedCount, setQuickAddedCount] = useState(0);
  const [showOptionalDetails, setShowOptionalDetails] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 768 : true
  );
  const initSessionRef = useRef<string | null>(null);
  const keepOpenAfterSubmitRef = useRef(false);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const productInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      initSessionRef.current = null;
      setConfirmDeletePhotoId(null);
      setQuickAddedCount(0);
      return;
    }
    const sessionKey = editingClaim
      ? `edit:${editingClaim.id}`
      : duplicateDraft
        ? `dup:${duplicateDraft.id || duplicateDraft.protocol || 'draft'}`
        : 'new';
    if (initSessionRef.current === sessionKey) return;
    initSessionRef.current = sessionKey;

    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
    const hasOptional = Boolean(
      editingClaim ||
        duplicateDraft?.nfdNumber ||
        duplicateDraft?.paymentRef ||
        duplicateDraft?.trackingCode
    );
    setShowOptionalDetails(isDesktop || hasOptional);

    setDiscardReason('');
    setDefectQuery('');
    if (editingClaim) {
      setOriginType(editingClaim.originType || 'Estoque / Loja');
      setStoreName(editingClaim.storeName || selectableStores[0] || stores[0] || 'Loja Principal');
      setRequester(editingClaim.requester || '');
      setCustomerName(editingClaim.customerName || '');
      setCustomerPhone(editingClaim.customerPhone || '');
      setSaleDate(editingClaim.saleDate || '');
      setBrandId(editingClaim.brandId || (brands[0]?.id ?? ''));
      setSetaCode(editingClaim.setaCode || '');
      setSetaHint('');
      setProduct(editingClaim.product || '');
      setShoeSize(editingClaim.shoeSize || '');
      setPairsCount(editingClaim.pairsCount || 1);
      setUnitValue(editingClaim.unitValue ? String(editingClaim.unitValue) : '');
      setTotalValue(editingClaim.value ? String(editingClaim.value) : '');
      setOriginNfe(editingClaim.originNfe || '');
      setDate(editingClaim.date || new Date().toISOString().split('T')[0]);
      setStatus(editingClaim.status || 'Em Análise');
      setPhysicalStatus(
        editingClaim.physicalStatus || 'Aguardando coleta na loja'
      );
      setTrackingCode(editingClaim.trackingCode || '');
      setReason(editingClaim.reason || DEFECT_REASONS[0]);
      setPaymentMethod(editingClaim.paymentMethod || 'Aguardando definição');
      setPaymentRef(editingClaim.paymentRef || '');
      setNfdNumber(editingClaim.nfdNumber || '');
      setNfdFile(editingClaim.nfdFile ? { ...editingClaim.nfdFile } : null);
      setNotes(editingClaim.notes || '');
      setPhotos(Array.isArray(editingClaim.photos) ? [...editingClaim.photos] : []);
    } else if (duplicateDraft) {
      const today = new Date().toISOString().split('T')[0];
      const dupPairs = duplicateDraft.pairsCount || 1;
      const dupUnit = duplicateDraft.unitValue || 0;
      setOriginType(duplicateDraft.originType || 'Estoque / Loja');
      const dupStore =
        duplicateDraft.storeName && selectableStores.includes(duplicateDraft.storeName)
          ? duplicateDraft.storeName
          : selectableStores[0] || 'Loja Principal';
      setStoreName(dupStore);
      setRequester(duplicateDraft.requester || '');
      setCustomerName('');
      setCustomerPhone('');
      setSaleDate('');
      setBrandId(duplicateDraft.brandId || (brands[0]?.id ?? ''));
      setSetaCode(duplicateDraft.setaCode || '');
      setSetaHint('');
      setProduct(duplicateDraft.product || '');
      setShoeSize(duplicateDraft.shoeSize || '');
      setPairsCount(dupPairs);
      setUnitValue(dupUnit ? String(dupUnit) : '');
      setTotalValue(dupUnit ? String(Number((dupUnit * dupPairs).toFixed(2))) : '');
      setOriginNfe(duplicateDraft.originNfe || '');
      setDate(today);
      setStatus('Em Análise');
      setPhysicalStatus(
        duplicateDraft.physicalStatus || 'Aguardando coleta na loja'
      );
      setTrackingCode('');
      setReason(duplicateDraft.reason || DEFECT_REASONS[0]);
      setPaymentMethod('Aguardando definição');
      setPaymentRef('');
      setNfdNumber('');
      setNfdFile(null);
      setNotes(duplicateDraft.notes || '');
      setPhotos([]);
    } else {
      setOriginType('Estoque / Loja');
      setStoreName(selectableStores[0] || 'Loja Principal');
      setRequester('');
      setCustomerName('');
      setCustomerPhone('');
      setSaleDate('');
      setBrandId(brands[0]?.id ?? '');
      setSetaCode('');
      setSetaHint('');
      setProduct('');
      setShoeSize('');
      setPairsCount(1);
      setUnitValue('');
      setTotalValue('');
      setOriginNfe('');
      setDate(new Date().toISOString().split('T')[0]);
      setStatus('Em Análise');
      setPhysicalStatus('Aguardando coleta na loja');
      setTrackingCode('');
      setReason(DEFECT_REASONS[0]);
      setPaymentMethod('Aguardando definição');
      setPaymentRef('');
      setNfdNumber('');
      setNfdFile(null);
      setNotes('');
      setPhotos([]);
    }
  }, [isOpen, editingClaim, duplicateDraft, brands, selectableStores, stores]);

  useEffect(() => {
    if (isOpen && newlyCreatedBrandId && brands.some((b) => b.id === newlyCreatedBrandId)) {
      setBrandId(newlyCreatedBrandId);
    }
  }, [isOpen, newlyCreatedBrandId, brands]);

  // Keep brandId and storeName in sync if brands or allowed stores finish loading after modal opens
  useEffect(() => {
    if (!isOpen) return;
    if (brands.length > 0 && (!brandId || !brands.some((b) => b.id === brandId))) {
      setBrandId(brands[0].id);
    }
  }, [isOpen, brands, brandId]);

  useEffect(() => {
    if (!isOpen || editingClaim || selectableStores.length === 0) return;
    const normCurrent = storeName.trim().toLowerCase();
    if (!selectableStores.some((s) => s.trim().toLowerCase() === normCurrent)) {
      setStoreName(selectableStores[0]);
    }
  }, [isOpen, editingClaim, selectableStores, storeName]);

  const setaSuggestions = useMemo(() => {
    const map = new Map<string, string>();
    claims.forEach((c) => {
      if (c.setaCode) {
        const code = c.setaCode.trim().toUpperCase();
        if (!map.has(code)) {
          map.set(code, `${code} — ${c.product || ''}`);
        }
      }
    });
    return Array.from(map.entries());
  }, [claims]);

  const productSuggestions = useMemo(() => {
    const set = new Set<string>();
    claims.forEach((c) => {
      if (c.product) set.add(c.product.trim());
    });
    return Array.from(set);
  }, [claims]);

  const processPhotos = useCallback(
    async (fileList: FileList | File[] | null) => {
      if (!fileList || fileList.length === 0) return;
      const imageFiles = Array.from(fileList).filter((f) =>
        f.type.startsWith('image/')
      );
      if (imageFiles.length === 0) {
        onNotify('Selecione apenas arquivos de imagem (JPG, PNG, WEBP).', 'warning');
        return;
      }

      setIsCompressingPhotos(true);
      try {
        const results = await Promise.allSettled(
          imageFiles.map(async (file) => {
            const dataUrl = await compressImageFile(file, 960, 0.76);
            return {
              id: `ph-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              name: file.name || `imagem-${Date.now()}.jpg`,
              dataUrl,
            } satisfies ClaimPhoto;
          })
        );
        const newPhotos = results
          .filter((r): r is PromiseFulfilledResult<ClaimPhoto> => r.status === 'fulfilled')
          .map((r) => r.value);

        if (newPhotos.length > 0) {
          setPhotos((prev) => [...prev, ...newPhotos]);
          onNotify(`${newPhotos.length} foto(s) anexada(s) com sucesso.`, 'success');
        }
      } finally {
        setIsCompressingPhotos(false);
      }
    },
    [onNotify]
  );

  // Support pasting images straight from clipboard (Ctrl+V / Cmd+V) while modal is open
  useEffect(() => {
    if (!isOpen) return;
    const handlePaste = (e: ClipboardEvent) => {
      const items = e.clipboardData?.items;
      if (!items || items.length === 0) return;
      const pastedImages: File[] = [];
      for (let i = 0; i < items.length; i++) {
        const item = items[i];
        if (item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) pastedImages.push(file);
        }
      }
      if (pastedImages.length > 0) {
        e.preventDefault();
        void processPhotos(pastedImages);
      }
    };
    window.addEventListener('paste', handlePaste);
    return () => window.removeEventListener('paste', handlePaste);
  }, [isOpen, processPhotos]);

  if (!isOpen) return null;

  const selectedBrand = brands.find((b) => b.id === brandId) || null;

  const handleSetaInput = (rawVal: string) => {
    const code = rawVal.toUpperCase();
    setSetaCode(code);
    const trimmed = code.trim();
    if (trimmed.length < 2) {
      setSetaHint('');
      return;
    }
    const match = claims.find(
      (c) => (c.setaCode || '').trim().toUpperCase() === trimmed
    );
    if (!match) {
      setSetaHint('');
      return;
    }
    if (!product.trim() && match.product) {
      setProduct(match.product);
    }
    if (match.brandId && brands.some((b) => b.id === match.brandId)) {
      setBrandId(match.brandId);
    }
    const uVal = match.unitValue || match.value / (match.pairsCount || 1);
    if ((!unitValue || parseFloat(unitValue) === 0) && uVal > 0) {
      const formattedUnit = Number(uVal).toFixed(2);
      setUnitValue(formattedUnit);
      setTotalValue((pairsCount * parseFloat(formattedUnit)).toFixed(2));
    }
    setSetaHint(
      `Histórico SETA: ${match.product} (${formatCurrency(uVal)}/par)`
    );
  };

  const handlePairsOrUnitChange = (nextPairs: number, nextUnit: string) => {
    const p = Math.max(1, nextPairs || 1);
    setPairsCount(p);
    setUnitValue(nextUnit);
    const u = parseFloat(nextUnit);
    if (!Number.isNaN(u) && u > 0) {
      setTotalValue((p * u).toFixed(2));
    }
  };

  const handleNfdSelected = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 8 * 1024 * 1024) {
      onNotify('O arquivo da NFD deve ter no máximo 8 MB.', 'warning');
      e.target.value = '';
      return;
    }

    const isXml =
      file.name.toLowerCase().endsWith('.xml') || file.type.includes('xml');
    if (isXml) {
      const textReader = new FileReader();
      textReader.onload = (ev) => {
        const brand = getBrandById(brands, brandId);
        const parsed = parseNfdXml(String(ev.target?.result || ''), brand.cnpj);
        if (parsed && parsed.nNf) {
          setNfdNumber((prev) =>
            prev.trim()
              ? prev
              : `NFD ${parsed.nNf}${parsed.serie ? ' - Série ' + parsed.serie : ''}`
          );
          if (parsed.cnpjMatch === true) {
            onNotify(
              `XML lido: NFD ${parsed.nNf} · CNPJ da fabricante conferido!`,
              'success'
            );
          } else if (parsed.cnpjMatch === false) {
            onNotify(
              `Atenção: CNPJ do destinatário no XML (${parsed.destCnpj}) diverge do CNPJ cadastrado da marca!`,
              'warning'
            );
          } else {
            onNotify(
              `XML da NFD ${parsed.nNf} importado automaticamente!`,
              'success'
            );
          }
        }
      };
      textReader.readAsText(file);
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      setNfdFile({
        name: file.name,
        type: file.type || 'application/octet-stream',
        dataUrl: String(ev.target?.result || ''),
      });
      if (!isXml) onNotify(`NFD "${file.name}" anexada.`, 'success');
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const resetForNextClaim = () => {
    setCustomerName('');
    setCustomerPhone('');
    setSaleDate('');
    setSetaCode('');
    setSetaHint('');
    setProduct('');
    setShoeSize('');
    setPairsCount(1);
    setUnitValue('');
    setTotalValue('');
    setOriginNfe('');
    setStatus('Em Análise');
    setPhysicalStatus('Aguardando coleta na loja');
    setTrackingCode('');
    setPaymentMethod('Aguardando definição');
    setPaymentRef('');
    setNfdNumber('');
    setNfdFile(null);
    setNotes('');
    setDiscardReason('');
    setPhotos([]);
    setConfirmDeletePhotoId(null);
    setQuickAddedCount((n) => n + 1);
    overlayRef.current?.scrollTo({ top: 0, behavior: 'smooth' });
    const isDesktopPointer =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(pointer: fine)').matches;
    if (isDesktopPointer) {
      window.setTimeout(() => productInputRef.current?.focus(), 80);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const keepOpen = keepOpenAfterSubmitRef.current && !editingClaim;
    keepOpenAfterSubmitRef.current = false;

    if (brands.length === 0) {
      onNotify(
        'Cadastre pelo menos uma marca de calçados antes de registrar a tratativa.',
        'warning'
      );
      return;
    }

    const parseMoney = (raw: string) => parseFloat(String(raw || '').replace(',', '.'));
    const parsedTotal = parseMoney(totalValue);
    const resolvedBrandId =
      brandId && brands.some((b) => b.id === brandId) ? brandId : brands[0]?.id || '';
    if (!resolvedBrandId || !product.trim() || Number.isNaN(parsedTotal) || parsedTotal <= 0 || !date) {
      onNotify(
        'Preencha os campos obrigatórios: Marca, Modelo do Calçado, Valor Total e Data.',
        'warning'
      );
      return;
    }

    if (originType === 'Cliente / Garantia' && !customerName.trim()) {
      onNotify(
        'Informe o nome do cliente para atendimento de garantia (CDC).',
        'warning'
      );
      return;
    }

    const switchingToDiscard =
      status === 'Descarte' && editingClaim?.status !== 'Descarte';
    if (switchingToDiscard && discardReason.trim().length < 3) {
      onNotify(
        'Informe o motivo do descarte (mínimo 3 caracteres) para concluir.',
        'warning'
      );
      return;
    }

    const normStore = storeName.trim().toLowerCase();
    const canonicalStore =
      selectableStores.find((s) => s.trim().toLowerCase() === normStore) ||
      (editingClaim ? editingClaim.storeName : selectableStores[0] || storeName || 'Loja Principal');

    const combinedNotes = switchingToDiscard
      ? `${notes.trim() ? `${notes.trim()}\n` : ''}Motivo do Descarte: ${discardReason.trim()}`.slice(0, 2000)
      : notes.trim();

    const parsedUnit = parseMoney(unitValue);
    const result = onSubmit(
      {
        originType,
        storeName: canonicalStore,
        requester: requester.trim(),
        customerName: customerName.trim(),
        customerPhone: customerPhone.trim(),
        saleDate,
        brandId: resolvedBrandId,
        setaCode: setaCode.trim().toUpperCase(),
        product: product.trim(),
        shoeSize: shoeSize.trim(),
        pairsCount: Math.max(1, pairsCount),
        unitValue: !Number.isNaN(parsedUnit) && parsedUnit > 0 ? parsedUnit : 0,
        value: parsedTotal,
        originNfe: originNfe.trim(),
        date,
        status,
        physicalStatus,
        trackingCode: trackingCode.trim(),
        reason,
        paymentMethod,
        paymentRef: paymentRef.trim(),
        nfdNumber: nfdNumber.trim(),
        nfdFile,
        notes: combinedNotes,
        photos,
      },
      editingClaim ? editingClaim.id : null,
      keepOpen
    );

    if (keepOpen && result !== false) {
      resetForNextClaim();
    }
  };

  return (
    <div
      ref={overlayRef}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-950/50 backdrop-blur-md overflow-y-auto"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={editingClaim ? `Editar tratativa ${editingClaim.protocol}` : 'Nova tratativa de indenização'}
        tabIndex={-1}
        className="liquid-glass-modal modal-panel-animate w-full max-w-2xl p-6 sm:p-7 my-auto space-y-5 outline-none"
      >
        <div className="flex items-center justify-between pb-3 border-b border-slate-300/40 dark:border-white/10">
          <div>
            <h3 className="text-lg sm:text-xl font-bold">
              {editingClaim
                ? `Editar Tratativa · ${editingClaim.protocol}`
                : duplicateDraft
                  ? 'Duplicar Tratativa (Novo Protocolo)'
                  : 'Nova Tratativa de Indenização'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {duplicateDraft && !editingClaim
                ? 'Dados base copiados — revise numeração, NF-e e adicione novas fotos antes de salvar'
                : 'Preencha os dados do calçado, Código SETA, NFD, forma de pagamento e fotos da avaria'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal"
            className="p-2 rounded-full hover:bg-slate-500/10 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <datalist id="setaCodeSuggestions">
          {setaSuggestions.map(([code, label]) => (
            <option key={code} value={code}>
              {label}
            </option>
          ))}
        </datalist>

        <datalist id="productModelSuggestions">
          {productSuggestions.map((p) => (
            <option key={p} value={p} />
          ))}
        </datalist>

        <form onSubmit={handleSubmit} className="space-y-4">
          {quickAddedCount > 0 && !editingClaim && (
            <div className="px-3.5 py-2.5 rounded-2xl bg-emerald-500/12 border border-emerald-400/35 text-xs text-emerald-900 dark:text-emerald-100 flex items-center gap-2.5 view-animate">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span className="leading-snug">
                <strong>{quickAddedCount}</strong> tratativa(s) salva(s) nesta sequência — mantendo{' '}
                <strong>{storeName}</strong> · <strong>{selectedBrand?.name || 'mesma marca'}</strong>.
              </span>
            </div>
          )}
          {/* Origem, Loja e Solicitante */}
          <div className="p-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Origem da Ocorrência *
                </label>
                <select
                  value={originType}
                  onChange={(e) => setOriginType(e.target.value as ClaimOriginType)}
                  className="glass-input w-full px-3.5 py-2.5 text-sm font-medium"
                >
                  <option value="Estoque / Loja">Estoque / Loja</option>
                  <option value="Cliente / Garantia">Cliente / Garantia (CDC)</option>
                </select>
              </div>
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="block text-xs font-semibold">Loja / Filial *</label>
                  {(!editableStores || editableStores.length === 0 || editableStores.length === stores.length) && (
                    <button
                      type="button"
                      onClick={onOpenStoresModal}
                      className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                    >
                      + Lojas
                    </button>
                  )}
                </div>
                <select
                  value={storeName}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="glass-input w-full px-3.5 py-2.5 text-sm"
                >
                  {selectableStores.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1.5">
                  Solicitante / Vendedor
                </label>
                <input
                  type="text"
                  value={requester}
                  onChange={(e) => setRequester(e.target.value)}
                  placeholder="Ex: Carlos / Gerente Loja 01"
                  className="glass-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>

            {originType === 'Cliente / Garantia' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-slate-300/40 dark:border-white/10">
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Nome do Cliente *
                  </label>
                  <input
                    type="text"
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex: Maria Oliveira"
                    className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    WhatsApp do Cliente
                  </label>
                  <input
                    type="text"
                    value={customerPhone}
                    onChange={(e) => setCustomerPhone(e.target.value)}
                    placeholder="(11) 99999-9999"
                    className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">
                    Data da Venda / Cupom
                  </label>
                  <input
                    type="date"
                    value={saleDate}
                    onChange={(e) => setSaleDate(e.target.value)}
                    className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold">
                  Marca de Calçados *
                </label>
                {onOpenBrandModal && (
                  <button
                    type="button"
                    onClick={onOpenBrandModal}
                    className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                  >
                    + Nova marca
                  </button>
                )}
              </div>
              <select
                value={brandId}
                onChange={(e) => setBrandId(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              >
                {brands.length === 0 ? (
                  <option value="">-- Cadastre uma marca primeiro --</option>
                ) : (
                  brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.name}
                      {b.setaCode ? ` (SETA: ${b.setaCode})` : ''}
                    </option>
                  ))
                )}
              </select>
              {brands.length === 0 && (
                <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1.5">
                  Nenhuma marca cadastrada ainda. Clique em &quot;+ Nova marca&quot; acima.
                </p>
              )}
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold">
                  Código SETA (Item / Produto)
                </label>
                <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400 inline-flex items-center gap-0.5">
                  <Zap className="w-3 h-3" />
                  Autocomplete
                </span>
              </div>
              <input
                type="text"
                list="setaCodeSuggestions"
                value={setaCode}
                onChange={(e) => handleSetaInput(e.target.value)}
                placeholder="Ex: SETA-10482 (ou bipe a etiqueta)"
                className="glass-input w-full px-3.5 py-2.5 text-sm font-mono uppercase"
              />
              {setaHint && (
                <p className="text-[11px] text-emerald-600 dark:text-emerald-400 font-semibold mt-1">
                  {setaHint}
                </p>
              )}
            </div>
          </div>

          {selectedBrand && (
            <div className="space-y-2">
              <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-400/25 text-xs flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="font-bold text-sky-700 dark:text-sky-300">
                    Caminho da Tratativa:
                  </span>
                  <ChannelBadge channelType={selectedBrand.channelType} />
                </div>
                <span className="text-slate-600 dark:text-slate-300 truncate max-w-full">
                  {[
                    selectedBrand.cnpj ? `CNPJ: ${selectedBrand.cnpj}` : '',
                    selectedBrand.setaCode ? `Cód. SETA: ${selectedBrand.setaCode}` : '',
                    selectedBrand.whatsapp ? `WhatsApp: ${selectedBrand.whatsapp}` : '',
                    selectedBrand.email ? `E-mail: ${selectedBrand.email}` : '',
                    selectedBrand.repName ? `Rep.: ${selectedBrand.repName}` : '',
                    selectedBrand.repPhone ? `(${selectedBrand.repPhone})` : '',
                  ]
                    .filter(Boolean)
                    .join(' · ') || 'Nenhum contato adicional registrado'}
                </span>
              </div>
              {selectedBrand.brandNotes && (
                <div className="p-3 rounded-2xl bg-amber-500/10 border border-amber-400/30 text-xs flex items-start gap-2 text-amber-950 dark:text-amber-100">
                  <FileText className="w-4 h-4 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
                  <div>
                    <span className="font-bold block">Regras de {selectedBrand.name}:</span>
                    <span className="leading-snug">{selectedBrand.brandNotes}</span>
                  </div>
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold mb-1.5">
                Modelo / Referência do Calçado *
              </label>
              <input
                ref={productInputRef}
                type="text"
                list="productModelSuggestions"
                value={product}
                onChange={(e) => setProduct(e.target.value)}
                placeholder="Ex: Tênis Running Air Ref. 4021 - Preto"
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Numeração / Grade
              </label>
              <input
                type="text"
                value={shoeSize}
                onChange={(e) => setShoeSize(e.target.value)}
                placeholder="Ex: 39 ou 34/39"
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Qtd. Pares *
              </label>
              <input
                type="number"
                min={1}
                step={1}
                value={pairsCount}
                onChange={(e) =>
                  handlePairsOrUnitChange(parseInt(e.target.value, 10) || 1, unitValue)
                }
                className="glass-input w-full px-3.5 py-2.5 text-sm font-semibold tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Valor Unitário (R$)
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={unitValue}
                onChange={(e) => handlePairsOrUnitChange(pairsCount, e.target.value)}
                placeholder="0,00"
                className="glass-input w-full px-3.5 py-2.5 text-sm tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Valor Total (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                min="0.01"
                value={totalValue}
                onChange={(e) => setTotalValue(e.target.value)}
                placeholder="0,00"
                className="glass-input w-full px-3.5 py-2.5 text-sm font-bold text-emerald-700 dark:text-emerald-300 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                NF-e Compra (Origem)
              </label>
              <input
                type="text"
                value={originNfe}
                onChange={(e) => setOriginNfe(e.target.value)}
                placeholder="Ex: NF-e 84512"
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Data da Ocorrência *
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Status da Tratativa *
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ClaimStatus)}
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              >
                {CLAIM_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <div className="flex items-center justify-between gap-2 mb-1.5">
                <label className="block text-xs font-semibold">
                  Defeito / Motivo *
                </label>
                {defectQuery.trim() && (
                  <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400 tabular-nums">
                    {DEFECT_REASONS.filter((r) =>
                      r.toLowerCase().includes(defectQuery.trim().toLowerCase())
                    ).length}{' '}
                    de {DEFECT_REASONS.length}
                  </span>
                )}
              </div>
              <input
                type="search"
                value={defectQuery}
                onChange={(e) => setDefectQuery(e.target.value)}
                placeholder="Filtrar entre os 31 defeitos..."
                aria-label="Filtrar defeitos"
                className="glass-input w-full px-3 py-1.5 text-xs mb-1.5"
              />
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              >
                {(() => {
                  const q = defectQuery.trim().toLowerCase();
                  const filtered = q
                    ? DEFECT_REASONS.filter((r) => r.toLowerCase().includes(q))
                    : [...DEFECT_REASONS];
                  const options = filtered.includes(reason as (typeof DEFECT_REASONS)[number])
                    ? filtered
                    : [reason, ...filtered];
                  return options.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ));
                })()}
              </select>
            </div>
          </div>

          {status === 'Descarte' && editingClaim?.status !== 'Descarte' && (
            <div className="p-3.5 rounded-2xl bg-slate-500/10 border border-slate-400/35 space-y-1.5">
              <label
                htmlFor="formDiscardReasonInput"
                className="block text-xs font-bold text-slate-800 dark:text-slate-100"
              >
                Motivo do Descarte *
              </label>
              <input
                id="formDiscardReasonInput"
                type="text"
                value={discardReason}
                onChange={(e) => setDiscardReason(e.target.value)}
                maxLength={200}
                placeholder="Ex: Descarte autorizado pela fábrica, avaria irreparável..."
                className="glass-input w-full px-3.5 py-2 text-sm"
              />
            </div>
          )}

          <button
            type="button"
            onClick={() => setShowOptionalDetails((v) => !v)}
            aria-expanded={showOptionalDetails}
            className="w-full px-4 py-3 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 hover:border-sky-400/45 transition flex items-center justify-between gap-2 text-left"
          >
            <div className="min-w-0">
              <span className="text-xs font-bold text-slate-800 dark:text-slate-100 block">
                Mais detalhes opcionais
              </span>
              <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate block">
                Destino físico, rastreio, pagamento e NFD
                {nfdNumber || trackingCode || paymentMethod !== 'Aguardando definição'
                  ? ' · preenchido'
                  : ''}
              </span>
            </div>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 shrink-0">
              <span>{showOptionalDetails ? 'Ocultar' : 'Mostrar'}</span>
              {showOptionalDetails ? (
                <ChevronUp className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </span>
          </button>

          {showOptionalDetails && (
            <div className="space-y-4 view-animate">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Destino Físico do Calçado
              </label>
              <select
                value={physicalStatus}
                onChange={(e) => setPhysicalStatus(e.target.value)}
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              >
                {PHYSICAL_STATUSES.map((ps) => (
                  <option key={ps} value={ps}>
                    {ps}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Código de Rastreio / Coleta
              </label>
              <input
                type="text"
                value={trackingCode}
                onChange={(e) => setTrackingCode(e.target.value)}
                placeholder="Ex: BR984512345XX ou Coleta #102"
                className="glass-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>
          </div>

          {/* Pagamento */}
          <div className="p-4 rounded-2xl bg-emerald-500/8 border border-emerald-400/25 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-emerald-700 dark:text-emerald-300">
                  Forma de Pagamento / Ressarcimento
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Defina como a fabricante irá quitar ou abater esta indenização
                </p>
              </div>
              <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300">
                Financeiro
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  Modalidade de Ressarcimento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="glass-input w-full px-3 py-2 text-xs sm:text-sm font-medium"
                >
                  {PAYMENT_METHODS.map((pm) => (
                    <option key={pm} value={pm}>
                      {pm}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  Ref. Duplicata / Pedido / Comprovante PIX
                </label>
                <input
                  type="text"
                  value={paymentRef}
                  onChange={(e) => setPaymentRef(e.target.value)}
                  placeholder="Ex: Dup. 4589/02, Pedido #991 ou ID PIX"
                  className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                />
              </div>
            </div>
          </div>

          {/* NFD */}
          <div className="p-4 rounded-2xl bg-indigo-500/8 border border-indigo-400/25 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h4 className="text-xs font-bold text-indigo-700 dark:text-indigo-300">
                  NFD — Nota Fiscal de Devolução
                </h4>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Anexe o XML (leitura automática de número e CNPJ), PDF ou imagem do DANFE
                </p>
              </div>
              <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300">
                Opcional / Pós-aprovação
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-center">
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  Número / Chave da NFD
                </label>
                <input
                  type="text"
                  value={nfdNumber}
                  onChange={(e) => setNfdNumber(e.target.value)}
                  placeholder="Ex: NFD 000.412 - Série 1"
                  className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold mb-1">
                  Arquivo da NFD (PDF, XML, JPG/PNG)
                </label>
                <label className="glass-input px-3 py-2 text-xs font-medium flex items-center justify-between gap-2 cursor-pointer hover:border-indigo-400 transition">
                  <span className="truncate text-slate-600 dark:text-slate-300">
                    {nfdFile ? nfdFile.name : 'Selecionar arquivo NFD...'}
                  </span>
                  <span className="px-2 py-0.5 rounded-lg bg-indigo-500/15 text-indigo-700 dark:text-indigo-300 font-semibold shrink-0">
                    Anexar
                  </span>
                  <input
                    type="file"
                    accept=".pdf,.xml,image/*"
                    className="hidden"
                    onChange={handleNfdSelected}
                  />
                </label>
              </div>
            </div>
            {nfdFile && (
              <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/60 dark:bg-white/10 text-xs">
                <span className="font-semibold text-indigo-700 dark:text-indigo-300 truncate">
                  Arquivo anexado: {nfdFile.name}
                </span>
                <button
                  type="button"
                  onClick={() => setNfdFile(null)}
                  className="text-rose-600 dark:text-rose-400 font-semibold hover:underline shrink-0"
                >
                  Remover NFD
                </button>
              </div>
            )}
          </div>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1.5">
              Observações Técnicas / Parecer da Fábrica
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Descreva o defeito do calçado, retorno da fábrica ou detalhes do atendimento..."
              className="glass-input w-full px-3.5 py-2 text-sm"
            />
          </div>

          {/* Photo Upload & Direct Camera Capture */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className="block text-xs font-semibold">
                Evidências Fotográficas do Calçado (Avaria, Solado, Etiqueta)
              </label>
              <span className="text-[11px] text-slate-500 tabular-nums">
                {photos.length} foto(s) anexada(s)
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label
                className={`apple-btn-primary px-4 py-3 text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer text-center ${
                  isCompressingPhotos ? 'opacity-75 pointer-events-none' : ''
                }`}
              >
                {isCompressingPhotos ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                ) : (
                  <Camera className="w-4 h-4 shrink-0" />
                )}
                <span>{isCompressingPhotos ? 'Otimizando fotos...' : 'Tirar Foto com Câmera'}</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    void processPhotos(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>

              <label
                onDragEnter={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragOver(true);
                }}
                onDragLeave={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                }}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDragOver(false);
                  void processPhotos(e.dataTransfer.files);
                }}
                className={`flex items-center justify-center gap-2 px-4 py-3 border-2 border-dashed rounded-2xl transition cursor-pointer text-center text-xs sm:text-sm font-semibold ${
                  isCompressingPhotos ? 'opacity-75 pointer-events-none' : ''
                } ${
                  isDragOver
                    ? 'border-sky-500 bg-sky-500/15 text-sky-800 dark:text-sky-200'
                    : 'border-sky-400/50 hover:border-sky-500 bg-sky-500/5 hover:bg-sky-500/10 text-sky-700 dark:text-sky-300'
                }`}
              >
                {isCompressingPhotos ? (
                  <Loader2 className="w-4 h-4 shrink-0 animate-spin" />
                ) : (
                  <ImagePlus className="w-4 h-4 shrink-0" />
                )}
                <span>Escolher da Galeria / Arrastar</span>
                <input
                  type="file"
                  accept="image/*"
                  multiple
                  className="hidden"
                  onChange={(e) => {
                    void processPhotos(e.target.files);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              JPG, PNG ou WEBP · Compressão rápida em paralelo · Cole prints com Ctrl+V
            </p>

            {photos.length > 0 && (
              <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5 mt-3">
                {photos.map((p, idx) => {
                  const isConfirmingDelete = confirmDeletePhotoId === p.id;
                  return (
                    <div
                      key={p.id}
                      className="relative group rounded-2xl overflow-hidden border border-white/60 shadow-sm aspect-square bg-slate-900/10"
                    >
                      <SafeImage
                        src={p.dataUrl}
                        alt={`Preview ${idx + 1}`}
                        className={`w-full h-full object-cover transition duration-200 ${
                          isConfirmingDelete ? 'blur-[2px] brightness-50 scale-105' : ''
                        }`}
                        fallbackClassName="w-full h-full"
                        fallbackLabel="Indisponível"
                      />
                      {isConfirmingDelete ? (
                        <div
                          role="alertdialog"
                          aria-label="Confirmar exclusão da imagem"
                          className="absolute inset-0 bg-slate-950/75 backdrop-blur-sm flex flex-col items-center justify-center gap-1.5 p-1.5 text-center"
                        >
                          <p className="text-[10px] font-bold text-white leading-tight">
                            Excluir foto?
                          </p>
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setConfirmDeletePhotoId(null)}
                              className="px-2 py-0.5 rounded-md bg-white/20 hover:bg-white/30 text-white text-[10px] font-semibold transition"
                            >
                              Não
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setConfirmDeletePhotoId(null);
                                setPhotos((prev) => prev.filter((item) => item.id !== p.id));
                              }}
                              className="px-2 py-0.5 rounded-md bg-rose-600 hover:bg-rose-500 text-white text-[10px] font-bold transition"
                            >
                              Sim
                            </button>
                          </div>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeletePhotoId(p.id)}
                          title="Remover foto"
                          aria-label="Remover foto"
                          className="absolute top-1.5 right-1.5 w-6 h-6 rounded-full bg-rose-600/90 text-white text-xs font-bold flex items-center justify-center shadow hover:bg-rose-700 transition"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="glass-sticky-footer -mx-6 sm:-mx-7 -mb-6 sm:-mb-7 px-5 sm:px-7 pt-3.5 mt-2 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="apple-btn-secondary w-full sm:w-auto min-h-[42px] sm:min-h-0 px-4 py-2 text-xs sm:text-sm font-medium"
            >
              {quickAddedCount > 0 && !editingClaim ? 'Concluir' : 'Cancelar'}
            </button>
            <div className={`grid gap-2 sm:flex sm:items-center ${!editingClaim ? 'grid-cols-2' : 'grid-cols-1'}`}>
              {!editingClaim && (
                <button
                  type="submit"
                  disabled={isCompressingPhotos}
                  title="Salvar e já abrir a próxima mantendo mesma loja e marca"
                  onClick={() => {
                    keepOpenAfterSubmitRef.current = true;
                  }}
                  className="apple-btn-secondary min-h-[44px] sm:min-h-0 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-sky-700 dark:text-sky-300 border-sky-400/45 inline-flex items-center justify-center gap-1.5 whitespace-nowrap disabled:opacity-60"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span className="sm:hidden">Salvar e +1</span>
                  <span className="hidden sm:inline">Salvar e Nova</span>
                </button>
              )}
              <button
                type="submit"
                disabled={isCompressingPhotos}
                onClick={() => {
                  keepOpenAfterSubmitRef.current = false;
                }}
                className="apple-btn-primary min-h-[44px] sm:min-h-0 px-4 sm:px-5 py-2 text-xs sm:text-sm font-semibold whitespace-nowrap disabled:opacity-60"
              >
                {isCompressingPhotos ? 'Aguarde...' : 'Salvar Tratativa'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

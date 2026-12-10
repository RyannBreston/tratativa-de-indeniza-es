import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ArrowUp, Upload, Download, Trash2, FileSpreadsheet } from 'lucide-react';
import type {
  Brand,
  Claim,
  ClaimStatus,
  CreditUsage,
  NfdFile,
  TabId,
  ThemeMode,
  ToastItem,
  ToastType,
  ViewMode,
} from './types/indemnity';
import {
  buildBoxLabelHtml,
  buildClaimSummaryText,
  buildClaimWhatsAppMessage,
  buildDossierHtml,
  buildPickupManifestHtml,
  buildSetaFiscalMirrorText,
  buildWarrantyReceiptHtml,
  copyTextToClipboard,
  formatCurrency,
  formatNowTimestampBR,
  getBrandById,
  loadAppState,
  openExternalLinkSafe,
  saveAppState,
  triggerSingleDocumentPrint,
} from './utils/storage';
import { ToastContainer } from './components/ToastContainer';
import { Header } from './components/Header';
import { DashboardTab } from './components/DashboardTab';
import { ApprovedTab } from './components/ApprovedTab';
import { BrandsTab } from './components/BrandsTab';
import { ReportTab } from './components/ReportTab';
import {
  ClaimFormModal,
  type ClaimFormPayload,
} from './components/modals/ClaimFormModal';
import { BrandFormModal } from './components/modals/BrandFormModal';
import { ClaimDetailModal } from './components/modals/ClaimDetailModal';
import {
  BatchChargeModal,
  CreditUsageModal,
  DuplicateWarningModal,
  LightboxModal,
  PickupManifestModal,
  ResetConfirmModal,
  StoresModal,
} from './components/modals/SecondaryModals';

export default function App() {
  const [brands, setBrands] = useState<Brand[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [stores, setStores] = useState<string[]>(['Matriz']);
  const [creditUsages, setCreditUsages] = useState<CreditUsage[]>([]);
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [isLoaded, setIsLoaded] = useState(false);
  const [saveLabel, setSaveLabel] = useState('Salvo automaticamente');

  // Navigation & Dashboard Filter State
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [reportStatusFilter, setReportStatusFilter] = useState('ALL');

  // Modals State
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [editingClaimId, setEditingClaimId] = useState<string | null>(null);
  const [isBrandModalOpen, setIsBrandModalOpen] = useState(false);
  const [editingBrandId, setEditingBrandId] = useState<string | null>(null);
  const [newlyCreatedBrandId, setNewlyCreatedBrandId] = useState<string | null>(null);
  const [detailClaimId, setDetailClaimId] = useState<string | null>(null);
  const [lightboxState, setLightboxState] = useState<{
    src: string | null;
    caption: string;
  }>({ src: null, caption: '' });
  const [isResetModalOpen, setIsResetModalOpen] = useState(false);
  const [isStoresModalOpen, setIsStoresModalOpen] = useState(false);
  const [batchChargeBrandId, setBatchChargeBrandId] = useState<string | null>(null);
  const [isPickupManifestOpen, setIsPickupManifestOpen] = useState(false);
  const [creditUsageModalState, setCreditUsageModalState] = useState<{
    isOpen: boolean;
    preselectedBrandId: string | null;
  }>({ isOpen: false, preselectedBrandId: null });
  const [pendingDuplicateSave, setPendingDuplicateSave] = useState<{
    payload: ClaimFormPayload;
    editingId: string | null;
    duplicateClaim: Claim;
  } | null>(null);

  // Toasts & Scroll Top
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const showToast = useCallback((message: string, type: ToastType = 'info') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev, { id, message, type }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Apply theme class to <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
      root.classList.remove('light');
    } else {
      root.classList.remove('dark');
      root.classList.add('light');
    }
  }, [theme]);

  // Initial Load from IndexedDB
  useEffect(() => {
    let active = true;
    void loadAppState().then((loaded) => {
      if (!active) return;
      setBrands(loaded.brands);
      setClaims(loaded.claims);
      setStores(loaded.stores);
      setCreditUsages(loaded.creditUsages);
      setTheme(loaded.theme);
      setIsLoaded(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Auto-persist on state mutations after initial load
  useEffect(() => {
    if (!isLoaded) return;
    let active = true;
    void saveAppState({ brands, claims, stores, creditUsages, theme }).then((ok) => {
      if (!active) return;
      if (ok) {
        const nowStr = new Date().toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        });
        setSaveLabel(`Salvo às ${nowStr}`);
      } else {
        setSaveLabel('Salvo em memória (use Exportar Backup)');
      }
    });
    return () => {
      active = false;
    };
  }, [isLoaded, brands, claims, stores, creditUsages, theme]);

  // Scroll Top Observer
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Keyboard Shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxState({ src: null, caption: '' });
        setDetailClaimId(null);
        setIsClaimModalOpen(false);
        setIsBrandModalOpen(false);
        setIsResetModalOpen(false);
        setIsStoresModalOpen(false);
        setBatchChargeBrandId(null);
        setIsPickupManifestOpen(false);
        setCreditUsageModalState({ isOpen: false, preselectedBrandId: null });
        setPendingDuplicateSave(null);
        return;
      }

      const tag = (document.activeElement?.tagName || '').toUpperCase();
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '/') {
        e.preventDefault();
        setActiveTab('dashboard');
        window.setTimeout(() => {
          document.getElementById('searchClaimInput')?.focus();
        }, 40);
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingClaimId(null);
        setIsClaimModalOpen(true);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setEditingBrandId(null);
        setIsBrandModalOpen(true);
      } else if (e.key === '1') {
        setActiveTab('dashboard');
      } else if (e.key === '2') {
        setActiveTab('approved');
      } else if (e.key === '3') {
        setActiveTab('brands');
      } else if (e.key === '4') {
        setActiveTab('report');
      }
    };

    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const approvedCount = useMemo(
    () =>
      claims.filter(
        (c) => c.status === 'Aprovada' || c.status === 'Paga / Creditada'
      ).length,
    [claims]
  );

  const editingClaim = useMemo(
    () => claims.find((c) => c.id === editingClaimId) || null,
    [claims, editingClaimId]
  );

  const editingBrand = useMemo(
    () => brands.find((b) => b.id === editingBrandId) || null,
    [brands, editingBrandId]
  );

  const detailClaim = useMemo(
    () => claims.find((c) => c.id === detailClaimId) || null,
    [claims, detailClaimId]
  );

  const batchChargeBrand = useMemo(
    () => brands.find((b) => b.id === batchChargeBrandId) || null,
    [brands, batchChargeBrandId]
  );

  // ==================== HANDLERS ====================
  const handleSaveBrand = (
    payload: Omit<Brand, 'id'>,
    editingId: string | null
  ) => {
    if (editingId) {
      setBrands((prev) =>
        prev.map((b) => (b.id === editingId ? { ...b, ...payload } : b))
      );
      showToast(`Marca "${payload.name}" atualizada com sucesso.`, 'success');
    } else {
      const newId = `brand-${Date.now()}`;
      setBrands((prev) => [...prev, { id: newId, ...payload }]);
      setNewlyCreatedBrandId(newId);
      showToast(`Marca "${payload.name}" cadastrada e salva!`, 'success');
    }
    setIsBrandModalOpen(false);
    setEditingBrandId(null);
  };

  const handleDeleteBrand = (brandId: string) => {
    if (claims.some((c) => c.brandId === brandId)) {
      showToast(
        'Não é possível excluir uma marca com tratativas vinculadas.',
        'warning'
      );
      return;
    }
    setBrands((prev) => prev.filter((b) => b.id !== brandId));
    showToast('Marca removida com sucesso.', 'info');
  };

  const commitSaveClaim = (payload: ClaimFormPayload, editingId: string | null) => {
    if (editingId) {
      setClaims((prev) =>
        prev.map((c) => {
          if (c.id !== editingId) return c;
          const prevStatus = c.status;
          const nextTimeline = Array.isArray(c.timeline) ? [...c.timeline] : [];
          nextTimeline.unshift({
            at: formatNowTimestampBR(),
            text:
              prevStatus !== payload.status
                ? `Status alterado para "${payload.status}".`
                : 'Dados da tratativa atualizados.',
          });
          return {
            ...c,
            ...payload,
            timeline: nextTimeline,
          };
        })
      );
      showToast('Tratativa atualizada e salva!', 'success');
    } else {
      const protocol = `IND-${new Date().getFullYear()}-${String(
        claims.length + 1
      ).padStart(4, '0')}`;
      const newClaim: Claim = {
        id: `clm-${Date.now()}`,
        protocol,
        ...payload,
        timeline: [
          {
            at: formatNowTimestampBR(),
            text: `Tratativa aberta (${payload.originType}) — Loja ${payload.storeName} — Status: ${payload.status}.`,
          },
        ],
      };
      setClaims((prev) => [newClaim, ...prev]);
      showToast(`Tratativa ${protocol} salva com sucesso!`, 'success');
    }
    setIsClaimModalOpen(false);
    setEditingClaimId(null);
    setNewlyCreatedBrandId(null);
  };

  const handleClaimFormSubmit = (
    payload: ClaimFormPayload,
    editingId: string | null
  ) => {
    const normSeta = (payload.setaCode || '').trim().toUpperCase();
    const normNfd = (payload.nfdNumber || '').trim().toUpperCase();
    const normNfe = (payload.originNfe || '').trim().toUpperCase();

    const duplicate = claims.find((c) => {
      if (editingId && c.id === editingId) return false;
      if (normNfd && (c.nfdNumber || '').trim().toUpperCase() === normNfd) return true;
      if (normSeta && (c.setaCode || '').trim().toUpperCase() === normSeta) {
        if (normNfe && (c.originNfe || '').trim().toUpperCase() === normNfe) return true;
        if (
          Math.abs(Number(c.value) - Number(payload.value)) < 0.01 &&
          c.date === payload.date
        ) {
          return true;
        }
      }
      return false;
    });

    if (duplicate) {
      setPendingDuplicateSave({ payload, editingId, duplicateClaim: duplicate });
      return;
    }

    commitSaveClaim(payload, editingId);
  };

  const appendTimelineEntry = (claimId: string, text: string) => {
    setClaims((prev) =>
      prev.map((c) => {
        if (c.id !== claimId) return c;
        const timeline = Array.isArray(c.timeline) ? [...c.timeline] : [];
        timeline.unshift({ at: formatNowTimestampBR(), text });
        return { ...c, timeline };
      })
    );
  };

  const handleQuickStatusChange = (claimId: string, newStatus: ClaimStatus) => {
    setClaims((prev) =>
      prev.map((c) => {
        if (c.id !== claimId) return c;
        const timeline = Array.isArray(c.timeline) ? [...c.timeline] : [];
        timeline.unshift({
          at: formatNowTimestampBR(),
          text: `Status alterado para "${newStatus}".`,
        });
        return { ...c, status: newStatus, timeline };
      })
    );
    showToast(`Status atualizado para "${newStatus}".`, 'success');
  };

  const handleKanbanDrop = (claimId: string, targetStatus: ClaimStatus) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target || target.status === targetStatus) return;
    setClaims((prev) =>
      prev.map((c) => {
        if (c.id !== claimId) return c;
        const timeline = Array.isArray(c.timeline) ? [...c.timeline] : [];
        timeline.unshift({
          at: formatNowTimestampBR(),
          text: `Etapa alterada no Kanban: "${c.status}" → "${targetStatus}".`,
        });
        return { ...c, status: targetStatus, timeline };
      })
    );
    showToast(`${target.protocol} movida para "${targetStatus}"!`, 'success');
  };

  const handleQuickPaymentChange = (claimId: string, paymentMethod: string) => {
    setClaims((prev) =>
      prev.map((c) => {
        if (c.id !== claimId) return c;
        const timeline = Array.isArray(c.timeline) ? [...c.timeline] : [];
        timeline.unshift({
          at: formatNowTimestampBR(),
          text: `Forma de ressarcimento definida: ${paymentMethod}.`,
        });
        return { ...c, paymentMethod, timeline };
      })
    );
    showToast(`Forma de pagamento atualizada: ${paymentMethod}`, 'success');
  };

  const handleAttachNfdToClaim = (
    claimId: string,
    nfdFile: NfdFile,
    nfdNumber?: string
  ) => {
    setClaims((prev) =>
      prev.map((c) => {
        if (c.id !== claimId) return c;
        const nextNfdNumber = c.nfdNumber || nfdNumber || '';
        const timeline = Array.isArray(c.timeline) ? [...c.timeline] : [];
        timeline.unshift({
          at: formatNowTimestampBR(),
          text: `NFD anexada: ${nextNfdNumber || nfdFile.name} (${nfdFile.name}).`,
        });
        return { ...c, nfdFile, nfdNumber: nextNfdNumber, timeline };
      })
    );
    showToast(`NFD "${nfdFile.name}" vinculada com sucesso!`, 'success');
  };

  const handleDeleteClaim = (claimId: string) => {
    setClaims((prev) => prev.filter((c) => c.id !== claimId));
    setDetailClaimId(null);
    showToast('Tratativa removida do sistema.', 'info');
  };

  // ==================== COMMUNICATION & PRINT ACTIONS ====================
  const handleSendWhatsApp = (claimId: string) => {
    const claim = claims.find((c) => c.id === claimId);
    if (!claim) return;
    const brand = getBrandById(brands, claim.brandId);
    const rawPhone = (brand.whatsapp || '').replace(/\D/g, '');
    const msg = buildClaimWhatsAppMessage(claim, brand);

    appendTimelineEntry(
      claimId,
      `Cobrança enviada via WhatsApp (${brand.whatsapp || 'sem número cadastrado'}).`
    );

    if (rawPhone.length >= 10) {
      const fullPhone = rawPhone.startsWith('55') ? rawPhone : `55${rawPhone}`;
      openExternalLinkSafe(`https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`);
      showToast('Abrindo WhatsApp com o resumo da tratativa...', 'success');
    } else {
      void copyTextToClipboard(msg);
      showToast('Marca sem WhatsApp cadastrado. Resumo copiado para colar!', 'info');
    }
  };

  const handleSendCustomerWarrantyWhatsApp = (claimId: string) => {
    const claim = claims.find((c) => c.id === claimId);
    if (!claim) return;
    const brand = getBrandById(brands, claim.brandId);
    const rawPhone = (claim.customerPhone || '').replace(/\D/g, '');
    const msg =
      `Olá, *${claim.customerName || 'Cliente'}*! Aqui é da loja *${
        claim.storeName || 'Matriz'
      }*.\n` +
      `Sobre o seu atendimento de garantia (${claim.protocol}) referente ao calçado *${claim.product}* (${brand.name}):\n` +
      `• Status atual: *${claim.status}*\n\n` +
      `Qualquer dúvida estamos à disposição!`;

    appendTimelineEntry(
      claimId,
      `Aviso enviado ao cliente ${claim.customerName || ''} via WhatsApp.`
    );

    if (rawPhone.length >= 10) {
      const fullPhone = rawPhone.startsWith('55') ? rawPhone : `55${rawPhone}`;
      openExternalLinkSafe(`https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`);
      showToast('Abrindo WhatsApp para o cliente...', 'success');
    } else {
      void copyTextToClipboard(msg);
      showToast('Cliente sem WhatsApp informado. Mensagem copiada!', 'info');
    }
  };

  const handleCopySummary = (claimId: string) => {
    const claim = claims.find((c) => c.id === claimId);
    if (!claim) return;
    const brand = getBrandById(brands, claim.brandId);
    void copyTextToClipboard(buildClaimSummaryText(claim, brand));
    appendTimelineEntry(
      claimId,
      'Resumo técnico da tratativa copiado para E-mail / Portal.'
    );
    showToast('Resumo completo copiado para a área de transferência!', 'success');
  };

  const handleCopySetaMirror = (claimId: string) => {
    const claim = claims.find((c) => c.id === claimId);
    if (!claim) return;
    const brand = getBrandById(brands, claim.brandId);
    void copyTextToClipboard(buildSetaFiscalMirrorText(claim, brand));
    appendTimelineEntry(
      claimId,
      'Espelho fiscal para emissão de NFD no SETA copiado.'
    );
    showToast(
      'Espelho fiscal SETA copiado! Cole nas observações da NFD.',
      'success'
    );
  };

  const handlePrintBoxLabel = (claimId: string) => {
    const claim = claims.find((c) => c.id === claimId);
    if (!claim) return;
    const brand = getBrandById(brands, claim.brandId);
    triggerSingleDocumentPrint(buildBoxLabelHtml(claim, brand));
  };

  const handlePrintDossier = (claimId: string) => {
    const claim = claims.find((c) => c.id === claimId);
    if (!claim) return;
    const brand = getBrandById(brands, claim.brandId);
    triggerSingleDocumentPrint(buildDossierHtml(claim, brand));
  };

  const handlePrintWarrantyReceipt = (claimId: string) => {
    const claim = claims.find((c) => c.id === claimId);
    if (!claim) return;
    const brand = getBrandById(brands, claim.brandId);
    triggerSingleDocumentPrint(buildWarrantyReceiptHtml(claim, brand));
  };

  // ==================== BATCH CHARGE, PICKUP MANIFEST, CREDIT & STORES ====================
  const logBatchCharge = (brandId: string, channelLabel: string) => {
    setClaims((prev) =>
      prev.map((c) => {
        if (
          c.brandId === brandId &&
          (c.status === 'Em Análise' || c.status === 'Pendente')
        ) {
          const timeline = Array.isArray(c.timeline) ? [...c.timeline] : [];
          timeline.unshift({
            at: formatNowTimestampBR(),
            text: `Cobrança em lote enviada para ${channelLabel}.`,
          });
          return { ...c, timeline };
        }
        return c;
      })
    );
  };

  const handleCopyBatchCharge = (brandId: string, msg: string) => {
    void copyTextToClipboard(msg);
    logBatchCharge(brandId, 'E-mail / Portal (copiado)');
    showToast('Mensagem de cobrança em lote copiada!', 'success');
  };

  const handleSendBatchChargeWhatsApp = (brandId: string, msg: string) => {
    const brand = getBrandById(brands, brandId);
    const rawPhone = (brand.whatsapp || '').replace(/\D/g, '');
    logBatchCharge(brandId, `WhatsApp (${brand.whatsapp || 'sem número'})`);

    if (rawPhone.length >= 10) {
      const fullPhone = rawPhone.startsWith('55') ? rawPhone : `55${rawPhone}`;
      openExternalLinkSafe(`https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`);
      showToast('Abrindo WhatsApp com cobrança em lote...', 'success');
    } else {
      void copyTextToClipboard(msg);
      showToast('Marca sem WhatsApp cadastrado. Mensagem copiada!', 'info');
    }
    setBatchChargeBrandId(null);
  };

  const handleGeneratePickupManifest = (params: {
    carrier: string;
    driver: string;
    doc: string;
    plate: string;
    selectedIds: string[];
    autoUpdateStatus: boolean;
  }) => {
    const manifestNum = `ROM-${new Date().getFullYear()}-${String(
      Math.floor(1000 + Math.random() * 9000)
    )}`;
    const selectedClaims = claims.filter((c) => params.selectedIds.includes(c.id));

    if (params.autoUpdateStatus) {
      const nextPhysical = params.carrier.toLowerCase().includes('rep')
        ? 'Coletado pelo representante'
        : 'Enviado via transportadora / Correios';

      setClaims((prev) =>
        prev.map((c) => {
          if (!params.selectedIds.includes(c.id)) return c;
          const timeline = Array.isArray(c.timeline) ? [...c.timeline] : [];
          timeline.unshift({
            at: formatNowTimestampBR(),
            text: `Incluída no Romaneio de Coleta ${manifestNum} (${params.carrier}).`,
          });
          return {
            ...c,
            physicalStatus: nextPhysical,
            trackingCode:
              params.plate && !c.trackingCode
                ? `${manifestNum} (${params.carrier})`
                : c.trackingCode,
            timeline,
          };
        })
      );
    }

    setIsPickupManifestOpen(false);
    triggerSingleDocumentPrint(
      buildPickupManifestHtml({
        manifestNum,
        carrier: params.carrier,
        driver: params.driver,
        doc: params.doc,
        plate: params.plate,
        selectedClaims,
        brands,
      })
    );
  };

  const handleSaveCreditUsage = (payload: Omit<CreditUsage, 'id'>) => {
    setCreditUsages((prev) => [{ id: `cred-${Date.now()}`, ...payload }, ...prev]);
    setCreditUsageModalState({ isOpen: false, preselectedBrandId: null });
    showToast(
      `Abatimento de ${formatCurrency(payload.amount)} registrado na carteira de créditos!`,
      'success'
    );
  };

  const handleDeleteCreditUsage = (usageId: string) => {
    setCreditUsages((prev) => prev.filter((u) => u.id !== usageId));
    showToast('Lançamento de abatimento removido.', 'info');
  };

  const handleAddStore = (name: string) => {
    if (stores.some((s) => s.toLowerCase() === name.toLowerCase())) {
      showToast('Esta loja/filial já está cadastrada.', 'warning');
      return;
    }
    setStores((prev) => [...prev, name]);
    showToast(`Loja "${name}" adicionada!`, 'success');
  };

  const handleRemoveStore = (name: string) => {
    setStores((prev) => {
      const next = prev.filter((s) => s !== name);
      return next.length > 0 ? next : ['Matriz'];
    });
    showToast('Loja removida da lista.', 'info');
  };

  // ==================== BACKUP JSON & SETA CSV IMPORT ====================
  const handleExportBackupJson = () => {
    const backup = {
      app: 'Tratativa de Indenizações - Calçados',
      exportedAt: new Date().toISOString(),
      stores,
      brands,
      claims,
      creditUsages,
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `backup_tratativa_indenizacoes_${new Date()
      .toISOString()
      .slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Backup JSON exportado com sucesso.', 'success');
  };

  const handleImportBackupJson = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const parsed = JSON.parse(String(ev.target?.result || ''));
        if (!Array.isArray(parsed.brands) || !Array.isArray(parsed.claims)) {
          showToast('Arquivo de backup inválido.', 'error');
          return;
        }
        setBrands(parsed.brands);
        setClaims(parsed.claims);
        setStores(
          Array.isArray(parsed.stores) && parsed.stores.length > 0
            ? parsed.stores
            : ['Matriz']
        );
        setCreditUsages(
          Array.isArray(parsed.creditUsages) ? parsed.creditUsages : []
        );
        showToast(
          `Backup restaurado: ${parsed.brands.length} marca(s) e ${parsed.claims.length} tratativa(s).`,
          'success'
        );
      } catch {
        showToast('Não foi possível ler o arquivo JSON.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleImportSetaCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const text = String(ev.target?.result || '');
        const lines = text
          .split(/\r?\n/)
          .map((l) => l.trim())
          .filter(Boolean);
        if (lines.length < 2) {
          showToast('Arquivo CSV vazio ou sem linhas de dados.', 'warning');
          return;
        }
        const sep = lines[0].includes(';') ? ';' : ',';
        const nextBrands = [...brands];
        const nextStores = [...stores];
        const importedClaims: Claim[] = [];

        for (let i = 1; i < lines.length; i++) {
          const cols = lines[i]
            .split(sep)
            .map((c) => c.replace(/^"|"$/g, '').trim());
          if (cols.length < 3) continue;

          const setaCode = (cols[0] || '').toUpperCase();
          const brandName = cols[1] || 'Marca Importada SETA';
          const product = cols[2] || 'Calçado Importado SETA';
          const shoeSize = cols[3] || '';
          const pairsCount = Math.max(1, parseInt(cols[4], 10) || 1);
          const rawVal = String(cols[5] || '0')
            .replace(/\./g, '')
            .replace(',', '.')
            .replace(/[^\d.-]/g, '');
          const totalValue = Math.max(0.01, parseFloat(rawVal) || 0.01);
          const reason = cols[6] || 'Descolamento de solado';
          const originNfe = cols[7] || '';
          const storeName = cols[8] || nextStores[0] || 'Matriz';

          if (!nextStores.includes(storeName)) nextStores.push(storeName);

          let brandObj = nextBrands.find(
            (b) => b.name.toLowerCase() === brandName.toLowerCase()
          );
          if (!brandObj) {
            brandObj = {
              id: `brand-${Date.now()}-${i}`,
              name: brandName,
              setaCode: '',
              cnpj: '',
              segment: 'Calçados Femininos',
              slaDays: 15,
              channelType: 'WhatsApp',
              whatsapp: '',
              email: '',
              website: '',
            };
            nextBrands.push(brandObj);
          }

          const protocol = `IND-${new Date().getFullYear()}-${String(
            claims.length + importedClaims.length + 1
          ).padStart(4, '0')}`;

          importedClaims.push({
            id: `clm-${Date.now()}-${i}`,
            protocol,
            originType: 'Estoque / Loja',
            storeName,
            requester: 'Importação CSV SETA',
            customerName: '',
            customerPhone: '',
            saleDate: '',
            brandId: brandObj.id,
            setaCode,
            product,
            shoeSize,
            pairsCount,
            unitValue: Number((totalValue / pairsCount).toFixed(2)),
            value: totalValue,
            originNfe,
            date: new Date().toISOString().split('T')[0],
            status: 'Em Análise',
            physicalStatus: 'Aguardando coleta na loja',
            trackingCode: '',
            reason,
            paymentMethod: 'Aguardando definição',
            paymentRef: '',
            nfdNumber: '',
            nfdFile: null,
            notes: 'Tratativa importada automaticamente via CSV do sistema SETA.',
            photos: [],
            timeline: [
              {
                at: formatNowTimestampBR(),
                text: 'Tratativa importada via planilha CSV (SETA).',
              },
            ],
          });
        }

        setStores(nextStores);
        setBrands(nextBrands);
        setClaims((prev) => [...importedClaims, ...prev]);
        showToast(
          `${importedClaims.length} tratativa(s) importada(s) da planilha SETA.`,
          'success'
        );
      } catch {
        showToast('Erro ao processar planilha CSV.', 'error');
      }
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleConfirmResetAll = () => {
    setBrands([]);
    setClaims([]);
    setStores(['Matriz']);
    setCreditUsages([]);
    setIsResetModalOpen(false);
    showToast('Todos os dados foram zerados.', 'info');
  };

  return (
    <>
      {/* Ambient Refraction Orbs */}
      <div className="ambient-canvas" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />

      <Header
        activeTab={activeTab}
        onSwitchTab={setActiveTab}
        approvedCount={approvedCount}
        brandsCount={brands.length}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        onOpenBrandModal={() => {
          setEditingBrandId(null);
          setIsBrandModalOpen(true);
        }}
        onOpenClaimModal={() => {
          setEditingClaimId(null);
          setIsClaimModalOpen(true);
        }}
      />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {activeTab === 'dashboard' && (
          <DashboardTab
            brands={brands}
            claims={claims}
            stores={stores}
            searchQuery={searchQuery}
            onSearchQueryChange={setSearchQuery}
            storeFilter={storeFilter}
            onStoreFilterChange={setStoreFilter}
            brandFilter={brandFilter}
            onBrandFilterChange={setBrandFilter}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            paymentFilter={paymentFilter}
            onPaymentFilterChange={setPaymentFilter}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onOpenClaimModal={() => {
              setEditingClaimId(null);
              setIsClaimModalOpen(true);
            }}
            onOpenDetailModal={(id) => setDetailClaimId(id)}
            onOpenPickupManifestModal={() => {
              if (claims.filter((c) => c.status !== 'Recusada').length === 0) {
                showToast(
                  'Cadastre pelo menos uma tratativa antes de gerar o romaneio de coleta.',
                  'warning'
                );
                return;
              }
              setIsPickupManifestOpen(true);
            }}
            onSendWhatsApp={handleSendWhatsApp}
            onPrintBoxLabel={handlePrintBoxLabel}
            onKanbanStatusDrop={handleKanbanDrop}
          />
        )}

        {activeTab === 'approved' && (
          <ApprovedTab
            brands={brands}
            claims={claims}
            creditUsages={creditUsages}
            onGoToApprovedReport={() => {
              setReportStatusFilter('Aprovada');
              setActiveTab('report');
            }}
            onOpenCreditUsageModal={(preselectedBrandId) => {
              if (brands.length === 0) {
                showToast(
                  'Cadastre uma marca antes de registrar abatimentos de crédito.',
                  'warning'
                );
                return;
              }
              setCreditUsageModalState({
                isOpen: true,
                preselectedBrandId: preselectedBrandId || null,
              });
            }}
            onDeleteCreditUsage={handleDeleteCreditUsage}
            onOpenDetailModal={(id) => setDetailClaimId(id)}
            onSendWhatsApp={handleSendWhatsApp}
            onPrintBoxLabel={handlePrintBoxLabel}
          />
        )}

        {activeTab === 'brands' && (
          <BrandsTab
            brands={brands}
            claims={claims}
            creditUsages={creditUsages}
            onFilterDashboardByBrand={(brandId) => {
              setBrandFilter(brandId);
              setActiveTab('dashboard');
            }}
            onEditBrand={(brandId) => {
              setEditingBrandId(brandId);
              setIsBrandModalOpen(true);
            }}
            onDeleteBrand={handleDeleteBrand}
            onOpenBatchChargeModal={(brandId) => setBatchChargeBrandId(brandId)}
          />
        )}

        {activeTab === 'report' && (
          <ReportTab
            brands={brands}
            claims={claims}
            stores={stores}
            reportStatusFilter={reportStatusFilter}
            onReportStatusFilterChange={setReportStatusFilter}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Modals */}
      <ClaimFormModal
        isOpen={isClaimModalOpen}
        editingClaim={editingClaim}
        brands={brands}
        claims={claims}
        stores={stores}
        newlyCreatedBrandId={newlyCreatedBrandId}
        onClose={() => {
          setIsClaimModalOpen(false);
          setEditingClaimId(null);
        }}
        onOpenStoresModal={() => setIsStoresModalOpen(true)}
        onSubmit={handleClaimFormSubmit}
        onNotify={showToast}
      />

      <BrandFormModal
        isOpen={isBrandModalOpen}
        editingBrand={editingBrand}
        onClose={() => {
          setIsBrandModalOpen(false);
          setEditingBrandId(null);
        }}
        onSubmit={handleSaveBrand}
        onNotify={showToast}
      />

      <ClaimDetailModal
        claim={detailClaim}
        brands={brands}
        allClaims={claims}
        onClose={() => setDetailClaimId(null)}
        onEdit={(id) => {
          setEditingClaimId(id);
          setIsClaimModalOpen(true);
        }}
        onDelete={handleDeleteClaim}
        onQuickStatusChange={handleQuickStatusChange}
        onQuickPaymentChange={handleQuickPaymentChange}
        onAttachNfd={handleAttachNfdToClaim}
        onAppendTimeline={appendTimelineEntry}
        onOpenLightbox={(src, caption) => setLightboxState({ src, caption })}
        onSendWhatsApp={handleSendWhatsApp}
        onCopySummary={handleCopySummary}
        onCopySetaMirror={handleCopySetaMirror}
        onPrintBoxLabel={handlePrintBoxLabel}
        onPrintDossier={handlePrintDossier}
        onPrintWarrantyReceipt={handlePrintWarrantyReceipt}
        onSendCustomerWarrantyWhatsApp={handleSendCustomerWarrantyWhatsApp}
        onNotify={showToast}
      />

      <LightboxModal
        src={lightboxState.src}
        caption={lightboxState.caption}
        onClose={() => setLightboxState({ src: null, caption: '' })}
      />

      <ResetConfirmModal
        isOpen={isResetModalOpen}
        onClose={() => setIsResetModalOpen(false)}
        onConfirm={handleConfirmResetAll}
      />

      <StoresModal
        isOpen={isStoresModalOpen}
        stores={stores}
        onClose={() => setIsStoresModalOpen(false)}
        onAddStore={handleAddStore}
        onRemoveStore={handleRemoveStore}
      />

      <BatchChargeModal
        brand={batchChargeBrand}
        claims={claims}
        onClose={() => setBatchChargeBrandId(null)}
        onCopyMessage={handleCopyBatchCharge}
        onSendWhatsApp={handleSendBatchChargeWhatsApp}
      />

      <PickupManifestModal
        isOpen={isPickupManifestOpen}
        claims={claims}
        brands={brands}
        onClose={() => setIsPickupManifestOpen(false)}
        onGeneratePrint={handleGeneratePickupManifest}
        onNotify={showToast}
      />

      <CreditUsageModal
        isOpen={creditUsageModalState.isOpen}
        preselectedBrandId={creditUsageModalState.preselectedBrandId}
        brands={brands}
        claims={claims}
        creditUsages={creditUsages}
        onClose={() =>
          setCreditUsageModalState({ isOpen: false, preselectedBrandId: null })
        }
        onSave={handleSaveCreditUsage}
        onNotify={showToast}
      />

      <DuplicateWarningModal
        duplicateClaim={pendingDuplicateSave?.duplicateClaim || null}
        brands={brands}
        onClose={() => setPendingDuplicateSave(null)}
        onConfirmForce={() => {
          if (pendingDuplicateSave) {
            const { payload, editingId } = pendingDuplicateSave;
            setPendingDuplicateSave(null);
            commitSaveClaim(payload, editingId);
          }
        }}
      />

      {/* Scroll to Top */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        title="Voltar ao topo"
        className={`scroll-top-btn fixed bottom-5 right-5 z-40 apple-btn-secondary px-3.5 py-2.5 text-xs font-bold flex items-center gap-1.5 transition-all duration-300 no-print ${
          showScrollTop
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 pointer-events-none translate-y-3'
        }`}
      >
        <ArrowUp className="w-4 h-4 text-sky-600 dark:text-sky-400" />
        <span className="hidden sm:inline">Topo</span>
      </button>

      {/* Single Print Target */}
      <div id="singlePrintDocumentContainer" className="hidden" />

      {/* Footer */}
      <footer className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 mt-4 border-t border-slate-300/40 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 no-print">
        <div className="flex flex-wrap items-center gap-2">
          <span>Tratativa de Indenizações · Gestão Calçadista, SETA &amp; NFD</span>
          <span aria-hidden="true">·</span>
          <span className="font-medium text-emerald-700 dark:text-emerald-300 tabular-nums">
            {saveLabel}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <label
            className="apple-btn-secondary px-3 py-1.5 text-xs font-medium text-indigo-700 dark:text-indigo-300 cursor-pointer flex items-center gap-1.5"
            title="Importar lote de tratativas de planilha CSV do SETA"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>Importar CSV (SETA)</span>
            <input
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleImportSetaCsv}
            />
          </label>
          <button
            type="button"
            onClick={handleExportBackupJson}
            className="apple-btn-secondary px-3 py-1.5 text-xs font-medium text-sky-700 dark:text-sky-300 flex items-center gap-1.5"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar Backup</span>
          </button>
          <label className="apple-btn-secondary px-3 py-1.5 text-xs font-medium cursor-pointer flex items-center gap-1.5">
            <Upload className="w-3.5 h-3.5" />
            <span>Importar Backup</span>
            <input
              type="file"
              accept=".json,application/json"
              className="hidden"
              onChange={handleImportBackupJson}
            />
          </label>
          <button
            type="button"
            onClick={() => setIsResetModalOpen(true)}
            className="apple-btn-secondary px-3 py-1.5 text-xs font-medium text-rose-600 dark:text-rose-400 flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Zerar Dados</span>
          </button>
        </div>
      </footer>
    </>
  );
}

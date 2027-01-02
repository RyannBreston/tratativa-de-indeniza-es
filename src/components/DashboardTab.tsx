import React, { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import {
  FileText,
  CheckCircle2,
  Clock,
  Image as ImageIcon,
  Search,
  LayoutGrid,
  Columns3,
  Table2,
  Truck,
  X,
  AlertTriangle,
  Receipt,
  Wallet,
  Check,
  CheckSquare,
  ChevronDown,
  ChevronUp,
  Eye,
  MessageCircle,
  Copy,
  SlidersHorizontal,
  BarChart3,
  Target,
  Pencil,
} from 'lucide-react';
import {
  CLAIM_STATUSES,
  PHYSICAL_STATUSES,
  type Brand,
  type Claim,
  type ClaimStatus,
  type ViewMode,
} from '../types/indemnity';
import {
  copyTextToClipboard,
  formatCurrency,
  getBrandById,
  getClaimLotAlertCount,
  getClaimSlaInfo,
  getSkuRecurrenceMap,
} from '../utils/storage';
import { ClaimCard } from './ClaimCard';
import { ClaimTableView } from './ClaimTableView';
import { SlaBadge } from './Badges';
import { RecoveryVsLossCard } from './RecoveryVsLossCard';
import { MonthlyComparisonCard } from './MonthlyComparisonCard';

interface DashboardTabProps {
  brands: Brand[];
  claims: Claim[];
  stores: string[];
  searchQuery: string;
  onSearchQueryChange: (val: string) => void;
  storeFilter: string;
  onStoreFilterChange: (val: string) => void;
  brandFilter: string;
  onBrandFilterChange: (val: string) => void;
  statusFilter: string;
  onStatusFilterChange: (val: string) => void;
  paymentFilter: string;
  onPaymentFilterChange: (val: string) => void;
  viewMode: ViewMode;
  onViewModeChange: (mode: ViewMode) => void;
  activeClaimId?: string | null;
  onOpenClaimModal: () => void;
  onOpenDetailModal: (claimId: string) => void;
  onOpenPickupManifestModal: () => void;
  onSendWhatsApp: (claimId: string) => void;
  onPrintBoxLabel: (claimId: string) => void;
  onKanbanStatusDrop: (claimId: string, targetStatus: ClaimStatus) => void;
  onBulkStatusChange: (claimIds: string[], targetStatus: ClaimStatus) => void;
  onOpenSelectedBatchCharge?: (claimIds: string[]) => void;
  focusDeleteRequestsNonce?: number;
  onNotify?: (msg: string, type: 'success' | 'warning' | 'info' | 'error') => void;
}

export const DashboardTab: React.FC<DashboardTabProps> = ({
  brands,
  claims,
  stores,
  searchQuery,
  onSearchQueryChange,
  storeFilter,
  onStoreFilterChange,
  brandFilter,
  onBrandFilterChange,
  statusFilter,
  onStatusFilterChange,
  paymentFilter,
  onPaymentFilterChange,
  viewMode,
  onViewModeChange,
  activeClaimId = null,
  onOpenClaimModal,
  onOpenDetailModal,
  onOpenPickupManifestModal,
  onSendWhatsApp,
  onPrintBoxLabel,
  onKanbanStatusDrop,
  onBulkStatusChange,
  onOpenSelectedBatchCharge,
  focusDeleteRequestsNonce = 0,
  onNotify,
}) => {
  const [defectRankBrandId, setDefectRankBrandId] = useState<string>('ALL');
  const [originFilter, setOriginFilter] = useState<string>('ALL');
  const [physicalStatusFilter, setPhysicalStatusFilter] = useState<string>('ALL');
  const [filterSlaOverdueOnly, setFilterSlaOverdueOnly] = useState(false);
  const [filterNoNfdOnly, setFilterNoNfdOnly] = useState(false);
  const [filterNoPaymentOnly, setFilterNoPaymentOnly] = useState(false);
  const [filterLotAlertOnly, setFilterLotAlertOnly] = useState(false);
  const [filterDeleteRequestedOnly, setFilterDeleteRequestedOnly] = useState(false);
  const [dragOverColId, setDragOverColId] = useState<string | null>(null);
  const [selectedClaimIds, setSelectedClaimIds] = useState<string[]>([]);
  const [bulkStatusTarget, setBulkStatusTarget] = useState<ClaimStatus>('Paga / Creditada');
  const [showOverdueQueue, setShowOverdueQueue] = useState(true);
  const [visibleLimit, setVisibleLimit] = useState(30);
  useEffect(() => {
    setVisibleLimit(30);
  }, [
    searchQuery,
    storeFilter,
    brandFilter,
    statusFilter,
    paymentFilter,
    originFilter,
    physicalStatusFilter,
    filterSlaOverdueOnly,
    filterNoNfdOnly,
    filterNoPaymentOnly,
    filterLotAlertOnly,
    filterDeleteRequestedOnly,
    viewMode,
  ]);
  const [showAnalytics, setShowAnalytics] = useState<boolean>(() => {
    try {
      const saved = window.localStorage.getItem('ti_dashboard_analytics_open');
      return saved === null ? true : saved === '1';
    } catch {
      return true;
    }
  });
  const [showAllBrandsInChart, setShowAllBrandsInChart] = useState(false);
  const [goals, setGoals] = useState<{
    recoveryPct: number;
    slaPct: number;
    monthlyRecoveryValue: number;
  }>(() => {
    try {
      const raw = window.localStorage.getItem('ti_dashboard_goals_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<{
          recoveryPct: number;
          slaPct: number;
          monthlyRecoveryValue: number;
        }>;
        return {
          recoveryPct: Math.min(100, Math.max(1, Number(parsed.recoveryPct) || 85)),
          slaPct: Math.min(100, Math.max(1, Number(parsed.slaPct) || 90)),
          monthlyRecoveryValue: Math.max(0, Number(parsed.monthlyRecoveryValue) || 0),
        };
      }
    } catch {
      // ignore storage errors
    }
    return { recoveryPct: 85, slaPct: 90, monthlyRecoveryValue: 0 };
  });
  const [isEditingGoals, setIsEditingGoals] = useState(false);
  const [goalDraft, setGoalDraft] = useState(goals);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(
    () =>
      storeFilter !== 'ALL' ||
      brandFilter !== 'ALL' ||
      paymentFilter !== 'ALL'
  );
  const deferredSearchQuery = useDeferredValue(searchQuery);

  const saveGoals = (e: React.FormEvent) => {
    e.preventDefault();
    const next = {
      recoveryPct: Math.min(100, Math.max(1, Math.round(Number(goalDraft.recoveryPct) || 85))),
      slaPct: Math.min(100, Math.max(1, Math.round(Number(goalDraft.slaPct) || 90))),
      monthlyRecoveryValue: Math.max(0, Number(goalDraft.monthlyRecoveryValue) || 0),
    };
    setGoals(next);
    setGoalDraft(next);
    setIsEditingGoals(false);
    try {
      window.localStorage.setItem('ti_dashboard_goals_v1', JSON.stringify(next));
    } catch {
      // ignore storage errors
    }
    onNotify?.('Metas do painel atualizadas!', 'success');
  };

  const toggleAnalytics = () => {
    setShowAnalytics((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem('ti_dashboard_analytics_open', next ? '1' : '0');
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  useEffect(() => {
    if (brandFilter !== 'ALL' || storeFilter !== 'ALL' || paymentFilter !== 'ALL') {
      setShowAdvancedFilters(true);
    }
  }, [brandFilter, storeFilter, paymentFilter]);

  // Ref-backed stable callbacks so React.memo on ClaimCard prevents unnecessary re-renders
  const openDetailRef = useRef(onOpenDetailModal);
  const sendWhatsAppRef = useRef(onSendWhatsApp);
  const printBoxLabelRef = useRef(onPrintBoxLabel);
  useEffect(() => {
    openDetailRef.current = onOpenDetailModal;
    sendWhatsAppRef.current = onSendWhatsApp;
    printBoxLabelRef.current = onPrintBoxLabel;
  });

  const stableOpenDetail = useCallback((claimId: string) => {
    openDetailRef.current(claimId);
  }, []);
  const stableSendWhatsApp = useCallback((claimId: string) => {
    sendWhatsAppRef.current(claimId);
  }, []);
  const stablePrintBoxLabel = useCallback((claimId: string) => {
    printBoxLabelRef.current(claimId);
  }, []);

  const brandMap = useMemo(() => {
    const map = new Map<string, Brand>();
    for (const b of brands) {
      map.set(b.id, b);
    }
    return map;
  }, [brands]);

  const resolveBrand = useCallback(
    (brandId: string): Brand => brandMap.get(brandId) ?? getBrandById(brands, brandId),
    [brandMap, brands]
  );

  useEffect(() => {
    if (focusDeleteRequestsNonce > 0) {
      setOriginFilter('ALL');
      setPhysicalStatusFilter('ALL');
      setFilterSlaOverdueOnly(false);
      setFilterNoNfdOnly(false);
      setFilterNoPaymentOnly(false);
      setFilterLotAlertOnly(false);
      setFilterDeleteRequestedOnly(true);
    }
  }, [focusDeleteRequestsNonce]);

  const existingClaimIdSet = useMemo(
    () => new Set(claims.map((c) => c.id)),
    [claims]
  );

  const validSelectedIds = useMemo(
    () => selectedClaimIds.filter((id) => existingClaimIdSet.has(id)),
    [selectedClaimIds, existingClaimIdSet]
  );

  const selectedIdSet = useMemo(
    () => new Set(validSelectedIds),
    [validSelectedIds]
  );

  const selectedClaimsSummary = useMemo(() => {
    const selectedList = claims.filter((c) => selectedIdSet.has(c.id));
    const totalPairs = selectedList.reduce((sum, c) => sum + (Number(c.pairsCount) || 1), 0);
    const totalValue = selectedList.reduce((sum, c) => sum + (Number(c.value) || 0), 0);
    return {
      count: selectedList.length,
      totalPairs,
      totalValue,
      singleId: selectedList.length === 1 ? selectedList[0].id : null,
    };
  }, [claims, selectedIdSet]);

  const toggleSelectClaim = useCallback((claimId: string) => {
    setSelectedClaimIds((prev) =>
      prev.includes(claimId) ? prev.filter((id) => id !== claimId) : [...prev, claimId]
    );
  }, []);

  const selectAllFiltered = () => {
    setSelectedClaimIds(filteredClaims.map((c) => c.id));
  };

  const clearSelection = () => {
    setSelectedClaimIds([]);
  };

  const skuMap = useMemo(() => getSkuRecurrenceMap(claims), [claims]);

  // KPI Metrics
  const kpiStats = useMemo(() => {
    const totalClaims = claims.length;
    const totalPairs = claims.reduce((sum, c) => sum + (Number(c.pairsCount) || 1), 0);
    const totalValue = claims.reduce((sum, c) => sum + (Number(c.value) || 0), 0);

    const approvedList = claims.filter(
      (c) => c.status === 'Aprovada' || c.status === 'Paga / Creditada'
    );
    const approvedCount = approvedList.length;
    const approvedValue = approvedList.reduce((sum, c) => sum + (Number(c.value) || 0), 0);
    const approvedPairs = approvedList.reduce(
      (sum, c) => sum + (Number(c.pairsCount) || 1),
      0
    );

    const pendingList = claims.filter(
      (c) => c.status === 'Em Análise' || c.status === 'Pendente'
    );
    const pendingValue = pendingList.reduce((sum, c) => sum + (Number(c.value) || 0), 0);
    const overdueCount = claims.filter(
      (c) => getClaimSlaInfo(c, resolveBrand(c.brandId)).isOverdue
    ).length;

    const totalNfds = claims.filter((c) => Boolean(c.nfdFile) || Boolean(c.nfdNumber)).length;
    const totalPhotos = claims.reduce(
      (sum, c) => sum + (Array.isArray(c.photos) ? c.photos.length : 0),
      0
    );
    const approvalRate = totalClaims > 0 ? Math.round((approvedCount / totalClaims) * 100) : 0;

    // Executive Goal & SLA Metrics
    const lossList = claims.filter(
      (c) => c.status === 'Recusada' || c.status === 'Descarte'
    );
    const lossValue = lossList.reduce((sum, c) => sum + (Number(c.value) || 0), 0);
    const finalizedValue = approvedValue + lossValue;
    const recoveryValueRate =
      finalizedValue > 0 ? Math.round((approvedValue / finalizedValue) * 100) : 0;
    const openOnTimeCount = Math.max(0, pendingList.length - overdueCount);
    const slaPunctualityRate =
      pendingList.length > 0 ? Math.round((openOnTimeCount / pendingList.length) * 100) : 100;
    const now = new Date();
    const curMonthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    const currentMonthRecoveredValue = approvedList
      .filter((c) => (c.date || '').startsWith(curMonthKey))
      .reduce((sum, c) => sum + (Number(c.value) || 0), 0);
    const avgTicket = totalClaims > 0 ? totalValue / totalClaims : 0;
    const avgOpenDays =
      pendingList.length > 0
        ? Math.round(
            pendingList.reduce((sum, c) => {
              const raw = (c.date || '').slice(0, 10);
              const dt = raw ? new Date(`${raw}T12:00:00`) : null;
              if (!dt || Number.isNaN(dt.getTime())) return sum;
              return sum + Math.max(0, Math.floor((now.getTime() - dt.getTime()) / 86400000));
            }, 0) / pendingList.length
          )
        : 0;

    return {
      totalClaims,
      totalPairs,
      totalValue,
      approvedCount,
      approvedValue,
      approvedPairs,
      approvalRate,
      pendingCount: pendingList.length,
      pendingValue,
      overdueCount,
      totalNfds,
      totalPhotos,
      finalizedValue,
      recoveryValueRate,
      slaPunctualityRate,
      openOnTimeCount,
      currentMonthRecoveredValue,
      avgTicket,
      avgOpenDays,
    };
  }, [claims, resolveBrand]);

  // Quick Alert Counters
  const alertCounters = useMemo(() => {
    const overdueCount = claims.filter(
      (c) => getClaimSlaInfo(c, resolveBrand(c.brandId)).isOverdue
    ).length;
    const noNfdCount = claims.filter(
      (c) =>
        (c.status === 'Aprovada' || c.status === 'Paga / Creditada') &&
        !c.nfdFile &&
        !c.nfdNumber
    ).length;
    const noPaymentCount = claims.filter(
      (c) =>
        (c.status === 'Aprovada' || c.status === 'Paga / Creditada') &&
        (!c.paymentMethod || c.paymentMethod === 'Aguardando definição')
    ).length;
    const lotAlertCount = claims.filter(
      (c) => getClaimLotAlertCount(c, skuMap) >= 3
    ).length;
    const deleteRequestCount = claims.filter(
      (c) => c.deleteRequested === true
    ).length;

    return { overdueCount, noNfdCount, noPaymentCount, lotAlertCount, deleteRequestCount };
  }, [claims, resolveBrand, skuMap]);

  // Quick Charge Queue for SLA Overdue Claims
  const overdueQueue = useMemo(() => {
    return claims
      .map((c) => {
        const brand = resolveBrand(c.brandId);
        const slaInfo = getClaimSlaInfo(c, brand);
        return { claim: c, brand, slaInfo };
      })
      .filter((item) => item.slaInfo.isOverdue)
      .sort(
        (a, b) =>
          b.slaInfo.overdueDays - a.slaInfo.overdueDays ||
          (Number(b.claim.value) || 0) - (Number(a.claim.value) || 0)
      );
  }, [claims, resolveBrand]);

  // Brand Distribution Chart Data (single-pass grouping)
  const brandChartRows = useMemo(() => {
    const totalsByBrand = new Map<string, { total: number; count: number; pairs: number }>();
    for (const c of claims) {
      const current = totalsByBrand.get(c.brandId);
      const val = Number(c.value) || 0;
      const pairs = Number(c.pairsCount) || 1;
      if (current) {
        current.total += val;
        current.count += 1;
        current.pairs += pairs;
      } else {
        totalsByBrand.set(c.brandId, { total: val, count: 1, pairs });
      }
    }

    const rows = brands
      .map((b) => {
        const agg = totalsByBrand.get(b.id);
        return {
          brand: b,
          total: agg?.total ?? 0,
          count: agg?.count ?? 0,
          pairs: agg?.pairs ?? 0,
        };
      })
      .sort((a, b) => b.total - a.total);
    const maxVal = Math.max(...rows.map((r) => r.total), 1);
    return {
      rows: showAllBrandsInChart ? rows : rows.slice(0, 5),
      totalCount: rows.length,
      maxVal,
    };
  }, [brands, claims, showAllBrandsInChart]);

  // Defect Ranking Chart Data
  const defectRankRows = useMemo(() => {
    const targetClaims =
      defectRankBrandId === 'ALL'
        ? claims
        : claims.filter((c) => c.brandId === defectRankBrandId);

    const defectMap: Record<
      string,
      { reason: string; pairs: number; count: number; value: number }
    > = {};
    targetClaims.forEach((c) => {
      const key = c.reason || 'Outros defeitos';
      if (!defectMap[key]) defectMap[key] = { reason: key, pairs: 0, count: 0, value: 0 };
      defectMap[key].pairs += Number(c.pairsCount) || 1;
      defectMap[key].count += 1;
      defectMap[key].value += Number(c.value) || 0;
    });

    const ranked = Object.values(defectMap).sort(
      (a, b) => b.pairs - a.pairs || b.value - a.value
    );
    const maxPairs = Math.max(...ranked.map((r) => r.pairs), 1);
    return { rows: ranked.slice(0, 5), maxPairs };
  }, [claims, defectRankBrandId]);

  // Filtered Claims (deferred search keeps typing instantaneous)
  const filteredClaims = useMemo(() => {
    const q = deferredSearchQuery.toLowerCase().trim();
    return claims
      .filter((c) => {
        const brand = resolveBrand(c.brandId);
        const payMethod = c.paymentMethod || 'Aguardando definição';
        const slaInfo = getClaimSlaInfo(c, brand);
        const isApprovedOrPaid =
          c.status === 'Aprovada' || c.status === 'Paga / Creditada';
        const hasNfd = Boolean(c.nfdFile) || Boolean(c.nfdNumber);
        const storeName = c.storeName || 'Loja Principal';
        const lotCount = getClaimLotAlertCount(c, skuMap);

        const matchesSearch =
          !q ||
          (c.protocol || '').toLowerCase().includes(q) ||
          (c.setaCode || '').toLowerCase().includes(q) ||
          (c.product || '').toLowerCase().includes(q) ||
          (c.reason || '').toLowerCase().includes(q) ||
          (c.customerName || '').toLowerCase().includes(q) ||
          (c.requester || '').toLowerCase().includes(q) ||
          storeName.toLowerCase().includes(q) ||
          (c.originNfe || '').toLowerCase().includes(q) ||
          (c.nfdNumber || '').toLowerCase().includes(q) ||
          (c.trackingCode || '').toLowerCase().includes(q) ||
          (c.physicalStatus || '').toLowerCase().includes(q) ||
          (c.paymentRef || '').toLowerCase().includes(q) ||
          payMethod.toLowerCase().includes(q) ||
          (brand.name || '').toLowerCase().includes(q) ||
          (brand.cnpj || '').toLowerCase().includes(q);

        const matchesStore =
          storeFilter === 'ALL' ||
          storeName.trim().toLowerCase() === storeFilter.trim().toLowerCase();
        const matchesBrand = brandFilter === 'ALL' || c.brandId === brandFilter;
        const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
        const matchesPayment = paymentFilter === 'ALL' || payMethod === paymentFilter;
        const matchesOrigin =
          originFilter === 'ALL' ||
          (c.originType || 'Estoque / Loja') === originFilter;
        const matchesPhysicalStatus =
          physicalStatusFilter === 'ALL' ||
          (c.physicalStatus || 'Aguardando coleta na loja') === physicalStatusFilter;
        const matchesSla = !filterSlaOverdueOnly || slaInfo.isOverdue;
        const matchesNoNfd = !filterNoNfdOnly || (isApprovedOrPaid && !hasNfd);
        const matchesNoPayment =
          !filterNoPaymentOnly ||
          (isApprovedOrPaid && payMethod === 'Aguardando definição');
        const matchesLot = !filterLotAlertOnly || lotCount >= 3;
        const matchesDeleteReq =
          !filterDeleteRequestedOnly || c.deleteRequested === true;

        return (
          matchesSearch &&
          matchesStore &&
          matchesBrand &&
          matchesStatus &&
          matchesPayment &&
          matchesOrigin &&
          matchesPhysicalStatus &&
          matchesSla &&
          matchesNoNfd &&
          matchesNoPayment &&
          matchesLot &&
          matchesDeleteReq
        );
      })
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''));
  }, [
    resolveBrand,
    claims,
    deferredSearchQuery,
    storeFilter,
    brandFilter,
    statusFilter,
    paymentFilter,
    originFilter,
    physicalStatusFilter,
    filterSlaOverdueOnly,
    filterNoNfdOnly,
    filterNoPaymentOnly,
    filterLotAlertOnly,
    filterDeleteRequestedOnly,
    skuMap,
  ]);

  const advancedFiltersCount =
    (storeFilter !== 'ALL' ? 1 : 0) +
    (brandFilter !== 'ALL' ? 1 : 0) +
    (paymentFilter !== 'ALL' ? 1 : 0) +
    (originFilter !== 'ALL' ? 1 : 0) +
    (physicalStatusFilter !== 'ALL' ? 1 : 0);

  const activeFiltersCount =
    (searchQuery.trim() ? 1 : 0) +
    (statusFilter !== 'ALL' ? 1 : 0) +
    advancedFiltersCount +
    (filterSlaOverdueOnly ? 1 : 0) +
    (filterNoNfdOnly ? 1 : 0) +
    (filterNoPaymentOnly ? 1 : 0) +
    (filterLotAlertOnly ? 1 : 0) +
    (filterDeleteRequestedOnly ? 1 : 0);
  const hasActiveFilters = activeFiltersCount > 0;

  const clearAllFilters = () => {
    onSearchQueryChange('');
    onStoreFilterChange('ALL');
    onBrandFilterChange('ALL');
    onStatusFilterChange('ALL');
    onPaymentFilterChange('ALL');
    setOriginFilter('ALL');
    setPhysicalStatusFilter('ALL');
    setFilterSlaOverdueOnly(false);
    setFilterNoNfdOnly(false);
    setFilterNoPaymentOnly(false);
    setFilterLotAlertOnly(false);
    setFilterDeleteRequestedOnly(false);
  };

  const kanbanColumns: Array<{
    id: string;
    title: string;
    targetStatus: ClaimStatus;
    accent: string;
    badgeColor: string;
    filter: (c: Claim) => boolean;
  }> = [
    {
      id: 'col-analysis',
      title: '1. Em Análise / Fábrica',
      targetStatus: 'Em Análise',
      accent: 'border-amber-400/40 bg-amber-500/8',
      badgeColor: 'bg-amber-500/20 text-amber-800 dark:text-amber-300',
      filter: (c) => c.status === 'Em Análise' || c.status === 'Pendente',
    },
    {
      id: 'col-approved-nfd',
      title: '2. Aprovada (Emitir NFD)',
      targetStatus: 'Aprovada',
      accent: 'border-emerald-400/40 bg-emerald-500/8',
      badgeColor: 'bg-emerald-500/20 text-emerald-800 dark:text-emerald-300',
      filter: (c) => c.status === 'Aprovada' && !c.nfdNumber && !c.nfdFile,
    },
    {
      id: 'col-nfd-issued',
      title: '3. NFD Emitida / Coleta',
      targetStatus: 'Aprovada',
      accent: 'border-indigo-400/40 bg-indigo-500/8',
      badgeColor: 'bg-indigo-500/20 text-indigo-800 dark:text-indigo-300',
      filter: (c) =>
        c.status === 'Aprovada' && (Boolean(c.nfdNumber) || Boolean(c.nfdFile)),
    },
    {
      id: 'col-settled',
      title: '4. Paga / Creditada',
      targetStatus: 'Paga / Creditada',
      accent: 'border-sky-400/40 bg-sky-500/8',
      badgeColor: 'bg-sky-500/20 text-sky-800 dark:text-sky-300',
      filter: (c) => c.status === 'Paga / Creditada',
    },
    {
      id: 'col-closed-loss',
      title: '5. Recusada / Descarte',
      targetStatus: 'Descarte',
      accent: 'border-rose-400/40 bg-rose-500/8',
      badgeColor: 'bg-rose-500/20 text-rose-800 dark:text-rose-300',
      filter: (c) => c.status === 'Recusada' || c.status === 'Descarte',
    },
  ];

  const kpiCards = [
    {
      key: 'all',
      label: 'Total em tratativas',
      hint: 'Limpar filtros rápidos e ver todas as tratativas',
      value: formatCurrency(kpiStats.totalValue),
      sub: `${kpiStats.totalClaims} proc. · ${kpiStats.totalPairs} par(es) · ticket ${formatCurrency(kpiStats.avgTicket)}`,
      iconTone: 'bg-sky-500/12 text-sky-700 dark:text-sky-300',
      active:
        statusFilter === 'ALL' && !filterSlaOverdueOnly && !filterNoNfdOnly && !filterNoPaymentOnly,
      onClick: () => {
        onStatusFilterChange('ALL');
        setFilterSlaOverdueOnly(false);
        setFilterNoNfdOnly(false);
        setFilterNoPaymentOnly(false);
      },
      icon: <FileText className="w-4 h-4" />,
    },
    {
      key: 'approved',
      label: 'Aprovadas / recuperado',
      hint:
        statusFilter === 'Aprovada' || statusFilter === 'Paga / Creditada'
          ? 'Limpar filtro de aprovadas'
          : 'Filtrar tratativas aprovadas',
      value: formatCurrency(kpiStats.approvedValue),
      sub: `${kpiStats.approvedCount} aprovada(s) · ${kpiStats.approvalRate}% do total`,
      iconTone: 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300',
      active: statusFilter === 'Aprovada' || statusFilter === 'Paga / Creditada',
      onClick: () => {
        setFilterSlaOverdueOnly(false);
        setFilterNoNfdOnly(false);
        onStatusFilterChange(
          statusFilter === 'Aprovada' || statusFilter === 'Paga / Creditada' ? 'ALL' : 'Aprovada'
        );
      },
      icon: <CheckCircle2 className="w-4 h-4" />,
    },
    {
      key: 'pending',
      label: 'Em análise / pendentes',
      hint:
        kpiStats.overdueCount > 0
          ? 'Filtrar tratativas com SLA vencido'
          : 'Filtrar tratativas em análise',
      value: formatCurrency(kpiStats.pendingValue),
      sub: `${kpiStats.pendingCount} aberta(s) · ${kpiStats.overdueCount} vencida(s) · ${kpiStats.avgOpenDays}d méd.`,
      iconTone: 'bg-amber-500/12 text-amber-800 dark:text-amber-300',
      active: statusFilter === 'Em Análise' || filterSlaOverdueOnly,
      onClick: () => {
        setFilterNoNfdOnly(false);
        if (kpiStats.overdueCount > 0) {
          onStatusFilterChange('ALL');
          setFilterSlaOverdueOnly((v) => !v);
        } else {
          setFilterSlaOverdueOnly(false);
          onStatusFilterChange(statusFilter === 'Em Análise' ? 'ALL' : 'Em Análise');
        }
      },
      icon: <Clock className="w-4 h-4" />,
    },
    {
      key: 'docs',
      label: 'Documentação anexada',
      hint:
        alertCounters.noNfdCount > 0 || filterNoNfdOnly
          ? 'Filtrar tratativas aprovadas sem NFD anexada'
          : 'Resumo de documentos anexados',
      value: `${kpiStats.totalNfds} NFD(s)`,
      sub: `${kpiStats.totalPhotos} foto(s) · ${alertCounters.noNfdCount} aprov. sem NFD`,
      iconTone: 'bg-indigo-500/12 text-indigo-700 dark:text-indigo-300',
      active: filterNoNfdOnly,
      onClick: () => {
        if (alertCounters.noNfdCount > 0 || filterNoNfdOnly) {
          setFilterSlaOverdueOnly(false);
          setFilterNoNfdOnly((v) => !v);
        }
      },
      icon: <ImageIcon className="w-4 h-4" />,
    },
  ];

  const monthlyGoalPct =
    goals.monthlyRecoveryValue > 0
      ? Math.min(100, Math.round((kpiStats.currentMonthRecoveredValue / goals.monthlyRecoveryValue) * 100))
      : 0;

  return (
    <section className="space-y-4 sm:space-y-5 view-animate">
      {/* KPI Summary Cards (interactive quick filters) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {kpiCards.map((k) => (
          <button
            key={k.key}
            type="button"
            onClick={k.onClick}
            title={k.hint}
            aria-pressed={k.active}
            className={`liquid-glass p-3.5 sm:p-5 flex items-start justify-between gap-2 sm:gap-3 text-left transition-all ${
              k.active
                ? 'ring-2 ring-sky-500/50 border-sky-400/70'
                : 'hover:ring-1 hover:ring-sky-400/40 active:scale-[0.99]'
            }`}
          >
            <div className="space-y-1 min-w-0">
              <p className="text-[11px] sm:text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
                {k.label}
              </p>
              <p className="text-[clamp(1.05rem,1.8vw,1.55rem)] leading-tight font-bold tracking-tight text-slate-900 dark:text-white tabular-nums truncate">
                {k.value}
              </p>
              <p className="text-[10px] sm:text-[11px] text-slate-500 dark:text-slate-400 tabular-nums line-clamp-2 sm:line-clamp-1">
                {k.sub}
              </p>
            </div>
            <div
              className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl hidden sm:flex items-center justify-center shrink-0 ${k.iconTone}`}
            >
              {k.icon}
            </div>
          </button>
        ))}
      </div>

      {/* Collapsible Executive Analytics & Goals Section */}
      <div className="space-y-3.5 sm:space-y-4">
        <div className="flex items-center justify-between gap-3 px-0.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-600 dark:text-slate-300">
            <BarChart3 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
            <span>Metas, ritmo e gráficos</span>
          </div>
          <button
            type="button"
            onClick={toggleAnalytics}
            aria-expanded={showAnalytics}
            className="apple-btn-secondary px-3 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>{showAnalytics ? 'Ocultar gráficos' : 'Mostrar gráficos'}</span>
            {showAnalytics ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        </div>

        {showAnalytics && (
          <div className="space-y-4 view-animate">
            {/* Goals & SLA Punctuality Card */}
            <div className="liquid-glass p-4 sm:p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-sky-500/12 text-sky-700 dark:text-sky-300 flex items-center justify-center shrink-0 mt-0.5">
                    <Target className="w-4 h-4" />
                  </div>
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      Metas e pontualidade
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Acompanhe se a recuperação e os prazos estão dentro da meta da operação
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (isEditingGoals) {
                      setIsEditingGoals(false);
                    } else {
                      setGoalDraft(goals);
                      setIsEditingGoals(true);
                    }
                  }}
                  className="apple-btn-secondary px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>{isEditingGoals ? 'Cancelar' : 'Editar metas'}</span>
                </button>
              </div>

              {isEditingGoals && (
                <form
                  onSubmit={saveGoals}
                  className="p-3.5 rounded-xl bg-slate-50/80 dark:bg-slate-900/45 border border-slate-200/80 dark:border-white/10 grid grid-cols-1 sm:grid-cols-4 gap-2.5 items-end"
                >
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 block">
                      Meta recuperação (%)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={goalDraft.recoveryPct}
                      onChange={(e) =>
                        setGoalDraft((p) => ({ ...p, recoveryPct: Number(e.target.value) }))
                      }
                      className="glass-input w-full px-3 py-1.5 text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 block">
                      Meta SLA no prazo (%)
                    </span>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={goalDraft.slaPct}
                      onChange={(e) =>
                        setGoalDraft((p) => ({ ...p, slaPct: Number(e.target.value) }))
                      }
                      className="glass-input w-full px-3 py-1.5 text-xs"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="font-semibold text-slate-600 dark:text-slate-300 block">
                      Meta recuperada no mês (R$)
                    </span>
                    <input
                      type="number"
                      min={0}
                      step="100"
                      value={goalDraft.monthlyRecoveryValue}
                      onChange={(e) =>
                        setGoalDraft((p) => ({
                          ...p,
                          monthlyRecoveryValue: Number(e.target.value),
                        }))
                      }
                      placeholder="Ex: 5000"
                      className="glass-input w-full px-3 py-1.5 text-xs"
                    />
                  </label>
                  <button
                    type="submit"
                    className="apple-btn-primary px-3 py-2 text-xs font-semibold"
                  >
                    Salvar metas
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-1">
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Taxa de recuperação
                    </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {kpiStats.finalizedValue > 0 ? `${kpiStats.recoveryValueRate}%` : '—'}{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        / meta {goals.recoveryPct}%
                      </span>
                    </span>
                  </div>
                  <div className="relative w-full h-2 rounded-full bg-slate-900/6 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        kpiStats.recoveryValueRate >= goals.recoveryPct
                          ? 'bg-emerald-600 dark:bg-emerald-500'
                          : 'bg-sky-600 dark:bg-sky-400'
                      }`}
                      style={{ width: `${kpiStats.finalizedValue > 0 ? Math.min(100, kpiStats.recoveryValueRate) : 0}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {kpiStats.finalizedValue === 0
                      ? 'Sem tratativas finalizadas ainda'
                      : kpiStats.recoveryValueRate >= goals.recoveryPct
                        ? 'Meta atingida na base finalizada'
                        : `Faltam ${goals.recoveryPct - kpiStats.recoveryValueRate} p.p. para a meta`}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Pontualidade de SLA
                    </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {kpiStats.slaPunctualityRate}%{' '}
                      <span className="font-normal text-slate-500 dark:text-slate-400">
                        / meta {goals.slaPct}%
                      </span>
                    </span>
                  </div>
                  <div className="relative w-full h-2 rounded-full bg-slate-900/6 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        kpiStats.slaPunctualityRate >= goals.slaPct
                          ? 'bg-emerald-600 dark:bg-emerald-500'
                          : kpiStats.slaPunctualityRate >= 70
                            ? 'bg-amber-500 dark:bg-amber-400'
                            : 'bg-rose-600 dark:bg-rose-500'
                      }`}
                      style={{ width: `${kpiStats.slaPunctualityRate}%` }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {kpiStats.pendingCount === 0
                      ? 'Nenhuma tratativa em aberto'
                      : `${kpiStats.openOnTimeCount} de ${kpiStats.pendingCount} aberta(s) no prazo`}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between gap-2 text-xs">
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      Recuperado no mês
                    </span>
                    <span className="font-bold tabular-nums text-slate-900 dark:text-white">
                      {formatCurrency(kpiStats.currentMonthRecoveredValue)}
                      {goals.monthlyRecoveryValue > 0 && (
                        <span className="font-normal text-slate-500 dark:text-slate-400">
                          {' '}
                          ({monthlyGoalPct}%)
                        </span>
                      )}
                    </span>
                  </div>
                  <div className="relative w-full h-2 rounded-full bg-slate-900/6 dark:bg-white/10 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        goals.monthlyRecoveryValue > 0 && monthlyGoalPct >= 100
                          ? 'bg-emerald-600 dark:bg-emerald-500'
                          : 'bg-indigo-600 dark:bg-indigo-400'
                      }`}
                      style={{
                        width: `${
                          goals.monthlyRecoveryValue > 0
                            ? monthlyGoalPct
                            : kpiStats.currentMonthRecoveredValue > 0
                              ? 100
                              : 0
                        }%`,
                      }}
                    />
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    {goals.monthlyRecoveryValue > 0
                      ? kpiStats.currentMonthRecoveredValue >= goals.monthlyRecoveryValue
                        ? `Meta mensal de ${formatCurrency(goals.monthlyRecoveryValue)} batida!`
                        : `Faltam ${formatCurrency(goals.monthlyRecoveryValue - kpiStats.currentMonthRecoveredValue)} para a meta`
                      : 'Defina uma meta mensal em "Editar metas"'}
                  </p>
                </div>
              </div>
            </div>

            <RecoveryVsLossCard claims={claims} />

            <MonthlyComparisonCard claims={claims} />

            {/* Analytical Overview Row */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
              {/* Brand Distribution Bar Chart */}
              <div className="liquid-glass p-5 flex flex-col">
                <div className="flex items-start justify-between gap-3 mb-4">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      Indenizações por marca
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Montante financeiro e pares por fabricante
                    </p>
                  </div>
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                    {brands.length} marca(s)
                  </span>
                </div>

                {brands.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-slate-300/70 dark:border-white/15 text-center space-y-1">
                    <p className="text-xs sm:text-sm font-semibold">
                      Nenhuma marca cadastrada
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Cadastre um fabricante no topo para acompanhar os valores.
                    </p>
                  </div>
                ) : (
                  <div className="flex-1 flex flex-col justify-between gap-3">
                    <div className="space-y-3">
                      {brandChartRows.rows.map((item) => {
                        const pct =
                          item.total > 0
                            ? Math.max(4, Math.round((item.total / brandChartRows.maxVal) * 100))
                            : 0;
                        return (
                          <div key={item.brand.id} className="space-y-1">
                            <div className="flex items-baseline justify-between text-xs gap-2">
                              <div className="flex items-baseline gap-1.5 min-w-0">
                                <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                  {item.brand.name}
                                </span>
                                <span className="text-[11px] text-slate-400 dark:text-slate-500 tabular-nums shrink-0">
                                  {item.count} proc. · {item.pairs} par(es)
                                </span>
                              </div>
                              <span className="font-semibold text-slate-900 dark:text-white shrink-0 tabular-nums">
                                {formatCurrency(item.total)}
                              </span>
                            </div>
                            <div className="w-full h-1.5 rounded-full bg-slate-900/6 dark:bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-full bg-sky-600 dark:bg-sky-400 transition-all duration-300"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>

                    {brandChartRows.totalCount > 5 && (
                      <div className="pt-2 border-t border-slate-200/70 dark:border-white/8 flex justify-end">
                        <button
                          type="button"
                          onClick={() => setShowAllBrandsInChart((v) => !v)}
                          className="text-xs font-semibold text-sky-700 dark:text-sky-300 hover:underline"
                        >
                          {showAllBrandsInChart
                            ? 'Mostrar menos'
                            : `Ver todas (${brandChartRows.totalCount})`}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Defect Ranking per Brand */}
              <div className="liquid-glass p-5 flex flex-col">
                <div className="flex flex-wrap items-start justify-between gap-2 mb-4">
                  <div>
                    <h2 className="text-sm sm:text-base font-bold text-slate-900 dark:text-white">
                      Principais defeitos
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      Avarias mais recorrentes registradas
                    </p>
                  </div>
                  <select
                    value={defectRankBrandId}
                    onChange={(e) => setDefectRankBrandId(e.target.value)}
                    aria-label="Filtrar ranking de defeitos por marca"
                    className="glass-input px-2.5 py-1.5 text-xs font-medium min-w-[150px]"
                  >
                    <option value="ALL">Todas as marcas</option>
                    {brands.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>

                {defectRankRows.rows.length === 0 ? (
                  <div className="flex-1 flex flex-col items-center justify-center p-6 rounded-xl border border-dashed border-slate-300/70 dark:border-white/15 text-center space-y-1">
                    <p className="text-xs sm:text-sm font-semibold">
                      Sem dados para este filtro
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      O ranking é atualizado conforme as tratativas são salvas.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3 flex-1">
                    {defectRankRows.rows.map((item, idx) => {
                      const pct = Math.max(
                        6,
                        Math.round((item.pairs / defectRankRows.maxPairs) * 100)
                      );
                      return (
                        <div key={item.reason} className="space-y-1">
                          <div className="flex items-baseline justify-between text-xs gap-2">
                            <div className="flex items-baseline gap-2 min-w-0">
                              <span className="font-mono text-[11px] font-semibold text-slate-400 dark:text-slate-500 shrink-0 tabular-nums">
                                {idx + 1}.
                              </span>
                              <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                {item.reason}
                              </span>
                            </div>
                            <span className="font-semibold shrink-0 text-slate-700 dark:text-slate-200 tabular-nums">
                              {item.pairs} par(es) · {formatCurrency(item.value)}
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-900/6 dark:bg-white/10 overflow-hidden">
                            <div
                              className="h-full rounded-full bg-amber-500 dark:bg-amber-400 transition-all duration-300"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Clean Toolbar: Search + Status + Expandable Filters + View Switcher */}
      <div className="liquid-glass p-4 space-y-3">
        <div className="flex flex-col lg:flex-row gap-2.5 items-stretch lg:items-center">
          <div className="relative flex-1 min-w-0">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="searchClaimInput"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchQueryChange(e.target.value)}
              placeholder="Buscar protocolo, SETA, modelo, NFD, cliente ou loja..."
              className="glass-input w-full pl-10 pr-9 py-2 text-xs sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchQueryChange('')}
                aria-label="Limpar busca"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2 shrink-0">
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value)}
              aria-label="Filtrar por status"
              className="glass-input px-3 py-2 text-xs sm:text-sm font-medium flex-1 sm:flex-initial min-w-[140px]"
            >
              <option value="ALL">Todos os status</option>
              <option value="Aprovada">Aprovadas</option>
              <option value="Em Análise">Em Análise</option>
              <option value="Pendente">Pendentes</option>
              <option value="Paga / Creditada">Pagas / Creditadas</option>
              <option value="Recusada">Recusadas</option>
              <option value="Descarte">Descarte</option>
            </select>

            <button
              type="button"
              onClick={() => setShowAdvancedFilters((v) => !v)}
              aria-expanded={showAdvancedFilters}
              className={`apple-btn-secondary px-3 py-2 text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap ${
                showAdvancedFilters || advancedFiltersCount > 0
                  ? 'border-sky-500/45 text-sky-700 dark:text-sky-300'
                  : 'text-slate-700 dark:text-slate-200'
              }`}
            >
              <SlidersHorizontal className="w-3.5 h-3.5" />
              <span>Filtros</span>
              {advancedFiltersCount > 0 && (
                <span className="font-mono text-[11px] font-bold tabular-nums">
                  ({advancedFiltersCount})
                </span>
              )}
            </button>

            <div className="liquid-pill-bar p-0.5 flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => onViewModeChange('grid')}
                title="Visualização em grade"
                className={`px-2.5 py-1.5 rounded-[9px] text-xs font-medium flex items-center gap-1 transition-colors ${
                  viewMode === 'grid'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Grade</span>
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('table')}
                title="Visualização em tabela"
                className={`px-2.5 py-1.5 rounded-[9px] text-xs font-medium flex items-center gap-1 transition-colors ${
                  viewMode === 'table'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Table2 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Tabela</span>
              </button>
              <button
                type="button"
                onClick={() => onViewModeChange('kanban')}
                title="Visualização em kanban"
                className={`px-2.5 py-1.5 rounded-[9px] text-xs font-medium flex items-center gap-1 transition-colors ${
                  viewMode === 'kanban'
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-semibold shadow-sm'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <Columns3 className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Kanban</span>
              </button>
            </div>
          </div>
        </div>

        {/* Expandable Secondary Filters */}
        {showAdvancedFilters && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 pt-2.5 border-t border-slate-200/70 dark:border-white/8 view-animate">
            <select
              value={originFilter}
              onChange={(e) => setOriginFilter(e.target.value)}
              aria-label="Filtrar por origem"
              className="glass-input px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todas as origens</option>
              <option value="Estoque / Loja">Estoque / Loja</option>
              <option value="Cliente / Garantia">Garantia CDC (Cliente)</option>
            </select>

            <select
              value={storeFilter}
              onChange={(e) => onStoreFilterChange(e.target.value)}
              aria-label="Filtrar por loja"
              className="glass-input px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todas as lojas</option>
              {stores.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>

            <select
              value={brandFilter}
              onChange={(e) => onBrandFilterChange(e.target.value)}
              aria-label="Filtrar por marca"
              className="glass-input px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todas as marcas ({brands.length})</option>
              {brands.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                  {b.setaCode ? ` (SETA: ${b.setaCode})` : ''}
                </option>
              ))}
            </select>

            <select
              value={physicalStatusFilter}
              onChange={(e) => setPhysicalStatusFilter(e.target.value)}
              aria-label="Filtrar por destino físico"
              className="glass-input px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todos os destinos</option>
              {PHYSICAL_STATUSES.map((ps) => (
                <option key={ps} value={ps}>
                  {ps}
                </option>
              ))}
            </select>

            <select
              value={paymentFilter}
              onChange={(e) => onPaymentFilterChange(e.target.value)}
              aria-label="Filtrar por forma de pagamento"
              className="glass-input px-3 py-2 text-xs sm:text-sm"
            >
              <option value="ALL">Todas formas de pgto</option>
              <option value="Abatimento em duplicatas pago">Abatimento em duplicatas pago</option>
              <option value="Desconto no próximo pedido">Desconto no próximo pedido</option>
              <option value="Pago em PIX">Pago em PIX</option>
              <option value="Aguardando definição">Aguardando definição</option>
            </select>
          </div>
        )}

        {/* Quick Filter Chips (horizontally scrollable on mobile) + Manifest + Count */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1 border-t border-slate-200/70 dark:border-white/8">
          <div className="flex items-center gap-1.5 overflow-x-auto touch-scroll-x no-scrollbar flex-nowrap pb-1 sm:pb-0 -mx-1 px-1">
            <button
              type="button"
              onClick={() => setFilterSlaOverdueOnly((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition border tabular-nums ${
                filterSlaOverdueOnly
                  ? 'bg-rose-600 text-white border-rose-600 shadow-sm'
                  : 'bg-white/70 dark:bg-white/5 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10'
              }`}
            >
              <Clock className={`w-3.5 h-3.5 ${filterSlaOverdueOnly ? 'text-white' : 'text-rose-600 dark:text-rose-400'}`} />
              <span>SLA vencido</span>
              <span className="font-semibold opacity-80">{alertCounters.overdueCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterNoNfdOnly((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition border tabular-nums ${
                filterNoNfdOnly
                  ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                  : 'bg-white/70 dark:bg-white/5 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10'
              }`}
            >
              <Receipt className={`w-3.5 h-3.5 ${filterNoNfdOnly ? 'text-white' : 'text-amber-600 dark:text-amber-400'}`} />
              <span>Sem NFD</span>
              <span className="font-semibold opacity-80">{alertCounters.noNfdCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterNoPaymentOnly((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition border tabular-nums ${
                filterNoPaymentOnly
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                  : 'bg-white/70 dark:bg-white/5 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10'
              }`}
            >
              <Wallet className={`w-3.5 h-3.5 ${filterNoPaymentOnly ? 'text-white' : 'text-indigo-600 dark:text-indigo-400'}`} />
              <span>Sem pgto</span>
              <span className="font-semibold opacity-80">{alertCounters.noPaymentCount}</span>
            </button>

            <button
              type="button"
              onClick={() => setFilterLotAlertOnly((v) => !v)}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition border tabular-nums ${
                filterLotAlertOnly
                  ? 'bg-orange-600 text-white border-orange-600 shadow-sm'
                  : 'bg-white/70 dark:bg-white/5 border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-white/10'
              }`}
            >
              <AlertTriangle className={`w-3.5 h-3.5 ${filterLotAlertOnly ? 'text-white' : 'text-orange-600 dark:text-orange-400'}`} />
              <span>Lote 3+</span>
              <span className="font-semibold opacity-80">{alertCounters.lotAlertCount}</span>
            </button>

            {(alertCounters.deleteRequestCount > 0 || filterDeleteRequestedOnly) && (
              <button
                type="button"
                onClick={() => setFilterDeleteRequestedOnly((v) => !v)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium flex items-center gap-1.5 whitespace-nowrap shrink-0 transition border tabular-nums ${
                  filterDeleteRequestedOnly
                    ? 'bg-rose-700 text-white border-rose-700 shadow-sm'
                    : 'bg-white/70 dark:bg-white/5 border-rose-300/60 dark:border-rose-400/30 text-rose-700 dark:text-rose-300 hover:bg-rose-50 dark:hover:bg-rose-500/10'
                }`}
              >
                <AlertTriangle className="w-3.5 h-3.5" />
                <span>Exclusões</span>
                <span className="font-semibold opacity-80">{alertCounters.deleteRequestCount}</span>
              </button>
            )}
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
            <span className="hidden xl:inline text-[11px] text-slate-400 dark:text-slate-500 whitespace-nowrap">
              <kbd className="px-1 py-0.5 rounded bg-slate-900/5 dark:bg-white/10 font-mono text-[10px]">/</kbd> buscar ·{' '}
              <kbd className="px-1 py-0.5 rounded bg-slate-900/5 dark:bg-white/10 font-mono text-[10px]">N</kbd> nova ·{' '}
              <kbd className="px-1 py-0.5 rounded bg-slate-900/5 dark:bg-white/10 font-mono text-[10px]">V</kbd> visão
            </span>
            <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums whitespace-nowrap">
              {hasActiveFilters
                ? `${filteredClaims.length} de ${claims.length} tratativas`
                : `${claims.length} tratativa(s)`}
            </span>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearAllFilters}
                className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 whitespace-nowrap"
              >
                <X className="w-3.5 h-3.5" />
                <span>Limpar filtros ({activeFiltersCount})</span>
              </button>
            )}

            <button
              type="button"
              onClick={onOpenPickupManifestModal}
              className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 flex items-center gap-1.5 whitespace-nowrap"
            >
              <Truck className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
              <span className="hidden md:inline">Romaneio de Coleta</span>
              <span className="md:hidden">Romaneio</span>
            </button>
          </div>
        </div>
      </div>

      {/* Quick Charge Queue for SLA Overdue Claims */}
      {overdueQueue.length > 0 && (
        <div className="liquid-glass p-4 space-y-3 ring-1 ring-rose-400/35 dark:ring-rose-400/25 view-animate">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-rose-500/12 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                <Clock className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white truncate">
                  {overdueQueue.length} tratativa(s) com SLA vencido
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                  Cobrança rápida da mais atrasada ou resumo pronto para WhatsApp.
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 shrink-0 w-full lg:w-auto">
              <button
                type="button"
                onClick={() => onSendWhatsApp(overdueQueue[0].claim.id)}
                className="flex-1 sm:flex-initial justify-center px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-emerald-600/25 transition whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Cobrar agora</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const totalOverdue = overdueQueue.reduce(
                    (sum, item) => sum + (Number(item.claim.value) || 0),
                    0
                  );
                  const lines = overdueQueue.map(
                    ({ claim: c, brand, slaInfo }, idx) =>
                      `${idx + 1}. ${c.protocol} · ${brand.name} · ${c.product} (${c.storeName || 'Loja Principal'}) — ${slaInfo.label} — ${formatCurrency(c.value)}`
                  );
                  const summary = `Tratativas com SLA vencido (${overdueQueue.length}) — Total: ${formatCurrency(totalOverdue)}\n\n${lines.join('\n')}`;
                  void copyTextToClipboard(summary).then((ok) => {
                    if (ok) {
                      onNotify?.('Resumo das tratativas vencidas copiado!', 'success');
                    } else {
                      onNotify?.('Não foi possível copiar o resumo.', 'warning');
                    }
                  });
                }}
                className="apple-btn-secondary px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
                title="Copiar lista de tratativas vencidas"
              >
                <Copy className="w-3.5 h-3.5 shrink-0" />
                <span className="hidden sm:inline">Copiar lista</span>
              </button>
              <button
                type="button"
                onClick={() => setFilterSlaOverdueOnly(true)}
                className="apple-btn-secondary px-2.5 py-1.5 text-xs font-medium text-rose-700 dark:text-rose-300 whitespace-nowrap"
              >
                Filtrar
              </button>
              <button
                type="button"
                onClick={() => setShowOverdueQueue((v) => !v)}
                className="apple-btn-secondary px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1 whitespace-nowrap"
              >
                <span>{showOverdueQueue ? 'Recolher' : 'Expandir'}</span>
                {showOverdueQueue ? (
                  <ChevronUp className="w-3.5 h-3.5" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5" />
                )}
              </button>
            </div>
          </div>

          {showOverdueQueue && (
            <div className="divide-y divide-slate-200/70 dark:divide-white/8 max-h-52 overflow-y-auto pr-1">
              {overdueQueue.slice(0, 8).map(({ claim: c, brand, slaInfo }) => (
                <div
                  key={c.id}
                  className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div className="min-w-0 flex-1 flex flex-wrap items-center gap-x-2 gap-y-0.5">
                    <span className="font-mono font-bold text-slate-900 dark:text-white shrink-0">
                      {c.protocol}
                    </span>
                    <span className="text-slate-600 dark:text-slate-300 font-semibold truncate">
                      {brand.name}
                    </span>
                    <span className="text-slate-400 truncate max-w-[200px]">
                      · {c.product}
                    </span>
                    <span className="text-[11px] font-bold text-rose-600 dark:text-rose-400 tabular-nums shrink-0">
                      {slaInfo.label}
                    </span>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-extrabold text-slate-800 dark:text-slate-100 tabular-nums">
                      {formatCurrency(c.value)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onSendWhatsApp(c.id)}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold inline-flex items-center gap-1 transition"
                    >
                      <MessageCircle className="w-3 h-3" />
                      <span>Cobrar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenDetailModal(c.id)}
                      className="apple-btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                    >
                      <Eye className="w-3 h-3" />
                      <span>Detalhes</span>
                    </button>
                  </div>
                </div>
              ))}
              {overdueQueue.length > 8 && (
                <p className="text-[11px] text-slate-500 dark:text-slate-400 text-center pt-1">
                  +{overdueQueue.length - 8} tratativa(s) atrasada(s) — clique em &quot;Filtrar todas&quot; para ver a lista completa.
                </p>
              )}
            </div>
          )}
        </div>
      )}

      {/* Selection Summary Bar */}
      {selectedClaimsSummary.count > 0 && (
        <div className="liquid-glass px-4 py-3 border border-sky-400/50 bg-sky-50/85 dark:bg-sky-950/35 flex flex-wrap items-center justify-between gap-3 view-animate">
          <div className="flex flex-wrap items-center gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-gradient-to-r from-sky-600 to-blue-600 text-white font-bold shadow-sm tabular-nums">
              <CheckSquare className="w-3.5 h-3.5" />
              <span>{selectedClaimsSummary.count} selecionada(s)</span>
            </span>
            <span className="font-semibold text-slate-700 dark:text-slate-200 tabular-nums">
              {selectedClaimsSummary.totalPairs} par(es)
            </span>
            <span aria-hidden="true" className="text-slate-400">·</span>
            <span className="font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
              {formatCurrency(selectedClaimsSummary.totalValue)}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5">
              <select
                value={bulkStatusTarget}
                onChange={(e) => setBulkStatusTarget(e.target.value as ClaimStatus)}
                aria-label="Novo status em lote"
                className="glass-input px-2.5 py-1.5 text-xs font-semibold"
              >
                {CLAIM_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => {
                  onBulkStatusChange(validSelectedIds, bulkStatusTarget);
                  clearSelection();
                }}
                className="apple-btn-primary px-3 py-1.5 text-xs font-semibold whitespace-nowrap"
              >
                Aplicar status
              </button>
            </div>
            {onOpenSelectedBatchCharge && (
              <button
                type="button"
                onClick={() => onOpenSelectedBatchCharge(validSelectedIds)}
                className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 active:scale-[0.98] text-white text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm shadow-emerald-600/25 transition whitespace-nowrap"
              >
                <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                <span>Cobrar por marca</span>
              </button>
            )}
            {selectedClaimsSummary.singleId && (
              <button
                type="button"
                onClick={() => onOpenDetailModal(selectedClaimsSummary.singleId!)}
                className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Abrir Detalhes</span>
              </button>
            )}
            {filteredClaims.length > selectedClaimsSummary.count && (
              <button
                type="button"
                onClick={selectAllFiltered}
                className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold text-sky-700 dark:text-sky-300"
              >
                Selecionar todas ({filteredClaims.length})
              </button>
            )}
            <button
              type="button"
              onClick={clearSelection}
              className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center gap-1"
            >
              <X className="w-3.5 h-3.5" />
              <span>Limpar seleção</span>
            </button>
          </div>
        </div>
      )}

      {/* Claims Grid, Table OR Kanban */}
      {viewMode === 'table' ? (
        <div className="space-y-3">
          <ClaimTableView
            claims={filteredClaims.slice(0, visibleLimit)}
            brands={brands}
            skuMap={skuMap}
            selectedIdSet={selectedIdSet}
            activeClaimId={activeClaimId}
            onToggleSelect={toggleSelectClaim}
            onSelectAll={selectAllFiltered}
            onClearSelection={clearSelection}
            onOpenDetail={onOpenDetailModal}
            onSendWhatsApp={onSendWhatsApp}
            onPrintBoxLabel={onPrintBoxLabel}
          />
          {filteredClaims.length > visibleLimit && (
            <div className="liquid-glass px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
              <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                Mostrando <strong>{visibleLimit}</strong> de <strong>{filteredClaims.length}</strong> tratativas
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleLimit((n) => n + 30)}
                  className="apple-btn-primary px-3.5 py-2 text-xs font-semibold"
                >
                  Carregar mais {Math.min(30, filteredClaims.length - visibleLimit)}
                </button>
                <button
                  type="button"
                  onClick={() => setVisibleLimit(filteredClaims.length)}
                  className="apple-btn-secondary px-3 py-2 text-xs font-semibold"
                >
                  Mostrar todas
                </button>
              </div>
            </div>
          )}
        </div>
      ) : viewMode === 'grid' ? (
        filteredClaims.length === 0 ? (
          <div className="liquid-glass p-12 text-center space-y-3">
            <div className="w-12 h-12 rounded-2xl bg-sky-500/15 text-sky-600 dark:text-sky-400 flex items-center justify-center mx-auto">
              <FileText className="w-6 h-6" />
            </div>
            <p className="text-base font-bold">
              {claims.length === 0
                ? 'Nenhuma tratativa de indenização registrada'
                : 'Nenhuma tratativa encontrada para este filtro'}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 max-w-md mx-auto">
              {claims.length === 0
                ? 'Clique em "Nova Tratativa" para registrar a primeira ocorrência de calçados com Código SETA, NFD e evidências fotográficas.'
                : 'Tente ajustar os filtros de loja, marca, status ou limpar a busca.'}
            </p>
            <div className="pt-2">
              {claims.length === 0 ? (
                <button
                  type="button"
                  onClick={onOpenClaimModal}
                  className="apple-btn-primary px-5 py-2 text-xs font-semibold"
                >
                  + Nova Tratativa
                </button>
              ) : (
                <button
                  type="button"
                  onClick={clearAllFilters}
                  className="apple-btn-secondary px-4 py-2 text-xs font-semibold"
                >
                  Limpar Filtros
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-3.5 sm:gap-5">
              {filteredClaims.slice(0, visibleLimit).map((claim, idx) => (
                <ClaimCard
                  key={claim.id}
                  claim={claim}
                  brand={resolveBrand(claim.brandId)}
                  brands={brands}
                  skuMap={skuMap}
                  index={idx}
                  isSelected={selectedIdSet.has(claim.id)}
                  isActive={activeClaimId === claim.id}
                  onToggleSelect={toggleSelectClaim}
                  onOpenDetail={stableOpenDetail}
                  onSendWhatsApp={stableSendWhatsApp}
                  onPrintBoxLabel={stablePrintBoxLabel}
                />
              ))}
            </div>
            {filteredClaims.length > visibleLimit && (
              <div className="liquid-glass px-4 py-3 flex flex-wrap items-center justify-between gap-2.5 text-xs">
                <span className="text-slate-600 dark:text-slate-300 tabular-nums">
                  Mostrando <strong>{visibleLimit}</strong> de <strong>{filteredClaims.length}</strong> tratativas
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleLimit((n) => n + 30)}
                    className="apple-btn-primary px-3.5 py-2 text-xs font-semibold"
                  >
                    Carregar mais {Math.min(30, filteredClaims.length - visibleLimit)}
                  </button>
                  <button
                    type="button"
                    onClick={() => setVisibleLimit(filteredClaims.length)}
                    className="apple-btn-secondary px-3 py-2 text-xs font-semibold"
                  >
                    Mostrar todas
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      ) : (
        <div className="flex md:grid overflow-x-auto md:overflow-visible snap-x snap-mandatory touch-scroll-x no-scrollbar pb-2 md:pb-0 -mx-1 px-1 md:mx-0 md:px-0 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-3.5 items-start">
          {kanbanColumns.map((col) => {
            const colItems = filteredClaims.filter(col.filter);
            const colSum = colItems.reduce((s, c) => s + (Number(c.value) || 0), 0);
            const isDragOver = dragOverColId === col.id;

            return (
              <div
                key={col.id}
                onDragOver={(e) => {
                  e.preventDefault();
                  if (!isDragOver) setDragOverColId(col.id);
                }}
                onDragLeave={() => setDragOverColId(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragOverColId(null);
                  const claimId = e.dataTransfer.getData('text/plain');
                  if (claimId) {
                    onKanbanStatusDrop(claimId, col.targetStatus);
                  }
                }}
                className={`liquid-glass p-3.5 space-y-3 min-h-[320px] md:min-h-[380px] w-[82vw] max-w-[320px] shrink-0 snap-center md:w-auto md:max-w-none md:shrink transition-colors ${
                  isDragOver ? 'ring-2 ring-sky-500 bg-sky-500/10' : ''
                }`}
              >
                <div
                  className={`p-2.5 rounded-xl border ${col.accent} flex items-center justify-between gap-2`}
                >
                  <div>
                    <h3 className="text-xs font-bold">{col.title}</h3>
                    <p className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                      {formatCurrency(colSum)}
                    </p>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-lg text-xs font-extrabold ${col.badgeColor} tabular-nums`}
                  >
                    {colItems.length}
                  </span>
                </div>

                <div className="space-y-2.5">
                  {colItems.length === 0 ? (
                    <div className="p-6 rounded-xl border border-dashed border-slate-300/60 dark:border-white/10 text-center text-[11px] text-slate-400">
                      Arraste um card para cá
                    </div>
                  ) : (
                    colItems.map((c, idx) => {
                      const brand = resolveBrand(c.brandId);
                      const slaInfo = getClaimSlaInfo(c, brand);
                      const lotCount = getClaimLotAlertCount(c, skuMap);
                      const isKanbanSelected = selectedIdSet.has(c.id);
                      const isKanbanActive = activeClaimId === c.id;
                      const isKanbanHighlighted = isKanbanSelected || isKanbanActive;
                      const kanbanDelays = [
                        '[animation-delay:0ms]',
                        '[animation-delay:25ms]',
                        '[animation-delay:50ms]',
                        '[animation-delay:75ms]',
                        '[animation-delay:100ms]',
                        '[animation-delay:125ms]',
                      ] as const;
                      const kanbanDelay =
                        kanbanDelays[Math.min(idx, kanbanDelays.length - 1)];
                      return (
                        <div
                          key={c.id}
                          draggable
                          onDragStart={(e) => e.dataTransfer.setData('text/plain', c.id)}
                          onClick={() => onOpenDetailModal(c.id)}
                          aria-selected={isKanbanHighlighted}
                          className={`group p-3 rounded-xl border shadow-sm cursor-pointer space-y-2 animate-claim-enter ${kanbanDelay} transition-[transform,box-shadow,border-color,background-color] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] motion-reduce:animate-none motion-reduce:transition-colors motion-reduce:hover:translate-y-0 ${
                            isKanbanHighlighted
                              ? 'border-sky-400/85 bg-sky-50/95 dark:bg-cyan-900/25 ring-2 ring-sky-400/35 shadow-[0_14px_32px_-10px_rgba(14,165,233,0.28)] dark:shadow-[0_16px_36px_-10px_rgba(14,165,233,0.36)]'
                              : 'bg-white/80 dark:bg-slate-900/70 border-slate-200/70 dark:border-white/12 hover:border-sky-400/50 hover:shadow-[0_14px_30px_-10px_rgba(14,165,233,0.22),0_6px_16px_-8px_rgba(15,23,42,0.14)] dark:hover:shadow-[0_16px_34px_-10px_rgba(14,165,233,0.28),0_8px_20px_-8px_rgba(0,0,0,0.65)]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5 min-w-0">
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  toggleSelectClaim(c.id);
                                }}
                                aria-pressed={isKanbanSelected}
                                aria-label={isKanbanSelected ? 'Remover seleção' : 'Selecionar tratativa'}
                                className="p-1.5 -m-1.5 flex items-center justify-center"
                              >
                                <span
                                  className={`w-4 h-4 rounded border flex items-center justify-center transition-all duration-200 ${
                                    isKanbanSelected
                                      ? 'bg-sky-500 border-sky-500 text-white scale-105'
                                      : 'bg-white/70 dark:bg-slate-900/60 border-slate-300 dark:border-white/20 text-transparent opacity-60 group-hover:opacity-100 group-hover:border-sky-400'
                                  }`}
                                >
                                  <Check className="w-2.5 h-2.5 stroke-[3]" />
                                </span>
                              </button>
                              <span className="text-[10px] font-bold font-mono text-sky-700 dark:text-sky-300">
                                {c.protocol}
                              </span>
                            </div>
                            <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 truncate max-w-[115px]">
                              {c.storeName || 'Loja Principal'}
                            </span>
                          </div>
                          <div>
                            <div className="text-xs font-bold truncate group-hover:text-sky-600 dark:group-hover:text-sky-400 transition-colors duration-200">
                              {brand.name}
                              {c.setaCode ? ` · ${c.setaCode}` : ''}
                            </div>
                            <div className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                              {c.product}
                            </div>
                          </div>
                          <div className="flex flex-wrap items-center gap-1">
                            <SlaBadge slaInfo={slaInfo} />
                            {c.deleteRequested && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-rose-500/20 text-rose-700 dark:text-rose-300">
                                Excl. solic.
                              </span>
                            )}
                            {lotCount >= 3 && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-orange-500/20 text-orange-800 dark:text-orange-300">
                                Lote ({lotCount})
                              </span>
                            )}
                            {c.nfdNumber && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                                NFD {c.nfdNumber}
                              </span>
                            )}
                          </div>
                          <div className="pt-1.5 border-t border-slate-200/60 dark:border-white/10 flex items-center justify-between text-xs">
                            <span className="text-[10px] text-slate-500 tabular-nums">
                              {c.pairsCount || 1} par(es)
                            </span>
                            <span className="font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
                              {formatCurrency(c.value)}
                            </span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </section>
  );
};

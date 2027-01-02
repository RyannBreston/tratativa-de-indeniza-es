import React, { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { applyActionCode, onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { ArrowUp, Upload, Download, Trash2, FileSpreadsheet, Database, ChevronDown, Eye, X } from 'lucide-react';
import { BrandLogo } from './components/BrandLogo';
import { auth, firebaseInitError, isFirebaseConfigured } from './firebase';
import type {
  Brand,
  Claim,
  ClaimPhoto,
  ClaimStatus,
  CreditUsage,
  DevProfile,
  NfdFile,
  TabId,
  TeamInfo,
  TeamMember,
  ThemeMode,
  ToastAction,
  ToastItem,
  ToastType,
  UserProfileData,
  ViewMode,
  WorkspaceTarget,
} from './types/indemnity';
import { parseBackupJsonText, parseSetaCsvText } from './utils/importParsers';
import {
  clearPendingRegistrationDraft,
  loadPendingRegistrationDraft,
  type RegistrationMeta,
} from './utils/registrationDraft';
import {
  clearAuthActionParamsFromUrl,
  mapActionCodeError,
  readAuthActionParamsFromUrl,
} from './utils/firebaseActionLink';
import {
  buildBoxLabelHtml,
  buildClaimSummaryText,
  buildClaimWhatsAppMessage,
  buildDossierHtml,
  buildPickupManifestHtml,
  buildSetaFiscalMirrorText,
  buildWarrantyReceiptHtml,
  copyTextToClipboard,
  DEFAULT_DEV_PROFILE,
  formatCurrency,
  formatNowTimestampBR,
  getBrandById,
  getClaimSlaInfo,
  loadAppState,
  openExternalLinkSafe,
  saveAppState,
  triggerSingleDocumentPrint,
} from './utils/storage';
import {
  createTeamWorkspace,
  deleteBrandFromCloud,
  deleteClaimFromCloud,
  deleteCreditUsageFromCloud,
  findOwnedTeamId,
  joinTeamByInviteCode,
  leaveTeamWithAuthCode,
  loadOrCreateUserProfile,
  loadTeamInfoAndMembers,
  loadWorkspaceFromCloud,
  migrateClaimsStoreNameInCloud,
  regenerateTeamInviteCode,
  removeTeamMember,
  saveBrandsBatchToCloud,
  saveBrandToCloud,
  saveClaimToCloud,
  saveCreditUsageToCloud,
  subscribePersonalWorkspace,
  subscribeTeamWorkspace,
  syncLocalWorkspaceToCloud,
  updateClaimNfdInCloud,
  updateClaimPaymentFileInCloud,
  updateClaimPhotosInCloud,
  updateClaimPhysicalStatusInCloud,
  updateClaimStatusInCloud,
  updateClaimTimelineInCloud,
  requestClaimDeletionInCloud,
  clearClaimDeletionRequestInCloud,
  updateTeamMemberProfileInCloud,
  updateTeamMemberRole,
  updateTeamMemberStoresInCloud,
  updateTeamStoresInCloud,
  updateUserProfileInCloud,
  type AttachmentSyncResult,
} from './services/firestoreSync';
import { ToastContainer } from './components/ToastContainer';
import { OfflineIndicator } from './components/OfflineIndicator';
import { Header, type PendingDeleteRequestItem } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { LoginScreen } from './components/LoginScreen';
import { DashboardTab } from './components/DashboardTab';
import { DevProfileModal } from './components/GitHubDevSeal';
import type { ClaimFormPayload } from './components/modals/ClaimFormModal';
import { DiscardReasonModal } from './components/modals/DiscardReasonModal';
import { KeyboardShortcutsModal } from './components/modals/KeyboardShortcutsModal';
import { DevOwnerPanelModal } from './components/modals/DevOwnerPanelModal';

const ApprovedTab = lazy(() =>
  import('./components/ApprovedTab').then((m) => ({ default: m.ApprovedTab }))
);
const BrandsTab = lazy(() =>
  import('./components/BrandsTab').then((m) => ({ default: m.BrandsTab }))
);
const ReportTab = lazy(() =>
  import('./components/ReportTab').then((m) => ({ default: m.ReportTab }))
);
const ClaimFormModal = lazy(() =>
  import('./components/modals/ClaimFormModal').then((m) => ({ default: m.ClaimFormModal }))
);
const BrandFormModal = lazy(() =>
  import('./components/modals/BrandFormModal').then((m) => ({ default: m.BrandFormModal }))
);
const ClaimDetailModal = lazy(() =>
  import('./components/modals/ClaimDetailModal').then((m) => ({ default: m.ClaimDetailModal }))
);
const UserAccountModal = lazy(() =>
  import('./components/modals/UserAccountModal').then((m) => ({ default: m.UserAccountModal }))
);
const BatchChargeModal = lazy(() =>
  import('./components/modals/SecondaryModals').then((m) => ({ default: m.BatchChargeModal }))
);
const SelectedBatchChargeModal = lazy(() =>
  import('./components/modals/SelectedBatchChargeModal').then((m) => ({
    default: m.SelectedBatchChargeModal,
  }))
);
const CreditUsageModal = lazy(() =>
  import('./components/modals/SecondaryModals').then((m) => ({ default: m.CreditUsageModal }))
);
const DuplicateWarningModal = lazy(() =>
  import('./components/modals/SecondaryModals').then((m) => ({ default: m.DuplicateWarningModal }))
);
const LightboxModal = lazy(() =>
  import('./components/modals/SecondaryModals').then((m) => ({ default: m.LightboxModal }))
);
const PickupManifestModal = lazy(() =>
  import('./components/modals/SecondaryModals').then((m) => ({ default: m.PickupManifestModal }))
);
const ResetConfirmModal = lazy(() =>
  import('./components/modals/SecondaryModals').then((m) => ({ default: m.ResetConfirmModal }))
);
const StoresModal = lazy(() =>
  import('./components/modals/SecondaryModals').then((m) => ({ default: m.StoresModal }))
);

const LazyTabFallback = () => (
  <div className="space-y-4 sm:space-y-5 view-animate" aria-busy="true" aria-label="Carregando seção">
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
      {[0, 1, 2, 3].map((i) => (
        <div key={i} className="liquid-glass p-4 sm:p-5 space-y-2.5">
          <div className="h-3 w-20 rounded-md skeleton-shimmer" />
          <div className="h-6 w-28 rounded-lg skeleton-shimmer" />
          <div className="h-2.5 w-24 rounded-md skeleton-shimmer" />
        </div>
      ))}
    </div>
    <div className="liquid-glass p-5 sm:p-6 space-y-3.5">
      <div className="h-4 w-48 rounded-lg skeleton-shimmer" />
      <div className="h-3 w-full max-w-md rounded-md skeleton-shimmer" />
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-28 rounded-2xl skeleton-shimmer" />
        ))}
      </div>
    </div>
  </div>
);

const DEFAULT_USER_PROFILE: UserProfileData = {
  uid: '',
  displayName: 'Usuário',
  email: '',
  photoUrl: '',
  storeName: 'Loja Principal',
  roleTitle: 'Operador de Indenizações',
  theme: 'light',
  stores: ['Loja Principal'],
};

const THEME_PREF_KEY = 'tratativa_theme_pref_v1';
const VIEW_MODE_PREF_KEY = 'tratativa_view_mode_pref_v1';

export default function App() {
  // Auth & User State
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [unverifiedUser, setUnverifiedUser] = useState<User | null>(null);
  const [externalAuthFeedback, setExternalAuthFeedback] = useState<{
    type: 'success' | 'error';
    message: string;
  } | null>(null);
  const [pendingResetOobCode, setPendingResetOobCode] = useState<string | null>(null);
  const authActionHandledRef = useRef(false);
  const [userProfile, setUserProfile] = useState<UserProfileData>(DEFAULT_USER_PROFILE);
  const [teamInfo, setTeamInfo] = useState<TeamInfo | null>(null);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);
  const [isAccountModalOpen, setIsAccountModalOpen] = useState(false);
  const [isSyncingCloud, setIsSyncingCloud] = useState(false);
  const [hasLegacyLocalData, setHasLegacyLocalData] = useState(false);
  const registrationMetaRef = useRef<RegistrationMeta | null>(null);

  const [brands, setBrands] = useState<Brand[]>([]);
  const [claims, setClaims] = useState<Claim[]>([]);
  const [stores, setStores] = useState<string[]>(['Loja Principal']);
  const [creditUsages, setCreditUsages] = useState<CreditUsage[]>([]);
  const [theme, setTheme] = useState<ThemeMode>(() => {
    try {
      return window.localStorage.getItem(THEME_PREF_KEY) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [devProfile, setDevProfile] = useState<DevProfile>(DEFAULT_DEV_PROFILE);
  const [isLoaded, setIsLoaded] = useState(false);
  const [saveLabel, setSaveLabel] = useState('Salvo automaticamente');

  // Navigation & Dashboard Filter State
  const [activeTab, setActiveTab] = useState<TabId>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [storeFilter, setStoreFilter] = useState('ALL');
  const [brandFilter, setBrandFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [paymentFilter, setPaymentFilter] = useState('ALL');
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    try {
      const saved = window.localStorage.getItem(VIEW_MODE_PREF_KEY);
      if (saved === 'grid' || saved === 'table' || saved === 'kanban') return saved;
      return window.innerWidth >= 1280 ? 'table' : 'grid';
    } catch {
      return 'grid';
    }
  });
  useEffect(() => {
    try {
      window.localStorage.setItem(VIEW_MODE_PREF_KEY, viewMode);
    } catch {
      // ignore storage errors
    }
  }, [viewMode]);
  const [reportStatusFilter, setReportStatusFilter] = useState('ALL');

  // Modals State
  const [isClaimModalOpen, setIsClaimModalOpen] = useState(false);
  const [editingClaimId, setEditingClaimId] = useState<string | null>(null);
  const [duplicateClaimDraft, setDuplicateClaimDraft] =
    useState<Partial<Claim> | null>(null);
  const [focusDeleteRequestsNonce, setFocusDeleteRequestsNonce] = useState(0);
  const [pendingDiscardAction, setPendingDiscardAction] = useState<{
    claimIds: string[];
    source: 'quick' | 'kanban' | 'bulk';
  } | null>(null);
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
  const [selectedBatchChargeIds, setSelectedBatchChargeIds] = useState<string[]>([]);
  const [isPickupManifestOpen, setIsPickupManifestOpen] = useState(false);
  const [isDevProfileModalOpen, setIsDevProfileModalOpen] = useState(false);
  const [isDevOwnerModalOpen, setIsDevOwnerModalOpen] = useState(false);
  const [inspectedTeamId, setInspectedTeamId] = useState<string | null>(null);
  const [inspectedTeamName, setInspectedTeamName] = useState<string>('');
  const [isShortcutsModalOpen, setIsShortcutsModalOpen] = useState(false);
  const [creditUsageModalState, setCreditUsageModalState] = useState<{
    isOpen: boolean;
    preselectedBrandId: string | null;
    editingUsage: CreditUsage | null;
  }>({ isOpen: false, preselectedBrandId: null, editingUsage: null });
  const [pendingDuplicateSave, setPendingDuplicateSave] = useState<{
    payload: ClaimFormPayload;
    editingId: string | null;
    duplicateClaim: Claim;
    keepOpenForNext?: boolean;
  } | null>(null);

  // Toasts & Scroll Top
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [showScrollTop, setShowScrollTop] = useState(false);
  const [isDataMenuOpen, setIsDataMenuOpen] = useState(false);
  const pendingDeleteTimersRef = useRef<Map<string, number>>(new Map());

  const showToast = useCallback(
    (
      message: string,
      type: ToastType = 'info',
      options?: { action?: ToastAction; durationMs?: number }
    ) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, type, action: options?.action }]);
      const duration = options?.durationMs ?? (options?.action ? 5600 : 3600);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, duration);
    },
    []
  );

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
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0b1220' : '#eef2f9');
    }
    try {
      window.localStorage.setItem(THEME_PREF_KEY, theme);
    } catch {
      // Ignore storage error
    }
  }, [theme]);

  // Firebase Auth Subscription
  useEffect(() => {
    if (!isFirebaseConfigured || !auth) {
      setAuthReady(true);
      return;
    }
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (!user) {
        setFirebaseUser(null);
        setUnverifiedUser(null);
        setUserProfile(DEFAULT_USER_PROFILE);
        setTeamInfo(null);
        setTeamMembers([]);
        setBrands([]);
        setClaims([]);
        setStores(['Loja Principal']);
        setCreditUsages([]);
        setDetailClaimId(null);
        setIsAccountModalOpen(false);
        setIsDevOwnerModalOpen(false);
        setInspectedTeamId(null);
        setInspectedTeamName('');
        setIsLoaded(false);
        setAuthReady(true);
        return;
      }

      if (!user.emailVerified) {
        setUnverifiedUser(user);
        setFirebaseUser(null);
        setIsLoaded(false);
        setAuthReady(true);
        return;
      }

      // Ensure the JWT email_verified claim matches user.emailVerified (fixes stale tokens right after verification)
      void user
        .getIdTokenResult()
        .then((tokenResult) => {
          if (tokenResult.claims.email_verified !== true) {
            return user.getIdToken(true);
          }
          return undefined;
        })
        .catch(() => undefined)
        .finally(() => {
          setUnverifiedUser(null);
          setFirebaseUser(user);
          setAuthReady(true);
        });
    });
    return unsubscribe;
  }, []);

  // Process Firebase Auth email action links directly in-app (bypasses firebaseapp.com timeouts)
  useEffect(() => {
    if (!authReady || !isFirebaseConfigured || !auth || authActionHandledRef.current) return;
    const action = readAuthActionParamsFromUrl();
    if (!action) return;
    authActionHandledRef.current = true;
    clearAuthActionParamsFromUrl();

    if (action.mode === 'verifyEmail') {
      void (async () => {
        try {
          await applyActionCode(auth, action.oobCode);
          if (auth.currentUser) {
            await auth.currentUser.reload();
            const refreshed = auth.currentUser;
            if (refreshed && refreshed.emailVerified) {
              await refreshed.getIdToken(true);
              setUnverifiedUser(null);
              setFirebaseUser(refreshed);
              showToast('E-mail confirmado com sucesso! Bem-vindo ao painel.', 'success');
              return;
            }
          }
          setExternalAuthFeedback({
            type: 'success',
            message: 'E-mail confirmado com sucesso! Agora você já pode entrar na sua conta.',
          });
          showToast('E-mail confirmado com sucesso!', 'success');
        } catch (error) {
          const msg = mapActionCodeError(error);
          setExternalAuthFeedback({ type: 'error', message: msg });
          showToast(msg, 'error');
        }
      })();
      return;
    }

    if (action.mode === 'resetPassword') {
      setPendingResetOobCode(action.oobCode);
    }
  }, [authReady, showToast]);

  const hydratePersonalWorkspace = useCallback(
    async (user: User, profile: UserProfileData) => {
      const uid = user.uid;
      const target: WorkspaceTarget = { kind: 'personal', uid };
      const [localScoped, cloudWorkspace] = await Promise.all([
        loadAppState(uid),
        loadWorkspaceFromCloud(target),
      ]);

      const localClaimMap = new Map(localScoped.claims.map((c) => [c.id, c]));

      const mergedBrands =
        cloudWorkspace.brands.length > 0 ? cloudWorkspace.brands : localScoped.brands;

      const mergedClaims =
        cloudWorkspace.claims.length > 0
          ? cloudWorkspace.claims.map((cloudClaim) => {
              const localMatch = localClaimMap.get(cloudClaim.id);
              if (!localMatch) return cloudClaim;
              return {
                ...cloudClaim,
                photos:
                  cloudClaim.photos.length > 0
                    ? cloudClaim.photos
                    : localMatch.photos,
                nfdFile: cloudClaim.nfdFile || localMatch.nfdFile,
                paymentFile: cloudClaim.paymentFile || localMatch.paymentFile || null,
                timeline:
                  cloudClaim.timeline.length > 0
                    ? cloudClaim.timeline
                    : localMatch.timeline,
              };
            })
          : localScoped.claims;

      const mergedUsages =
        cloudWorkspace.creditUsages.length > 0
          ? cloudWorkspace.creditUsages
          : localScoped.creditUsages;

      setTeamInfo(null);
      setTeamMembers([]);
      setBrands(mergedBrands);
      setClaims(mergedClaims);
      setStores(profile.stores.length > 0 ? profile.stores : localScoped.stores);
      setCreditUsages(mergedUsages);
      if (localScoped.devProfile) setDevProfile(localScoped.devProfile);
      setSaveLabel('Sincronizado com sua conta');
      setIsLoaded(true);
    },
    []
  );

  // Load Initial User Profile & Detect Legacy Local Data
  useEffect(() => {
    if (!firebaseUser) return;
    let active = true;
    const uid = firebaseUser.uid;
    setIsLoaded(false);
    setIsSyncingCloud(true);

    void (async () => {
      try {
        const pendingDraft =
          registrationMetaRef.current ||
          loadPendingRegistrationDraft(firebaseUser.email);

        const [localScoped, legacyState, profile] = await Promise.all([
          loadAppState(uid),
          loadAppState(),
          loadOrCreateUserProfile(firebaseUser, {
            storeName: pendingDraft?.storeName,
            stores: pendingDraft?.stores,
            theme,
          }),
        ]);
        registrationMetaRef.current = null;
        if (pendingDraft) {
          clearPendingRegistrationDraft();
        }
        if (!active) return;

        const hasLegacy = legacyState.brands.length > 0 || legacyState.claims.length > 0;
        setHasLegacyLocalData(hasLegacy);

        // Verify team still exists if profile references an activeTeamId
        let resolvedProfile = profile;
        if (profile.activeTeamId) {
          const teamCheck = await loadTeamInfoAndMembers(profile.activeTeamId);
          if (!active) return;
          if (teamCheck.notFound) {
            resolvedProfile = { ...profile, activeTeamId: '' };
            void updateUserProfileInCloud(uid, { activeTeamId: '' }).catch(() => {
              // ignore cleanup failure
            });
          } else if (teamCheck.team) {
            setTeamInfo(teamCheck.team);
            setTeamMembers(teamCheck.members);
          }
        } else if (pendingDraft) {
          if (pendingDraft.mode === 'invite' && pendingDraft.inviteCode) {
            try {
              const joined = await joinTeamByInviteCode(
                firebaseUser,
                resolvedProfile,
                pendingDraft.inviteCode
              );
              if (!active) return;
              resolvedProfile = { ...resolvedProfile, activeTeamId: joined.teamId };
              showToast(`Você entrou na equipe "${joined.teamName}"!`, 'success');
            } catch (err) {
              if (!active) return;
              showToast(
                err instanceof Error
                  ? `Não foi possível entrar na equipe automaticamente: ${err.message}`
                  : 'Não foi possível aplicar o código de convite automaticamente.',
                'warning'
              );
            }
          } else if (pendingDraft.mode === 'stores' && pendingDraft.teamName) {
            try {
              const createdTeam = await createTeamWorkspace(
                firebaseUser,
                resolvedProfile,
                pendingDraft.teamName,
                {
                  brands: [],
                  claims: [],
                  creditUsages: [],
                  stores: pendingDraft.stores,
                }
              );
              if (!active) return;
              resolvedProfile = { ...resolvedProfile, activeTeamId: createdTeam.id };
              setTeamInfo(createdTeam);
              showToast(
                `Grupo "${createdTeam.name}" criado com ${createdTeam.stores.length} loja(s)!`,
                'success'
              );
            } catch (err) {
              if (!active) return;
              showToast(
                err instanceof Error
                  ? `Suas lojas foram salvas no perfil, mas não foi possível criar a equipe automaticamente: ${err.message}`
                  : 'Suas lojas foram salvas no perfil pessoal.',
                'warning'
              );
            }
          }
        } else {
          const ownedTeamId = await findOwnedTeamId(uid);
          if (!active) return;
          if (ownedTeamId) {
            const teamCheck = await loadTeamInfoAndMembers(ownedTeamId);
            if (!active) return;
            if (teamCheck.team) {
              resolvedProfile = { ...resolvedProfile, activeTeamId: ownedTeamId };
              setTeamInfo(teamCheck.team);
              setTeamMembers(teamCheck.members);
              void updateUserProfileInCloud(uid, { activeTeamId: ownedTeamId }).catch(() => {});
            }
          }
        }

        setUserProfile(resolvedProfile);
        setTheme(resolvedProfile.theme || localScoped.theme);
        if (localScoped.devProfile) setDevProfile(localScoped.devProfile);

        // If user has no active team, hydrate personal workspace directly.
        // If user has activeTeamId, the real-time team listener effect takes over.
        if (!resolvedProfile.activeTeamId) {
          await hydratePersonalWorkspace(firebaseUser, resolvedProfile);
          if (active) setIsSyncingCloud(false);
        }
      } catch (error) {
        if (!active) return;
        const localScoped = await loadAppState(uid);
        if (!active) return;
        setUserProfile({
          ...DEFAULT_USER_PROFILE,
          uid,
          displayName: firebaseUser.displayName || firebaseUser.email || 'Usuário',
          email: firebaseUser.email || '',
          photoUrl: firebaseUser.photoURL || '',
          activeTeamId: '',
        });
        setTeamInfo(null);
        setTeamMembers([]);
        setBrands(localScoped.brands);
        setClaims(localScoped.claims);
        setStores(localScoped.stores);
        setCreditUsages(localScoped.creditUsages);
        setSaveLabel('Modo local da conta');
        setIsLoaded(true);
        setIsSyncingCloud(false);
        console.error('Erro ao sincronizar conta:', error);
        showToast('Não foi possível sincronizar a nuvem agora; usando cache da sua conta.', 'warning');
      }
    })();

    return () => {
      active = false;
    };
  }, [firebaseUser, hydratePersonalWorkspace, showToast]);

  const isGlobalDevOwner = Boolean(
    firebaseUser?.email?.toLowerCase() === 'supermodadiasdavila@gmail.com'
  );
  const effectiveTeamId = (inspectedTeamId && isGlobalDevOwner ? inspectedTeamId : '') || userProfile.activeTeamId;

  // Real-time Team Workspace Subscription when effectiveTeamId is set
  useEffect(() => {
    if (!firebaseUser || !effectiveTeamId) return;
    const teamId = effectiveTeamId;
    const isInspecting = Boolean(inspectedTeamId && teamId === inspectedTeamId);
    setIsSyncingCloud(true);

    const unsubscribe = subscribeTeamWorkspace(teamId, {
      onTeamInfo: (team) => {
        if (!team) {
          if (isInspecting) {
            setInspectedTeamId(null);
            setInspectedTeamName('');
            showToast('A equipe consultada não existe mais.', 'warning');
            return;
          }
          // Team deleted or membership revoked
          setTeamInfo(null);
          setTeamMembers([]);
          setUserProfile((prev) => ({ ...prev, activeTeamId: '' }));
          void updateUserProfileInCloud(firebaseUser.uid, { activeTeamId: '' }).catch(() => {});
          showToast('Você foi desconectado da equipe compartilhada. Voltando ao espaço pessoal.', 'warning');
          return;
        }
        setTeamInfo(team);
        setStores(team.stores.length > 0 ? team.stores : ['Loja Principal']);
      },
      onMembers: (members) => {
        setTeamMembers(members);
      },
      onBrands: (nextBrands) => {
        setBrands(nextBrands);
      },
      onClaims: (nextClaims) => {
        setClaims(nextClaims);
        setSaveLabel(
          isInspecting ? 'Modo consulta (DEV)' : 'Sincronizado ao vivo (Equipe)'
        );
        setIsLoaded(true);
        setIsSyncingCloud(false);
      },
      onCreditUsages: (nextUsages) => {
        setCreditUsages(nextUsages);
      },
      onError: (err) => {
        console.error('Erro na sincronização em tempo real da equipe:', err);
        const msg = err instanceof Error ? err.message : String(err);
        if (isInspecting && (msg.includes('PERMISSION_DENIED') || msg.includes('Missing or insufficient permissions'))) {
          setInspectedTeamId(null);
          setInspectedTeamName('');
          showToast('Sem permissão para consultar esta equipe.', 'warning');
        } else if (msg.includes('PERMISSION_DENIED') || msg.includes('Missing or insufficient permissions')) {
          showToast('Oscilação de permissão na sincronização da equipe. Tente atualizar a página.', 'warning');
        }
        setIsLoaded(true);
        setIsSyncingCloud(false);
      },
    }, { uid: firebaseUser.uid, email: firebaseUser.email });

    return unsubscribe;
  }, [firebaseUser, effectiveTeamId, inspectedTeamId, showToast]);

  // Real-time Personal Workspace Subscription (cross-device live sync)
  useEffect(() => {
    if (!firebaseUser || effectiveTeamId || !isLoaded) return;
    const unsubscribe = subscribePersonalWorkspace(firebaseUser.uid, {
      onBrands: (nextBrands) => {
        setBrands(nextBrands);
      },
      onClaims: (nextClaims) => {
        setClaims(nextClaims);
        setSaveLabel('Sincronizado ao vivo');
      },
      onCreditUsages: (nextUsages) => {
        setCreditUsages(nextUsages);
      },
      onError: (err) => {
        console.error('Erro na sincronização em tempo real da conta pessoal:', err);
      },
    });
    return unsubscribe;
  }, [firebaseUser, effectiveTeamId, isLoaded]);

  // Automatic reconnection sync when device comes back online
  useEffect(() => {
    if (!firebaseUser || !isLoaded) return;
    const handleOnline = () => {
      if (userProfile.activeTeamId) {
        setSaveLabel('Sincronizado ao vivo (Equipe)');
        showToast('Conexão restabelecida — equipe sincronizada ao vivo.', 'success');
      } else {
        setIsSyncingCloud(true);
        void hydratePersonalWorkspace(firebaseUser, userProfile)
          .then(() => {
            showToast('Conexão restabelecida — dados sincronizados com o servidor.', 'success');
          })
          .catch(() => {
            showToast('Conexão restabelecida — tentando reconectar ao servidor.', 'warning');
          })
          .finally(() => {
            setIsSyncingCloud(false);
          });
      }
    };
    window.addEventListener('online', handleOnline);
    return () => window.removeEventListener('online', handleOnline);
  }, [firebaseUser, isLoaded, userProfile, hydratePersonalWorkspace, showToast]);

  // Auto-persist attachment cache & state in Scoped IndexedDB (debounced to keep UI fluid)
  useEffect(() => {
    if (!isLoaded || !firebaseUser) return;
    let active = true;
    const cacheScope = userProfile.activeTeamId
      ? `team_${userProfile.activeTeamId}`
      : firebaseUser.uid;
    const timer = window.setTimeout(() => {
      void saveAppState(
        {
          brands,
          claims,
          stores,
          creditUsages,
          theme,
          devProfile,
        },
        cacheScope
      ).then((ok) => {
        if (!active) return;
        if (ok) {
          const nowStr = new Date().toLocaleTimeString('pt-BR', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
          });
          setSaveLabel(
            userProfile.activeTeamId
              ? `Equipe sincronizada às ${nowStr}`
              : `Sincronizado às ${nowStr}`
          );
        } else {
          setSaveLabel('Salvo em memória (use Exportar Backup)');
        }
      });
    }, 450);
    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [
    isLoaded,
    firebaseUser,
    userProfile.activeTeamId,
    brands,
    claims,
    stores,
    creditUsages,
    theme,
    devProfile,
  ]);

  // Scroll Top Observer
  useEffect(() => {
    const onScroll = () => setShowScrollTop(window.scrollY > 320);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Keyboard Shortcuts (layered Escape closes only the topmost modal)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (lightboxState.src) {
          setLightboxState({ src: null, caption: '' });
        } else if (isShortcutsModalOpen) {
          setIsShortcutsModalOpen(false);
        } else if (pendingDuplicateSave) {
          setPendingDuplicateSave(null);
        } else if (pendingDiscardAction) {
          setPendingDiscardAction(null);
        } else if (isBrandModalOpen) {
          setIsBrandModalOpen(false);
          setEditingBrandId(null);
        } else if (isStoresModalOpen) {
          setIsStoresModalOpen(false);
        } else if (creditUsageModalState.isOpen) {
          setCreditUsageModalState({
            isOpen: false,
            preselectedBrandId: null,
            editingUsage: null,
          });
        } else if (isResetModalOpen) {
          setIsResetModalOpen(false);
        } else if (batchChargeBrandId) {
          setBatchChargeBrandId(null);
        } else if (selectedBatchChargeIds.length > 0) {
          setSelectedBatchChargeIds([]);
        } else if (isPickupManifestOpen) {
          setIsPickupManifestOpen(false);
        } else if (isDevProfileModalOpen) {
          setIsDevProfileModalOpen(false);
        } else if (isAccountModalOpen) {
          setIsAccountModalOpen(false);
        } else if (isClaimModalOpen) {
          setIsClaimModalOpen(false);
          setEditingClaimId(null);
          setDuplicateClaimDraft(null);
          setNewlyCreatedBrandId(null);
        } else if (detailClaimId) {
          setDetailClaimId(null);
        }
        return;
      }

      if (!firebaseUser) return;

      const tag = (document.activeElement?.tagName || '').toUpperCase();
      const isTyping = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      if (isTyping || e.ctrlKey || e.metaKey || e.altKey) return;

      if (e.key === '?') {
        e.preventDefault();
        setIsShortcutsModalOpen((prev) => !prev);
      } else if (e.key === '/') {
        e.preventDefault();
        setActiveTab('dashboard');
        window.setTimeout(() => {
          document.getElementById('searchClaimInput')?.focus();
        }, 40);
      } else if (e.key.toLowerCase() === 'n') {
        e.preventDefault();
        setEditingClaimId(null);
        setDuplicateClaimDraft(null);
        setIsClaimModalOpen(true);
      } else if (e.key.toLowerCase() === 'm') {
        e.preventDefault();
        setEditingBrandId(null);
        setIsBrandModalOpen(true);
      } else if (e.key.toLowerCase() === 'v') {
        setActiveTab('dashboard');
        setViewMode((prev) =>
          prev === 'grid' ? 'table' : prev === 'table' ? 'kanban' : 'grid'
        );
      } else if (e.key.toLowerCase() === 't') {
        setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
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
  }, [
    firebaseUser,
    lightboxState.src,
    isShortcutsModalOpen,
    pendingDuplicateSave,
    pendingDiscardAction,
    isBrandModalOpen,
    isStoresModalOpen,
    creditUsageModalState.isOpen,
    isResetModalOpen,
    batchChargeBrandId,
    selectedBatchChargeIds.length,
    isPickupManifestOpen,
    isDevProfileModalOpen,
    isAccountModalOpen,
    isClaimModalOpen,
    detailClaimId,
  ]);

  const approvedCount = useMemo(
    () =>
      claims.filter(
        (c) => c.status === 'Aprovada' || c.status === 'Paga / Creditada'
      ).length,
    [claims]
  );

  const overdueCount = useMemo(
    () =>
      claims.filter(
        (c) => getClaimSlaInfo(c, getBrandById(brands, c.brandId)).isOverdue
      ).length,
    [claims, brands]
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

  const orderedDetailClaimIds = useMemo(() => {
    return [...claims]
      .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
      .map((c) => c.id);
  }, [claims]);

  const detailClaimIndex = useMemo(() => {
    if (!detailClaimId) return -1;
    return orderedDetailClaimIds.indexOf(detailClaimId);
  }, [orderedDetailClaimIds, detailClaimId]);

  const handleNavigateDetailPrev = useCallback(() => {
    if (detailClaimIndex <= 0) return;
    setDetailClaimId(orderedDetailClaimIds[detailClaimIndex - 1]);
  }, [detailClaimIndex, orderedDetailClaimIds]);

  const handleNavigateDetailNext = useCallback(() => {
    if (detailClaimIndex < 0 || detailClaimIndex >= orderedDetailClaimIds.length - 1) return;
    setDetailClaimId(orderedDetailClaimIds[detailClaimIndex + 1]);
  }, [detailClaimIndex, orderedDetailClaimIds]);

  const workspaceTarget = useMemo<WorkspaceTarget | null>(() => {
    if (!firebaseUser?.uid) return null;
    if (effectiveTeamId) {
      return { kind: 'team', teamId: effectiveTeamId, uid: firebaseUser.uid };
    }
    return { kind: 'personal', uid: firebaseUser.uid };
  }, [firebaseUser?.uid, effectiveTeamId]);

  const canDeleteClaimsDirectly = useMemo(() => {
    if (!teamInfo) return true;
    if (!firebaseUser) return false;
    const isDelegatedAdmin = teamMembers.some(
      (m) => m.uid === firebaseUser.uid && (m.role === 'admin' || m.role === 'owner')
    );
    return (
      teamInfo.ownerId === firebaseUser.uid ||
      isDelegatedAdmin ||
      firebaseUser.email?.toLowerCase() === 'supermodadiasdavila@gmail.com'
    );
  }, [teamInfo, teamMembers, firebaseUser]);

  const isWorkspaceOwner = useMemo(() => {
    if (!teamInfo) return true;
    if (!firebaseUser) return false;
    return (
      teamInfo.ownerId === firebaseUser.uid ||
      firebaseUser.email?.toLowerCase() === 'supermodadiasdavila@gmail.com'
    );
  }, [teamInfo, firebaseUser]);

  const currentMemberAllowedStores = useMemo<string[] | null>(() => {
    if (!teamInfo || canDeleteClaimsDirectly || !firebaseUser) return null;
    const selfMember = teamMembers.find((m) => m.uid === firebaseUser.uid);
    const list = Array.isArray(selfMember?.allowedStores)
      ? selfMember.allowedStores.map((s) => s.trim()).filter(Boolean)
      : [];
    return list.length > 0 ? list : null;
  }, [teamInfo, canDeleteClaimsDirectly, firebaseUser, teamMembers]);

  const editableStores = useMemo<string[] | undefined>(() => {
    if (!currentMemberAllowedStores) return undefined;
    const allowedLower = new Set(
      currentMemberAllowedStores.map((s) => (s.trim() || 'Loja Principal').toLowerCase())
    );
    const matching = stores.filter((s) =>
      allowedLower.has((s.trim() || 'Loja Principal').toLowerCase())
    );
    return matching.length > 0 ? matching : currentMemberAllowedStores;
  }, [currentMemberAllowedStores, stores]);

  const visibleStores = useMemo<string[]>(() => {
    if (!currentMemberAllowedStores) return stores;
    return editableStores || currentMemberAllowedStores;
  }, [currentMemberAllowedStores, editableStores, stores]);

  useEffect(() => {
    if (storeFilter === 'ALL') return;
    const normFilter = storeFilter.trim().toLowerCase();
    const stillVisible = visibleStores.some((s) => s.trim().toLowerCase() === normFilter);
    if (!stillVisible) {
      setStoreFilter('ALL');
    }
  }, [storeFilter, visibleStores]);

  const migratedLegacyTeamClaimsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!isLoaded || !effectiveTeamId || !teamInfo || teamInfo.id !== effectiveTeamId || !isWorkspaceOwner || inspectedTeamId) return;
    if (stores.length === 0 || claims.length === 0) return;
    if (migratedLegacyTeamClaimsRef.current.has(effectiveTeamId)) return;

    const activeLower = new Set(stores.map((s) => (s.trim() || 'Loja Principal').toLowerCase()));
    const primaryStore = stores[0];
    const orphanedClaims = claims.filter((c) => {
      const norm = ((c.storeName || 'Loja Principal').trim() || 'Loja Principal').toLowerCase();
      if (activeLower.has(norm)) return false;
      return stores.length === 1 || norm === 'matriz' || norm === 'loja principal';
    });

    migratedLegacyTeamClaimsRef.current.add(effectiveTeamId);
    if (orphanedClaims.length === 0) return;

    const targetIds = orphanedClaims.map((c) => c.id);
    const targetIdSet = new Set(targetIds);
    setClaims((prev) =>
      prev.map((c) => (targetIdSet.has(c.id) ? { ...c, storeName: primaryStore } : c))
    );
    if (workspaceTarget) {
      void migrateClaimsStoreNameInCloud(workspaceTarget, targetIds, primaryStore).catch(() => {
        // Best-effort one-time legacy storeName sync
      });
    }
  }, [isLoaded, effectiveTeamId, teamInfo, isWorkspaceOwner, inspectedTeamId, stores, claims, workspaceTarget]);

  const canEditStoreName = useCallback(
    (storeName?: string) => {
      if (!currentMemberAllowedStores) return true;
      const normalize = (v?: string) => ((v || 'Loja Principal').trim() || 'Loja Principal').toLowerCase();
      const targetNorm = normalize(storeName);
      const allowedLower = new Set(currentMemberAllowedStores.map(normalize));
      if (allowedLower.has(targetNorm)) return true;
      const activeLower = new Set(stores.map(normalize));
      const primaryNorm = stores.length > 0 ? normalize(stores[0]) : '';
      return Boolean(primaryNorm && allowedLower.has(primaryNorm) && !activeLower.has(targetNorm));
    },
    [currentMemberAllowedStores, stores]
  );

  const resolveCanonicalStoreName = useCallback(
    (storeName?: string) => {
      const raw = (storeName || 'Loja Principal').trim() || 'Loja Principal';
      const norm = raw.toLowerCase();
      if (currentMemberAllowedStores) {
        const allowedMatch = currentMemberAllowedStores.find(
          (s) => ((s.trim() || 'Loja Principal').toLowerCase()) === norm
        );
        if (allowedMatch) return allowedMatch.trim() || 'Loja Principal';
      }
      const activeMatch = stores.find(
        (s) => ((s.trim() || 'Loja Principal').toLowerCase()) === norm
      );
      if (activeMatch) return activeMatch.trim() || 'Loja Principal';
      return raw;
    },
    [currentMemberAllowedStores, stores]
  );

  const canEditClaim = useCallback(
    (claim: Claim) => canEditStoreName(claim.storeName),
    [canEditStoreName]
  );

  const pendingDeleteRequestItems = useMemo<PendingDeleteRequestItem[]>(
    () =>
      claims
        .filter((c) => c.deleteRequested === true)
        .map((c) => {
          const brand = getBrandById(brands, c.brandId);
          return {
            id: c.id,
            protocol: c.protocol,
            brandName: brand.name,
            storeName: c.storeName || 'Loja Principal',
            requestedByName: c.deleteRequestedByName || 'Membro da equipe',
            reason: c.deleteRequestReason || undefined,
          };
        }),
    [claims, brands]
  );

  const pendingDeleteRequestsCount = pendingDeleteRequestItems.length;

  const batchChargeBrand = useMemo(
    () => brands.find((b) => b.id === batchChargeBrandId) || null,
    [brands, batchChargeBrandId]
  );

  // ==================== HANDLERS ====================
  const syncErrorToast = (actionLabel: string, error: unknown) => {
    const raw = error instanceof Error ? error.message : String(error);
    if (raw.includes('Missing or insufficient permissions') || raw.includes('PERMISSION_DENIED')) {
      const diagMatch = raw.match(/\[DIAG:([^\]]+)\]/);
      const diagDetail = diagMatch?.[1]?.replace(/\\"/g, '"').trim();
      const isAttachmentIssue = raw.includes('/attachments/');
      const isUnverified = auth?.currentUser && !auth.currentUser.emailVerified;
      showToast(
        isUnverified
          ? `${actionLabel}: confirme seu e-mail antes de salvar alterações na nuvem.`
          : diagDetail
            ? `${actionLabel}: ${diagDetail}.`
            : isAttachmentIssue
              ? `${actionLabel}: os dados foram salvos, mas não houve permissão para sincronizar os anexos na nuvem. Verifique seu login e tente novamente.`
              : `${actionLabel}: sem permissão para salvar este registro na nuvem. Verifique se sua conta tem acesso a esta loja ou saia e entre novamente.`,
        'warning'
      );
    } else {
      showToast(`${actionLabel}: erro ao salvar na nuvem.`, 'error');
    }
  };

  const handleAttachmentSyncResult = (res: AttachmentSyncResult) => {
    if (res.skippedOversizedFiles.length > 0) {
      showToast(
        `Anexo grande (${res.skippedOversizedFiles.join(', ')}) mantido localmente; arquivos maiores que ~500 KB ficam só neste aparelho.`,
        'warning'
      );
    }
  };

  const handleSaveBrand = (
    payload: Omit<Brand, 'id'>,
    editingId: string | null
  ) => {
    if (editingId) {
      const existing = brands.find((b) => b.id === editingId);
      const updatedBrand: Brand = existing ? { ...existing, ...payload } : { id: editingId, ...payload };
      setBrands((prev) =>
        prev.map((b) => (b.id === editingId ? updatedBrand : b))
      );
      if (workspaceTarget) {
        void saveBrandToCloud(workspaceTarget, updatedBrand, true).catch((err) =>
          syncErrorToast('Atualizar marca', err)
        );
      }
      showToast(`Marca "${payload.name}" atualizada com sucesso.`, 'success');
    } else {
      const newId = `brand-${Date.now()}`;
      const newBrand: Brand = { id: newId, ...payload };
      setBrands((prev) => [...prev, newBrand]);
      setNewlyCreatedBrandId(newId);
      if (workspaceTarget) {
        void saveBrandToCloud(workspaceTarget, newBrand, false).catch((err) =>
          syncErrorToast('Salvar marca', err)
        );
      }
      showToast(`Marca "${payload.name}" cadastrada e salva!`, 'success');
    }
    setIsBrandModalOpen(false);
    setEditingBrandId(null);
  };

  const handleImportBrands = (items: Array<Omit<Brand, 'id'>>) => {
    if (items.length === 0) return;
    const baseTs = Date.now();
    const created: Brand[] = items.map((payload, idx) => ({
      id: `brand-${baseTs}-${idx}`,
      ...payload,
    }));
    setBrands((prev) => [...prev, ...created]);
    if (workspaceTarget) {
      void saveBrandsBatchToCloud(workspaceTarget, created).catch((err) =>
        syncErrorToast('Importar marcas CSV', err)
      );
    }
    showToast(`${created.length} marca(s) importada(s) com sucesso!`, 'success');
  };

  const handleDeleteBrand = (brandId: string) => {
    if (!canDeleteClaimsDirectly) {
      showToast(
        'Somente o administrador da equipe pode excluir marcas.',
        'warning'
      );
      return;
    }
    if (claims.some((c) => c.brandId === brandId)) {
      showToast(
        'Não é possível excluir uma marca com tratativas vinculadas.',
        'warning'
      );
      return;
    }
    if (creditUsages.some((u) => u.brandId === brandId)) {
      showToast(
        'Não é possível excluir uma marca com histórico de créditos vinculados.',
        'warning'
      );
      return;
    }
    const prevBrand = brands.find((b) => b.id === brandId);
    if (!prevBrand) return;
    setBrands((prev) => prev.filter((b) => b.id !== brandId));
    if (workspaceTarget) {
      void deleteBrandFromCloud(workspaceTarget, brandId)
        .then(() => {
          showToast('Marca removida com sucesso.', 'info');
        })
        .catch((err) => {
          setBrands((prev) =>
            prev.some((b) => b.id === prevBrand.id) ? prev : [prevBrand, ...prev]
          );
          syncErrorToast('Remover marca', err);
        });
    } else {
      showToast('Marca removida com sucesso.', 'info');
    }
  };

  const commitSaveClaim = (
    payload: ClaimFormPayload,
    editingId: string | null,
    keepOpenForNext = false
  ) => {
    const actorName = userProfile.displayName || undefined;
    const normalizedPayload: ClaimFormPayload = {
      ...payload,
      storeName: resolveCanonicalStoreName(payload.storeName),
    };
    const isPermDeniedClaimErr = (err: unknown) => {
      const raw = err instanceof Error ? err.message : String(err);
      return (
        (raw.includes('Missing or insufficient permissions') || raw.includes('PERMISSION_DENIED')) &&
        !raw.includes('/attachments/')
      );
    };

    if (editingId) {
      const target = claims.find((c) => c.id === editingId);
      if (!target) return;
      const prevStatus = target.status;
      const nextTimeline = Array.isArray(target.timeline) ? [...target.timeline] : [];
      nextTimeline.unshift({
        at: formatNowTimestampBR(),
        text:
          prevStatus !== normalizedPayload.status
            ? `Status alterado para "${normalizedPayload.status}".`
            : 'Dados da tratativa atualizados.',
      });
      const updatedClaim: Claim = {
        ...target,
        ...normalizedPayload,
        timeline: nextTimeline,
        updatedByName: actorName,
      };
      setClaims((prev) => prev.map((c) => (c.id === editingId ? updatedClaim : c)));
      if (workspaceTarget) {
        void saveClaimToCloud(workspaceTarget, updatedClaim, true, actorName)
          .then((res) => {
            showToast('Tratativa atualizada e salva!', 'success');
            handleAttachmentSyncResult(res);
          })
          .catch((err) => {
            if (isPermDeniedClaimErr(err)) {
              setClaims((prev) => prev.map((c) => (c.id === editingId ? target : c)));
            }
            syncErrorToast('Atualizar tratativa', err);
          });
      } else {
        showToast('Tratativa atualizada e salva!', 'success');
      }
    } else {
      const protocol = `IND-${new Date().getFullYear()}-${String(
        claims.length + 1
      ).padStart(4, '0')}`;
      const newClaim: Claim = {
        id: `clm-${Date.now()}`,
        protocol,
        ...normalizedPayload,
        updatedByName: actorName,
        timeline: [
          {
            at: formatNowTimestampBR(),
            text: `Tratativa aberta (${normalizedPayload.originType}) — Loja ${normalizedPayload.storeName} — Status: ${normalizedPayload.status}.`,
          },
        ],
      };
      setClaims((prev) => [newClaim, ...prev]);
      const savedToastMsg = keepOpenForNext
        ? `Tratativa ${protocol} salva! Pronta para lançar a próxima.`
        : `Tratativa ${protocol} salva com sucesso!`;
      if (workspaceTarget) {
        void saveClaimToCloud(workspaceTarget, newClaim, false, actorName)
          .then((res) => {
            showToast(savedToastMsg, 'success');
            handleAttachmentSyncResult(res);
          })
          .catch((err) => {
            if (isPermDeniedClaimErr(err)) {
              setClaims((prev) => prev.filter((c) => c.id !== newClaim.id));
            }
            syncErrorToast('Salvar tratativa', err);
          });
      } else {
        showToast(savedToastMsg, 'success');
      }
    }
    if (keepOpenForNext && !editingId) {
      setEditingClaimId(null);
      setDuplicateClaimDraft(null);
      setNewlyCreatedBrandId(null);
      return;
    }
    setIsClaimModalOpen(false);
    setEditingClaimId(null);
    setNewlyCreatedBrandId(null);
  };

  const warnReadOnlyStore = (storeName?: string) => {
    showToast(
      `Acesso restrito: sua conta não tem permissão para acessar ou editar tratativas da loja "${storeName || 'Loja Principal'}".`,
      'warning'
    );
  };

  const handleClaimFormSubmit = (
    payload: ClaimFormPayload,
    editingId: string | null,
    keepOpenForNext = false
  ): boolean => {
    if (editingId) {
      const existingClaim = claims.find((c) => c.id === editingId);
      if (existingClaim && !canEditClaim(existingClaim)) {
        warnReadOnlyStore(existingClaim.storeName);
        return false;
      }
    }
    if (!canEditStoreName(payload.storeName)) {
      warnReadOnlyStore(payload.storeName);
      return false;
    }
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
      setPendingDuplicateSave({
        payload,
        editingId,
        duplicateClaim: duplicate,
        keepOpenForNext,
      });
      return false;
    }

    commitSaveClaim(payload, editingId, keepOpenForNext);
    return true;
  };

  const appendTimelineEntry = (claimId: string, text: string) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    const cleanText = text.trim();
    if (!cleanText) return;
    const actorName = (userProfile.displayName || firebaseUser?.email || 'Operador').trim();
    const stampedText = cleanText.startsWith('[') ? cleanText : `[${actorName}]: ${cleanText}`;
    const timeline = Array.isArray(target.timeline) ? [...target.timeline] : [];
    timeline.unshift({ at: formatNowTimestampBR(), text: stampedText });
    const updatedClaim: Claim = { ...target, timeline, updatedByName: actorName };
    setClaims((prev) => prev.map((c) => (c.id === claimId ? updatedClaim : c)));
    if (workspaceTarget) {
      void updateClaimTimelineInCloud(
        workspaceTarget,
        claimId,
        timeline,
        actorName
      ).catch((err) => syncErrorToast('Registrar histórico', err));
    }
  };

  const applyStatusUpdate = (
    claimIds: string[],
    targetStatus: ClaimStatus,
    source: 'quick' | 'kanban' | 'bulk',
    discardReason?: string
  ) => {
    const idSet = new Set(claimIds);
    const matching = claims.filter(
      (c) => idSet.has(c.id) && c.status !== targetStatus
    );
    const toUpdate = matching.filter((c) => canEditClaim(c));
    if (matching.length > 0 && toUpdate.length === 0) {
      warnReadOnlyStore(matching[0].storeName);
      return;
    }
    if (matching.length > toUpdate.length) {
      showToast(
        `${matching.length - toUpdate.length} tratativa(s) de outras lojas foram mantidas sem alteração.`,
        'info'
      );
    }
    if (toUpdate.length === 0) {
      showToast(
        `As tratativas selecionadas já estão em "${targetStatus}".`,
        'info'
      );
      return;
    }
    const actorName = userProfile.displayName || firebaseUser?.email || 'Usuário';
    const nowLabel = formatNowTimestampBR();
    const updatedMap = new Map<string, Claim>();
    toUpdate.forEach((c) => {
      const timeline = Array.isArray(c.timeline) ? [...c.timeline] : [];
      const baseText =
        source === 'kanban'
          ? `Etapa alterada no Kanban por ${actorName}: "${c.status}" → "${targetStatus}".`
          : source === 'bulk'
            ? `Status alterado em lote por ${actorName}: "${c.status}" → "${targetStatus}".`
            : `Status alterado para "${targetStatus}" por ${actorName}.`;
      const finalText = discardReason
        ? `${baseText} Motivo: "${discardReason}".`
        : baseText;
      timeline.unshift({
        at: nowLabel,
        text: finalText.slice(0, 240),
      });
      updatedMap.set(c.id, {
        ...c,
        status: targetStatus,
        timeline,
        updatedByName: actorName,
      });
    });

    const previousById = new Map<string, Claim>();
    toUpdate.forEach((c) => previousById.set(c.id, c));

    setClaims((prev) => prev.map((c) => updatedMap.get(c.id) ?? c));

    if (workspaceTarget) {
      const targetWs = workspaceTarget;
      updatedMap.forEach((uc) => {
        void updateClaimStatusInCloud(
          targetWs,
          uc.id,
          targetStatus,
          uc.timeline,
          actorName
        ).catch((err) => {
          const prevItem = previousById.get(uc.id);
          if (prevItem) {
            setClaims((prev) =>
              prev.map((c) => (c.id === prevItem.id ? prevItem : c))
            );
          }
          syncErrorToast(
            source === 'kanban'
              ? 'Mover card no Kanban'
              : source === 'bulk'
                ? 'Alterar status em lote'
                : 'Alterar status',
            err
          );
        });
      });
    }

    const undoStatusUpdate = () => {
      setClaims((prev) => prev.map((c) => previousById.get(c.id) ?? c));
      if (workspaceTarget) {
        const targetWs = workspaceTarget;
        previousById.forEach((orig) => {
          void updateClaimStatusInCloud(
            targetWs,
            orig.id,
            orig.status,
            orig.timeline,
            actorName
          ).catch((err) => syncErrorToast('Desfazer alteração de status', err));
        });
      }
      showToast('Alteração de status desfeita.', 'info');
    };

    if (source === 'quick') {
      showToast(`Status atualizado para "${targetStatus}".`, 'success', {
        action: { label: 'Desfazer', onClick: undoStatusUpdate },
      });
    } else if (source === 'kanban') {
      const first = toUpdate[0];
      showToast(`${first.protocol} movida para "${targetStatus}"!`, 'success', {
        action: { label: 'Desfazer', onClick: undoStatusUpdate },
      });
    } else {
      showToast(
        `${toUpdate.length} tratativa(s) atualizada(s) para "${targetStatus}".`,
        'success',
        { action: { label: 'Desfazer', onClick: undoStatusUpdate } }
      );
    }
  };

  const handleQuickStatusChange = (claimId: string, newStatus: ClaimStatus) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target || target.status === newStatus) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    if (newStatus === 'Descarte') {
      setPendingDiscardAction({ claimIds: [claimId], source: 'quick' });
      return;
    }
    applyStatusUpdate([claimId], newStatus, 'quick');
  };

  const handleKanbanDrop = (claimId: string, targetStatus: ClaimStatus) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target || target.status === targetStatus) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    if (targetStatus === 'Descarte') {
      setPendingDiscardAction({ claimIds: [claimId], source: 'kanban' });
      return;
    }
    applyStatusUpdate([claimId], targetStatus, 'kanban');
  };

  const handleBulkStatusChange = (
    claimIds: string[],
    targetStatus: ClaimStatus
  ) => {
    const idSet = new Set(claimIds);
    const matching = claims.filter(
      (c) => idSet.has(c.id) && c.status !== targetStatus
    );
    const toUpdate = matching.filter((c) => canEditClaim(c));
    if (matching.length > 0 && toUpdate.length === 0) {
      warnReadOnlyStore(matching[0].storeName);
      return;
    }
    if (toUpdate.length === 0) {
      showToast(
        `As tratativas selecionadas já estão em "${targetStatus}".`,
        'info'
      );
      return;
    }
    if (targetStatus === 'Descarte') {
      setPendingDiscardAction({
        claimIds: toUpdate.map((c) => c.id),
        source: 'bulk',
      });
      return;
    }
    applyStatusUpdate(claimIds, targetStatus, 'bulk');
  };

  const handleConfirmDiscard = (reason: string) => {
    if (!pendingDiscardAction) return;
    const { claimIds, source } = pendingDiscardAction;
    setPendingDiscardAction(null);
    applyStatusUpdate(claimIds, 'Descarte', source, reason);
  };

  const handleDuplicateClaim = (claimId: string) => {
    const source = claims.find((c) => c.id === claimId);
    if (!source) return;
    setEditingClaimId(null);
    setDuplicateClaimDraft({
      originType: source.originType,
      storeName: source.storeName,
      requester: source.requester,
      brandId: source.brandId,
      setaCode: source.setaCode,
      product: source.product,
      shoeSize: source.shoeSize,
      pairsCount: source.pairsCount,
      unitValue: source.unitValue,
      originNfe: source.originNfe,
      physicalStatus: source.physicalStatus,
      reason: source.reason,
      notes: source.notes,
    });
    setIsClaimModalOpen(true);
    showToast(
      `Dados de ${source.protocol} copiados para uma nova tratativa.`,
      'info'
    );
  };

  const handleQuickPaymentChange = (claimId: string, paymentMethod: string) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    const actorName = userProfile.displayName || undefined;
    const timeline = Array.isArray(target.timeline) ? [...target.timeline] : [];
    timeline.unshift({
      at: formatNowTimestampBR(),
      text: `Forma de ressarcimento definida: ${paymentMethod}.`,
    });
    const updatedClaim: Claim = {
      ...target,
      paymentMethod,
      timeline,
      updatedByName: actorName,
    };
    setClaims((prev) => prev.map((c) => (c.id === claimId ? updatedClaim : c)));
    if (workspaceTarget) {
      void saveClaimToCloud(workspaceTarget, updatedClaim, true, actorName).catch((err) =>
        syncErrorToast('Atualizar pagamento', err)
      );
    }
    showToast(`Forma de pagamento atualizada: ${paymentMethod}`, 'success');
  };

  const handleQuickPhysicalStatusChange = (claimId: string, physicalStatus: string) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    const actorName = userProfile.displayName || undefined;
    const timeline = Array.isArray(target.timeline) ? [...target.timeline] : [];
    timeline.unshift({
      at: formatNowTimestampBR(),
      text: `Destino físico alterado para "${physicalStatus}"${actorName ? ` por ${actorName}` : ''}.`,
    });
    const updatedClaim: Claim = {
      ...target,
      physicalStatus,
      timeline,
      updatedByName: actorName,
    };
    setClaims((prev) => prev.map((c) => (c.id === claimId ? updatedClaim : c)));
    if (workspaceTarget) {
      void updateClaimPhysicalStatusInCloud(
        workspaceTarget,
        claimId,
        physicalStatus,
        timeline,
        actorName
      ).catch((err) => syncErrorToast('Atualizar destino físico', err));
    }
    showToast(`Destino físico atualizado: ${physicalStatus}`, 'success');
  };

  const handleAttachNfdToClaim = (
    claimId: string,
    nfdFile: NfdFile,
    nfdNumber?: string
  ) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    const actorName = userProfile.displayName || undefined;
    const nextNfdNumber = target.nfdNumber || nfdNumber || '';
    const timeline = Array.isArray(target.timeline) ? [...target.timeline] : [];
    timeline.unshift({
      at: formatNowTimestampBR(),
      text: `NFD anexada/atualizada: ${nextNfdNumber || nfdFile.name} (${nfdFile.name})${actorName ? ` por ${actorName}` : ''}.`,
    });
    const updatedClaim: Claim = {
      ...target,
      nfdFile,
      nfdNumber: nextNfdNumber,
      timeline,
      updatedByName: actorName,
    };
    setClaims((prev) => prev.map((c) => (c.id === claimId ? updatedClaim : c)));
    if (workspaceTarget) {
      void updateClaimNfdInCloud(workspaceTarget, updatedClaim, actorName)
        .then(handleAttachmentSyncResult)
        .catch((err) => syncErrorToast('Anexar NFD', err));
    }
    showToast(`NFD "${nfdFile.name}" vinculada com sucesso!`, 'success');
  };

  const handleAttachPaymentFileToClaim = (claimId: string, paymentFile: NfdFile) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    const actorName = userProfile.displayName || undefined;
    const timeline = Array.isArray(target.timeline) ? [...target.timeline] : [];
    timeline.unshift({
      at: formatNowTimestampBR(),
      text: `Comprovante de pagamento (PIX/duplicata) anexado: ${paymentFile.name}${actorName ? ` por ${actorName}` : ''}.`,
    });
    const updatedClaim: Claim = {
      ...target,
      paymentFile,
      timeline,
      updatedByName: actorName,
    };
    setClaims((prev) => prev.map((c) => (c.id === claimId ? updatedClaim : c)));
    if (workspaceTarget) {
      void updateClaimPaymentFileInCloud(workspaceTarget, updatedClaim, actorName)
        .then(handleAttachmentSyncResult)
        .catch((err) => syncErrorToast('Anexar comprovante', err));
    }
    showToast(`Comprovante "${paymentFile.name}" anexado com sucesso!`, 'success');
  };

  const handleRemovePaymentFileFromClaim = (claimId: string) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target || !target.paymentFile) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    const actorName = userProfile.displayName || undefined;
    const timeline = Array.isArray(target.timeline) ? [...target.timeline] : [];
    timeline.unshift({
      at: formatNowTimestampBR(),
      text: `Comprovante de pagamento removido${actorName ? ` por ${actorName}` : ''}.`,
    });
    const updatedClaim: Claim = {
      ...target,
      paymentFile: null,
      timeline,
      updatedByName: actorName,
    };
    setClaims((prev) => prev.map((c) => (c.id === claimId ? updatedClaim : c)));
    if (workspaceTarget) {
      void updateClaimPaymentFileInCloud(workspaceTarget, updatedClaim, actorName)
        .then(handleAttachmentSyncResult)
        .catch((err) => syncErrorToast('Remover comprovante', err));
    }
    showToast('Comprovante de pagamento removido.', 'info');
  };

  const handleAddPhotosToClaim = (claimId: string, newPhotos: ClaimPhoto[]) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target || newPhotos.length === 0) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    const actorName = userProfile.displayName || undefined;
    const timeline = Array.isArray(target.timeline) ? [...target.timeline] : [];
    timeline.unshift({
      at: formatNowTimestampBR(),
      text: `${newPhotos.length} foto(s) de evidência adicionada(s).`,
    });
    const updatedClaim: Claim = {
      ...target,
      photos: [...(Array.isArray(target.photos) ? target.photos : []), ...newPhotos],
      timeline,
      updatedByName: actorName,
    };
    setClaims((prev) => prev.map((c) => (c.id === claimId ? updatedClaim : c)));
    if (workspaceTarget) {
      void updateClaimPhotosInCloud(workspaceTarget, updatedClaim, actorName)
        .then(handleAttachmentSyncResult)
        .catch((err) => syncErrorToast('Enviar fotos', err));
    }
    showToast(`${newPhotos.length} foto(s) adicionada(s) e sincronizada(s)!`, 'success');
  };

  const handleRemovePhotoFromClaim = (claimId: string, photoId: string) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    const actorName = userProfile.displayName || undefined;
    const timeline = Array.isArray(target.timeline) ? [...target.timeline] : [];
    timeline.unshift({
      at: formatNowTimestampBR(),
      text: 'Foto de evidência removida.',
    });
    const updatedClaim: Claim = {
      ...target,
      photos: (target.photos || []).filter((p) => p.id !== photoId),
      timeline,
      updatedByName: actorName,
    };
    setClaims((prev) => prev.map((c) => (c.id === claimId ? updatedClaim : c)));
    if (workspaceTarget) {
      void updateClaimPhotosInCloud(workspaceTarget, updatedClaim, actorName).catch((err) =>
        syncErrorToast('Remover foto', err)
      );
    }
    showToast('Foto removida da tratativa.', 'info');
  };

  const handleRequestDeleteClaim = (claimId: string, reason: string) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target || !firebaseUser) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    const requesterName =
      userProfile.displayName || firebaseUser.email || 'Membro da equipe';
    const requestedAt = formatNowTimestampBR();
    const safeReason = reason.trim();
    const timeline = Array.isArray(target.timeline) ? [...target.timeline] : [];
    timeline.unshift({
      at: requestedAt,
      text: safeReason
        ? `Exclusão solicitada por ${requesterName}: "${safeReason}".`
        : `Exclusão solicitada por ${requesterName} (aguardando ADM).`,
    });

    setClaims((prev) =>
      prev.map((c) =>
        c.id === claimId
          ? {
              ...c,
              deleteRequested: true,
              deleteRequestReason: safeReason,
              deleteRequestedByUid: firebaseUser.uid,
              deleteRequestedByName: requesterName,
              deleteRequestedAt: requestedAt,
              timeline,
              updatedByName: requesterName,
            }
          : c
      )
    );

    if (workspaceTarget) {
      void requestClaimDeletionInCloud(
        workspaceTarget,
        claimId,
        safeReason,
        firebaseUser.uid,
        requesterName,
        requestedAt,
        timeline,
        requesterName
      ).catch((err) => syncErrorToast('Solicitar exclusão', err));
    }

    showToast(
      `Solicitação de exclusão enviada ao administrador da equipe.`,
      'info'
    );
  };

  const handleClearDeleteRequest = (
    claimId: string,
    isAdminReject: boolean
  ) => {
    const target = claims.find((c) => c.id === claimId);
    if (!target) return;
    if (!canEditClaim(target)) {
      warnReadOnlyStore(target.storeName);
      return;
    }
    const actorName = userProfile.displayName || undefined;
    const timeline = Array.isArray(target.timeline) ? [...target.timeline] : [];
    timeline.unshift({
      at: formatNowTimestampBR(),
      text: isAdminReject
        ? `Solicitação de exclusão recusada por ${actorName || 'ADM'}.`
        : `Solicitação de exclusão cancelada por ${actorName || 'solicitante'}.`,
    });

    setClaims((prev) =>
      prev.map((c) =>
        c.id === claimId
          ? {
              ...c,
              deleteRequested: false,
              deleteRequestReason: '',
              deleteRequestedByUid: '',
              deleteRequestedByName: '',
              deleteRequestedAt: '',
              timeline,
              updatedByName: actorName,
            }
          : c
      )
    );

    if (workspaceTarget) {
      void clearClaimDeletionRequestInCloud(
        workspaceTarget,
        claimId,
        timeline,
        actorName
      ).catch((err) => syncErrorToast('Atualizar solicitação de exclusão', err));
    }

    showToast(
      isAdminReject
        ? `Solicitação de exclusão recusada por ${actorName || 'ADM'}.`
        : 'Solicitação de exclusão cancelada.',
      'info'
    );
  };

  const handleDeleteClaim = (claimId: string) => {
    if (!canDeleteClaimsDirectly) {
      showToast(
        'Somente o administrador da equipe pode excluir tratativas. Envie uma solicitação de exclusão.',
        'warning'
      );
      return;
    }
    const target = claims.find((c) => c.id === claimId);
    if (!target) return;
    const actorName = userProfile.displayName || firebaseUser?.email || 'ADM';

    // Cancel any existing pending delete timer for the same claim
    const prevTimer = pendingDeleteTimersRef.current.get(claimId);
    if (prevTimer) {
      window.clearTimeout(prevTimer);
      pendingDeleteTimersRef.current.delete(claimId);
    }

    setClaims((prev) => prev.filter((c) => c.id !== claimId));
    setDetailClaimId((curr) => (curr === claimId ? null : curr));

    const commitDelete = () => {
      pendingDeleteTimersRef.current.delete(claimId);
      if (!workspaceTarget) return;
      void deleteClaimFromCloud(workspaceTarget, claimId)
        .then((res) => {
          if (res.failedAttachments > 0) {
            showToast(
              `Tratativa removida, mas ${res.failedAttachments} anexo(s) não puderam ser limpos na nuvem.`,
              'warning'
            );
          }
        })
        .catch((err) => {
          setClaims((prev) =>
            prev.some((c) => c.id === target.id) ? prev : [target, ...prev]
          );
          syncErrorToast('Remover tratativa', err);
        });
    };

    if (workspaceTarget) {
      const timerId = window.setTimeout(commitDelete, 5200);
      pendingDeleteTimersRef.current.set(claimId, timerId);
    }

    const undoDelete = () => {
      const activeTimer = pendingDeleteTimersRef.current.get(claimId);
      if (activeTimer) {
        window.clearTimeout(activeTimer);
        pendingDeleteTimersRef.current.delete(claimId);
      }
      setClaims((prev) =>
        prev.some((c) => c.id === target.id) ? prev : [target, ...prev]
      );
      showToast(`Exclusão de ${target.protocol} desfeita.`, 'info');
    };

    if (target.deleteRequested) {
      showToast(
        `Exclusão de ${target.protocol} autorizada por ${actorName} (solicitada por ${target.deleteRequestedByName || 'membro'}).`,
        'success',
        { action: { label: 'Desfazer', onClick: undoDelete } }
      );
    } else {
      showToast(`Tratativa ${target.protocol} removida.`, 'info', {
        action: { label: 'Desfazer', onClick: undoDelete },
      });
    }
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
        claim.storeName || 'Loja Principal'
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
    const actorName = userProfile.displayName || undefined;
    const updatedClaims: Claim[] = [];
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
          const next = { ...c, timeline, updatedByName: actorName };
          updatedClaims.push(next);
          return next;
        }
        return c;
      })
    );
    if (workspaceTarget && updatedClaims.length > 0) {
      void Promise.all(
        updatedClaims.map((uc) =>
          updateClaimStatusInCloud(workspaceTarget, uc.id, uc.status, uc.timeline, actorName)
        )
      ).catch((err) => syncErrorToast('Registrar cobrança em lote', err));
    }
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

  const logSelectedBatchCharge = (brandClaimIds: string[], channelLabel: string) => {
    const idSet = new Set(brandClaimIds);
    const actorName = userProfile.displayName || undefined;
    const updatedClaims: Claim[] = [];
    setClaims((prev) =>
      prev.map((c) => {
        if (idSet.has(c.id)) {
          const timeline = Array.isArray(c.timeline) ? [...c.timeline] : [];
          timeline.unshift({
            at: formatNowTimestampBR(),
            text: `Cobrança agrupada (seleção) enviada via ${channelLabel}.`,
          });
          const next = { ...c, timeline, updatedByName: actorName };
          updatedClaims.push(next);
          return next;
        }
        return c;
      })
    );
    if (workspaceTarget && updatedClaims.length > 0) {
      void Promise.all(
        updatedClaims.map((uc) =>
          updateClaimStatusInCloud(workspaceTarget, uc.id, uc.status, uc.timeline, actorName)
        )
      ).catch((err) => syncErrorToast('Registrar cobrança agrupada', err));
    }
  };

  const handleCopySelectedBrandCharge = (
    _brandId: string,
    brandClaimIds: string[],
    msg: string
  ) => {
    void copyTextToClipboard(msg);
    logSelectedBatchCharge(brandClaimIds, 'E-mail / Portal (copiado)');
    showToast('Mensagem da marca copiada!', 'success');
  };

  const handleSendSelectedBrandWhatsApp = (
    brandId: string,
    brandClaimIds: string[],
    msg: string
  ) => {
    const brand = getBrandById(brands, brandId);
    const rawPhone = (brand.whatsapp || '').replace(/\D/g, '');
    logSelectedBatchCharge(brandClaimIds, `WhatsApp (${brand.whatsapp || 'sem número'})`);

    if (rawPhone.length >= 10) {
      const fullPhone = rawPhone.startsWith('55') ? rawPhone : `55${rawPhone}`;
      openExternalLinkSafe(`https://wa.me/${fullPhone}?text=${encodeURIComponent(msg)}`);
      showToast(`Abrindo WhatsApp de ${brand.name}...`, 'success');
    } else {
      void copyTextToClipboard(msg);
      showToast(`${brand.name} sem WhatsApp cadastrado. Mensagem copiada!`, 'info');
    }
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
      const actorName = userProfile.displayName || undefined;
      const nextPhysical = params.carrier.toLowerCase().includes('rep')
        ? 'Coletado pelo representante'
        : 'Enviado via transportadora / Correios';

      const updatedManifestClaims = claims
        .filter((c) => params.selectedIds.includes(c.id))
        .map((c) => {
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
            updatedByName: actorName,
          };
        });

      const updatedMap = new Map(updatedManifestClaims.map((uc) => [uc.id, uc]));
      setClaims((prev) => prev.map((c) => updatedMap.get(c.id) || c));

      if (workspaceTarget) {
        const target = workspaceTarget;
        void Promise.all(
          updatedManifestClaims.map((uc) => saveClaimToCloud(target, uc, true, actorName))
        ).catch((err) => syncErrorToast('Atualizar coleta no romaneio', err));
      }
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

  const handleSaveCreditUsage = (
    payload: Omit<CreditUsage, 'id'>,
    editingId?: string | null
  ) => {
    if (editingId) {
      const updatedUsage: CreditUsage = { id: editingId, ...payload };
      setCreditUsages((prev) =>
        prev.map((u) => (u.id === editingId ? updatedUsage : u))
      );
      if (workspaceTarget) {
        void saveCreditUsageToCloud(workspaceTarget, updatedUsage, true).catch((err) =>
          syncErrorToast('Atualizar abatimento', err)
        );
      }
      showToast(
        `Abatimento de ${formatCurrency(payload.amount)} atualizado com sucesso!`,
        'success'
      );
    } else {
      const newUsage: CreditUsage = { id: `cred-${Date.now()}`, ...payload };
      setCreditUsages((prev) => [newUsage, ...prev]);
      if (workspaceTarget) {
        void saveCreditUsageToCloud(workspaceTarget, newUsage, false).catch((err) =>
          syncErrorToast('Salvar abatimento', err)
        );
      }
      showToast(
        `Abatimento de ${formatCurrency(payload.amount)} registrado na carteira de créditos!`,
        'success'
      );
    }
    setCreditUsageModalState({
      isOpen: false,
      preselectedBrandId: null,
      editingUsage: null,
    });
  };

  const handleDeleteCreditUsage = (usageId: string) => {
    if (!canDeleteClaimsDirectly) {
      showToast(
        'Somente o administrador da equipe pode remover abatimentos.',
        'warning'
      );
      return;
    }
    const prevUsage = creditUsages.find((u) => u.id === usageId);
    if (!prevUsage) return;
    setCreditUsages((prev) => prev.filter((u) => u.id !== usageId));
    if (workspaceTarget) {
      void deleteCreditUsageFromCloud(workspaceTarget, usageId)
        .then(() => {
          showToast('Lançamento de abatimento removido.', 'info');
        })
        .catch((err) => {
          setCreditUsages((prev) =>
            prev.some((u) => u.id === prevUsage.id) ? prev : [prevUsage, ...prev]
          );
          syncErrorToast('Remover abatimento', err);
        });
    } else {
      showToast('Lançamento de abatimento removido.', 'info');
    }
  };

  const persistWorkspaceStores = (nextStores: string[]) => {
    if (!firebaseUser?.uid) return;
    if (userProfile.activeTeamId) {
      void updateTeamStoresInCloud(userProfile.activeTeamId, nextStores).catch((err) =>
        syncErrorToast('Atualizar lojas da equipe', err)
      );
    } else {
      setUserProfile((prev) => ({ ...prev, stores: nextStores }));
      void updateUserProfileInCloud(firebaseUser.uid, { stores: nextStores }).catch((err) =>
        syncErrorToast('Atualizar lojas', err)
      );
    }
  };

  const handleAddStore = (name: string) => {
    if (!canDeleteClaimsDirectly) {
      showToast('Somente administradores da equipe podem adicionar lojas.', 'warning');
      return;
    }
    if (stores.some((s) => s.toLowerCase() === name.toLowerCase())) {
      showToast('Esta loja/filial já está cadastrada.', 'warning');
      return;
    }
    const nextStores = [...stores, name];
    setStores(nextStores);
    persistWorkspaceStores(nextStores);
    showToast(`Loja "${name}" adicionada!`, 'success');
  };

  const handleRenameStore = (oldName: string, newName: string) => {
    if (!canDeleteClaimsDirectly) {
      showToast('Somente administradores da equipe podem renomear lojas.', 'warning');
      return;
    }
    const cleanNew = newName.trim().slice(0, 80);
    if (!cleanNew || cleanNew === oldName) return;
    if (
      stores.some(
        (s) => s.toLowerCase() === cleanNew.toLowerCase() && s !== oldName
      )
    ) {
      showToast('Já existe uma loja/filial com este nome.', 'warning');
      return;
    }
    const exists = stores.includes(oldName);
    const nextStores = exists
      ? stores.map((s) => (s === oldName ? cleanNew : s))
      : [...stores, cleanNew];
    setStores(nextStores);
    persistWorkspaceStores(nextStores);

    if (userProfile.storeName === oldName) {
      setUserProfile((prev) => ({ ...prev, storeName: cleanNew }));
      if (firebaseUser?.uid) {
        void updateUserProfileInCloud(firebaseUser.uid, { storeName: cleanNew }).catch((err) =>
          syncErrorToast('Atualizar loja padrão do perfil', err)
        );
      }
    }

    const oldNorm = oldName.trim().toLowerCase();
    const affectedClaims = claims.filter(
      (c) => ((c.storeName || 'Loja Principal').trim() || 'Loja Principal').toLowerCase() === oldNorm
    );
    if (affectedClaims.length > 0) {
      const affectedIdSet = new Set(affectedClaims.map((c) => c.id));
      setClaims((prev) =>
        prev.map((c) => (affectedIdSet.has(c.id) ? { ...c, storeName: cleanNew } : c))
      );
      if (workspaceTarget) {
        void migrateClaimsStoreNameInCloud(
          workspaceTarget,
          affectedClaims.map((c) => c.id),
          cleanNew
        ).catch((err) => syncErrorToast('Atualizar loja nas tratativas', err));
      }
    }

    if (teamInfo && userProfile.activeTeamId) {
      const affectedMembers = teamMembers.filter(
        (m) =>
          Array.isArray(m.allowedStores) &&
          m.allowedStores.some((s) => s.trim().toLowerCase() === oldNorm)
      );
      if (affectedMembers.length > 0) {
        setTeamMembers((prev) =>
          prev.map((m) =>
            Array.isArray(m.allowedStores) &&
            m.allowedStores.some((s) => s.trim().toLowerCase() === oldNorm)
              ? {
                  ...m,
                  allowedStores: m.allowedStores.map((s) =>
                    s.trim().toLowerCase() === oldNorm ? cleanNew : s
                  ),
                }
              : m
          )
        );
        affectedMembers.forEach((m) => {
          const nextAllowed = (m.allowedStores || []).map((s) =>
            s.trim().toLowerCase() === oldNorm ? cleanNew : s
          );
          void updateTeamMemberStoresInCloud(teamInfo.id, m.uid, nextAllowed).catch(() => {
            // Best-effort sync
          });
        });
      }
    }

    showToast(`Loja "${oldName}" renomeada para "${cleanNew}"!`, 'success');
  };

  const handleRemoveStore = (name: string) => {
    if (!canDeleteClaimsDirectly) {
      showToast('Somente administradores da equipe podem remover lojas.', 'warning');
      return;
    }
    const filtered = stores.filter((s) => s !== name);
    const nextStores = filtered.length > 0 ? filtered : ['Loja Principal'];
    setStores(nextStores);
    persistWorkspaceStores(nextStores);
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
        const result = parseBackupJsonText(String(ev.target?.result || ''));
        const prevBrands = brands;
        const prevClaims = claims;
        const prevStores = stores;
        const prevUsages = creditUsages;

        setBrands(result.brands);
        setClaims(result.claims);
        setStores(result.stores);
        setCreditUsages(result.creditUsages);

        if (workspaceTarget) {
          void syncLocalWorkspaceToCloud(
            workspaceTarget,
            result.brands,
            result.claims,
            result.creditUsages,
            userProfile.displayName
          )
            .then(() => persistWorkspaceStores(result.stores))
            .then(() => {
              const extra =
                result.warnings.length > 0
                  ? ` (${result.warnings.length} item(ns) ignorado(s): ${result.warnings[0]})`
                  : '';
              showToast(
                `Backup restaurado: ${result.brands.length} marca(s) e ${result.claims.length} tratativa(s).${extra}`,
                result.warnings.length > 0 ? 'warning' : 'success'
              );
            })
            .catch((err) => {
              setBrands(prevBrands);
              setClaims(prevClaims);
              setStores(prevStores);
              setCreditUsages(prevUsages);
              syncErrorToast('Sincronizar backup', err);
            });
        } else {
          showToast(
            `Backup restaurado: ${result.brands.length} marca(s) e ${result.claims.length} tratativa(s).`,
            result.warnings.length > 0 ? 'warning' : 'success'
          );
        }
      } catch (err) {
        const msg =
          err instanceof Error
            ? err.message
            : 'Não foi possível ler o arquivo JSON.';
        showToast(msg, 'error', { durationMs: 5600 });
      }
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleImportSetaCsv = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const result = parseSetaCsvText(
          String(ev.target?.result || ''),
          brands,
          stores,
          claims.length,
          formatNowTimestampBR()
        );

        if (result.importedClaims.length === 0) {
          const detail = result.skippedLines[0] || 'Verifique o cabeçalho e as colunas.';
          showToast(`Nenhuma tratativa válida importada. ${detail}`, 'warning', {
            durationMs: 6000,
          });
          return;
        }

        const prevStores = stores;
        const prevBrands = brands;
        const prevClaims = claims;

        setStores(result.nextStores);
        setBrands(result.nextBrands);
        setClaims((prev) => [...result.importedClaims, ...prev]);

        if (workspaceTarget) {
          void syncLocalWorkspaceToCloud(
            workspaceTarget,
            result.nextBrands,
            result.importedClaims,
            [],
            userProfile.displayName
          )
            .then(() => persistWorkspaceStores(result.nextStores))
            .then(() => {
              const warningNote =
                result.skippedLines.length > 0
                  ? ` (${result.skippedLines.length} aviso(s), ex: ${result.skippedLines[0]})`
                  : '';
              showToast(
                `${result.importedClaims.length} tratativa(s) importada(s) da planilha SETA.${warningNote}`,
                result.skippedLines.length > 0 ? 'warning' : 'success',
                result.skippedLines.length > 0 ? { durationMs: 6000 } : undefined
              );
            })
            .catch((err) => {
              setStores(prevStores);
              setBrands(prevBrands);
              setClaims(prevClaims);
              syncErrorToast('Sincronizar importação CSV', err);
            });
        } else {
          showToast(
            `${result.importedClaims.length} tratativa(s) importada(s) da planilha SETA.`,
            result.skippedLines.length > 0 ? 'warning' : 'success'
          );
        }
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : 'Erro ao processar planilha CSV.';
        showToast(msg, 'error', { durationMs: 5600 });
      }
    };
    reader.readAsText(file, 'UTF-8');
    e.target.value = '';
  };

  const handleConfirmResetAll = () => {
    const prevClaims = [...claims];
    const prevBrands = [...brands];
    const prevUsages = [...creditUsages];
    const prevStores = [...stores];

    setBrands([]);
    setClaims([]);
    setStores(['Loja Principal']);
    setCreditUsages([]);
    setIsResetModalOpen(false);

    if (workspaceTarget) {
      const target = workspaceTarget;
      void (async () => {
        const usageResults = await Promise.allSettled(
          prevUsages.map((u) => deleteCreditUsageFromCloud(target, u.id))
        );
        const claimResults = await Promise.allSettled(
          prevClaims.map((c) => deleteClaimFromCloud(target, c.id))
        );
        const brandResults = await Promise.allSettled(
          prevBrands.map((b) => deleteBrandFromCloud(target, b.id))
        );

        const failedUsages = prevUsages.filter(
          (_, idx) => usageResults[idx].status === 'rejected'
        );
        const failedClaims = prevClaims.filter(
          (_, idx) => claimResults[idx].status === 'rejected'
        );
        const failedBrands = prevBrands.filter(
          (_, idx) => brandResults[idx].status === 'rejected'
        );

        const totalFailed =
          failedUsages.length + failedClaims.length + failedBrands.length;

        if (totalFailed > 0) {
          setCreditUsages(failedUsages);
          setClaims(failedClaims);
          setBrands(failedBrands);
          setStores(prevStores);
          showToast(
            `Não foi possível apagar ${totalFailed} registro(s) na nuvem. Os itens restantes foram mantidos na tela.`,
            'error',
            { durationMs: 6000 }
          );
          return;
        }

        try {
          persistWorkspaceStores(['Loja Principal']);
        } catch {
          // Store reset fallback
        }
        showToast('Todos os dados deste espaço foram zerados.', 'info');
      })();
    } else {
      showToast('Todos os dados deste espaço foram zerados.', 'info');
    }
  };

  const handleToggleTheme = () => {
    const nextTheme: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(nextTheme);
    setUserProfile((prev) => ({ ...prev, theme: nextTheme }));
    if (firebaseUser?.uid) {
      void updateUserProfileInCloud(firebaseUser.uid, { theme: nextTheme }).catch(() => {
        // Silent fallback on theme toggle
      });
    }
  };

  const handleSaveUserProfile = async (patch: {
    displayName: string;
    storeName: string;
    roleTitle: string;
    photoUrl?: string;
  }) => {
    const prevProfile = userProfile;
    const prevTeamMembers = teamMembers;
    setUserProfile((prev) => ({ ...prev, ...patch }));
    if (teamInfo?.id && firebaseUser?.uid) {
      setTeamMembers((prev) =>
        prev.map((m) =>
          m.uid === firebaseUser.uid
            ? {
                ...m,
                displayName: patch.displayName,
                ...(patch.photoUrl !== undefined ? { photoUrl: patch.photoUrl } : {}),
              }
            : m
        )
      );
    }
    if (firebaseUser?.uid) {
      try {
        await updateUserProfileInCloud(firebaseUser.uid, patch);
        if (teamInfo?.id) {
          void updateTeamMemberProfileInCloud(teamInfo.id, firebaseUser.uid, {
            displayName: patch.displayName,
            ...(patch.photoUrl !== undefined ? { photoUrl: patch.photoUrl } : {}),
          }).catch(() => {
            // Best-effort team card sync
          });
        }
        showToast('Perfil da conta atualizado!', 'success');
      } catch (err) {
        setUserProfile(prevProfile);
        setTeamMembers(prevTeamMembers);
        syncErrorToast('Salvar perfil', err);
        throw err;
      }
    }
  };

  const handleMigrateLegacyToAccount = async () => {
    if (!workspaceTarget || !firebaseUser?.uid) return;
    setIsSyncingCloud(true);
    try {
      const legacyState = await loadAppState();
      const mergedBrands = [...brands];
      legacyState.brands.forEach((lb) => {
        if (!mergedBrands.some((b) => b.id === lb.id)) mergedBrands.push(lb);
      });
      const mergedClaims = [...claims];
      legacyState.claims.forEach((lc) => {
        if (!mergedClaims.some((c) => c.id === lc.id)) mergedClaims.push(lc);
      });
      const mergedUsages = [...creditUsages];
      legacyState.creditUsages.forEach((lu) => {
        if (!mergedUsages.some((u) => u.id === lu.id)) mergedUsages.push(lu);
      });
      const mergedStores = Array.from(new Set([...stores, ...legacyState.stores]));

      await syncLocalWorkspaceToCloud(
        workspaceTarget,
        mergedBrands,
        mergedClaims,
        mergedUsages,
        userProfile.displayName
      );
      persistWorkspaceStores(mergedStores);

      setBrands(mergedBrands);
      setClaims(mergedClaims);
      setCreditUsages(mergedUsages);
      setStores(mergedStores);
      setHasLegacyLocalData(false);
      showToast('Dados locais importados e sincronizados na nuvem!', 'success');
    } catch (err) {
      syncErrorToast('Importar dados locais', err);
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleCreateTeam = async (teamName: string, migrateCurrent: boolean) => {
    if (!firebaseUser) return;
    const createdTeam = await createTeamWorkspace(
      firebaseUser,
      userProfile,
      teamName,
      migrateCurrent
        ? {
            brands,
            claims,
            creditUsages,
            stores,
          }
        : undefined
    );
    setTeamInfo(createdTeam);
    setUserProfile((prev) => ({ ...prev, activeTeamId: createdTeam.id }));
    showToast(
      `Equipe "${createdTeam.name}" criada! Código de convite: ${createdTeam.inviteCode}`,
      'success'
    );
  };

  const handleJoinTeam = async (inviteCode: string) => {
    if (!firebaseUser) return;
    const joined = await joinTeamByInviteCode(firebaseUser, userProfile, inviteCode);
    setUserProfile((prev) => ({ ...prev, activeTeamId: joined.teamId }));
    showToast(`Você entrou na equipe "${joined.teamName}"!`, 'success');
  };

  const handleRegenerateInviteCode = async () => {
    if (!firebaseUser || !teamInfo) return;
    if (!canDeleteClaimsDirectly) {
      showToast('Somente administradores da equipe podem gerar novo código de convite.', 'warning');
      return;
    }
    const newCode = await regenerateTeamInviteCode(teamInfo, teamInfo.ownerId || firebaseUser.uid);
    setTeamInfo((prev) => (prev ? { ...prev, inviteCode: newCode } : prev));
    showToast(`Novo código gerado: ${newCode}`, 'success');
  };

  const handleSwitchToPersonal = async () => {
    if (!firebaseUser) return;
    const updatedProfile: UserProfileData = { ...userProfile, activeTeamId: '' };
    await updateUserProfileInCloud(firebaseUser.uid, { activeTeamId: '' });
    setUserProfile(updatedProfile);
    setTeamInfo(null);
    setTeamMembers([]);
    setIsSyncingCloud(true);
    try {
      await hydratePersonalWorkspace(firebaseUser, updatedProfile);
      showToast('Alternado para seu espaço pessoal.', 'info');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleUpdateTeamMemberRole = async (
    memberUid: string,
    role: 'admin' | 'member'
  ) => {
    if (!firebaseUser || !teamInfo) return;
    const targetMember = teamMembers.find((m) => m.uid === memberUid);
    if (!targetMember || targetMember.role === 'owner') return;
    await updateTeamMemberRole(teamInfo.id, memberUid, role);
    setTeamMembers((prev) =>
      prev.map((m) => (m.uid === memberUid ? { ...m, role } : m))
    );
    showToast(
      role === 'admin'
        ? `${targetMember.displayName} agora é administrador da equipe!`
        : `Permissão de administrador removida de ${targetMember.displayName}.`,
      'success'
    );
  };

  const handleUpdateTeamMemberStores = async (
    memberUid: string,
    allowedStores: string[]
  ) => {
    if (!firebaseUser || !teamInfo) return;
    const targetMember = teamMembers.find((m) => m.uid === memberUid);
    if (!targetMember || targetMember.role === 'owner') return;
    const cleaned = Array.from(new Set(allowedStores.map((s) => s.trim()).filter(Boolean)));
    const prevMembers = teamMembers;
    setTeamMembers((prev) =>
      prev.map((m) =>
        m.uid === memberUid
          ? { ...m, allowedStores: cleaned.length > 0 ? cleaned : undefined }
          : m
      )
    );
    try {
      await updateTeamMemberStoresInCloud(teamInfo.id, memberUid, cleaned);
      showToast(
        cleaned.length > 0
          ? `${targetMember.displayName} agora tem acesso exclusivo a: ${cleaned.join(', ')}.`
          : `${targetMember.displayName} agora tem acesso a todas as lojas da equipe.`,
        'success'
      );
    } catch (err) {
      setTeamMembers(prevMembers);
      throw err;
    }
  };

  const handleLeaveTeamWithCode = async (authCode: string) => {
    if (!firebaseUser || !teamInfo) return;
    await leaveTeamWithAuthCode(teamInfo.id, firebaseUser.uid, authCode);
    const updatedProfile: UserProfileData = { ...userProfile, activeTeamId: '' };
    setUserProfile(updatedProfile);
    setTeamInfo(null);
    setTeamMembers([]);
    setIsSyncingCloud(true);
    try {
      await hydratePersonalWorkspace(firebaseUser, updatedProfile);
      showToast('Você saiu da equipe compartilhada com autorização.', 'info');
    } finally {
      setIsSyncingCloud(false);
    }
  };

  const handleRemoveTeamMember = async (memberUid: string) => {
    if (!firebaseUser || !teamInfo) return;
    const targetMember = teamMembers.find((m) => m.uid === memberUid);
    if (memberUid !== firebaseUser.uid) {
      if (!canDeleteClaimsDirectly) {
        showToast('Somente administradores da equipe podem remover colaboradores.', 'warning');
        return;
      }
      if (!isWorkspaceOwner && targetMember && targetMember.role !== 'member') {
        showToast('Somente o proprietário pode remover outros administradores.', 'warning');
        return;
      }
    }
    await removeTeamMember(teamInfo.id, memberUid, firebaseUser.uid);
    if (memberUid === firebaseUser.uid) {
      const updatedProfile: UserProfileData = { ...userProfile, activeTeamId: '' };
      setUserProfile(updatedProfile);
      setTeamInfo(null);
      setTeamMembers([]);
      setIsSyncingCloud(true);
      try {
        await hydratePersonalWorkspace(firebaseUser, updatedProfile);
        showToast('Você saiu da equipe compartilhada.', 'info');
      } finally {
        setIsSyncingCloud(false);
      }
    } else {
      showToast('Colaborador removido da equipe.', 'info');
    }
  };

  const handleSignOutUser = async () => {
    try {
      await signOut(auth);
      showToast('Você saiu da sua conta com segurança.', 'info');
    } catch {
      showToast('Não foi possível encerrar a sessão.', 'error');
    }
  };

  const handleVerifiedRefresh = async () => {
    if (!unverifiedUser) return;
    await unverifiedUser.reload();
    const refreshed = auth.currentUser;
    if (refreshed && refreshed.emailVerified) {
      await refreshed.getIdToken(true);
      setUnverifiedUser(null);
      setFirebaseUser(refreshed);
      showToast('E-mail confirmado! Bem-vindo ao painel.', 'success');
    } else {
      showToast('E-mail ainda não confirmado. Verifique sua caixa de entrada.', 'warning');
    }
  };

  // ==================== AUTH GATE VIEWS ====================
  if (!isFirebaseConfigured || firebaseInitError || !auth) {
    return (
      <>
        <div className="ambient-canvas" aria-hidden="true">
          <div className="orb orb-1" />
          <div className="orb orb-2" />
          <div className="orb orb-3" />
        </div>
        <div className="min-h-[100dvh] flex items-center justify-center p-6">
          <div className="liquid-glass-modal max-w-lg w-full p-7 space-y-4 text-center">
            <BrandLogo className="w-12 h-12 mx-auto drop-shadow-md" />
            <h1 className="text-lg font-bold text-slate-900 dark:text-white">
              Configuração do Firebase pendente
            </h1>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              {firebaseInitError ||
                'Não foi possível conectar ao Firebase neste ambiente.'}
            </p>
            <div className="text-left p-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-300/35 dark:border-white/10 text-[11px] font-mono text-slate-700 dark:text-slate-200 space-y-1">
              <p className="font-sans font-bold text-xs mb-1.5">
                Variáveis necessárias na Vercel / Netlify (Environment variables):
              </p>
              <p>VITE_FIREBASE_API_KEY</p>
              <p>VITE_FIREBASE_AUTH_DOMAIN</p>
              <p>VITE_FIREBASE_PROJECT_ID</p>
              <p>VITE_FIREBASE_STORAGE_BUCKET</p>
              <p>VITE_FIREBASE_MESSAGING_SENDER_ID</p>
              <p>VITE_FIREBASE_APP_ID</p>
              <p>VITE_FIREBASE_FIRESTORE_DATABASE_ID</p>
            </div>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="apple-btn-primary px-5 py-2.5 text-xs font-semibold"
            >
              Tentar Novamente
            </button>
          </div>
        </div>
      </>
    );
  }

  if (!authReady) {
    return (
      <>
        <div className="ambient-canvas" aria-hidden="true">
          <div className="orb orb-1" />
          <div className="orb orb-2" />
          <div className="orb orb-3" />
        </div>
        <div className="min-h-[100dvh] flex items-center justify-center p-6">
          <div className="liquid-glass px-8 py-7 flex flex-col items-center gap-3 text-center w-full max-w-xs">
            <BrandLogo className="w-12 h-12 drop-shadow-md" />
            <p className="text-sm font-bold text-slate-900 dark:text-white">
              Carregando sessão do usuário...
            </p>
            <div className="w-full h-1.5 rounded-full skeleton-shimmer mt-1" />
          </div>
        </div>
      </>
    );
  }

  if (!firebaseUser) {
    return (
      <>
        <div className="ambient-canvas" aria-hidden="true">
          <div className="orb orb-1" />
          <div className="orb orb-2" />
          <div className="orb orb-3" />
        </div>
        <ToastContainer toasts={toasts} onDismiss={dismissToast} />
        <OfflineIndicator />
        <LoginScreen
          theme={theme}
          onToggleTheme={handleToggleTheme}
          unverifiedUser={unverifiedUser}
          onRegistrationMeta={(meta) => {
            registrationMetaRef.current = meta;
          }}
          onVerifiedRefresh={handleVerifiedRefresh}
          onNotify={showToast}
          externalFeedback={externalAuthFeedback}
          onClearExternalFeedback={() => setExternalAuthFeedback(null)}
          initialResetOobCode={pendingResetOobCode}
          onResetOobCodeDone={() => setPendingResetOobCode(null)}
        />
      </>
    );
  }

  return (
    <>
      {/* Ambient Refraction Orbs */}
      <div className="ambient-canvas" aria-hidden="true">
        <div className="orb orb-1" />
        <div className="orb orb-2" />
        <div className="orb orb-3" />
      </div>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
      <OfflineIndicator />

      <Header
        activeTab={activeTab}
        onSwitchTab={setActiveTab}
        approvedCount={approvedCount}
        brandsCount={brands.length}
        theme={theme}
        userProfile={userProfile}
        activeTeamName={teamInfo?.name || null}
        pendingDeleteRequestsCount={
          canDeleteClaimsDirectly ? pendingDeleteRequestsCount : 0
        }
        pendingDeleteRequests={
          canDeleteClaimsDirectly ? pendingDeleteRequestItems : []
        }
        onOpenPendingDeleteRequests={() => {
          setActiveTab('dashboard');
          setFocusDeleteRequestsNonce((n) => n + 1);
        }}
        onOpenDeleteRequestClaim={(id) => {
          setActiveTab('dashboard');
          setDetailClaimId(id);
        }}
        onToggleTheme={handleToggleTheme}
        onOpenAccountModal={() => setIsAccountModalOpen(true)}
        onOpenBrandModal={() => {
          setEditingBrandId(null);
          setIsBrandModalOpen(true);
        }}
        onOpenClaimModal={() => {
          setEditingClaimId(null);
          setDuplicateClaimDraft(null);
          setIsClaimModalOpen(true);
        }}
        onOpenShortcutsModal={() => setIsShortcutsModalOpen(true)}
        showDevOwnerButton={isGlobalDevOwner}
        isInspectingTeam={Boolean(inspectedTeamId && isGlobalDevOwner)}
        onOpenDevOwnerPanel={() => setIsDevOwnerModalOpen(true)}
      />

      <main className="max-w-[1440px] mx-auto px-3.5 sm:px-6 lg:px-8 py-4 sm:py-6 space-y-6">
        {inspectedTeamId && isGlobalDevOwner && (
          <div className="liquid-glass px-4 py-2.5 border border-sky-400/45 bg-sky-500/12 flex flex-wrap items-center justify-between gap-2 text-xs no-print">
            <div className="flex items-center gap-2 min-w-0 text-sky-900 dark:text-sky-100">
              <Eye className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
              <span className="truncate">
                Consultando painel da equipe:{' '}
                <strong>{teamInfo?.name || inspectedTeamName || inspectedTeamId}</strong>
              </span>
            </div>
            <button
              type="button"
              onClick={() => {
                setInspectedTeamId(null);
                setInspectedTeamName('');
                setStoreFilter('ALL');
                if (!userProfile.activeTeamId && firebaseUser) {
                  setTeamInfo(null);
                  setTeamMembers([]);
                  void hydratePersonalWorkspace(firebaseUser, userProfile);
                }
                showToast('Retornado ao seu painel principal.', 'info');
              }}
              className="apple-btn-secondary px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
            >
              <X className="w-3.5 h-3.5" />
              <span>Voltar ao meu painel</span>
            </button>
          </div>
        )}
        {activeTab === 'dashboard' && (
          <DashboardTab
            brands={brands}
            claims={claims}
            stores={visibleStores}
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
            activeClaimId={detailClaimId}
            onOpenClaimModal={() => {
              setEditingClaimId(null);
              setDuplicateClaimDraft(null);
              setIsClaimModalOpen(true);
            }}
            onOpenDetailModal={(id) => setDetailClaimId(id)}
            onOpenPickupManifestModal={() => {
              if (
                claims.filter(
                  (c) => c.status !== 'Recusada' && c.status !== 'Descarte'
                ).length === 0
              ) {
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
            onBulkStatusChange={handleBulkStatusChange}
            onOpenSelectedBatchCharge={(ids) => setSelectedBatchChargeIds(ids)}
            focusDeleteRequestsNonce={focusDeleteRequestsNonce}
            onNotify={showToast}
          />
        )}

        {activeTab === 'approved' && (
          <Suspense fallback={<LazyTabFallback />}>
            <ApprovedTab
              brands={brands}
              claims={claims}
              creditUsages={creditUsages}
              activeClaimId={detailClaimId}
              onNotify={showToast}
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
                  editingUsage: null,
                });
              }}
              onEditCreditUsage={(usage) => {
                setCreditUsageModalState({
                  isOpen: true,
                  preselectedBrandId: usage.brandId,
                  editingUsage: usage,
                });
              }}
              onDeleteCreditUsage={handleDeleteCreditUsage}
              canManageDeletes={canDeleteClaimsDirectly}
              onOpenDetailModal={(id) => setDetailClaimId(id)}
              onSendWhatsApp={handleSendWhatsApp}
              onPrintBoxLabel={handlePrintBoxLabel}
            />
          </Suspense>
        )}

        {activeTab === 'brands' && (
          <Suspense fallback={<LazyTabFallback />}>
            <BrandsTab
              brands={brands}
              claims={claims}
              creditUsages={creditUsages}
              onFilterDashboardByBrand={(brandId) => {
                setBrandFilter(brandId);
                setActiveTab('dashboard');
              }}
              onOpenBrandModal={() => {
                setEditingBrandId(null);
                setIsBrandModalOpen(true);
              }}
              onImportBrands={handleImportBrands}
              onEditBrand={(brandId) => {
                setEditingBrandId(brandId);
                setIsBrandModalOpen(true);
              }}
              onDeleteBrand={handleDeleteBrand}
              canManageDeletes={canDeleteClaimsDirectly}
              onOpenBatchChargeModal={(brandId) => setBatchChargeBrandId(brandId)}
              onNotify={showToast}
            />
          </Suspense>
        )}

        {activeTab === 'report' && (
          <Suspense fallback={<LazyTabFallback />}>
            <ReportTab
              brands={brands}
              claims={claims}
              stores={visibleStores}
              reportStatusFilter={reportStatusFilter}
              onReportStatusFilterChange={setReportStatusFilter}
              onNotify={showToast}
            />
          </Suspense>
        )}
      </main>

      {/* Modals */}
      <Suspense fallback={null}>
      <ClaimFormModal
        isOpen={isClaimModalOpen}
        editingClaim={editingClaim}
        brands={brands}
        claims={claims}
        stores={visibleStores}
        editableStores={editableStores}
        duplicateDraft={duplicateClaimDraft}
        newlyCreatedBrandId={newlyCreatedBrandId}
        onClose={() => {
          setIsClaimModalOpen(false);
          setEditingClaimId(null);
          setDuplicateClaimDraft(null);
          setNewlyCreatedBrandId(null);
        }}
        onOpenStoresModal={() => setIsStoresModalOpen(true)}
        onOpenBrandModal={() => {
          setEditingBrandId(null);
          setIsBrandModalOpen(true);
        }}
        onSubmit={handleClaimFormSubmit}
        onNotify={showToast}
      />

      <BrandFormModal
        isOpen={isBrandModalOpen}
        editingBrand={editingBrand}
        existingBrands={brands}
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
          const target = claims.find((c) => c.id === id);
          if (target && !canEditClaim(target)) {
            warnReadOnlyStore(target.storeName);
            return;
          }
          setDuplicateClaimDraft(null);
          setEditingClaimId(id);
          setIsClaimModalOpen(true);
        }}
        onDuplicate={handleDuplicateClaim}
        onDelete={handleDeleteClaim}
        canDeleteDirectly={canDeleteClaimsDirectly}
        canEditStore={detailClaim ? canEditClaim(detailClaim) : true}
        currentUserUid={firebaseUser?.uid}
        onRequestDelete={handleRequestDeleteClaim}
        onClearDeleteRequest={handleClearDeleteRequest}
        onQuickStatusChange={handleQuickStatusChange}
        onQuickPhysicalStatusChange={handleQuickPhysicalStatusChange}
        onQuickPaymentChange={handleQuickPaymentChange}
        onAttachNfd={handleAttachNfdToClaim}
        onAttachPaymentFile={handleAttachPaymentFileToClaim}
        onRemovePaymentFile={handleRemovePaymentFileFromClaim}
        onNavigatePrev={detailClaimIndex > 0 ? handleNavigateDetailPrev : undefined}
        onNavigateNext={
          detailClaimIndex >= 0 && detailClaimIndex < orderedDetailClaimIds.length - 1
            ? handleNavigateDetailNext
            : undefined
        }
        positionLabel={
          detailClaimIndex >= 0 && orderedDetailClaimIds.length > 1
            ? `${detailClaimIndex + 1} / ${orderedDetailClaimIds.length}`
            : undefined
        }
        onAddPhotos={handleAddPhotosToClaim}
        onRemovePhoto={handleRemovePhotoFromClaim}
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
        canManageStores={canDeleteClaimsDirectly}
        onClose={() => setIsStoresModalOpen(false)}
        onAddStore={handleAddStore}
        onRenameStore={handleRenameStore}
        onRemoveStore={handleRemoveStore}
      />

      <BatchChargeModal
        brand={batchChargeBrand}
        claims={claims}
        onClose={() => setBatchChargeBrandId(null)}
        onCopyMessage={handleCopyBatchCharge}
        onSendWhatsApp={handleSendBatchChargeWhatsApp}
      />

      <SelectedBatchChargeModal
        isOpen={selectedBatchChargeIds.length > 0}
        claimIds={selectedBatchChargeIds}
        claims={claims}
        brands={brands}
        onClose={() => setSelectedBatchChargeIds([])}
        onCopyBrandMessage={handleCopySelectedBrandCharge}
        onSendBrandWhatsApp={handleSendSelectedBrandWhatsApp}
        onNotify={showToast}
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
        editingUsage={creditUsageModalState.editingUsage}
        brands={brands}
        claims={claims}
        creditUsages={creditUsages}
        onClose={() =>
          setCreditUsageModalState({
            isOpen: false,
            preselectedBrandId: null,
            editingUsage: null,
          })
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
            const { payload, editingId, keepOpenForNext } = pendingDuplicateSave;
            setPendingDuplicateSave(null);
            commitSaveClaim(payload, editingId, keepOpenForNext);
          }
        }}
      />

      <DevProfileModal
        isOpen={isDevProfileModalOpen}
        devProfile={devProfile}
        onClose={() => setIsDevProfileModalOpen(false)}
        onSave={(nextProfile) => {
          setDevProfile(nextProfile);
          setIsDevProfileModalOpen(false);
          showToast(`Perfil GitHub (@${nextProfile.githubUser}) e Selo Dev atualizados!`, 'success');
        }}
      />

      <UserAccountModal
        isOpen={isAccountModalOpen}
        userProfile={userProfile}
        stores={stores}
        hasLegacyLocalData={hasLegacyLocalData}
        isSyncingCloud={isSyncingCloud}
        teamInfo={teamInfo}
        teamMembers={teamMembers}
        isAdmin={canDeleteClaimsDirectly}
        pendingDeleteRequestsCount={
          canDeleteClaimsDirectly ? pendingDeleteRequestsCount : 0
        }
        onOpenStoresModal={
          canDeleteClaimsDirectly ? () => setIsStoresModalOpen(true) : undefined
        }
        onOpenPendingDeleteRequests={
          canDeleteClaimsDirectly
            ? () => {
                setIsAccountModalOpen(false);
                setActiveTab('dashboard');
                setFocusDeleteRequestsNonce((n) => n + 1);
              }
            : undefined
        }
        onNotify={showToast}
        onClose={() => setIsAccountModalOpen(false)}
        onSaveProfile={handleSaveUserProfile}
        onMigrateLegacyToAccount={handleMigrateLegacyToAccount}
        onCreateTeam={handleCreateTeam}
        onJoinTeam={handleJoinTeam}
        onRegenerateInviteCode={handleRegenerateInviteCode}
        onUpdateMemberRole={handleUpdateTeamMemberRole}
        onUpdateMemberStores={handleUpdateTeamMemberStores}
        canRenameStore={canDeleteClaimsDirectly}
        onRenameStore={handleRenameStore}
        onRemoveTeamMember={handleRemoveTeamMember}
        onLeaveTeamWithCode={handleLeaveTeamWithCode}
        onSwitchToPersonal={handleSwitchToPersonal}
        onSignOut={handleSignOutUser}
      />
      </Suspense>

      {/* Scroll to Top */}
      <button
        type="button"
        onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
        title="Voltar ao topo"
        aria-label="Voltar ao topo"
        className={`scroll-top-btn fixed bottom-[calc(4.75rem+env(safe-area-inset-bottom))] md:bottom-6 right-4 md:right-6 z-30 apple-btn-secondary w-10 h-10 md:w-auto md:h-auto md:px-3.5 md:py-2 text-xs font-semibold flex items-center justify-center gap-1.5 shadow-md transition-all duration-200 no-print ${
          showScrollTop
            ? 'opacity-100 translate-y-0'
            : 'opacity-0 pointer-events-none translate-y-3'
        }`}
      >
        <ArrowUp className="w-4 h-4 text-sky-600 dark:text-sky-400" />
        <span className="hidden md:inline">Topo</span>
      </button>

      {/* Single Print Target */}
      <div id="singlePrintDocumentContainer" className="hidden" />

      {/* Footer */}
      <footer className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-5 pb-24 md:pb-8 mt-6 border-t border-slate-200/80 dark:border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-500 dark:text-slate-400 no-print">
        <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
          <span className="font-medium text-slate-600 dark:text-slate-300">
            Tratativa de Indenizações
          </span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{saveLabel}</span>
        </div>

        <div className="relative">
          <button
            type="button"
            onClick={() => setIsDataMenuOpen((v) => !v)}
            aria-expanded={isDataMenuOpen}
            className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
          >
            <Database className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
            <span>Dados e backup</span>
            <ChevronDown
              className={`w-3.5 h-3.5 text-slate-400 transition-transform ${
                isDataMenuOpen ? 'rotate-180' : ''
              }`}
            />
          </button>

          {isDataMenuOpen && (
            <>
              <div
                aria-hidden="true"
                onClick={() => setIsDataMenuOpen(false)}
                className="fixed inset-0 z-20"
              />
              <div className="absolute right-0 bottom-full mb-2 z-30 w-56 liquid-glass-modal p-1.5 shadow-xl space-y-0.5 view-animate">
                <label
                  className="w-full px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer flex items-center gap-2 transition-colors"
                  title="Importar lote de tratativas de planilha CSV do SETA"
                >
                  <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span>Importar CSV (SETA)</span>
                  <input
                    type="file"
                    accept=".csv,text/csv"
                    className="hidden"
                    onChange={(e) => {
                      setIsDataMenuOpen(false);
                      void handleImportSetaCsv(e);
                    }}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setIsDataMenuOpen(false);
                    handleExportBackupJson();
                  }}
                  className="w-full px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 flex items-center gap-2 transition-colors text-left"
                >
                  <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                  <span>Exportar backup JSON</span>
                </button>
                <label className="w-full px-3 py-2 rounded-lg text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer flex items-center gap-2 transition-colors">
                  <Upload className="w-3.5 h-3.5 text-slate-500 dark:text-slate-400 shrink-0" />
                  <span>Restaurar backup JSON</span>
                  <input
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    onChange={(e) => {
                      setIsDataMenuOpen(false);
                      void handleImportBackupJson(e);
                    }}
                  />
                </label>
                <div className="my-1 border-t border-slate-200/80 dark:border-white/10" />
                <button
                  type="button"
                  onClick={() => {
                    setIsDataMenuOpen(false);
                    setIsResetModalOpen(true);
                  }}
                  className="w-full px-3 py-2 rounded-lg text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 flex items-center gap-2 transition-colors text-left"
                >
                  <Trash2 className="w-3.5 h-3.5 shrink-0" />
                  <span>Zerar todos os dados</span>
                </button>
              </div>
            </>
          )}
        </div>
      </footer>

      <DiscardReasonModal
        isOpen={Boolean(pendingDiscardAction)}
        count={pendingDiscardAction?.claimIds.length || 1}
        onClose={() => setPendingDiscardAction(null)}
        onConfirm={handleConfirmDiscard}
      />

      <KeyboardShortcutsModal
        isOpen={isShortcutsModalOpen}
        onClose={() => setIsShortcutsModalOpen(false)}
      />

      {isGlobalDevOwner && firebaseUser && (
        <DevOwnerPanelModal
          isOpen={isDevOwnerModalOpen}
          currentUser={{
            uid: firebaseUser.uid,
            displayName: userProfile.displayName || firebaseUser.displayName || 'DEV',
            email: userProfile.email || firebaseUser.email || '',
          }}
          inspectedTeamId={inspectedTeamId}
          activeTeamId={userProfile.activeTeamId || ''}
          onClose={() => setIsDevOwnerModalOpen(false)}
          onInspectTeam={(teamId, teamName) => {
            setInspectedTeamId(teamId);
            setInspectedTeamName(teamName);
            setStoreFilter('ALL');
            setActiveTab('dashboard');
            showToast(`Abrindo consulta da equipe "${teamName}".`, 'info');
          }}
          onExitInspect={() => {
            setInspectedTeamId(null);
            setInspectedTeamName('');
            setStoreFilter('ALL');
            if (!userProfile.activeTeamId && firebaseUser) {
              setTeamInfo(null);
              setTeamMembers([]);
              void hydratePersonalWorkspace(firebaseUser, userProfile);
            }
            showToast('Retornado ao seu painel principal.', 'info');
          }}
          onNotify={showToast}
        />
      )}

      <MobileBottomNav
        activeTab={activeTab}
        approvedCount={approvedCount}
        brandsCount={brands.length}
        overdueCount={overdueCount}
        onSwitchTab={setActiveTab}
        onOpenClaimModal={() => {
          setEditingClaimId(null);
          setDuplicateClaimDraft(null);
          setIsClaimModalOpen(true);
        }}
      />
    </>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  Building2,
  Check,
  ClipboardCopy,
  Copy,
  Crown,
  Database,
  Download,
  Eye,
  FileSpreadsheet,
  FolderSearch,
  Globe,
  HardDrive,
  KeyRound,
  Link2,
  Loader2,
  LogOut,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  Shield,
  Smartphone,
  Store,
  Trash2,
  Unlink,
  UserCog,
  Users,
  Wifi,
  WifiOff,
  Wrench,
  X,
} from 'lucide-react';
import {
  assignUserToTeamAsDev,
  clearClaimDeletionRequestInCloud,
  createTeamAsDevInCloud,
  deleteClaimFromCloud,
  deleteTeamWorkspaceInCloud,
  deleteUserProfileDocInCloud,
  detachUserFromTeamAsDev,
  exportDevGlobalBackupData,
  exportDevTeamBackupData,
  getOrCreateTeamLeaveCode,
  loadDevOverviewFromCloud,
  loadUserPersonalSummaryAsDev,
  regenerateTeamInviteCode,
  regenerateTeamLeaveCode,
  removeTeamMember,
  renameTeamStoreAndMigrateClaims,
  setTeamInviteActiveInCloud,
  syncAllTeamInvitesInCloud,
  transferTeamOwnershipAsDev,
  updateTeamMemberRole,
  updateTeamMemberStoresInCloud,
  updateTeamNameInCloud,
  updateTeamStoresInCloud,
  updateUserAdminFieldsInCloud,
  type DevDeleteRequestItem,
  type DevPersonalWorkspaceSummary,
  type DevTeamSummary,
  type DevUserSummary,
} from '../../services/firestoreSync';
import type { TeamMember } from '../../types/indemnity';
import { copyTextToClipboard, formatCurrency } from '../../utils/storage';

interface DevOwnerPanelModalProps {
  isOpen: boolean;
  currentUser: {
    uid: string;
    displayName: string;
    email: string;
  };
  inspectedTeamId: string | null;
  activeTeamId: string;
  onClose: () => void;
  onInspectTeam: (teamId: string, teamName: string) => void;
  onExitInspect: () => void;
  onNotify: (msg: string, type?: 'success' | 'warning' | 'info' | 'error') => void;
}

type DevTab = 'teams' | 'users' | 'deletions' | 'system';
type TeamExpandSection = 'stores' | 'members' | 'security' | 'stats' | null;

function downloadJsonFile(filename: string, payload: unknown) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function sanitizeCsvCell(value: string | number | boolean | null | undefined): string {
  const raw = value === null || value === undefined ? '' : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: Array<Array<string | number | boolean | null | undefined>>
) {
  const lines = [
    headers.map(sanitizeCsvCell).join(';'),
    ...rows.map((row) => row.map(sanitizeCsvCell).join(';')),
  ];
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function inspectLocalStorageKeys() {
  const keys: Array<{ key: string; bytes: number }> = [];
  const prefs: Record<string, string> = {};
  let totalBytes = 0;
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith('tratativa_') || k.startsWith('ti_'))) {
        const val = window.localStorage.getItem(k) || '';
        const bytes = new Blob([k + val]).size;
        keys.push({ key: k, bytes });
        prefs[k] = val;
        totalBytes += bytes;
      }
    }
    keys.sort((a, b) => b.bytes - a.bytes);
  } catch {
    // ignore storage access errors
  }
  return { keys, totalBytes, prefs };
}

type SwStatus = 'active' | 'waiting' | 'installing' | 'none' | 'unsupported';

interface DevEnvInfo {
  origin: string;
  online: boolean;
  standalone: boolean;
  swStatus: SwStatus;
  viewport: string;
  dpr: number;
  theme: 'dark' | 'light';
  storageUsageBytes: number | null;
  storageQuotaBytes: number | null;
  localKeys: Array<{ key: string; bytes: number }>;
  localTotalBytes: number;
}

export const DevOwnerPanelModal: React.FC<DevOwnerPanelModalProps> = ({
  isOpen,
  currentUser,
  inspectedTeamId,
  activeTeamId,
  onClose,
  onInspectTeam,
  onExitInspect,
  onNotify,
}) => {
  const [tab, setTab] = useState<DevTab>('teams');
  const [teams, setTeams] = useState<DevTeamSummary[]>([]);
  const [users, setUsers] = useState<DevUserSummary[]>([]);
  const [deleteRequests, setDeleteRequests] = useState<DevDeleteRequestItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [globalBusy, setGlobalBusy] = useState(false);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<string>('');
  const [search, setSearch] = useState('');

  // Team UI state
  const [teamFilter, setTeamFilter] = useState<'all' | 'deletes' | 'invite_issue' | 'empty'>('all');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [expandedMap, setExpandedMap] = useState<Record<string, TeamExpandSection>>({});
  const [renamingTeamId, setRenamingTeamId] = useState<string | null>(null);
  const [teamNameDraft, setTeamNameDraft] = useState('');
  const [confirmDeleteTeamId, setConfirmDeleteTeamId] = useState<string | null>(null);

  // Create team form
  const [isCreatingTeam, setIsCreatingTeam] = useState(false);
  const [newTeamName, setNewTeamName] = useState('');
  const [newTeamFirstStore, setNewTeamFirstStore] = useState('');

  // Store management
  const [newStoreInputs, setNewStoreInputs] = useState<Record<string, string>>({});
  const [renamingStoreKey, setRenamingStoreKey] = useState<string | null>(null);
  const [renameStoreDraft, setRenameStoreDraft] = useState('');

  // Security codes
  const [leaveCodes, setLeaveCodes] = useState<Record<string, string>>({});

  // Member store permissions editing
  const [editingMemberStoresKey, setEditingMemberStoresKey] = useState<string | null>(null);
  const [memberStoresDraft, setMemberStoresDraft] = useState<string[]>([]);

  // User UI state
  const [userFilter, setUserFilter] = useState<'all' | 'no_team' | 'orphan'>('all');
  const [editingUserUid, setEditingUserUid] = useState<string | null>(null);
  const [userDraft, setUserDraft] = useState({ displayName: '', roleTitle: '', storeName: '' });
  const [assignTeamSelect, setAssignTeamSelect] = useState<Record<string, string>>({});
  const [assignRoleSelect, setAssignRoleSelect] = useState<Record<string, 'member' | 'admin'>>({});
  const [confirmDeleteUserUid, setConfirmDeleteUserUid] = useState<string | null>(null);
  const [confirmRemoveMemberKey, setConfirmRemoveMemberKey] = useState<string | null>(null);
  const [confirmDetachUserUid, setConfirmDetachUserUid] = useState<string | null>(null);
  const [confirmApproveDeleteKey, setConfirmApproveDeleteKey] = useState<string | null>(null);
  const [confirmResetCache, setConfirmResetCache] = useState(false);
  const [personalSummaries, setPersonalSummaries] = useState<Record<string, DevPersonalWorkspaceSummary>>({});
  const [confirmTransferKey, setConfirmTransferKey] = useState<string | null>(null);
  const [showLocalKeys, setShowLocalKeys] = useState(false);
  const [swChecking, setSwChecking] = useState(false);
  const [envInfo, setEnvInfo] = useState<DevEnvInfo>({
    origin: typeof window !== 'undefined' ? window.location.origin : '',
    online: typeof navigator !== 'undefined' ? navigator.onLine : true,
    standalone: false,
    swStatus: 'unsupported',
    viewport: '',
    dpr: 1,
    theme: 'light',
    storageUsageBytes: null,
    storageQuotaBytes: null,
    localKeys: [],
    localTotalBytes: 0,
  });

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await loadDevOverviewFromCloud();
      setTeams(result.teams);
      setUsers(result.users);
      setDeleteRequests(result.deleteRequests);
      const now = new Date();
      setLastSyncedAt(
        `${now.toLocaleDateString('pt-BR')} ${now.toLocaleTimeString('pt-BR', {
          hour: '2-digit',
          minute: '2-digit',
        })}`
      );
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Não foi possível carregar o painel do proprietário/DEV.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const refreshEnvInfo = useCallback(async () => {
    const local = inspectLocalStorageKeys();
    const standalone =
      window.matchMedia?.('(display-mode: standalone)').matches ||
      (window.navigator as Navigator & { standalone?: boolean }).standalone === true;
    const isDark = document.documentElement.classList.contains('dark');
    let swStatus: SwStatus = 'unsupported';
    if ('serviceWorker' in navigator) {
      try {
        const reg = await navigator.serviceWorker.getRegistration();
        if (!reg) swStatus = 'none';
        else if (reg.waiting) swStatus = 'waiting';
        else if (reg.installing) swStatus = 'installing';
        else if (reg.active) swStatus = 'active';
        else swStatus = 'none';
      } catch {
        swStatus = 'none';
      }
    }
    let storageUsageBytes: number | null = null;
    let storageQuotaBytes: number | null = null;
    if (navigator.storage?.estimate) {
      try {
        const est = await navigator.storage.estimate();
        storageUsageBytes = typeof est.usage === 'number' ? est.usage : null;
        storageQuotaBytes = typeof est.quota === 'number' ? est.quota : null;
      } catch {
        // ignore estimate errors
      }
    }
    setEnvInfo({
      origin: window.location.origin,
      online: navigator.onLine,
      standalone,
      swStatus,
      viewport: `${window.innerWidth}×${window.innerHeight}`,
      dpr: Number((window.devicePixelRatio || 1).toFixed(2)),
      theme: isDark ? 'dark' : 'light',
      storageUsageBytes,
      storageQuotaBytes,
      localKeys: local.keys,
      localTotalBytes: local.totalBytes,
    });
  }, []);

  useEffect(() => {
    if (!isOpen) return;
    void fetchOverview();
    void refreshEnvInfo();
    const onNetChange = () => void refreshEnvInfo();
    window.addEventListener('online', onNetChange);
    window.addEventListener('offline', onNetChange);
    return () => {
      window.removeEventListener('online', onNetChange);
      window.removeEventListener('offline', onNetChange);
    };
  }, [isOpen, fetchOverview, refreshEnvInfo]);

  const userByUid = useMemo(() => {
    const map = new Map<string, DevUserSummary>();
    users.forEach((u) => map.set(u.uid, u));
    return map;
  }, [users]);

  const teamNameById = useMemo(() => {
    const map = new Map<string, string>();
    teams.forEach((t) => map.set(t.id, t.name));
    return map;
  }, [teams]);

  const validTeamIds = useMemo(() => new Set(teams.map((t) => t.id)), [teams]);

  const diagnostics = useMemo(() => {
    const teamsWithoutInvite = teams.filter((t) => t.inviteActive !== true);
    const orphanedUsers = users.filter((u) => u.activeTeamId && !validTeamIds.has(u.activeTeamId));
    const usersWithoutTeam = users.filter((u) => !u.activeTeamId);
    const statusTotals: Record<string, number> = {};
    teams.forEach((t) => {
      Object.entries(t.statusCounts).forEach(([k, v]) => {
        statusTotals[k] = (statusTotals[k] || 0) + v;
      });
    });
    return {
      teamsWithoutInvite,
      orphanedUsers,
      usersWithoutTeam,
      statusTotals,
    };
  }, [teams, users, validTeamIds]);

  const totals = useMemo(() => {
    const totalClaims = teams.reduce((sum, t) => sum + t.claimCount, 0);
    const totalBrands = teams.reduce((sum, t) => sum + t.brandCount, 0);
    const totalVolume = teams.reduce((sum, t) => sum + t.totalValue, 0);
    const totalStores = teams.reduce((sum, t) => sum + t.stores.length, 0);
    return {
      teamsCount: teams.length,
      usersCount: users.length,
      totalBrands,
      totalClaims,
      totalVolume,
      totalStores,
      pendingDeletes: deleteRequests.length,
    };
  }, [teams, users, deleteRequests]);

  const q = search.trim().toLowerCase();

  const teamFilterCounts = useMemo(() => {
    return {
      all: teams.length,
      deletes: teams.filter((t) => t.pendingDeleteCount > 0).length,
      invite_issue: teams.filter((t) => t.inviteActive !== true).length,
      empty: teams.filter((t) => t.claimCount === 0).length,
    };
  }, [teams]);

  const filteredTeams = useMemo(() => {
    return teams.filter((t) => {
      if (teamFilter === 'deletes' && t.pendingDeleteCount === 0) return false;
      if (teamFilter === 'invite_issue' && t.inviteActive === true) return false;
      if (teamFilter === 'empty' && t.claimCount > 0) return false;
      if (!q) return true;
      const owner = userByUid.get(t.ownerId);
      return (
        t.name.toLowerCase().includes(q) ||
        t.id.toLowerCase().includes(q) ||
        t.inviteCode.toLowerCase().includes(q) ||
        t.stores.some((s) => s.toLowerCase().includes(q)) ||
        t.members.some(
          (m) =>
            m.displayName.toLowerCase().includes(q) ||
            m.email.toLowerCase().includes(q)
        ) ||
        (owner?.displayName || '').toLowerCase().includes(q) ||
        (owner?.email || '').toLowerCase().includes(q)
      );
    });
  }, [teams, q, userByUid, teamFilter]);

  const filteredUsers = useMemo(() => {
    return users.filter((u) => {
      if (userFilter === 'no_team' && u.activeTeamId) return false;
      if (userFilter === 'orphan' && !(u.activeTeamId && !validTeamIds.has(u.activeTeamId))) {
        return false;
      }
      if (!q) return true;
      return (
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q) ||
        u.roleTitle.toLowerCase().includes(q) ||
        u.storeName.toLowerCase().includes(q) ||
        (teamNameById.get(u.activeTeamId) || '').toLowerCase().includes(q)
      );
    });
  }, [users, q, userFilter, validTeamIds, teamNameById]);

  const filteredDeletes = useMemo(() => {
    if (!q) return deleteRequests;
    return deleteRequests.filter(
      (r) =>
        r.teamName.toLowerCase().includes(q) ||
        r.protocol.toLowerCase().includes(q) ||
        r.product.toLowerCase().includes(q) ||
        r.storeName.toLowerCase().includes(q) ||
        r.requestedByName.toLowerCase().includes(q) ||
        r.reason.toLowerCase().includes(q)
    );
  }, [deleteRequests, q]);

  if (!isOpen) return null;

  const markCopied = async (key: string, value: string, label: string) => {
    await copyTextToClipboard(value);
    setCopiedKey(key);
    onNotify(`${label} copiado!`, 'success');
    window.setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const toggleSection = (teamId: string, section: Exclude<TeamExpandSection, null>) => {
    setExpandedMap((prev) => ({
      ...prev,
      [teamId]: prev[teamId] === section ? null : section,
    }));
  };

  const runBusy = async (key: string, fn: () => Promise<void>) => {
    setBusyKey(key);
    try {
      await fn();
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Ocorreu um erro ao executar a ação DEV.',
        'error'
      );
    } finally {
      setBusyKey(null);
    }
  };

  /* ---------- TEAM ACTIONS ---------- */
  const handleCreateTeam = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newTeamName.trim();
    if (!cleanName) {
      onNotify('Informe o nome da nova equipe.', 'warning');
      return;
    }
    const firstStore = newTeamFirstStore.trim() || cleanName;
    await runBusy('create-team', async () => {
      const created = await createTeamAsDevInCloud(currentUser, cleanName, [firstStore]);
      setNewTeamName('');
      setNewTeamFirstStore('');
      setIsCreatingTeam(false);
      onNotify(`Equipe "${created.name}" criada! Código: ${created.inviteCode}`, 'success');
      await fetchOverview();
    });
  };

  const handleRenameTeam = async (team: DevTeamSummary) => {
    const clean = teamNameDraft.trim();
    if (!clean || clean === team.name) {
      setRenamingTeamId(null);
      return;
    }
    await runBusy(`rename-team-${team.id}`, async () => {
      await updateTeamNameInCloud(team.id, team.inviteCode, clean);
      setTeams((prev) =>
        prev.map((t) => (t.id === team.id ? { ...t, name: clean } : t))
      );
      setRenamingTeamId(null);
      onNotify(`Equipe renomeada para "${clean}".`, 'success');
    });
  };

  const handleToggleInvite = async (team: DevTeamSummary) => {
    const nextActive = team.inviteActive === true ? false : true;
    await runBusy(`inv-toggle-${team.id}`, async () => {
      await setTeamInviteActiveInCloud(team, nextActive);
      setTeams((prev) =>
        prev.map((t) => (t.id === team.id ? { ...t, inviteActive: nextActive } : t))
      );
      onNotify(
        nextActive
          ? `Convite de "${team.name}" ativado e sincronizado.`
          : `Convite de "${team.name}" pausado.`,
        nextActive ? 'success' : 'info'
      );
    });
  };

  const handleRegenerateInvite = async (team: DevTeamSummary) => {
    await runBusy(`inv-regen-${team.id}`, async () => {
      const newCode = await regenerateTeamInviteCode(
        {
          id: team.id,
          name: team.name,
          ownerId: team.ownerId,
          inviteCode: team.inviteCode,
          stores: team.stores,
        },
        team.ownerId
      );
      setTeams((prev) =>
        prev.map((t) =>
          t.id === team.id ? { ...t, inviteCode: newCode, inviteActive: true } : t
        )
      );
      onNotify(`Novo código de convite gerado: ${newCode}`, 'success');
    });
  };

  const handleLoadLeaveCode = async (teamId: string) => {
    await runBusy(`leave-load-${teamId}`, async () => {
      const code = await getOrCreateTeamLeaveCode(teamId);
      setLeaveCodes((prev) => ({ ...prev, [teamId]: code }));
    });
  };

  const handleRegenLeaveCode = async (teamId: string) => {
    await runBusy(`leave-regen-${teamId}`, async () => {
      const code = await regenerateTeamLeaveCode(teamId);
      setLeaveCodes((prev) => ({ ...prev, [teamId]: code }));
      onNotify(`Novo código de saída gerado: ${code}`, 'success');
    });
  };

  const handleExportTeam = async (team: DevTeamSummary) => {
    await runBusy(`export-team-${team.id}`, async () => {
      const data = await exportDevTeamBackupData(team.id);
      const safeName = team.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      downloadJsonFile(`backup-${safeName || team.id}.json`, data);
      onNotify(`Backup JSON de "${team.name}" baixado!`, 'success');
    });
  };

  const handleDeleteTeam = async (team: DevTeamSummary) => {
    await runBusy(`del-team-${team.id}`, async () => {
      await deleteTeamWorkspaceInCloud(team.id, team.inviteCode);
      if (inspectedTeamId === team.id) {
        onExitInspect();
      }
      setTeams((prev) => prev.filter((t) => t.id !== team.id));
      setDeleteRequests((prev) => prev.filter((r) => r.teamId !== team.id));
      setConfirmDeleteTeamId(null);
      onNotify(`Equipe "${team.name}" excluída.`, 'info');
    });
  };

  /* ---------- STORE ACTIONS ---------- */
  const handleAddStore = async (team: DevTeamSummary) => {
    const clean = (newStoreInputs[team.id] || '').trim().slice(0, 80);
    if (!clean) return;
    if (team.stores.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      onNotify('Esta loja já existe nesta equipe.', 'warning');
      return;
    }
    if (team.stores.length >= 30) {
      onNotify('Limite máximo de 30 lojas por equipe.', 'warning');
      return;
    }
    await runBusy(`stores-${team.id}`, async () => {
      const nextStores = [...team.stores, clean];
      await updateTeamStoresInCloud(team.id, nextStores);
      setTeams((prev) =>
        prev.map((t) => (t.id === team.id ? { ...t, stores: nextStores } : t))
      );
      setNewStoreInputs((prev) => ({ ...prev, [team.id]: '' }));
      onNotify(`Loja "${clean}" adicionada em ${team.name}.`, 'success');
    });
  };

  const handleRenameStore = async (team: DevTeamSummary, oldName: string) => {
    const clean = renameStoreDraft.trim().slice(0, 80);
    if (!clean || clean === oldName) {
      setRenamingStoreKey(null);
      return;
    }
    if (
      team.stores.some(
        (s) => s !== oldName && s.toLowerCase() === clean.toLowerCase()
      )
    ) {
      onNotify('Já existe uma loja com esse nome nesta equipe.', 'warning');
      return;
    }
    await runBusy(`stores-${team.id}`, async () => {
      const nextStores = team.stores.map((s) => (s === oldName ? clean : s));
      const migratedCount = await renameTeamStoreAndMigrateClaims(
        team.id,
        oldName,
        clean,
        nextStores
      );
      setTeams((prev) =>
        prev.map((t) => (t.id === team.id ? { ...t, stores: nextStores } : t))
      );
      setRenamingStoreKey(null);
      onNotify(
        migratedCount > 0
          ? `Loja renomeada para "${clean}" (${migratedCount} tratativa(s) migrada(s)).`
          : `Loja "${oldName}" renomeada para "${clean}".`,
        'success'
      );
    });
  };

  const handleRemoveStore = async (team: DevTeamSummary, storeName: string) => {
    if (team.stores.length <= 1) {
      onNotify('A equipe precisa manter pelo menos 1 loja.', 'warning');
      return;
    }
    await runBusy(`stores-${team.id}`, async () => {
      const nextStores = team.stores.filter((s) => s !== storeName);
      await updateTeamStoresInCloud(team.id, nextStores);
      setTeams((prev) =>
        prev.map((t) => (t.id === team.id ? { ...t, stores: nextStores } : t))
      );
      onNotify(`Loja "${storeName}" removida de ${team.name}.`, 'success');
    });
  };

  /* ---------- MEMBER ACTIONS ---------- */
  const handleToggleMemberRole = async (team: DevTeamSummary, member: TeamMember) => {
    if (member.role === 'owner') return;
    const nextRole = member.role === 'admin' ? 'member' : 'admin';
    await runBusy(`mem-role-${team.id}-${member.uid}`, async () => {
      await updateTeamMemberRole(team.id, member.uid, nextRole);
      setTeams((prev) =>
        prev.map((t) =>
          t.id === team.id
            ? {
                ...t,
                members: t.members.map((m) =>
                  m.uid === member.uid ? { ...m, role: nextRole } : m
                ),
              }
            : t
        )
      );
      onNotify(
        `${member.displayName} agora é ${nextRole === 'admin' ? 'Administrador' : 'Colaborador'}.`,
        'success'
      );
    });
  };

  const handleSaveMemberStores = async (team: DevTeamSummary, member: TeamMember) => {
    await runBusy(`mem-stores-${team.id}-${member.uid}`, async () => {
      await updateTeamMemberStoresInCloud(team.id, member.uid, memberStoresDraft);
      setTeams((prev) =>
        prev.map((t) =>
          t.id === team.id
            ? {
                ...t,
                members: t.members.map((m) =>
                  m.uid === member.uid ? { ...m, allowedStores: memberStoresDraft } : m
                ),
              }
            : t
        )
      );
      setEditingMemberStoresKey(null);
      onNotify(`Permissões de loja salvas para ${member.displayName}.`, 'success');
    });
  };

  const handleRemoveMember = async (team: DevTeamSummary, member: TeamMember) => {
    if (member.role === 'owner') return;
    await runBusy(`mem-del-${team.id}-${member.uid}`, async () => {
      await removeTeamMember(team.id, member.uid, currentUser.uid);
      await detachUserFromTeamAsDev(member.uid, '');
      setTeams((prev) =>
        prev.map((t) =>
          t.id === team.id
            ? {
                ...t,
                memberCount: Math.max(0, t.memberCount - 1),
                members: t.members.filter((m) => m.uid !== member.uid),
              }
            : t
        )
      );
      setUsers((prev) =>
        prev.map((u) => (u.uid === member.uid ? { ...u, activeTeamId: '' } : u))
      );
      onNotify(`${member.displayName} removido da equipe "${team.name}".`, 'info');
    });
  };

  const handleTransferOwnership = async (team: DevTeamSummary, member: TeamMember) => {
    if (member.uid === team.ownerId) return;
    await runBusy(`mem-owner-${team.id}-${member.uid}`, async () => {
      await transferTeamOwnershipAsDev(team.id, team.inviteCode, team.ownerId, member.uid);
      setConfirmTransferKey(null);
      onNotify(`Propriedade de "${team.name}" transferida para ${member.displayName}.`, 'success');
      await fetchOverview();
    });
  };

  const handleInspectPersonalSpace = async (u: DevUserSummary) => {
    await runBusy(`user-personal-${u.uid}`, async () => {
      const summary = await loadUserPersonalSummaryAsDev(u.uid);
      setPersonalSummaries((prev) => ({ ...prev, [u.uid]: summary }));
    });
  };

  const handleResetLocalCache = () => {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && (k.startsWith('tratativa_') || k.startsWith('ti_'))) {
          keysToRemove.push(k);
        }
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
      onNotify('Cache local limpo! Recarregando...', 'success');
      window.setTimeout(() => window.location.reload(), 450);
    } catch {
      onNotify('Não foi possível limpar o cache local.', 'warning');
    }
  };

  /* ---------- USER ACTIONS ---------- */
  const handleSaveUserEdit = async (u: DevUserSummary) => {
    if (!userDraft.displayName.trim()) {
      onNotify('O nome do usuário não pode ficar vazio.', 'warning');
      return;
    }
    await runBusy(`user-save-${u.uid}`, async () => {
      await updateUserAdminFieldsInCloud(u.uid, userDraft);
      setUsers((prev) =>
        prev.map((item) =>
          item.uid === u.uid
            ? {
                ...item,
                displayName: userDraft.displayName.trim(),
                roleTitle: userDraft.roleTitle.trim() || item.roleTitle,
                storeName: userDraft.storeName.trim() || item.storeName,
              }
            : item
        )
      );
      setEditingUserUid(null);
      onNotify(`Perfil de "${userDraft.displayName.trim()}" atualizado.`, 'success');
    });
  };

  const handleAssignUserToTeam = async (u: DevUserSummary) => {
    const targetTeamId = assignTeamSelect[u.uid] || '';
    const team = teams.find((t) => t.id === targetTeamId);
    if (!team) {
      onNotify('Selecione uma equipe de destino.', 'warning');
      return;
    }
    const role = assignRoleSelect[u.uid] || 'member';
    await runBusy(`user-assign-${u.uid}`, async () => {
      await assignUserToTeamAsDev(u, team, role);
      onNotify(
        `${u.displayName} vinculado à equipe "${team.name}" como ${
          role === 'admin' ? 'ADM' : 'Colaborador'
        }.`,
        'success'
      );
      await fetchOverview();
    });
  };

  const handleDetachUser = async (u: DevUserSummary) => {
    await runBusy(`user-detach-${u.uid}`, async () => {
      await detachUserFromTeamAsDev(u.uid, u.activeTeamId);
      setUsers((prev) =>
        prev.map((item) => (item.uid === u.uid ? { ...item, activeTeamId: '' } : item))
      );
      onNotify(`${u.displayName} desvinculado da equipe.`, 'info');
      await fetchOverview();
    });
  };

  const handleDeleteUserDoc = async (u: DevUserSummary) => {
    if (u.uid === currentUser.uid) {
      onNotify('Você não pode remover seu próprio perfil ativo de DEV.', 'warning');
      return;
    }
    await runBusy(`user-del-${u.uid}`, async () => {
      if (u.activeTeamId) {
        await detachUserFromTeamAsDev(u.uid, u.activeTeamId).catch(() => undefined);
      }
      await deleteUserProfileDocInCloud(u.uid);
      setUsers((prev) => prev.filter((item) => item.uid !== u.uid));
      setConfirmDeleteUserUid(null);
      onNotify(`Perfil de "${u.displayName}" removido do diretório.`, 'info');
    });
  };

  /* ---------- DELETION REQUEST ACTIONS ---------- */
  const handleRejectDeleteRequest = async (req: DevDeleteRequestItem) => {
    await runBusy(`delreq-rej-${req.claimId}`, async () => {
      await clearClaimDeletionRequestInCloud(
        { kind: 'team', teamId: req.teamId, uid: currentUser.uid },
        req.claimId,
        [{ at: new Date().toLocaleDateString('pt-BR'), text: 'Solicitação de exclusão recusada pelo DEV.' }],
        currentUser.displayName
      );
      setDeleteRequests((prev) =>
        prev.filter((r) => !(r.teamId === req.teamId && r.claimId === req.claimId))
      );
      setTeams((prev) =>
        prev.map((t) =>
          t.id === req.teamId
            ? { ...t, pendingDeleteCount: Math.max(0, t.pendingDeleteCount - 1) }
            : t
        )
      );
      onNotify(`Solicitação de exclusão de ${req.protocol} recusada.`, 'info');
    });
  };

  const handleApproveDeleteRequest = async (req: DevDeleteRequestItem) => {
    await runBusy(`delreq-app-${req.claimId}`, async () => {
      await deleteClaimFromCloud(
        { kind: 'team', teamId: req.teamId, uid: currentUser.uid },
        req.claimId
      );
      setDeleteRequests((prev) =>
        prev.filter((r) => !(r.teamId === req.teamId && r.claimId === req.claimId))
      );
      setTeams((prev) =>
        prev.map((t) =>
          t.id === req.teamId
            ? {
                ...t,
                claimCount: Math.max(0, t.claimCount - 1),
                pendingDeleteCount: Math.max(0, t.pendingDeleteCount - 1),
                totalValue: Math.max(0, t.totalValue - req.value),
              }
            : t
        )
      );
      onNotify(`Tratativa ${req.protocol} excluída de "${req.teamName}".`, 'success');
    });
  };

  /* ---------- SYSTEM ACTIONS ---------- */
  const handleSyncAllInvites = async () => {
    setGlobalBusy(true);
    try {
      const res = await syncAllTeamInvitesInCloud(teams);
      onNotify(
        `Sincronização concluída: ${res.synced} convite(s) atualizado(s), ${res.skipped} já sincronizado(s).`,
        'success'
      );
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao sincronizar convites.', 'error');
    } finally {
      setGlobalBusy(false);
    }
  };

  const handleCleanupOrphanUsers = async () => {
    if (diagnostics.orphanedUsers.length === 0) return;
    setGlobalBusy(true);
    try {
      for (const u of diagnostics.orphanedUsers) {
        await detachUserFromTeamAsDev(u.uid, '');
      }
      onNotify(
        `${diagnostics.orphanedUsers.length} vínculo(s) órfão(s) limpo(s) com sucesso.`,
        'success'
      );
      await fetchOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao limpar vínculos.', 'error');
    } finally {
      setGlobalBusy(false);
    }
  };

  const handleGlobalBackup = async () => {
    setGlobalBusy(true);
    try {
      const data = await exportDevGlobalBackupData(teams, users);
      const stamp = new Date().toISOString().slice(0, 10);
      downloadJsonFile(`backup-global-tratativas-${stamp}.json`, data);
      onNotify('Backup global JSON baixado com sucesso!', 'success');
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Erro ao gerar backup global.', 'error');
    } finally {
      setGlobalBusy(false);
    }
  };

  const handleExportTeamsCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(
      `equipes-dev-${stamp}.csv`,
      [
        'Equipe',
        'ID',
        'Responsável',
        'E-mail Responsável',
        'Lojas',
        'Membros',
        'Marcas',
        'Tratativas',
        'Volume (R$)',
        'Exclusões Pendentes',
        'Status Convite',
        'Código Convite',
        'Atualizado em',
      ],
      teams.map((t) => {
        const owner = userByUid.get(t.ownerId);
        const inviteLabel =
          t.inviteActive === true
            ? 'Ativo'
            : t.inviteActive === false
              ? 'Pausado'
              : 'Dessincronizado';
        return [
          t.name,
          t.id,
          owner?.displayName || '',
          owner?.email || '',
          t.stores.join(' | '),
          t.memberCount,
          t.brandCount,
          t.claimCount,
          t.totalValue.toFixed(2).replace('.', ','),
          t.pendingDeleteCount,
          inviteLabel,
          t.inviteCode,
          t.updatedAtLabel,
        ];
      })
    );
    onNotify(`CSV com ${teams.length} equipe(s) baixado!`, 'success');
  };

  const handleExportUsersCsv = () => {
    const stamp = new Date().toISOString().slice(0, 10);
    downloadCsvFile(
      `usuarios-dev-${stamp}.csv`,
      [
        'Nome',
        'E-mail',
        'UID',
        'Cargo',
        'Loja Padrão',
        'Equipe',
        'ID Equipe',
        'Vínculo Órfão',
        'Atualizado em',
      ],
      users.map((u) => {
        const isOrphan = Boolean(u.activeTeamId && !validTeamIds.has(u.activeTeamId));
        return [
          u.displayName,
          u.email,
          u.uid,
          u.roleTitle,
          u.storeName,
          u.activeTeamId ? teamNameById.get(u.activeTeamId) || '' : '',
          u.activeTeamId || '',
          isOrphan ? 'Sim' : 'Não',
          u.updatedAtLabel,
        ];
      })
    );
    onNotify(`CSV com ${users.length} usuário(s) baixado!`, 'success');
  };

  const handleExportLocalPrefs = () => {
    const { prefs, keys } = inspectLocalStorageKeys();
    const stamp = new Date().toISOString().slice(0, 10);
    downloadJsonFile(`preferencias-locais-${stamp}.json`, {
      exportedAt: new Date().toISOString(),
      origin: window.location.origin,
      keyCount: keys.length,
      preferences: prefs,
    });
    onNotify(`Preferências locais (${keys.length} chave(s)) exportadas!`, 'success');
  };

  const handleCopyDiagnosticReport = async () => {
    const statusLines = Object.entries(diagnostics.statusTotals)
      .map(([st, count]) => `  - ${st}: ${count}`)
      .join('\n');
    const swMap: Record<SwStatus, string> = {
      active: 'Ativo',
      waiting: 'Atualização aguardando',
      installing: 'Instalando',
      none: 'Sem registro',
      unsupported: 'Não suportado',
    };
    const report = [
      `RELATÓRIO DE DIAGNÓSTICO DEV — Tratativa de Indenizações`,
      `Gerado em: ${new Date().toLocaleString('pt-BR')}`,
      `Origem: ${envInfo.origin}`,
      `Modo: ${envInfo.standalone ? 'PWA Instalado' : 'Navegador'} | Conexão: ${envInfo.online ? 'Online' : 'Offline'} | SW: ${swMap[envInfo.swStatus]}`,
      `Tela: ${envInfo.viewport} (DPR ${envInfo.dpr}) | Tema: ${envInfo.theme}`,
      `LocalStorage app: ${envInfo.localKeys.length} chaves (${formatBytes(envInfo.localTotalBytes)})`,
      envInfo.storageUsageBytes !== null && envInfo.storageQuotaBytes !== null
        ? `Quota navegador: ${formatBytes(envInfo.storageUsageBytes)} / ${formatBytes(envInfo.storageQuotaBytes)}`
        : `Quota navegador: indisponível`,
      ``,
      `TOTAIS GLOBAIS`,
      `- Equipes: ${totals.teamsCount} (${totals.totalStores} lojas)`,
      `- Contas: ${totals.usersCount} (${diagnostics.usersWithoutTeam.length} sem equipe, ${diagnostics.orphanedUsers.length} órfãs)`,
      `- Marcas: ${totals.totalBrands}`,
      `- Tratativas: ${totals.totalClaims} (${formatCurrency(totals.totalVolume)})`,
      `- Exclusões pendentes: ${totals.pendingDeletes}`,
      `- Convites pausados/dessinc.: ${diagnostics.teamsWithoutInvite.length}`,
      ``,
      `DISTRIBUIÇÃO POR STATUS`,
      statusLines || '  - Nenhuma tratativa cadastrada.',
    ].join('\n');
    await copyTextToClipboard(report);
    onNotify('Relatório de diagnóstico DEV copiado!', 'success');
  };

  const handleCheckSwUpdate = async () => {
    if (!('serviceWorker' in navigator)) {
      onNotify('Service Worker não suportado neste navegador.', 'warning');
      return;
    }
    setSwChecking(true);
    try {
      const reg = await navigator.serviceWorker.getRegistration();
      if (!reg) {
        onNotify('Nenhum Service Worker registrado neste ambiente.', 'info');
      } else {
        await reg.update();
        if (reg.waiting) {
          onNotify('Nova versão do app disponível! Recarregue a página para aplicar.', 'success');
        } else {
          onNotify('Verificação concluída — o aplicativo já está na versão mais recente.', 'success');
        }
      }
      await refreshEnvInfo();
    } catch {
      onNotify('Não foi possível verificar atualizações do Service Worker.', 'error');
    } finally {
      setSwChecking(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[70] flex items-center justify-center p-2 sm:p-4 bg-slate-950/60 backdrop-blur-md"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Painel do Proprietário / DEV"
        className="liquid-glass-modal modal-panel-animate w-full max-w-6xl max-h-[92vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-300/35 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-sky-600/25 shrink-0">
              <Shield className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                Central do Proprietário / DEV
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Controle total de equipes, lojas, membros, convites, exclusões e backups
                {lastSyncedAt ? ` · Atualizado ${lastSyncedAt}` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {inspectedTeamId && (
              <button
                type="button"
                onClick={() => {
                  onExitInspect();
                  onClose();
                }}
                title="Sair do modo consulta de equipe"
                className="apple-btn-secondary px-2.5 py-2 text-[11px] font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sair da consulta</span>
              </button>
            )}
            <button
              type="button"
              disabled={loading || globalBusy}
              onClick={() => {
                void fetchOverview();
                void refreshEnvInfo();
              }}
              title="Atualizar tudo"
              aria-label="Atualizar tudo"
              className="apple-btn-secondary p-2 text-slate-600 dark:text-slate-300 disabled:opacity-50"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Fechar painel DEV"
              className="p-2 rounded-full hover:bg-slate-500/12 text-slate-500 dark:text-slate-300 transition"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Summary KPI Strip */}
        <div className="px-5 pt-3.5 pb-3 grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5 shrink-0">
          <div className="p-3 rounded-2xl bg-white/55 dark:bg-white/5 border border-white/70 dark:border-white/10">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              Equipes / Lojas
            </span>
            <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
              {totals.teamsCount} · {totals.totalStores}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-white/55 dark:bg-white/5 border border-white/70 dark:border-white/10">
            <span className="text-[11px] font-semibold text-slate-500 dark:text-slate-400 block">
              Contas / Marcas
            </span>
            <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
              {totals.usersCount} · {totals.totalBrands}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-400/25">
            <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 block">
              Tratativas
            </span>
            <span className="text-lg font-extrabold text-sky-700 dark:text-sky-300 tabular-nums">
              {totals.totalClaims}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-emerald-500/10 border border-emerald-400/25">
            <span className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 block">
              Volume Total
            </span>
            <span className="text-base sm:text-lg font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums truncate block">
              {formatCurrency(totals.totalVolume)}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setTab('deletions')}
            className={`p-3 rounded-2xl border text-left transition col-span-2 sm:col-span-1 ${
              totals.pendingDeletes > 0
                ? 'bg-rose-500/12 border-rose-400/40 hover:bg-rose-500/18'
                : 'bg-white/55 dark:bg-white/5 border-white/70 dark:border-white/10 hover:bg-white/70 dark:hover:bg-white/10'
            }`}
          >
            <span
              className={`text-[11px] font-semibold block ${
                totals.pendingDeletes > 0
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              Exclusões Pendentes
            </span>
            <span
              className={`text-lg font-extrabold tabular-nums ${
                totals.pendingDeletes > 0
                  ? 'text-rose-700 dark:text-rose-300'
                  : 'text-slate-900 dark:text-white'
              }`}
            >
              {totals.pendingDeletes}
            </span>
          </button>
        </div>

        {/* Tabs + Search */}
        <div className="px-5 pb-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 shrink-0">
          <div className="liquid-pill-bar p-1 flex flex-wrap gap-1 w-full lg:w-auto">
            <button
              type="button"
              onClick={() => setTab('teams')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                tab === 'teams'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Equipes ({teams.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                tab === 'users'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Usuários ({users.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('deletions')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                tab === 'deletions'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <AlertTriangle
                className={`w-3.5 h-3.5 ${
                  totals.pendingDeletes > 0 ? 'text-rose-600 dark:text-rose-400' : ''
                }`}
              />
              <span>Exclusões ({totals.pendingDeletes})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('system')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center gap-1.5 transition ${
                tab === 'system'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Backup &amp; Sistema</span>
            </button>
          </div>

          {tab !== 'system' && (
            <div className="flex items-center gap-2 flex-1 lg:max-w-sm">
              <div className="relative flex-1">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={
                    tab === 'teams'
                      ? 'Buscar equipe, loja, membro ou código...'
                      : tab === 'users'
                        ? 'Buscar nome, e-mail, UID ou equipe...'
                        : 'Buscar protocolo, produto ou motivo...'
                  }
                  className="glass-input w-full pl-8 pr-3 py-1.5 text-xs"
                />
              </div>
              {tab === 'teams' && (
                <button
                  type="button"
                  onClick={() => setIsCreatingTeam((v) => !v)}
                  className="apple-btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Nova equipe</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Scrollable Content */}
        <div className="px-5 pb-5 flex-1 overflow-y-auto space-y-3">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-700 dark:text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          {loading && teams.length === 0 && users.length === 0 ? (
            <div className="py-14 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
              <RefreshCw className="w-5 h-5 animate-spin text-sky-600 dark:text-sky-400" />
              <span>Carregando central DEV...</span>
            </div>
          ) : tab === 'teams' ? (
            <>
              {isCreatingTeam && (
                <form
                  onSubmit={(e) => void handleCreateTeam(e)}
                  className="p-4 rounded-2xl bg-sky-500/10 border border-sky-400/35 space-y-3"
                >
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-sky-800 dark:text-sky-200">
                      Provisionar Nova Equipe (sem alterar sua equipe ativa)
                    </h3>
                    <button
                      type="button"
                      onClick={() => setIsCreatingTeam(false)}
                      className="text-slate-500 hover:text-slate-800 dark:hover:text-white"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      value={newTeamName}
                      onChange={(e) => setNewTeamName(e.target.value)}
                      placeholder="Nome da equipe (ex: SuperModa Centro)"
                      maxLength={80}
                      className="glass-input px-3 py-2 text-xs"
                    />
                    <input
                      type="text"
                      value={newTeamFirstStore}
                      onChange={(e) => setNewTeamFirstStore(e.target.value)}
                      placeholder="Loja principal inicial (opcional)"
                      maxLength={80}
                      className="glass-input px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsCreatingTeam(false)}
                      className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold"
                    >
                      Cancelar
                    </button>
                    <button
                      type="submit"
                      disabled={busyKey === 'create-team'}
                      className="apple-btn-primary px-4 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      {busyKey === 'create-team' && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      <span>Criar equipe</span>
                    </button>
                  </div>
                </form>
              )}

              {/* Team Filter Chips */}
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setTeamFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                    teamFilter === 'all'
                      ? 'bg-sky-500/15 border-sky-400/45 text-sky-700 dark:text-sky-300'
                      : 'bg-white/45 dark:bg-white/5 border-slate-300/35 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Todas ({teamFilterCounts.all})
                </button>
                <button
                  type="button"
                  onClick={() => setTeamFilter('deletes')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                    teamFilter === 'deletes'
                      ? 'bg-rose-500/15 border-rose-400/45 text-rose-700 dark:text-rose-300'
                      : 'bg-white/45 dark:bg-white/5 border-slate-300/35 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Com exclusões ({teamFilterCounts.deletes})
                </button>
                <button
                  type="button"
                  onClick={() => setTeamFilter('invite_issue')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                    teamFilter === 'invite_issue'
                      ? 'bg-amber-500/15 border-amber-400/45 text-amber-700 dark:text-amber-300'
                      : 'bg-white/45 dark:bg-white/5 border-slate-300/35 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Convite pausado / dessinc. ({teamFilterCounts.invite_issue})
                </button>
                <button
                  type="button"
                  onClick={() => setTeamFilter('empty')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                    teamFilter === 'empty'
                      ? 'bg-slate-500/15 border-slate-400/45 text-slate-800 dark:text-slate-200'
                      : 'bg-white/45 dark:bg-white/5 border-slate-300/35 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Sem tratativas ({teamFilterCounts.empty})
                </button>
              </div>

              {filteredTeams.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Nenhuma equipe encontrada para este filtro.
                </p>
              ) : (
                filteredTeams.map((team) => {
                  const owner = userByUid.get(team.ownerId);
                  const section = expandedMap[team.id] || null;
                  const isInspecting = inspectedTeamId === team.id;
                  const isOwnActive = !inspectedTeamId && activeTeamId === team.id;
                  const isRenamingThis = renamingTeamId === team.id;
                  const storeBusy = busyKey === `stores-${team.id}`;

                  return (
                    <div
                      key={team.id}
                      className={`p-3.5 sm:p-4 rounded-2xl border transition space-y-3 ${
                        isInspecting
                          ? 'bg-sky-500/10 border-sky-400/45'
                          : 'bg-white/55 dark:bg-white/5 border-white/75 dark:border-white/12'
                      }`}
                    >
                      <div className="flex flex-col xl:flex-row xl:items-start justify-between gap-3">
                        <div className="min-w-0 space-y-1 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {isRenamingThis ? (
                              <div className="flex items-center gap-1.5">
                                <input
                                  type="text"
                                  value={teamNameDraft}
                                  onChange={(e) => setTeamNameDraft(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') void handleRenameTeam(team);
                                    if (e.key === 'Escape') setRenamingTeamId(null);
                                  }}
                                  autoFocus
                                  className="glass-input px-2.5 py-1 text-xs font-bold"
                                />
                                <button
                                  type="button"
                                  onClick={() => void handleRenameTeam(team)}
                                  className="apple-btn-primary p-1.5"
                                >
                                  <Check className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setRenamingTeamId(null)}
                                  className="apple-btn-secondary p-1.5"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            ) : (
                              <>
                                <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                                  {team.name}
                                </h3>
                                <button
                                  type="button"
                                  title="Renomear equipe"
                                  onClick={() => {
                                    setRenamingTeamId(team.id);
                                    setTeamNameDraft(team.name);
                                  }}
                                  className="text-slate-400 hover:text-sky-600 dark:hover:text-sky-400 transition"
                                >
                                  <Pencil className="w-3 h-3" />
                                </button>
                              </>
                            )}
                            {isInspecting && (
                              <span className="text-[10px] font-bold text-sky-700 dark:text-sky-300">
                                Em consulta
                              </span>
                            )}
                            {isOwnActive && (
                              <span className="text-[10px] font-semibold text-emerald-700 dark:text-emerald-300">
                                Sua equipe ativa
                              </span>
                            )}
                            {team.inviteActive === false && (
                              <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300">
                                Convite pausado
                              </span>
                            )}
                            {team.inviteActive === null && (
                              <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300">
                                Convite dessincronizado
                              </span>
                            )}
                            {team.pendingDeleteCount > 0 && (
                              <span className="text-[10px] font-bold text-rose-700 dark:text-rose-300">
                                {team.pendingDeleteCount} exclusão(ões)
                              </span>
                            )}
                          </div>

                          <p className="text-[11px] text-slate-600 dark:text-slate-300">
                            Responsável: <strong>{owner?.displayName || '—'}</strong>
                            {owner?.email ? ` (${owner.email})` : ''} · ID:{' '}
                            <button
                              type="button"
                              onClick={() => void markCopied(`id-${team.id}`, team.id, 'ID da equipe')}
                              className="font-mono hover:underline text-slate-500 dark:text-slate-400"
                            >
                              {team.id}
                            </button>
                          </p>

                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                            <span>{team.stores.length} loja(s)</span>
                            <span>{team.memberCount} membro(s)</span>
                            <span>{team.brandCount} marca(s)</span>
                            <span>{team.claimCount} tratativa(s)</span>
                            <strong className="text-emerald-700 dark:text-emerald-300">
                              {formatCurrency(team.totalValue)}
                            </strong>
                            <span>Atualizado: {team.updatedAtLabel}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              void markCopied(`inv-${team.id}`, team.inviteCode, `Convite de ${team.name}`)
                            }
                            title="Copiar código de convite"
                            className="apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5"
                          >
                            {copiedKey === `inv-${team.id}` ? (
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span className="font-mono">{team.inviteCode || '—'}</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleSection(team.id, 'stores')}
                            className={`apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 ${
                              section === 'stores' ? 'ring-1 ring-sky-500/60' : ''
                            }`}
                          >
                            <Store className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                            <span>Lojas</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleSection(team.id, 'members')}
                            className={`apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 ${
                              section === 'members' ? 'ring-1 ring-sky-500/60' : ''
                            }`}
                          >
                            <Users className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                            <span>Membros</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleSection(team.id, 'security')}
                            className={`apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 ${
                              section === 'security' ? 'ring-1 ring-sky-500/60' : ''
                            }`}
                          >
                            <KeyRound className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                            <span>Segurança</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => toggleSection(team.id, 'stats')}
                            className={`apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1 ${
                              section === 'stats' ? 'ring-1 ring-sky-500/60' : ''
                            }`}
                          >
                            <BarChart3 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            <span>Status</span>
                          </button>

                          <button
                            type="button"
                            disabled={busyKey === `export-team-${team.id}`}
                            onClick={() => void handleExportTeam(team)}
                            title="Exportar backup JSON desta equipe"
                            className="apple-btn-secondary p-1.5 text-slate-600 dark:text-slate-300 disabled:opacity-50"
                          >
                            {busyKey === `export-team-${team.id}` ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            ) : (
                              <Download className="w-3.5 h-3.5" />
                            )}
                          </button>

                          {isInspecting ? (
                            <button
                              type="button"
                              onClick={() => {
                                onExitInspect();
                                onClose();
                              }}
                              className="apple-btn-secondary px-3 py-1.5 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                            >
                              Sair da consulta
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => {
                                onInspectTeam(team.id, team.name);
                                onClose();
                              }}
                              className="apple-btn-primary px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Consultar</span>
                            </button>
                          )}
                        </div>
                      </div>

                      {/* STORES SECTION */}
                      {section === 'stores' && (
                        <div className="pt-3 border-t border-slate-300/35 dark:border-white/10 space-y-2.5">
                          <div className="flex items-center gap-2">
                            <input
                              type="text"
                              value={newStoreInputs[team.id] || ''}
                              onChange={(e) =>
                                setNewStoreInputs((prev) => ({ ...prev, [team.id]: e.target.value }))
                              }
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  void handleAddStore(team);
                                }
                              }}
                              placeholder="Adicionar nova loja nesta equipe..."
                              className="glass-input flex-1 min-w-0 px-3 py-1.5 text-xs"
                            />
                            <button
                              type="button"
                              disabled={storeBusy}
                              onClick={() => void handleAddStore(team)}
                              className="apple-btn-primary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1 shrink-0 disabled:opacity-50"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Adicionar</span>
                            </button>
                          </div>

                          <div className="space-y-1.5">
                            {team.stores.map((st, idx) => {
                              const key = `${team.id}::${st}`;
                              const isRenaming = renamingStoreKey === key;
                              return (
                                <div
                                  key={key}
                                  className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10 text-xs"
                                >
                                  {isRenaming ? (
                                    <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                      <input
                                        type="text"
                                        value={renameStoreDraft}
                                        onChange={(e) => setRenameStoreDraft(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            e.preventDefault();
                                            void handleRenameStore(team, st);
                                          }
                                          if (e.key === 'Escape') setRenamingStoreKey(null);
                                        }}
                                        autoFocus
                                        className="glass-input flex-1 min-w-0 px-2.5 py-1 text-xs"
                                      />
                                      <button
                                        type="button"
                                        disabled={storeBusy}
                                        onClick={() => void handleRenameStore(team, st)}
                                        className="apple-btn-primary p-1.5 shrink-0 disabled:opacity-50"
                                      >
                                        <Check className="w-3.5 h-3.5" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setRenamingStoreKey(null)}
                                        className="apple-btn-secondary p-1.5 shrink-0"
                                      >
                                        <X className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <>
                                      <span className="font-semibold text-slate-800 dark:text-slate-100 truncate">
                                        {st}
                                        {idx === 0 && (
                                          <span className="ml-2 text-[10px] font-normal text-slate-400">
                                            Principal
                                          </span>
                                        )}
                                      </span>
                                      <div className="flex items-center gap-2 shrink-0">
                                        <button
                                          type="button"
                                          disabled={storeBusy}
                                          onClick={() => {
                                            setRenamingStoreKey(key);
                                            setRenameStoreDraft(st);
                                          }}
                                          className="text-sky-600 dark:text-sky-400 hover:underline font-semibold inline-flex items-center gap-1"
                                        >
                                          <Pencil className="w-3 h-3" />
                                          <span>Renomear &amp; migrar</span>
                                        </button>
                                        {team.stores.length > 1 && (
                                          <button
                                            type="button"
                                            disabled={storeBusy}
                                            onClick={() => void handleRemoveStore(team, st)}
                                            className="text-rose-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1"
                                            title="Remover loja"
                                          >
                                            <Trash2 className="w-3 h-3" />
                                          </button>
                                        )}
                                      </div>
                                    </>
                                  )}
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* MEMBERS SECTION */}
                      {section === 'members' && (
                        <div className="pt-3 border-t border-slate-300/35 dark:border-white/10 space-y-2">
                          {team.members.length === 0 ? (
                            <p className="text-xs text-slate-500 dark:text-slate-400 italic">
                              Nenhum membro registrado nesta equipe.
                            </p>
                          ) : (
                            team.members.map((m) => {
                              const editKey = `${team.id}::${m.uid}`;
                              const isEditingStores = editingMemberStoresKey === editKey;
                              return (
                                <div
                                  key={m.uid}
                                  className="p-2.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10 space-y-2 text-xs"
                                >
                                  <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="min-w-0">
                                      <p className="font-bold text-slate-900 dark:text-white truncate">
                                        {m.displayName}{' '}
                                        <span className="font-normal text-[10px] text-slate-500 dark:text-slate-400">
                                          · {m.role === 'owner' ? 'Proprietário' : m.role === 'admin' ? 'ADM' : 'Colaborador'}
                                        </span>
                                      </p>
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                        {m.email}
                                        {m.allowedStores && m.allowedStores.length > 0
                                          ? ` · Lojas: ${m.allowedStores.join(', ')}`
                                          : ' · Todas as lojas'}
                                      </p>
                                    </div>
                                    {m.role !== 'owner' && (
                                      <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                                        <button
                                          type="button"
                                          disabled={busyKey === `mem-role-${team.id}-${m.uid}`}
                                          onClick={() => void handleToggleMemberRole(team, m)}
                                          className="apple-btn-secondary px-2.5 py-1 text-[11px] font-semibold"
                                        >
                                          {m.role === 'admin' ? 'Tornar colaborador' : 'Promover a ADM'}
                                        </button>
                                        {confirmTransferKey === editKey ? (
                                          <div className="flex items-center gap-1">
                                            <button
                                              type="button"
                                              onClick={() => setConfirmTransferKey(null)}
                                              className="apple-btn-secondary px-2 py-1 text-[10px]"
                                            >
                                              Não
                                            </button>
                                            <button
                                              type="button"
                                              disabled={busyKey === `mem-owner-${team.id}-${m.uid}`}
                                              onClick={() => void handleTransferOwnership(team, m)}
                                              className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-bold inline-flex items-center gap-1"
                                            >
                                              <Crown className="w-3 h-3" />
                                              <span>Confirmar</span>
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => setConfirmTransferKey(editKey)}
                                            title="Transferir propriedade da equipe"
                                            className="apple-btn-secondary px-2 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1"
                                          >
                                            <Crown className="w-3 h-3" />
                                            <span>Dono</span>
                                          </button>
                                        )}
                                        <button
                                          type="button"
                                          onClick={() => {
                                            if (isEditingStores) {
                                              setEditingMemberStoresKey(null);
                                            } else {
                                              setEditingMemberStoresKey(editKey);
                                              setMemberStoresDraft(m.allowedStores || []);
                                            }
                                          }}
                                          className="apple-btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                                        >
                                          <Store className="w-3 h-3" />
                                          <span>Lojas</span>
                                        </button>
                                        {confirmRemoveMemberKey === editKey ? (
                                          <div className="flex items-center gap-1">
                                            <button
                                              type="button"
                                              onClick={() => setConfirmRemoveMemberKey(null)}
                                              className="apple-btn-secondary px-2 py-1 text-[10px]"
                                            >
                                              Não
                                            </button>
                                            <button
                                              type="button"
                                              disabled={busyKey === `mem-del-${team.id}-${m.uid}`}
                                              onClick={() => {
                                                setConfirmRemoveMemberKey(null);
                                                void handleRemoveMember(team, m);
                                              }}
                                              className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold"
                                            >
                                              Remover
                                            </button>
                                          </div>
                                        ) : (
                                          <button
                                            type="button"
                                            onClick={() => setConfirmRemoveMemberKey(editKey)}
                                            title="Remover membro da equipe"
                                            className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition"
                                          >
                                            <Trash2 className="w-3.5 h-3.5" />
                                          </button>
                                        )}
                                      </div>
                                    )}
                                  </div>

                                  {isEditingStores && (
                                    <div className="pt-2 border-t border-slate-300/30 dark:border-white/10 space-y-2">
                                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                                        Marque as lojas que este membro pode editar (nenhuma marcada = todas as lojas):
                                      </p>
                                      <div className="flex flex-wrap gap-2">
                                        {team.stores.map((st) => {
                                          const checked = memberStoresDraft.includes(st);
                                          return (
                                            <label
                                              key={st}
                                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/60 dark:bg-white/5 border border-slate-300/40 dark:border-white/15 cursor-pointer text-[11px]"
                                            >
                                              <input
                                                type="checkbox"
                                                checked={checked}
                                                onChange={(e) => {
                                                  setMemberStoresDraft((prev) =>
                                                    e.target.checked
                                                      ? [...prev, st]
                                                      : prev.filter((item) => item !== st)
                                                  );
                                                }}
                                              />
                                              <span>{st}</span>
                                            </label>
                                          );
                                        })}
                                      </div>
                                      <div className="flex justify-end gap-1.5">
                                        <button
                                          type="button"
                                          onClick={() => setEditingMemberStoresKey(null)}
                                          className="apple-btn-secondary px-2.5 py-1 text-[11px]"
                                        >
                                          Cancelar
                                        </button>
                                        <button
                                          type="button"
                                          disabled={busyKey === `mem-stores-${team.id}-${m.uid}`}
                                          onClick={() => void handleSaveMemberStores(team, m)}
                                          className="apple-btn-primary px-3 py-1 text-[11px] font-semibold"
                                        >
                                          Salvar lojas
                                        </button>
                                      </div>
                                    </div>
                                  )}
                                </div>
                              );
                            })
                          )}
                        </div>
                      )}

                      {/* SECURITY & DANGER SECTION */}
                      {section === 'security' && (
                        <div className="pt-3 border-t border-slate-300/35 dark:border-white/10 space-y-3">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
                            <div className="p-3 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10 space-y-2 text-xs">
                              <span className="font-bold text-slate-800 dark:text-slate-100 block">
                                Código de Convite ({team.inviteActive === true ? 'Ativo' : team.inviteActive === false ? 'Pausado' : 'Não sincronizado'})
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={busyKey === `inv-toggle-${team.id}`}
                                  onClick={() => void handleToggleInvite(team)}
                                  className="apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  {team.inviteActive === true ? (
                                    <>
                                      <PauseCircle className="w-3.5 h-3.5 text-amber-600" />
                                      <span>Pausar convite</span>
                                    </>
                                  ) : (
                                    <>
                                      <PlayCircle className="w-3.5 h-3.5 text-emerald-600" />
                                      <span>Ativar / sincronizar</span>
                                    </>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `inv-regen-${team.id}`}
                                  onClick={() => void handleRegenerateInvite(team)}
                                  className="apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>Gerar novo código</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    void markCopied(
                                      `inv-msg-${team.id}`,
                                      `Convite para a equipe "${team.name}" no Tratativa de Indenizações.\nCódigo: ${team.inviteCode}\nAcesse: ${window.location.origin}`,
                                      'Mensagem de convite'
                                    )
                                  }
                                  className="apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <ClipboardCopy className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                                  <span>Copiar mensagem</span>
                                </button>
                              </div>
                            </div>

                            <div className="p-3 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10 space-y-2 text-xs">
                              <span className="font-bold text-slate-800 dark:text-slate-100 block">
                                Código de Autorização de Saída
                              </span>
                              <div className="flex flex-wrap items-center gap-1.5">
                                {leaveCodes[team.id] ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      void markCopied(
                                        `leave-${team.id}`,
                                        leaveCodes[team.id],
                                        'Código de saída'
                                      )
                                    }
                                    className="apple-btn-secondary px-2.5 py-1.5 text-[11px] font-mono font-bold inline-flex items-center gap-1"
                                  >
                                    <Copy className="w-3 h-3" />
                                    <span>{leaveCodes[team.id]}</span>
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    disabled={busyKey === `leave-load-${team.id}`}
                                    onClick={() => void handleLoadLeaveCode(team.id)}
                                    className="apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold"
                                  >
                                    Ver código atual
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={busyKey === `leave-regen-${team.id}`}
                                  onClick={() => void handleRegenLeaveCode(team.id)}
                                  className="apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <RefreshCw className="w-3 h-3" />
                                  <span>Renovar saída</span>
                                </button>
                              </div>
                            </div>
                          </div>

                          <div className="p-3 rounded-xl bg-rose-500/8 border border-rose-400/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                            <div>
                              <span className="font-bold text-rose-800 dark:text-rose-200 block">
                                Zona Crítica — Excluir Equipe
                              </span>
                              <span className="text-[11px] text-rose-700/85 dark:text-rose-300/85">
                                Remove equipe, membros, marcas, tratativas, anexos e convite da nuvem.
                              </span>
                            </div>
                            {confirmDeleteTeamId === team.id ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteTeamId(null)}
                                  className="apple-btn-secondary px-2.5 py-1.5 text-[11px]"
                                >
                                  Cancelar
                                </button>
                                <button
                                  type="button"
                                  disabled={busyKey === `del-team-${team.id}`}
                                  onClick={() => void handleDeleteTeam(team)}
                                  className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                                >
                                  {busyKey === `del-team-${team.id}` && (
                                    <Loader2 className="w-3 h-3 animate-spin" />
                                  )}
                                  <span>Confirmar exclusão</span>
                                </button>
                              </div>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteTeamId(team.id)}
                                className="px-3 py-1.5 rounded-xl bg-rose-600/15 hover:bg-rose-600 hover:text-white text-rose-700 dark:text-rose-300 text-[11px] font-bold transition inline-flex items-center gap-1"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>Excluir equipe</span>
                              </button>
                            )}
                          </div>
                        </div>
                      )}

                      {/* STATS SECTION */}
                      {section === 'stats' && (
                        <div className="pt-3 border-t border-slate-300/35 dark:border-white/10 space-y-2.5 text-xs">
                          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            <div className="p-2.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10">
                              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                                Ticket médio
                              </span>
                              <span className="text-sm font-extrabold text-emerald-700 dark:text-emerald-300 tabular-nums">
                                {formatCurrency(
                                  team.claimCount > 0 ? team.totalValue / team.claimCount : 0
                                )}
                              </span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10">
                              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                                Tratativas / marca
                              </span>
                              <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                                {team.brandCount > 0
                                  ? (team.claimCount / team.brandCount).toFixed(1)
                                  : '0.0'}
                              </span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10">
                              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                                Lojas / membros
                              </span>
                              <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                                {team.stores.length} · {team.memberCount}
                              </span>
                            </div>
                            <div className="p-2.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10">
                              <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                                Exclusões pend.
                              </span>
                              <span
                                className={`text-sm font-extrabold tabular-nums ${
                                  team.pendingDeleteCount > 0
                                    ? 'text-rose-700 dark:text-rose-300'
                                    : 'text-slate-900 dark:text-white'
                                }`}
                              >
                                {team.pendingDeleteCount}
                              </span>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                            {Object.entries(team.statusCounts).length === 0 ? (
                              <span className="text-[11px] text-slate-500 dark:text-slate-400 col-span-full italic">
                                Nenhuma tratativa registrada nesta equipe.
                              </span>
                            ) : (
                              Object.entries(team.statusCounts).map(([st, count]) => (
                                <div
                                  key={st}
                                  className="px-2.5 py-2 rounded-xl bg-white/45 dark:bg-slate-900/35 border border-slate-300/25 dark:border-white/10 flex items-center justify-between gap-2"
                                >
                                  <span className="text-[10px] font-semibold text-slate-600 dark:text-slate-300 truncate">
                                    {st}
                                  </span>
                                  <span className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums shrink-0">
                                    {count}
                                  </span>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </>
          ) : tab === 'users' ? (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setUserFilter('all')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                    userFilter === 'all'
                      ? 'bg-sky-500/15 border-sky-400/45 text-sky-700 dark:text-sky-300'
                      : 'bg-white/45 dark:bg-white/5 border-slate-300/35 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Todos ({users.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUserFilter('no_team')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                    userFilter === 'no_team'
                      ? 'bg-sky-500/15 border-sky-400/45 text-sky-700 dark:text-sky-300'
                      : 'bg-white/45 dark:bg-white/5 border-slate-300/35 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Sem equipe ({diagnostics.usersWithoutTeam.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUserFilter('orphan')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-semibold border transition ${
                    userFilter === 'orphan'
                      ? 'bg-amber-500/15 border-amber-400/45 text-amber-700 dark:text-amber-300'
                      : 'bg-white/45 dark:bg-white/5 border-slate-300/35 dark:border-white/10 text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Vínculo órfão ({diagnostics.orphanedUsers.length})
                </button>
              </div>

              {filteredUsers.length === 0 ? (
                <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                  Nenhum usuário encontrado para este filtro.
                </p>
              ) : (
                <div className="space-y-2">
                  {filteredUsers.map((u) => {
                    const tName = u.activeTeamId ? teamNameById.get(u.activeTeamId) : '';
                    const isOrphan = Boolean(u.activeTeamId && !validTeamIds.has(u.activeTeamId));
                    const isEditing = editingUserUid === u.uid;
                    const isSelf = u.uid === currentUser.uid;
                    const personal = personalSummaries[u.uid];

                    return (
                      <div
                        key={u.uid}
                        className="p-3.5 rounded-2xl bg-white/55 dark:bg-white/5 border border-white/75 dark:border-white/12 space-y-2.5 text-xs"
                      >
                        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-2.5">
                          <div className="min-w-0">
                            <p className="font-bold text-slate-900 dark:text-white truncate">
                              {u.displayName}{' '}
                              {isSelf && (
                                <span className="text-[10px] font-semibold text-sky-700 dark:text-sky-300">
                                  · Você (DEV)
                                </span>
                              )}
                              {isOrphan && (
                                <span className="text-[10px] font-bold text-amber-700 dark:text-amber-300 ml-1">
                                  · Vínculo órfão
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                              {u.email} · {u.roleTitle}
                            </p>
                            <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                              {tName ? `Equipe: ${tName}` : u.activeTeamId ? `ID ausente: ${u.activeTeamId}` : `Sem equipe · Loja: ${u.storeName}`} · Atualizado: {u.updatedAtLabel}
                            </p>
                          </div>

                          <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => void markCopied(`uid-${u.uid}`, u.uid, 'UID')}
                              title="Copiar UID"
                              className="apple-btn-secondary px-2 py-1 text-[11px] font-mono inline-flex items-center gap-1"
                            >
                              <Copy className="w-3 h-3" />
                              <span>UID</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void markCopied(`email-${u.uid}`, u.email, 'E-mail')}
                              className="apple-btn-secondary px-2 py-1 text-[11px] inline-flex items-center gap-1"
                            >
                              <Copy className="w-3 h-3" />
                              <span>E-mail</span>
                            </button>
                            <button
                              type="button"
                              disabled={busyKey === `user-personal-${u.uid}`}
                              onClick={() => void handleInspectPersonalSpace(u)}
                              className="apple-btn-secondary px-2 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <FolderSearch className="w-3 h-3 text-indigo-600 dark:text-indigo-400" />
                              <span>Dados pessoais</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                if (isEditing) {
                                  setEditingUserUid(null);
                                } else {
                                  setEditingUserUid(u.uid);
                                  setUserDraft({
                                    displayName: u.displayName,
                                    roleTitle: u.roleTitle,
                                    storeName: u.storeName,
                                  });
                                }
                              }}
                              className="apple-btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <UserCog className="w-3 h-3" />
                              <span>Editar</span>
                            </button>
                            {u.activeTeamId && (
                              confirmDetachUserUid === u.uid ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDetachUserUid(null)}
                                    className="apple-btn-secondary px-2 py-1 text-[10px]"
                                  >
                                    Não
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyKey === `user-detach-${u.uid}`}
                                    onClick={() => {
                                      setConfirmDetachUserUid(null);
                                      void handleDetachUser(u);
                                    }}
                                    className="px-2 py-1 rounded-lg bg-amber-600 text-white text-[10px] font-bold"
                                  >
                                    Confirmar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDetachUserUid(u.uid)}
                                  className="apple-btn-secondary px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300 inline-flex items-center gap-1"
                                >
                                  <Unlink className="w-3 h-3" />
                                  <span>Desvincular</span>
                                </button>
                              )
                            )}
                            {!isSelf && (
                              confirmDeleteUserUid === u.uid ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUserUid(null)}
                                    className="apple-btn-secondary px-2 py-1 text-[11px]"
                                  >
                                    Não
                                  </button>
                                  <button
                                    type="button"
                                    disabled={busyKey === `user-del-${u.uid}`}
                                    onClick={() => void handleDeleteUserDoc(u)}
                                    className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-[11px] font-bold"
                                  >
                                    Excluir
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserUid(u.uid)}
                                  title="Excluir perfil do diretório"
                                  className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 transition"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        {personal && (
                          <div className="p-2.5 rounded-xl bg-indigo-500/8 border border-indigo-400/25 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                            <span className="text-slate-700 dark:text-slate-200 tabular-nums">
                              Espaço pessoal: <strong>{personal.brandCount}</strong> marca(s) ·{' '}
                              <strong>{personal.claimCount}</strong> tratativa(s) ·{' '}
                              <strong>{personal.creditUsageCount}</strong> crédito(s) ·{' '}
                              <strong className="text-emerald-700 dark:text-emerald-300">
                                {formatCurrency(personal.totalValue)}
                              </strong>
                            </span>
                            <button
                              type="button"
                              onClick={() => {
                                downloadJsonFile(
                                  `backup-pessoal-${u.uid.slice(0, 8)}.json`,
                                  personal.rawBackup
                                );
                                onNotify(`Backup pessoal de ${u.displayName} baixado!`, 'success');
                              }}
                              className="apple-btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1"
                            >
                              <Download className="w-3 h-3" />
                              <span>Exportar JSON</span>
                            </button>
                          </div>
                        )}

                      {isEditing && (
                        <div className="pt-2.5 border-t border-slate-300/35 dark:border-white/10 space-y-2.5">
                          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                            <input
                              type="text"
                              value={userDraft.displayName}
                              onChange={(e) =>
                                setUserDraft((p) => ({ ...p, displayName: e.target.value }))
                              }
                              placeholder="Nome"
                              className="glass-input px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              value={userDraft.roleTitle}
                              onChange={(e) =>
                                setUserDraft((p) => ({ ...p, roleTitle: e.target.value }))
                              }
                              placeholder="Cargo"
                              className="glass-input px-2.5 py-1.5 text-xs"
                            />
                            <input
                              type="text"
                              value={userDraft.storeName}
                              onChange={(e) =>
                                setUserDraft((p) => ({ ...p, storeName: e.target.value }))
                              }
                              placeholder="Loja padrão"
                              className="glass-input px-2.5 py-1.5 text-xs"
                            />
                          </div>
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <select
                                value={assignTeamSelect[u.uid] || ''}
                                onChange={(e) =>
                                  setAssignTeamSelect((p) => ({ ...p, [u.uid]: e.target.value }))
                                }
                                className="glass-input px-2.5 py-1.5 text-xs"
                              >
                                <option value="">Vincular à equipe...</option>
                                {teams.map((t) => (
                                  <option key={t.id} value={t.id}>
                                    {t.name}
                                  </option>
                                ))}
                              </select>
                              <select
                                value={assignRoleSelect[u.uid] || 'member'}
                                onChange={(e) =>
                                  setAssignRoleSelect((p) => ({
                                    ...p,
                                    [u.uid]: e.target.value === 'admin' ? 'admin' : 'member',
                                  }))
                                }
                                className="glass-input px-2 py-1.5 text-xs"
                              >
                                <option value="member">Colaborador</option>
                                <option value="admin">ADM</option>
                              </select>
                              <button
                                type="button"
                                disabled={!assignTeamSelect[u.uid] || busyKey === `user-assign-${u.uid}`}
                                onClick={() => void handleAssignUserToTeam(u)}
                                className="apple-btn-secondary px-2.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-45"
                              >
                                <Link2 className="w-3.5 h-3.5" />
                                <span>Vincular</span>
                              </button>
                            </div>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setEditingUserUid(null)}
                                className="apple-btn-secondary px-2.5 py-1.5 text-xs"
                              >
                                Cancelar
                              </button>
                              <button
                                type="button"
                                disabled={busyKey === `user-save-${u.uid}`}
                                onClick={() => void handleSaveUserEdit(u)}
                                className="apple-btn-primary px-3 py-1.5 text-xs font-semibold"
                              >
                                Salvar perfil
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
              )}
            </div>
          ) : tab === 'deletions' ? (
            filteredDeletes.length === 0 ? (
              <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 space-y-1">
                <Check className="w-6 h-6 mx-auto text-emerald-500" />
                <p className="font-semibold">Nenhuma solicitação de exclusão pendente em nenhuma equipe.</p>
              </div>
            ) : (
              <div className="space-y-2">
                {filteredDeletes.map((req) => (
                  <div
                    key={`${req.teamId}-${req.claimId}`}
                    className="p-3.5 rounded-2xl bg-rose-500/8 border border-rose-400/35 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono font-bold text-rose-700 dark:text-rose-300">
                          {req.protocol}
                        </span>
                        <span className="font-bold text-slate-900 dark:text-white">
                          {req.product}
                        </span>
                        <span className="text-slate-500 dark:text-slate-400">
                          · {req.teamName} ({req.storeName})
                        </span>
                        <strong className="text-emerald-700 dark:text-emerald-300 tabular-nums">
                          {formatCurrency(req.value)}
                        </strong>
                      </div>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300">
                        Pedido por <strong>{req.requestedByName}</strong>
                        {req.requestedAt ? ` em ${req.requestedAt}` : ''}
                        {req.reason ? ` · Motivo: "${req.reason}"` : ''}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          onInspectTeam(req.teamId, req.teamName);
                          onClose();
                        }}
                        className="apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Abrir equipe</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyKey === `delreq-rej-${req.claimId}`}
                        onClick={() => void handleRejectDeleteRequest(req)}
                        className="apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold"
                      >
                        Recusar
                      </button>
                      {confirmApproveDeleteKey === `${req.teamId}-${req.claimId}` ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setConfirmApproveDeleteKey(null)}
                            className="apple-btn-secondary px-2.5 py-1.5 text-[11px]"
                          >
                            Cancelar
                          </button>
                          <button
                            type="button"
                            disabled={busyKey === `delreq-app-${req.claimId}`}
                            onClick={() => {
                              setConfirmApproveDeleteKey(null);
                              void handleApproveDeleteRequest(req);
                            }}
                            className="px-3 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold inline-flex items-center gap-1 disabled:opacity-50"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                            <span>Confirmar exclusão</span>
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmApproveDeleteKey(`${req.teamId}-${req.claimId}`)}
                          className="px-3 py-1.5 rounded-xl bg-rose-600/90 hover:bg-rose-700 text-white text-[11px] font-bold inline-flex items-center gap-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Autorizar e excluir</span>
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            <div className="space-y-3">
              {/* Diagnostics Cards */}
              <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 text-xs">
                <div className="p-3.5 rounded-2xl bg-white/55 dark:bg-white/5 border border-white/75 dark:border-white/12 space-y-1">
                  <span className="font-bold text-slate-800 dark:text-slate-100 block">
                    Convites Dessincronizados / Pausados
                  </span>
                  <span
                    className={`text-xl font-extrabold tabular-nums ${
                      diagnostics.teamsWithoutInvite.length > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {diagnostics.teamsWithoutInvite.length}
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Equipes sem documento ativo de convite na nuvem.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/55 dark:bg-white/5 border border-white/75 dark:border-white/12 space-y-1">
                  <span className="font-bold text-slate-800 dark:text-slate-100 block">
                    Vínculos de Usuário Órfãos
                  </span>
                  <span
                    className={`text-xl font-extrabold tabular-nums ${
                      diagnostics.orphanedUsers.length > 0
                        ? 'text-amber-600 dark:text-amber-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {diagnostics.orphanedUsers.length}
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Contas apontando para uma equipe removida.
                  </p>
                </div>

                <div className="p-3.5 rounded-2xl bg-white/55 dark:bg-white/5 border border-white/75 dark:border-white/12 space-y-1">
                  <span className="font-bold text-slate-800 dark:text-slate-100 block">
                    Contas Sem Equipe
                  </span>
                  <span className="text-xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                    {diagnostics.usersWithoutTeam.length}
                  </span>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    Operando em modo individual ou aguardando vínculo.
                  </p>
                </div>
              </div>

              {/* Quick Maintenance Tools */}
              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/5 border border-white/75 dark:border-white/12 space-y-3">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                  <Wrench className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                  <span>Ferramentas de Manutenção &amp; Backup</span>
                </h3>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={globalBusy}
                    onClick={() => void handleGlobalBackup()}
                    className="apple-btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {globalBusy ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Download className="w-3.5 h-3.5" />
                    )}
                    <span>Exportar Backup Global (JSON)</span>
                  </button>

                  <button
                    type="button"
                    disabled={globalBusy || teams.length === 0}
                    onClick={() => void handleSyncAllInvites()}
                    className="apple-btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span>Sincronizar Todos os Convites</span>
                  </button>

                  <button
                    type="button"
                    disabled={globalBusy || diagnostics.orphanedUsers.length === 0}
                    onClick={() => void handleCleanupOrphanUsers()}
                    className="apple-btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-45"
                  >
                    <Unlink className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400" />
                    <span>Limpar Vínculos Órfãos ({diagnostics.orphanedUsers.length})</span>
                  </button>

                  {confirmResetCache ? (
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setConfirmResetCache(false)}
                        className="apple-btn-secondary px-3 py-2 text-xs font-semibold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmResetCache(false);
                          handleResetLocalCache();
                        }}
                        className="px-3 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Confirmar limpeza</span>
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmResetCache(true)}
                      className="apple-btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                      <span>Limpar Cache Local e Recarregar</span>
                    </button>
                  )}
                  <button
                    type="button"
                    disabled={globalBusy}
                    onClick={handleExportTeamsCsv}
                    className="apple-btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                    <span>Exportar CSV de Equipes</span>
                  </button>

                  <button
                    type="button"
                    disabled={globalBusy}
                    onClick={handleExportUsersCsv}
                    className="apple-btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <FileSpreadsheet className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Exportar CSV de Usuários</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleExportLocalPrefs}
                    className="apple-btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                    <span>Preferências Locais (JSON)</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void handleCopyDiagnosticReport()}
                    className="apple-btn-secondary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <ClipboardCopy className="w-3.5 h-3.5 text-slate-600 dark:text-slate-300" />
                    <span>Copiar Relatório DEV</span>
                  </button>
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Nota: a exclusão definitiva de login (e-mail/senha) no Firebase Authentication e o reset de senha administrativo exigem o Console do Firebase.
                </p>
              </div>

              {/* Environment, PWA & Local Storage Diagnostics */}
              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/5 border border-white/75 dark:border-white/12 space-y-3 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="font-bold text-slate-800 dark:text-slate-100 flex items-center gap-1.5">
                    <HardDrive className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>Ambiente, PWA &amp; Armazenamento Local</span>
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      disabled={swChecking}
                      onClick={() => void handleCheckSwUpdate()}
                      className="apple-btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${swChecking ? 'animate-spin' : ''}`} />
                      <span>Verificar atualização PWA</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void refreshEnvInfo()}
                      className="apple-btn-secondary px-2.5 py-1 text-[11px] font-semibold"
                    >
                      Atualizar leitura
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10">
                  <div className="flex items-center gap-2 min-w-0">
                    <Globe className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400 shrink-0" />
                    <span className="text-[11px] text-slate-500 dark:text-slate-400 shrink-0">
                      Domínio atual:
                    </span>
                    <code className="text-[11px] font-mono text-slate-800 dark:text-slate-100 truncate">
                      {envInfo.origin || '—'}
                    </code>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      void markCopied('env-origin', envInfo.origin, 'Domínio atual')
                    }
                    className="apple-btn-secondary px-2.5 py-1 text-[11px] font-semibold inline-flex items-center gap-1 shrink-0"
                  >
                    {copiedKey === 'env-origin' ? (
                      <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                    <span>Copiar p/ Firebase</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2">
                  <div className="p-2.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      {envInfo.online ? (
                        <Wifi className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                      ) : (
                        <WifiOff className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                      )}
                      Conexão
                    </span>
                    <span
                      className={`text-sm font-extrabold ${
                        envInfo.online
                          ? 'text-emerald-700 dark:text-emerald-300'
                          : 'text-amber-700 dark:text-amber-300'
                      }`}
                    >
                      {envInfo.online ? 'Online' : 'Offline'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 flex items-center gap-1">
                      <Smartphone className="w-3 h-3 text-sky-600 dark:text-sky-400" />
                      Execução
                    </span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {envInfo.standalone ? 'PWA Instalado' : 'Navegador'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                      Service Worker
                    </span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white">
                      {envInfo.swStatus === 'active'
                        ? 'Ativo'
                        : envInfo.swStatus === 'waiting'
                          ? 'Atualização pronta'
                          : envInfo.swStatus === 'installing'
                            ? 'Instalando'
                            : envInfo.swStatus === 'none'
                              ? 'Sem registro'
                              : 'Indisponível'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                      Tela · Tema
                    </span>
                    <span className="text-xs font-extrabold text-slate-900 dark:text-white tabular-nums block mt-0.5">
                      {envInfo.viewport || '—'} · {envInfo.dpr}x · {envInfo.theme === 'dark' ? 'Escuro' : 'Claro'}
                    </span>
                  </div>

                  <div className="p-2.5 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10 col-span-2 sm:col-span-1">
                    <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block">
                      LocalStorage ({envInfo.localKeys.length})
                    </span>
                    <span className="text-sm font-extrabold text-slate-900 dark:text-white tabular-nums">
                      {formatBytes(envInfo.localTotalBytes)}
                    </span>
                  </div>
                </div>

                {envInfo.storageUsageBytes !== null && envInfo.storageQuotaBytes !== null && (
                  <p className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                    Uso estimado do navegador (IndexedDB + Cache PWA):{' '}
                    <strong className="text-slate-700 dark:text-slate-200">
                      {formatBytes(envInfo.storageUsageBytes)}
                    </strong>{' '}
                    de {formatBytes(envInfo.storageQuotaBytes)}.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowLocalKeys((v) => !v)}
                    className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:underline"
                  >
                    {showLocalKeys
                      ? 'Ocultar chaves locais'
                      : `Inspecionar chaves locais (${envInfo.localKeys.length})`}
                  </button>
                  {envInfo.localKeys.length > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        void markCopied(
                          'local-keys',
                          envInfo.localKeys.map((item) => `${item.key}: ${formatBytes(item.bytes)}`).join('\n'),
                          'Lista de chaves locais'
                        )
                      }
                      className="text-[11px] text-slate-500 dark:text-slate-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Copy className="w-3 h-3" />
                      <span>Copiar lista</span>
                    </button>
                  )}
                </div>

                {showLocalKeys && (
                  <div className="max-h-40 overflow-y-auto rounded-xl bg-white/45 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10 divide-y divide-slate-300/25 dark:divide-white/5">
                    {envInfo.localKeys.length === 0 ? (
                      <p className="p-2.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Nenhuma chave `tratativa_*` ou `ti_*` salva neste navegador.
                      </p>
                    ) : (
                      envInfo.localKeys.map((item) => (
                        <div
                          key={item.key}
                          className="px-3 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                        >
                          <code className="font-mono text-slate-700 dark:text-slate-200 truncate">
                            {item.key}
                          </code>
                          <span className="text-slate-500 dark:text-slate-400 tabular-nums shrink-0">
                            {formatBytes(item.bytes)}
                          </span>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>

              {/* Active Security Safeguards Checklist */}
              <div className="p-4 rounded-2xl bg-emerald-500/8 border border-emerald-400/25 space-y-2.5 text-xs">
                <h3 className="font-bold text-emerald-900 dark:text-emerald-200 flex items-center gap-1.5">
                  <Shield className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
                  <span>Travas de Segurança e Permissões Ativas</span>
                </h3>
                <ul className="grid grid-cols-1 md:grid-cols-2 gap-1.5 text-[11px] text-slate-700 dark:text-slate-200">
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>E-mail verificado obrigatório para criar, editar e consultar dados na nuvem</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>Validação de e-mail autenticado ao criar perfil ou entrar em equipe por convite</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>Isolamento por loja aplicado em tratativas e anexos (fotos, NFD e comprovantes)</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>Administradores não conseguem alterar as próprias permissões de loja</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>Confirmação em 2 etapas para exclusões, desvínculos, remoções e limpeza local</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                    <span>Imagens do dossiê de impressão validadas contra endereços inválidos</span>
                  </li>
                </ul>
              </div>

              {/* Status Distribution */}
              <div className="p-4 rounded-2xl bg-white/55 dark:bg-white/5 border border-white/75 dark:border-white/12 space-y-2.5">
                <h3 className="text-xs font-bold text-slate-800 dark:text-slate-100">
                  Distribuição Global por Status (Todas as Equipes)
                </h3>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 text-xs">
                  {Object.entries(diagnostics.statusTotals).length === 0 ? (
                    <span className="text-slate-400 col-span-full">Nenhuma tratativa cadastrada.</span>
                  ) : (
                    Object.entries(diagnostics.statusTotals).map(([status, count]) => (
                      <div
                        key={status}
                        className="p-2.5 rounded-xl bg-white/55 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10"
                      >
                        <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 block truncate">
                          {status}
                        </span>
                        <span className="text-base font-extrabold text-slate-900 dark:text-white tabular-nums">
                          {count}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

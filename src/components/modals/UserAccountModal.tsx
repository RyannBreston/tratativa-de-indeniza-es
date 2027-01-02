import React, { useEffect, useMemo, useState } from 'react';
import {
  BadgeCheck,
  Check,
  Cloud,
  Copy,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  Pencil,
  PlusCircle,
  RefreshCw,
  RotateCcw,
  Save,
  ShieldCheck,
  ShieldOff,
  ShieldPlus,
  Store,
  Trash2,
  User as UserIcon,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  EmailAuthProvider,
  reauthenticateWithCredential,
  sendPasswordResetEmail,
  updatePassword,
} from 'firebase/auth';
import { auth } from '../../firebase';
import {
  getOrCreateTeamLeaveCode,
  regenerateTeamLeaveCode,
} from '../../services/firestoreSync';
import { copyTextToClipboard } from '../../utils/storage';
import { useModalA11y } from '../../hooks/useModalA11y';
import type {
  TeamInfo,
  TeamMember,
  ToastType,
  UserProfileData,
} from '../../types/indemnity';

function getInitials(name?: string, fallback?: string): string {
  return (name || fallback || 'U')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');
}

function isValidAvatarUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  if (trimmed.length > 500) return false;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

interface ProfileAvatarProps {
  src?: string;
  name: string;
  fallbackText?: string;
  sizeClass: string;
  textClass: string;
  ringClass?: string;
  gradientClass?: string;
}

const ProfileAvatar: React.FC<ProfileAvatarProps> = ({
  src,
  name,
  fallbackText,
  sizeClass,
  textClass,
  ringClass = 'ring-2 ring-white/60 dark:ring-white/15',
  gradientClass = 'bg-gradient-to-br from-sky-500 to-indigo-600',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const cleanSrc = (src || '').trim();
  const showImage = Boolean(cleanSrc && isValidAvatarUrl(cleanSrc) && !failed);

  if (showImage) {
    return (
      <img
        src={cleanSrc}
        alt={name}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${sizeClass} object-cover shadow-sm shrink-0 ${ringClass}`}
      />
    );
  }

  return (
    <div
      className={`${sizeClass} ${gradientClass} text-white font-bold ${textClass} flex items-center justify-center shadow-sm shrink-0 ${ringClass}`}
    >
      {getInitials(name, fallbackText)}
    </div>
  );
};

interface UserAccountModalProps {
  isOpen: boolean;
  userProfile: UserProfileData;
  stores: string[];
  hasLegacyLocalData: boolean;
  isSyncingCloud: boolean;
  teamInfo: TeamInfo | null;
  teamMembers: TeamMember[];
  isAdmin?: boolean;
  pendingDeleteRequestsCount?: number;
  onOpenStoresModal?: () => void;
  onOpenPendingDeleteRequests?: () => void;
  onNotify?: (msg: string, type: ToastType) => void;
  onClose: () => void;
  onSaveProfile: (patch: {
    displayName: string;
    storeName: string;
    roleTitle: string;
  }) => Promise<void>;
  onMigrateLegacyToAccount: () => Promise<void>;
  onCreateTeam: (teamName: string, migrateCurrent: boolean) => Promise<void>;
  onJoinTeam: (inviteCode: string) => Promise<void>;
  onRegenerateInviteCode: () => Promise<void>;
  onUpdateMemberRole?: (memberUid: string, role: 'admin' | 'member') => Promise<void>;
  onUpdateMemberStores?: (memberUid: string, allowedStores: string[]) => Promise<void>;
  canRenameStore?: boolean;
  onRenameStore?: (oldName: string, newName: string) => Promise<void> | void;
  onRemoveTeamMember: (memberUid: string) => Promise<void>;
  onLeaveTeamWithCode?: (authCode: string) => Promise<void>;
  onSwitchToPersonal: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const UserAccountModal: React.FC<UserAccountModalProps> = ({
  isOpen,
  userProfile,
  stores,
  hasLegacyLocalData,
  isSyncingCloud,
  teamInfo,
  teamMembers,
  isAdmin = true,
  pendingDeleteRequestsCount = 0,
  onOpenStoresModal,
  onOpenPendingDeleteRequests,
  onNotify,
  onClose,
  onSaveProfile,
  onMigrateLegacyToAccount,
  onCreateTeam,
  onJoinTeam,
  onRegenerateInviteCode,
  onUpdateMemberRole,
  onUpdateMemberStores,
  canRenameStore = true,
  onRenameStore,
  onRemoveTeamMember,
  onLeaveTeamWithCode,
  onSwitchToPersonal,
  onSignOut,
}) => {
  const [section, setSection] = useState<'profile' | 'team'>('profile');
  const dialogRef = useModalA11y<HTMLDivElement>(isOpen);
  const [displayName, setDisplayName] = useState(userProfile.displayName);
  const [storeName, setStoreName] = useState(userProfile.storeName);
  const [roleTitle, setRoleTitle] = useState(userProfile.roleTitle);
  const [isSaving, setIsSaving] = useState(false);
  const [profileSavedNotice, setProfileSavedNotice] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);

  // Account password change states
  const [showPasswordPanel, setShowPasswordPanel] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPassFields, setShowPassFields] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState<string | null>(null);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [resettingMemberUid, setResettingMemberUid] = useState<string | null>(null);

  // Team creation / join / leave auth states
  const [newTeamName, setNewTeamName] = useState('');
  const [migrateToTeam, setMigrateToTeam] = useState(true);
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [teamBusy, setTeamBusy] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedInviteMsg, setCopiedInviteMsg] = useState(false);
  const [leaveAuthCode, setLeaveAuthCode] = useState<string>('');
  const [leaveCodeLoading, setLeaveCodeLoading] = useState(false);
  const [copiedLeaveCode, setCopiedLeaveCode] = useState(false);
  const [showLeaveForm, setShowLeaveForm] = useState(false);
  const [leaveCodeInput, setLeaveCodeInput] = useState('');
  const [expandedStoresMemberUid, setExpandedStoresMemberUid] = useState<string | null>(null);
  const [confirmRemoveMemberUid, setConfirmRemoveMemberUid] = useState<string | null>(null);
  const [isRenamingStore, setIsRenamingStore] = useState(false);
  const [renameStoreDraft, setRenameStoreDraft] = useState('');
  const [renameStoreError, setRenameStoreError] = useState<string | null>(null);
  const [renameStoreBusy, setRenameStoreBusy] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDisplayName(userProfile.displayName);
    setStoreName(userProfile.storeName);
    setRoleTitle(userProfile.roleTitle);
    setProfileSavedNotice(false);
    setConfirmingSignOut(false);
    setConfirmRemoveMemberUid(null);
    setCopiedInviteMsg(false);
    setNewTeamName(userProfile.storeName ? `Equipe ${userProfile.storeName}` : 'Equipe da Loja');
    setTeamError(null);
    setShowPasswordPanel(false);
    setCurrentPassword('');
    setNewPassword('');
    setConfirmNewPassword('');
    setPasswordError(null);
    setPasswordSuccess(null);
    setShowLeaveForm(false);
    setLeaveCodeInput('');
    setIsRenamingStore(false);
    setRenameStoreDraft('');
    setRenameStoreError(null);
  }, [isOpen, userProfile]);

  const storeOptions = useMemo(() => {
    const clean = new Set(stores.filter(Boolean));
    if (userProfile.storeName) clean.add(userProfile.storeName);
    if (storeName) clean.add(storeName);
    if (clean.size === 0) clean.add('Loja Principal');
    return Array.from(clean);
  }, [stores, userProfile.storeName, storeName]);

  const activeTeamId = teamInfo?.id || '';
  const isOwnerOfTeam = Boolean(teamInfo && teamInfo.ownerId === userProfile.uid);

  useEffect(() => {
    if (!isOpen || !activeTeamId || !isOwnerOfTeam || section !== 'team') return;
    let cancelled = false;
    setLeaveCodeLoading(true);
    void getOrCreateTeamLeaveCode(activeTeamId)
      .then((code) => {
        if (!cancelled) setLeaveAuthCode(code);
      })
      .catch(() => {
        if (!cancelled) {
          setTeamError('Não foi possível carregar o código de autorização de saída.');
        }
      })
      .finally(() => {
        if (!cancelled) setLeaveCodeLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, activeTeamId, isOwnerOfTeam, section]);

  if (!isOpen) return null;

  const isTeamOwner = Boolean(teamInfo && teamInfo.ownerId === userProfile.uid);
  const currentTeamMember = teamMembers.find((m) => m.uid === userProfile.uid);
  const currentTeamRoleLabel = isTeamOwner
    ? 'Proprietário (ADM)'
    : currentTeamMember?.role === 'admin'
    ? 'Administrador'
    : teamInfo
    ? 'Colaborador'
    : isAdmin
    ? 'Administrador'
    : 'Conta Pessoal';
  const canManageTeamPasswords = Boolean(isAdmin || isTeamOwner);

  const authUser = auth.currentUser;
  const providerIds = authUser?.providerData?.map((p) => p.providerId) || [];
  const hasPasswordProvider = providerIds.includes('password');
  const hasGoogleProvider = providerIds.includes('google.com');
  const isEmailVerified = Boolean(authUser?.emailVerified);

  const isDirty =
    displayName.trim() !== (userProfile.displayName || '').trim() ||
    storeName.trim() !== (userProfile.storeName || '').trim() ||
    roleTitle.trim() !== (userProfile.roleTitle || '').trim();

  const mapAuthPasswordError = (err: unknown): string => {
    const code =
      typeof err === 'object' && err !== null && 'code' in err
        ? String((err as { code?: unknown }).code || '')
        : '';
    if (code === 'auth/wrong-password' || code === 'auth/invalid-credential') {
      return 'Senha atual incorreta. Verifique e tente novamente.';
    }
    if (code === 'auth/weak-password') {
      return 'A nova senha é muito fraca. Use pelo menos 6 caracteres.';
    }
    if (code === 'auth/too-many-requests') {
      return 'Muitas tentativas seguidas. Aguarde alguns minutos e tente novamente.';
    }
    if (code === 'auth/requires-recent-login') {
      return 'Por segurança, saia e entre novamente antes de trocar a senha.';
    }
    if (code === 'auth/user-not-found') {
      return 'E-mail não encontrado no sistema de login.';
    }
    return 'Não foi possível concluir a operação de senha agora.';
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (!currentPassword) {
      setPasswordError('Informe sua senha atual.');
      return;
    }
    if (newPassword.length < 6) {
      setPasswordError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setPasswordError('A confirmação não coincide com a nova senha.');
      return;
    }
    if (newPassword === currentPassword) {
      setPasswordError('A nova senha deve ser diferente da senha atual.');
      return;
    }

    const activeUser = auth.currentUser;
    if (!activeUser || !activeUser.email) {
      setPasswordError('Sessão inválida. Faça login novamente.');
      return;
    }

    setPasswordBusy(true);
    try {
      const credential = EmailAuthProvider.credential(activeUser.email, currentPassword);
      await reauthenticateWithCredential(activeUser, credential);
      await updatePassword(activeUser, newPassword);
      setCurrentPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setPasswordSuccess('Senha alterada com sucesso!');
      onNotify?.('Sua senha foi atualizada com sucesso!', 'success');
    } catch (err) {
      setPasswordError(mapAuthPasswordError(err));
    } finally {
      setPasswordBusy(false);
    }
  };

  const handleSendPasswordReset = async (targetEmail: string, memberUid?: string) => {
    const cleanEmail = targetEmail.trim();
    if (!cleanEmail) return;
    if (memberUid) {
      setResettingMemberUid(memberUid);
      setTeamError(null);
    } else {
      setPasswordBusy(true);
      setPasswordError(null);
      setPasswordSuccess(null);
    }

    try {
      await sendPasswordResetEmail(auth, cleanEmail);
      const msg = `Link de redefinição de senha enviado para ${cleanEmail}.`;
      if (memberUid) {
        onNotify?.(msg, 'success');
      } else {
        setPasswordSuccess(msg);
        onNotify?.(msg, 'success');
      }
    } catch (err) {
      const msg = mapAuthPasswordError(err);
      if (memberUid) {
        setTeamError(msg);
      } else {
        setPasswordError(msg);
      }
    } finally {
      if (memberUid) {
        setResettingMemberUid(null);
      } else {
        setPasswordBusy(false);
      }
    }
  };

  const handleResetProfileDraft = () => {
    setDisplayName(userProfile.displayName);
    setStoreName(userProfile.storeName);
    setRoleTitle(userProfile.roleTitle);
    setProfileSavedNotice(false);
  };

  const handleCopyEmail = async () => {
    if (!userProfile.email) return;
    const ok = await copyTextToClipboard(userProfile.email);
    if (ok) {
      setCopiedEmail(true);
      window.setTimeout(() => setCopiedEmail(false), 2000);
    }
  };

  const handleSubmitProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim() || userProfile.displayName,
        storeName: storeName.trim() || 'Loja Principal',
        roleTitle: roleTitle.trim() || 'Operador de Indenizações',
      });
      setProfileSavedNotice(true);
      window.setTimeout(() => setProfileSavedNotice(false), 2600);
    } catch {
      setProfileSavedNotice(false);
    } finally {
      setIsSaving(false);
    }
  };

  const handleCreateTeamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newTeamName.trim();
    if (!clean) {
      setTeamError('Informe um nome para a equipe ou loja.');
      return;
    }
    setTeamError(null);
    setTeamBusy(true);
    try {
      await onCreateTeam(clean, migrateToTeam);
    } catch (err) {
      setTeamError(err instanceof Error ? err.message : 'Não foi possível criar a equipe.');
    } finally {
      setTeamBusy(false);
    }
  };

  const handleJoinTeamSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = inviteCodeInput.trim();
    if (!clean) {
      setTeamError('Informe o código de convite da equipe.');
      return;
    }
    setTeamError(null);
    setTeamBusy(true);
    try {
      await onJoinTeam(clean);
      setInviteCodeInput('');
    } catch (err) {
      setTeamError(err instanceof Error ? err.message : 'Código de convite inválido.');
    } finally {
      setTeamBusy(false);
    }
  };

  const handleCopyInviteCode = async () => {
    if (!teamInfo?.inviteCode) return;
    const ok = await copyTextToClipboard(teamInfo.inviteCode);
    if (ok) {
      setCopiedCode(true);
      window.setTimeout(() => setCopiedCode(false), 2000);
    }
  };

  const handleCopyLeaveCode = async () => {
    if (!leaveAuthCode) return;
    const ok = await copyTextToClipboard(leaveAuthCode);
    if (ok) {
      setCopiedLeaveCode(true);
      window.setTimeout(() => setCopiedLeaveCode(false), 2000);
    }
  };

  const handleRegenerateLeaveCode = async () => {
    if (!teamInfo) return;
    setTeamBusy(true);
    setTeamError(null);
    try {
      const nextCode = await regenerateTeamLeaveCode(teamInfo.id);
      setLeaveAuthCode(nextCode);
      onNotify?.(`Novo código de saída gerado: ${nextCode}`, 'success');
    } catch (err) {
      setTeamError(
        err instanceof Error
          ? err.message
          : 'Não foi possível gerar um novo código de autorização de saída.'
      );
    } finally {
      setTeamBusy(false);
    }
  };

  const handleConfirmLeaveSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = leaveCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 6) {
      setTeamError('Digite o código de autorização fornecido pelo administrador proprietário.');
      return;
    }
    if (!onLeaveTeamWithCode) return;
    setTeamBusy(true);
    setTeamError(null);
    try {
      await onLeaveTeamWithCode(clean);
      setShowLeaveForm(false);
      setLeaveCodeInput('');
    } catch (err) {
      setTeamError(
        err instanceof Error
          ? err.message
          : 'Código de autorização inválido. Solicite o código ao administrador proprietário.'
      );
    } finally {
      setTeamBusy(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[65] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-md"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Perfil e conta de usuário"
        tabIndex={-1}
        className="liquid-glass-modal modal-panel-animate w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 space-y-5 outline-none"
      >
        {/* Hero Profile Header */}
        <div className="flex items-start justify-between gap-3 pb-3.5 border-b border-slate-300/40 dark:border-white/10">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="relative shrink-0">
              <ProfileAvatar
                src={userProfile.photoUrl}
                name={displayName || userProfile.displayName}
                fallbackText={userProfile.email}
                sizeClass="w-14 h-14 rounded-2xl"
                textClass="text-base"
                ringClass={
                  teamInfo
                    ? 'ring-2 ring-indigo-500/40 dark:ring-indigo-400/40'
                    : 'ring-2 ring-sky-500/35 dark:ring-white/20'
                }
                gradientClass={
                  teamInfo
                    ? 'bg-gradient-to-br from-indigo-500 to-violet-600'
                    : 'bg-gradient-to-br from-sky-500 to-indigo-600'
                }
              />
              <span
                title={teamInfo ? 'Equipe ativa' : 'Espaço pessoal'}
                className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white dark:border-slate-900 ${
                  teamInfo ? 'bg-indigo-500' : 'bg-emerald-500'
                }`}
              />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex items-center gap-1.5 min-w-0">
                <h3 className="text-base font-bold truncate text-slate-900 dark:text-white">
                  {displayName.trim() || userProfile.displayName}
                </h3>
                {isEmailVerified && (
                  <BadgeCheck
                    className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0"
                    aria-label="E-mail verificado"
                  />
                )}
              </div>
              <p className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 truncate">
                {currentTeamRoleLabel}
                {userProfile.storeName ? ` · ${userProfile.storeName}` : ''}
              </p>
              <div className="flex items-center gap-1.5 min-w-0">
                <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                  {userProfile.email}
                </p>
                {userProfile.email && (
                  <button
                    type="button"
                    onClick={() => void handleCopyEmail()}
                    title="Copiar e-mail"
                    aria-label="Copiar e-mail da conta"
                    className="p-1 rounded-md text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-500/10 transition shrink-0"
                  >
                    {copiedEmail ? (
                      <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                    ) : (
                      <Copy className="w-3 h-3" />
                    )}
                  </button>
                )}
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-full hover:bg-slate-500/10 transition shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Workspace Status + Section Switcher */}
        <div className="space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 px-1">
            <span className="inline-flex items-center gap-1.5 font-medium truncate">
              {teamInfo ? (
                <>
                  <Users className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <span className="truncate">
                    Equipe ativa: <strong>{teamInfo.name}</strong>
                  </span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Espaço pessoal isolado</span>
                </>
              )}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300 shrink-0">
              <Cloud className="w-3.5 h-3.5" />
              <span>{isSyncingCloud ? 'Sincronizando...' : 'Nuvem ativa'}</span>
            </span>
          </div>

          <div className="liquid-pill-bar p-1 grid grid-cols-2 gap-1">
            <button
              type="button"
              onClick={() => setSection('profile')}
              className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                section === 'profile'
                  ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              <span>Minha Conta</span>
            </button>
            <button
              type="button"
              onClick={() => setSection('team')}
              className={`py-2 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                section === 'team'
                  ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>
                Equipe da Loja{teamMembers.length > 0 ? ` (${teamMembers.length})` : ''}
              </span>
            </button>
          </div>
        </div>

        {section === 'profile' ? (
          <>
            {hasLegacyLocalData && (
              <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-400/30 space-y-2">
                <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
                  Encontramos dados salvos neste navegador antes do login
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                  Você pode importar marcas, tratativas e créditos anteriores diretamente para este espaço.
                </p>
                <button
                  type="button"
                  disabled={isSyncingCloud}
                  onClick={onMigrateLegacyToAccount}
                  className="apple-btn-primary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                >
                  <Cloud className="w-3.5 h-3.5" />
                  <span>Importar agora</span>
                </button>
              </div>
            )}

            <form onSubmit={handleSubmitProfile} className="space-y-3.5">
              <div>
                <label className="block text-xs font-semibold mb-1">Nome de Exibição</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => {
                      setDisplayName(e.target.value);
                      setProfileSavedNotice(false);
                    }}
                    maxLength={80}
                    placeholder="Seu nome completo"
                    className="glass-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1">
                    <label className="block text-xs font-semibold">Loja / Unidade Padrão</label>
                    {canRenameStore && onRenameStore ? (
                      !isRenamingStore && (
                        <button
                          type="button"
                          onClick={() => {
                            const currentStore = storeOptions.includes(storeName)
                              ? storeName
                              : storeOptions[0];
                            setRenameStoreDraft(currentStore);
                            setRenameStoreError(null);
                            setIsRenamingStore(true);
                          }}
                          title="Renomear esta loja / unidade"
                          className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline inline-flex items-center gap-1 shrink-0"
                        >
                          <Pencil className="w-3 h-3" />
                          <span>Editar nome</span>
                        </button>
                      )
                    ) : (
                      <span
                        title="Somente o administrador proprietário pode renomear lojas"
                        className="text-[10px] font-medium text-slate-400 dark:text-slate-500 inline-flex items-center gap-1 shrink-0"
                      >
                        <Lock className="w-2.5 h-2.5" />
                        <span>Só proprietário</span>
                      </span>
                    )}
                  </div>

                  {isRenamingStore && canRenameStore && onRenameStore ? (
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-1.5">
                        <div className="relative flex-1 min-w-0">
                          <Store className="w-4 h-4 text-sky-500 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            type="text"
                            autoFocus
                            maxLength={80}
                            value={renameStoreDraft}
                            onChange={(e) => {
                              setRenameStoreDraft(e.target.value);
                              setRenameStoreError(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                e.preventDefault();
                                setIsRenamingStore(false);
                                setRenameStoreError(null);
                              } else if (e.key === 'Enter') {
                                e.preventDefault();
                                const currentStore = storeOptions.includes(storeName)
                                  ? storeName
                                  : storeOptions[0];
                                const next = renameStoreDraft.trim().slice(0, 80);
                                if (!next) {
                                  setRenameStoreError('Informe o novo nome da loja.');
                                  return;
                                }
                                if (next === currentStore) {
                                  setIsRenamingStore(false);
                                  return;
                                }
                                if (
                                  storeOptions.some(
                                    (s) =>
                                      s.toLowerCase() === next.toLowerCase() &&
                                      s !== currentStore
                                  )
                                ) {
                                  setRenameStoreError('Já existe uma loja com este nome.');
                                  return;
                                }
                                setRenameStoreBusy(true);
                                void Promise.resolve(onRenameStore(currentStore, next))
                                  .then(() => {
                                    setStoreName(next);
                                    setIsRenamingStore(false);
                                    setRenameStoreError(null);
                                  })
                                  .catch((err) => {
                                    setRenameStoreError(
                                      err instanceof Error
                                        ? err.message
                                        : 'Não foi possível renomear a loja.'
                                    );
                                  })
                                  .finally(() => setRenameStoreBusy(false));
                              }
                            }}
                            placeholder="Novo nome da loja"
                            className="glass-input w-full pl-9 pr-2.5 py-2 text-xs sm:text-sm"
                          />
                        </div>
                        <button
                          type="button"
                          disabled={renameStoreBusy}
                          aria-label="Salvar novo nome da loja"
                          title="Salvar novo nome"
                          onClick={() => {
                            const currentStore = storeOptions.includes(storeName)
                              ? storeName
                              : storeOptions[0];
                            const next = renameStoreDraft.trim().slice(0, 80);
                            if (!next) {
                              setRenameStoreError('Informe o novo nome da loja.');
                              return;
                            }
                            if (next === currentStore) {
                              setIsRenamingStore(false);
                              return;
                            }
                            if (
                              storeOptions.some(
                                (s) =>
                                  s.toLowerCase() === next.toLowerCase() &&
                                  s !== currentStore
                              )
                            ) {
                              setRenameStoreError('Já existe uma loja com este nome.');
                              return;
                            }
                            setRenameStoreBusy(true);
                            void Promise.resolve(onRenameStore(currentStore, next))
                              .then(() => {
                                setStoreName(next);
                                setIsRenamingStore(false);
                                setRenameStoreError(null);
                              })
                              .catch((err) => {
                                setRenameStoreError(
                                  err instanceof Error
                                    ? err.message
                                    : 'Não foi possível renomear a loja.'
                                );
                              })
                              .finally(() => setRenameStoreBusy(false));
                          }}
                          className="apple-btn-primary p-2 text-xs shrink-0 disabled:opacity-50"
                        >
                          <Check className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          disabled={renameStoreBusy}
                          aria-label="Cancelar edição do nome da loja"
                          title="Cancelar"
                          onClick={() => {
                            setIsRenamingStore(false);
                            setRenameStoreError(null);
                          }}
                          className="apple-btn-secondary p-2 text-xs shrink-0 disabled:opacity-50"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      {renameStoreError && (
                        <p className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                          {renameStoreError}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="relative">
                      <Store className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <select
                        value={storeOptions.includes(storeName) ? storeName : storeOptions[0]}
                        onChange={(e) => {
                          setStoreName(e.target.value);
                          setProfileSavedNotice(false);
                        }}
                        className="glass-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm"
                      >
                        {storeOptions.map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Função / Cargo</label>
                  <input
                    type="text"
                    value={roleTitle}
                    onChange={(e) => {
                      setRoleTitle(e.target.value);
                      setProfileSavedNotice(false);
                    }}
                    maxLength={50}
                    placeholder="Operador de Indenizações"
                    className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                  />
                </div>
              </div>

              {(isDirty || profileSavedNotice) && (
                <div
                  className={`flex items-center justify-between gap-2 px-3 py-2 rounded-xl text-[11px] font-medium border ${
                    profileSavedNotice
                      ? 'bg-emerald-500/10 border-emerald-400/30 text-emerald-700 dark:text-emerald-300'
                      : 'bg-amber-500/10 border-amber-400/30 text-amber-800 dark:text-amber-200'
                  }`}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {profileSavedNotice ? (
                      <>
                        <Check className="w-3.5 h-3.5" />
                        <span>Alterações do perfil salvas na nuvem.</span>
                      </>
                    ) : (
                      <span>Você tem alterações não salvas.</span>
                    )}
                  </span>
                  {isDirty && !profileSavedNotice && (
                    <button
                      type="button"
                      onClick={handleResetProfileDraft}
                      className="inline-flex items-center gap-1 font-semibold hover:underline"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Desfazer</span>
                    </button>
                  )}
                </div>
              )}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-300/40 dark:border-white/10">
                {confirmingSignOut ? (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void onSignOut()}
                      className="px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Confirmar saída</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmingSignOut(false)}
                      className="apple-btn-secondary px-2.5 py-2 text-xs font-medium"
                    >
                      Cancelar
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmingSignOut(true)}
                    className="apple-btn-secondary px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Sair da Conta</span>
                  </button>
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="apple-btn-secondary px-3.5 py-2 text-xs font-medium"
                  >
                    Fechar
                  </button>
                  <button
                    type="submit"
                    disabled={isSaving || !isDirty}
                    className="apple-btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSaving ? 'Salvando...' : 'Salvar Perfil'}</span>
                  </button>
                </div>
              </div>
            </form>

            {/* Security & Password Section (All Users) */}
            <div className="pt-3 border-t border-slate-300/40 dark:border-white/10 space-y-3">
              {hasPasswordProvider || canManageTeamPasswords ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setShowPasswordPanel((v) => !v);
                      setPasswordError(null);
                      setPasswordSuccess(null);
                    }}
                    className="w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl bg-slate-900/5 dark:bg-white/5 hover:bg-slate-900/8 dark:hover:bg-white/10 border border-slate-300/40 dark:border-white/10 transition text-left"
                  >
                    <span className="flex items-center gap-2 text-xs font-bold text-slate-800 dark:text-slate-100">
                      <Lock className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                      <span>Segurança e Senha</span>
                    </span>
                    <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                      {showPasswordPanel ? 'Ocultar' : 'Gerenciar'}
                    </span>
                  </button>

                  {showPasswordPanel && (
                    <form
                      onSubmit={handleChangeOwnPassword}
                      className="p-4 rounded-2xl bg-white/55 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 space-y-3"
                    >
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        Atualize sua senha informando a senha atual ou envie um link oficial de redefinição para o seu e-mail.
                      </p>

                      {passwordError && (
                        <div
                          role="alert"
                          className="p-2.5 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-700 dark:text-rose-200"
                        >
                          {passwordError}
                        </div>
                      )}
                      {passwordSuccess && (
                        <div className="p-2.5 rounded-xl bg-emerald-500/12 border border-emerald-400/35 text-xs font-semibold text-emerald-700 dark:text-emerald-200">
                          {passwordSuccess}
                        </div>
                      )}

                      <div>
                        <label className="block text-[11px] font-semibold mb-1">
                          Senha atual *
                        </label>
                        <div className="relative">
                          <input
                            type={showPassFields ? 'text' : 'password'}
                            value={currentPassword}
                            onChange={(e) => setCurrentPassword(e.target.value)}
                            placeholder="Digite sua senha atual"
                            autoComplete="current-password"
                            className="glass-input w-full pl-3 pr-9 py-2 text-xs sm:text-sm"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassFields((v) => !v)}
                            aria-label={showPassFields ? 'Ocultar senhas' : 'Mostrar senhas'}
                            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 absolute right-1.5 top-1/2 -translate-y-1/2"
                          >
                            {showPassFields ? (
                              <EyeOff className="w-3.5 h-3.5" />
                            ) : (
                              <Eye className="w-3.5 h-3.5" />
                            )}
                          </button>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            Nova senha *
                          </label>
                          <input
                            type={showPassFields ? 'text' : 'password'}
                            value={newPassword}
                            onChange={(e) => setNewPassword(e.target.value)}
                            placeholder="Mín. 6 caracteres"
                            autoComplete="new-password"
                            className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-semibold mb-1">
                            Confirmar nova senha *
                          </label>
                          <input
                            type={showPassFields ? 'text' : 'password'}
                            value={confirmNewPassword}
                            onChange={(e) => setConfirmNewPassword(e.target.value)}
                            placeholder="Repita a nova senha"
                            autoComplete="new-password"
                            className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <button
                          type="button"
                          disabled={passwordBusy}
                          onClick={() => void handleSendPasswordReset(userProfile.email)}
                          className="apple-btn-secondary px-3 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>Enviar link por e-mail</span>
                        </button>

                        <button
                          type="submit"
                          disabled={passwordBusy}
                          className="apple-btn-primary px-4 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>{passwordBusy ? 'Alterando...' : 'Atualizar Senha'}</span>
                        </button>
                      </div>
                    </form>
                  )}
                </>
              ) : (
                <div className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-2xl bg-slate-900/5 dark:bg-white/5 border border-slate-300/35 dark:border-white/10">
                  <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    {hasGoogleProvider
                      ? 'Login protegido pela sua conta Google. Gerencie senha e segurança diretamente nas configurações do Google.'
                      : 'Segurança gerenciada pelo seu provedor de login.'}
                  </p>
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="space-y-4">
            {teamError && (
              <div
                role="alert"
                className="p-3 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-700 dark:text-rose-200"
              >
                {teamError}
              </div>
            )}

            {teamInfo ? (
              <>
                <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-400/30 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900 dark:text-white">
                        {teamInfo.name}
                      </h4>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 mt-0.5">
                        Sincronização ao vivo ativada · Toda a equipe visualiza as mesmas tratativas, fotos, NFDs e créditos.
                      </p>
                    </div>
                    <span className="text-[11px] font-semibold text-indigo-700 dark:text-indigo-300 shrink-0">
                      {currentTeamRoleLabel}
                    </span>
                  </div>

                  {/* Invite Code Box (Owner / ADM only) */}
                  {canManageTeamPasswords && (
                    <div className="pt-2 border-t border-indigo-400/20 space-y-1.5">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 block">
                        Código de Convite para Colaboradores
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="px-3 py-1.5 rounded-xl bg-white/75 dark:bg-slate-900/75 border border-indigo-300/50 dark:border-white/15 font-mono text-sm font-bold tracking-widest text-slate-900 dark:text-white select-all">
                          {teamInfo.inviteCode}
                        </code>
                        <button
                          type="button"
                          onClick={handleCopyInviteCode}
                          className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          {copiedCode ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                        {canManageTeamPasswords && (
                          <>
                            <button
                              type="button"
                              onClick={async () => {
                                const msg = `Olá! Para entrar na equipe "${teamInfo.name}" no Tratativa de Indenizações:\n1. Acesse: ${window.location.origin}\n2. Crie ou entre com sua conta e confirme o e-mail\n3. Em Conta → Equipe, digite o código: ${teamInfo.inviteCode}`;
                                const ok = await copyTextToClipboard(msg);
                                if (ok) {
                                  setCopiedInviteMsg(true);
                                  onNotify?.('Mensagem de convite copiada para enviar no WhatsApp!', 'success');
                                  window.setTimeout(() => setCopiedInviteMsg(false), 2000);
                                }
                              }}
                              title="Copiar mensagem pronta com link e código para enviar no WhatsApp"
                              className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                            >
                              {copiedInviteMsg ? (
                                <>
                                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                                  <span>Convite copiado</span>
                                </>
                              ) : (
                                <>
                                  <UserPlus className="w-3.5 h-3.5" />
                                  <span>Copiar convite</span>
                                </>
                              )}
                            </button>
                            <button
                              type="button"
                              disabled={teamBusy}
                              onClick={async () => {
                                setTeamBusy(true);
                                setTeamError(null);
                                try {
                                  await onRegenerateInviteCode();
                                } catch (err) {
                                  setTeamError(
                                    err instanceof Error
                                      ? err.message
                                      : 'Não foi possível gerar um novo código.'
                                  );
                                } finally {
                                  setTeamBusy(false);
                                }
                              }}
                              title="Gerar um novo código (invalida o código anterior)"
                              className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                            >
                              <RefreshCw className={`w-3.5 h-3.5 ${teamBusy ? 'animate-spin' : ''}`} />
                              <span>Novo Código</span>
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  )}

                  {/* Owner-Only Leave Authorization Code */}
                  {isTeamOwner && (
                    <div className="pt-2.5 border-t border-indigo-400/20 space-y-1.5">
                      <span className="text-[11px] font-semibold text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                        <Lock className="w-3 h-3 text-amber-600 dark:text-amber-400" />
                        <span>Código de Autorização para Saída (somente proprietário)</span>
                      </span>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                        Exigido para que qualquer membro saia da equipe. Gere um novo código após liberar alguém.
                      </p>
                      <div className="flex flex-wrap items-center gap-2">
                        <code className="px-3 py-1.5 rounded-xl bg-amber-500/10 border border-amber-400/40 font-mono text-sm font-bold tracking-widest text-amber-900 dark:text-amber-200 select-all">
                          {leaveCodeLoading ? '••••••••' : leaveAuthCode || '--------'}
                        </code>
                        <button
                          type="button"
                          disabled={!leaveAuthCode || leaveCodeLoading}
                          onClick={handleCopyLeaveCode}
                          className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-50"
                        >
                          {copiedLeaveCode ? (
                            <>
                              <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                              <span>Copiado</span>
                            </>
                          ) : (
                            <>
                              <Copy className="w-3.5 h-3.5" />
                              <span>Copiar</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          disabled={teamBusy || leaveCodeLoading}
                          onClick={() => void handleRegenerateLeaveCode()}
                          title="Gerar novo código de saída (invalida o código anterior)"
                          className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${teamBusy ? 'animate-spin' : ''}`} />
                          <span>Novo Código</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Admin Quick Options (Owner & Delegated ADM) */}
                {canManageTeamPasswords && (onOpenStoresModal || onOpenPendingDeleteRequests) && (
                  <div className="p-3.5 rounded-2xl bg-sky-500/8 border border-sky-400/25 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-bold text-sky-800 dark:text-sky-200 inline-flex items-center gap-1.5">
                        <ShieldCheck className="w-3.5 h-3.5" />
                        <span>Opções de Administração</span>
                      </span>
                      <span className="text-[10px] font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                        {teamInfo.stores.length} loja(s) · {teamMembers.length} membro(s)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {onOpenStoresModal && (
                        <button
                          type="button"
                          onClick={onOpenStoresModal}
                          className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Store className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                          <span>Gerenciar Lojas</span>
                        </button>
                      )}
                      {onOpenPendingDeleteRequests && (
                        <button
                          type="button"
                          onClick={onOpenPendingDeleteRequests}
                          className={`px-3 py-1.5 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition border ${
                            pendingDeleteRequestsCount > 0
                              ? 'bg-rose-500/12 border-rose-400/40 text-rose-700 dark:text-rose-200 hover:bg-rose-500/18'
                              : 'apple-btn-secondary border-transparent'
                          }`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>
                            Solicitações de Exclusão
                            {pendingDeleteRequestsCount > 0
                              ? ` (${pendingDeleteRequestsCount})`
                              : ''}
                          </span>
                        </button>
                      )}
                    </div>
                    {!isTeamOwner && (
                      <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                        Como administrador, você pode gerenciar lojas, gerar novo código de convite, definir lojas por colaborador, remover colaboradores comuns, aprovar exclusões e excluir registros diretamente.
                      </p>
                    )}
                  </div>
                )}

                {/* Members List */}
                <div className="space-y-2">
                  <h4 className="text-xs font-bold text-slate-500">
                    Membros com Acesso ({teamMembers.length})
                  </h4>
                  <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
                    {teamMembers.map((m) => {
                      const memberRoleLabel =
                        m.role === 'owner'
                          ? 'Proprietário (ADM)'
                          : m.role === 'admin'
                          ? 'Administrador'
                          : 'Colaborador';
                      const memberStores = Array.isArray(m.allowedStores)
                        ? m.allowedStores.filter(Boolean)
                        : [];
                      const isRestricted = m.role === 'member' && memberStores.length > 0;
                      const storeBadgeLabel =
                        !canManageTeamPasswords || m.role !== 'member'
                          ? ''
                          : isRestricted
                          ? `Acesso exclusivo: ${memberStores.join(', ')}`
                          : 'Acesso: todas as lojas';
                      const canToggleRole =
                        isTeamOwner &&
                        Boolean(onUpdateMemberRole) &&
                        m.uid !== userProfile.uid &&
                        m.role !== 'owner';
                      const canConfigureStores =
                        canManageTeamPasswords &&
                        Boolean(onUpdateMemberStores) &&
                        m.role === 'member' &&
                        m.uid !== userProfile.uid;
                      const isStoresExpanded = expandedStoresMemberUid === m.uid;
                      const availableStores =
                        teamInfo?.stores && teamInfo.stores.length > 0
                          ? teamInfo.stores
                          : stores;
                      const nextRole: 'admin' | 'member' =
                        m.role === 'admin' ? 'member' : 'admin';

                      return (
                        <div
                          key={m.uid}
                          className="px-3 py-2 rounded-xl bg-white/55 dark:bg-white/5 border border-slate-300/35 dark:border-white/10 space-y-2"
                        >
                          <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2.5 min-w-0 flex-1">
                              <ProfileAvatar
                                src={m.uid === userProfile.uid ? userProfile.photoUrl : m.photoUrl}
                                name={m.displayName}
                                fallbackText={canManageTeamPasswords ? m.email : m.displayName}
                                sizeClass="w-8 h-8 rounded-xl"
                                textClass="text-[11px]"
                                ringClass="ring-1 ring-slate-300/60 dark:ring-white/15"
                                gradientClass={
                                  m.role === 'owner'
                                    ? 'bg-gradient-to-br from-amber-500 to-orange-600'
                                    : m.role === 'admin'
                                    ? 'bg-gradient-to-br from-indigo-500 to-violet-600'
                                    : 'bg-gradient-to-br from-sky-500 to-cyan-600'
                                }
                              />
                              <div className="min-w-0 flex-1">
                                <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">
                                  {m.displayName}
                                  {m.uid === userProfile.uid ? ' (Você)' : ''}
                                </p>
                                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                                  {canManageTeamPasswords
                                    ? `${m.email} · ${memberRoleLabel}`
                                    : memberRoleLabel}
                                </p>
                                {canManageTeamPasswords && storeBadgeLabel && (
                                  <p
                                    className={`text-[10px] font-medium truncate mt-0.5 ${
                                      isRestricted
                                        ? 'text-sky-700 dark:text-sky-300'
                                        : 'text-slate-400 dark:text-slate-500'
                                    }`}
                                  >
                                    {storeBadgeLabel}
                                  </p>
                                )}
                              </div>
                            </div>
                            {canManageTeamPasswords && m.uid !== userProfile.uid && (
                              <div className="flex items-center gap-1 shrink-0">
                                {canConfigureStores && (
                                  <button
                                    type="button"
                                    disabled={teamBusy}
                                    onClick={() =>
                                      setExpandedStoresMemberUid((prev) =>
                                        prev === m.uid ? null : m.uid
                                      )
                                    }
                                    title={`Configurar lojas permitidas para edição de ${m.displayName}`}
                                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-50 ${
                                      isStoresExpanded || isRestricted
                                        ? 'text-sky-700 dark:text-sky-300 bg-sky-500/15 hover:bg-sky-500/22 border border-sky-400/35'
                                        : 'text-slate-600 dark:text-slate-300 bg-slate-500/8 hover:bg-slate-500/15 border border-slate-300/40 dark:border-white/15'
                                    }`}
                                  >
                                    <Store className="w-3 h-3" />
                                    <span>Lojas</span>
                                  </button>
                                )}
                                {canToggleRole && onUpdateMemberRole && (
                                  <button
                                    type="button"
                                    disabled={teamBusy}
                                    onClick={async () => {
                                      setTeamBusy(true);
                                      setTeamError(null);
                                      try {
                                        await onUpdateMemberRole(m.uid, nextRole);
                                      } catch (err) {
                                        setTeamError(
                                          err instanceof Error
                                            ? err.message
                                            : 'Não foi possível alterar a permissão deste membro.'
                                        );
                                      } finally {
                                        setTeamBusy(false);
                                      }
                                    }}
                                    title={
                                      m.role === 'admin'
                                        ? `Remover permissão de administrador de ${m.displayName}`
                                        : `Promover ${m.displayName} a administrador da equipe`
                                    }
                                    className={`px-2 py-1 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1 transition-colors disabled:opacity-50 ${
                                      m.role === 'admin'
                                        ? 'text-amber-700 dark:text-amber-300 bg-amber-500/12 hover:bg-amber-500/20 border border-amber-400/30'
                                        : 'text-indigo-700 dark:text-indigo-300 bg-indigo-500/12 hover:bg-indigo-500/20 border border-indigo-400/30'
                                    }`}
                                  >
                                    {m.role === 'admin' ? (
                                      <>
                                        <ShieldOff className="w-3 h-3" />
                                        <span>Remover ADM</span>
                                      </>
                                    ) : (
                                      <>
                                        <ShieldPlus className="w-3 h-3" />
                                        <span>Dar ADM</span>
                                      </>
                                    )}
                                  </button>
                                )}
                                <button
                                  type="button"
                                  disabled={teamBusy || resettingMemberUid === m.uid}
                                  onClick={() => void handleSendPasswordReset(m.email, m.uid)}
                                  title={`Enviar link de troca de senha para ${m.email}`}
                                  aria-label={`Enviar link de troca de senha para ${m.displayName}`}
                                  className="p-1.5 rounded-lg text-sky-600 dark:text-sky-400 hover:bg-sky-500/12 transition-colors disabled:opacity-50"
                                >
                                  <KeyRound className="w-3.5 h-3.5" />
                                </button>
                                {(isTeamOwner || (canManageTeamPasswords && m.role === 'member')) && (
                                  confirmRemoveMemberUid === m.uid ? (
                                    <div className="flex items-center gap-1">
                                      <button
                                        type="button"
                                        disabled={teamBusy}
                                        onClick={async () => {
                                          setTeamBusy(true);
                                          setTeamError(null);
                                          try {
                                            await onRemoveTeamMember(m.uid);
                                            setConfirmRemoveMemberUid(null);
                                          } catch (err) {
                                            setTeamError(
                                              err instanceof Error
                                                ? err.message
                                                : 'Não foi possível remover este colaborador.'
                                            );
                                          } finally {
                                            setTeamBusy(false);
                                          }
                                        }}
                                        className="px-2 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold transition disabled:opacity-50"
                                      >
                                        Remover
                                      </button>
                                      <button
                                        type="button"
                                        disabled={teamBusy}
                                        onClick={() => setConfirmRemoveMemberUid(null)}
                                        className="px-2 py-1 rounded-lg bg-slate-500/12 hover:bg-slate-500/20 text-slate-700 dark:text-slate-200 text-[10px] font-semibold transition"
                                      >
                                        Não
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      disabled={teamBusy}
                                      onClick={() => setConfirmRemoveMemberUid(m.uid)}
                                      title="Remover acesso deste colaborador"
                                      aria-label={`Remover acesso de ${m.displayName}`}
                                      className="p-1.5 rounded-lg text-rose-600 dark:text-rose-400 hover:bg-rose-500/12 transition-colors disabled:opacity-50"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  )
                                )}
                              </div>
                            )}
                          </div>

                          {canConfigureStores && isStoresExpanded && onUpdateMemberStores && (
                            <div className="pt-2 border-t border-slate-300/30 dark:border-white/10 space-y-1.5">
                              <p className="text-[10px] text-slate-500 dark:text-slate-400 leading-snug">
                                O membro vê e edita apenas as lojas marcadas abaixo. Administradores e o proprietário/DEV têm acesso a todas as lojas.
                              </p>
                              <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={teamBusy}
                                  onClick={async () => {
                                    if (memberStores.length === 0) return;
                                    setTeamBusy(true);
                                    setTeamError(null);
                                    try {
                                      await onUpdateMemberStores(m.uid, []);
                                    } catch (err) {
                                      setTeamError(
                                        err instanceof Error
                                          ? err.message
                                          : 'Não foi possível atualizar as lojas.'
                                      );
                                    } finally {
                                      setTeamBusy(false);
                                    }
                                  }}
                                  className={`px-2 py-1 rounded-lg text-[10px] font-semibold transition border disabled:opacity-50 ${
                                    memberStores.length === 0
                                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border-emerald-400/40'
                                      : 'bg-white/60 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-300/40 dark:border-white/15 hover:border-emerald-400/40'
                                  }`}
                                >
                                  Todas as lojas
                                </button>
                                {availableStores.map((st) => {
                                  const selected = memberStores.includes(st);
                                  return (
                                    <button
                                      key={st}
                                      type="button"
                                      disabled={teamBusy}
                                      onClick={async () => {
                                        const next = selected
                                          ? memberStores.filter((item) => item !== st)
                                          : [...memberStores, st];
                                        setTeamBusy(true);
                                        setTeamError(null);
                                        try {
                                          await onUpdateMemberStores(m.uid, next);
                                        } catch (err) {
                                          setTeamError(
                                            err instanceof Error
                                              ? err.message
                                              : 'Não foi possível atualizar as lojas.'
                                          );
                                        } finally {
                                          setTeamBusy(false);
                                        }
                                      }}
                                      className={`px-2 py-1 rounded-lg text-[10px] font-semibold inline-flex items-center gap-1 transition border disabled:opacity-50 ${
                                        selected
                                          ? 'bg-sky-500/18 text-sky-800 dark:text-sky-200 border-sky-400/45'
                                          : 'bg-white/60 dark:bg-white/5 text-slate-600 dark:text-slate-300 border-slate-300/40 dark:border-white/15 hover:border-sky-400/40'
                                      }`}
                                    >
                                      {selected && <Check className="w-2.5 h-2.5" />}
                                      <span>{st}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Non-owner inline leave authorization form */}
                {!isTeamOwner && showLeaveForm && (
                  <form
                    onSubmit={handleConfirmLeaveSubmit}
                    className="p-3.5 rounded-2xl bg-rose-500/8 border border-rose-400/30 space-y-2.5"
                  >
                    <div className="space-y-1">
                      <label
                        htmlFor="leaveTeamAuthCodeInput"
                        className="text-xs font-bold text-rose-800 dark:text-rose-200 flex items-center gap-1.5"
                      >
                        <Lock className="w-3.5 h-3.5" />
                        <span>Código de autorização para sair da equipe</span>
                      </label>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                        Por segurança, sair da equipe exige o código fornecido pelo administrador proprietário.
                      </p>
                    </div>
                    <input
                      id="leaveTeamAuthCodeInput"
                      type="text"
                      value={leaveCodeInput}
                      onChange={(e) => setLeaveCodeInput(e.target.value.toUpperCase())}
                      maxLength={24}
                      placeholder="Digite o código (ex: S7K4M9QP)"
                      className="glass-input w-full px-3 py-2 text-xs sm:text-sm font-mono uppercase tracking-wider"
                    />
                    <div className="flex flex-wrap items-center justify-end gap-2">
                      <button
                        type="button"
                        disabled={teamBusy}
                        onClick={() => {
                          setShowLeaveForm(false);
                          setLeaveCodeInput('');
                          setTeamError(null);
                        }}
                        className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={teamBusy}
                        className="px-3.5 py-1.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition inline-flex items-center gap-1.5 disabled:opacity-60"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>{teamBusy ? 'Validando...' : 'Confirmar Saída'}</span>
                      </button>
                    </div>
                  </form>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-300/40 dark:border-white/10">
                  {!isTeamOwner ? (
                    <button
                      type="button"
                      disabled={teamBusy}
                      onClick={() => {
                        setTeamError(null);
                        setShowLeaveForm((v) => !v);
                      }}
                      className="apple-btn-secondary px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sair da Equipe</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={teamBusy}
                      onClick={async () => {
                        setTeamBusy(true);
                        try {
                          await onSwitchToPersonal();
                        } finally {
                          setTeamBusy(false);
                        }
                      }}
                      className="apple-btn-secondary px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200"
                    >
                      Alternar para Espaço Pessoal
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={onClose}
                    className="apple-btn-primary px-4 py-2 text-xs font-semibold"
                  >
                    Concluir
                  </button>
                </div>
              </>
            ) : (
              <div className="space-y-4">
                {/* Option A: Create Team */}
                <form
                  onSubmit={handleCreateTeamSubmit}
                  className="p-4 rounded-2xl bg-sky-500/10 border border-sky-400/30 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <PlusCircle className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      Criar Equipe Compartilhada da Loja
                    </h4>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Gere um código de convite para que outros logins da mesma loja acompanhem e atualizem as mesmas indenizações em tempo real.
                  </p>
                  <input
                    type="text"
                    value={newTeamName}
                    onChange={(e) => setNewTeamName(e.target.value)}
                    maxLength={80}
                    placeholder="Ex: Loja Centro — Calçados"
                    className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
                  />
                  <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-200 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={migrateToTeam}
                      onChange={(e) => setMigrateToTeam(e.target.checked)}
                      className="rounded accent-sky-600"
                    />
                    <span>Copiar minhas marcas, tratativas e créditos atuais para a equipe</span>
                  </label>
                  <button
                    type="submit"
                    disabled={teamBusy}
                    className="apple-btn-primary w-full py-2 px-4 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-60"
                  >
                    <Users className="w-3.5 h-3.5" />
                    <span>{teamBusy ? 'Criando equipe...' : 'Criar Espaço da Equipe'}</span>
                  </button>
                </form>

                {/* Option B: Join Team */}
                <form
                  onSubmit={handleJoinTeamSubmit}
                  className="p-4 rounded-2xl bg-white/55 dark:bg-white/5 border border-slate-300/40 dark:border-white/10 space-y-3"
                >
                  <div className="flex items-center gap-2">
                    <UserPlus className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                    <h4 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white">
                      Entrar em uma Equipe Existente
                    </h4>
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
                    Recebeu um código de convite da gerência ou de outro operador? Digite abaixo para acessar o painel compartilhado da loja.
                  </p>
                  <div className="flex gap-2">
                    <div className="relative flex-1">
                      <KeyRound className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={inviteCodeInput}
                        onChange={(e) => setInviteCodeInput(e.target.value.toUpperCase())}
                        maxLength={24}
                        placeholder="Código (ex: A8K4P9QW)"
                        className="glass-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm font-mono uppercase tracking-wider"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={teamBusy}
                      className="apple-btn-secondary px-4 py-2 text-xs font-semibold text-indigo-700 dark:text-indigo-300 shrink-0 disabled:opacity-60"
                    >
                      {teamBusy ? 'Entrando...' : 'Entrar'}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

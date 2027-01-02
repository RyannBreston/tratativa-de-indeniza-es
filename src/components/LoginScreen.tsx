import React, { useEffect, useState } from 'react';
import {
  applyActionCode,
  confirmPasswordReset,
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  verifyPasswordResetCode,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Coffee,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  Link2,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  Moon,
  Plus,
  RefreshCw,
  ShieldCheck,
  Star,
  Store,
  Sun,
  User as UserIcon,
  Users,
  X,
} from 'lucide-react';
import { BrandLogo } from './BrandLogo';
import { auth } from '../firebase';
import { GitHubIcon } from './GitHubDevSeal';
import { PWAInstallButton } from './PWAInstallButton';
import type { ThemeMode } from '../types/indemnity';
import {
  clearPendingRegistrationDraft,
  loadPendingRegistrationDraft,
  normalizeStoreList,
  savePendingRegistrationDraft,
  type RegistrationMeta,
} from '../utils/registrationDraft';
import {
  extractOobCodeFromInput,
  mapActionCodeError,
} from '../utils/firebaseActionLink';

type AuthMode = 'login' | 'register' | 'reset';
type RegisterStep = 1 | 2;
type StoreSetupMode = 'stores' | 'invite';

interface LoginScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  unverifiedUser: User | null;
  onRegistrationMeta: (meta: RegistrationMeta) => void;
  onVerifiedRefresh: () => Promise<void>;
  onNotify: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
  externalFeedback?: { type: 'success' | 'error'; message: string } | null;
  onClearExternalFeedback?: () => void;
  initialResetOobCode?: string | null;
  onResetOobCodeDone?: () => void;
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'E-mail ou senha incorretos. Verifique os dados e tente novamente.';
    case 'auth/invalid-email':
      return 'Informe um endereço de e-mail válido.';
    case 'auth/missing-email':
      return 'Informe seu endereço de e-mail antes de continuar.';
    case 'auth/missing-password':
      return 'Informe sua senha antes de continuar.';
    case 'auth/email-already-in-use':
      return 'Este e-mail já está cadastrado. Use a aba "Entrar" para acessar.';
    case 'auth/weak-password':
      return 'A senha deve ter pelo menos 6 caracteres.';
    case 'auth/too-many-requests':
      return 'Muitas tentativas seguidas. Aguarde alguns instantes antes de tentar novamente.';
    case 'auth/network-request-failed':
      return 'Falha de conexão com a internet. Verifique sua rede.';
    case 'auth/operation-not-allowed':
      return 'O login por E-mail/Senha ainda não foi ativado no Firebase Console deste projeto. Ative "E-mail/senha" em Authentication > Sign-in method.';
    default:
      return error instanceof Error && error.message
        ? error.message
        : 'Não foi possível concluir a autenticação. Tente novamente.';
  }
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  theme,
  onToggleTheme,
  unverifiedUser,
  onRegistrationMeta,
  onVerifiedRefresh,
  onNotify,
  externalFeedback,
  onClearExternalFeedback,
  initialResetOobCode,
  onResetOobCodeDone,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [registerStep, setRegisterStep] = useState<RegisterStep>(1);
  const [storeSetupMode, setStoreSetupMode] = useState<StoreSetupMode>('stores');
  const [displayName, setDisplayName] = useState('');
  const [storesList, setStoresList] = useState<string[]>([]);
  const [primaryStore, setPrimaryStore] = useState('');
  const [newStoreInput, setNewStoreInput] = useState('');
  const [teamNameInput, setTeamNameInput] = useState('');
  const [inviteCodeInput, setInviteCodeInput] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);
  const [showManualVerify, setShowManualVerify] = useState(true);
  const [manualVerifyInput, setManualVerifyInput] = useState('');
  const [isApplyingCode, setIsApplyingCode] = useState(false);
  const [resetOobEmail, setResetOobEmail] = useState<string | null>(null);
  const [resetOobLoading, setResetOobLoading] = useState(false);
  const [resetOobError, setResetOobError] = useState<string | null>(null);
  const [newResetPassword, setNewResetPassword] = useState('');
  const [confirmResetPassword, setConfirmResetPassword] = useState('');

  useEffect(() => {
    if (!externalFeedback) return;
    if (externalFeedback.type === 'success') {
      setInfoMsg(externalFeedback.message);
      setErrorMsg(null);
    } else {
      setErrorMsg(externalFeedback.message);
      setInfoMsg(null);
    }
    onClearExternalFeedback?.();
  }, [externalFeedback, onClearExternalFeedback]);

  useEffect(() => {
    if (!initialResetOobCode || !auth) return;
    let active = true;
    setResetOobLoading(true);
    setResetOobError(null);
    setResetOobEmail(null);
    void verifyPasswordResetCode(auth, initialResetOobCode)
      .then((verifiedEmail) => {
        if (!active) return;
        setResetOobEmail(verifiedEmail);
      })
      .catch((error) => {
        if (!active) return;
        setResetOobError(mapActionCodeError(error));
      })
      .finally(() => {
        if (active) setResetOobLoading(false);
      });
    return () => {
      active = false;
    };
  }, [initialResetOobCode]);

  const sendVerificationSafely = async (user: User) => {
    try {
      await sendEmailVerification(user, { url: window.location.origin });
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String((error as { code?: unknown }).code || '')
          : '';
      if (
        code === 'auth/unauthorized-continue-uri' ||
        code === 'auth/invalid-continue-uri' ||
        code === 'auth/missing-continue-uri'
      ) {
        await sendEmailVerification(user);
        return;
      }
      throw error;
    }
  };

  const pendingDraftForUnverified = unverifiedUser
    ? loadPendingRegistrationDraft(unverifiedUser.email)
    : null;

  const switchMode = (next: AuthMode) => {
    setMode(next);
    if (next === 'register') setRegisterStep(1);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const handleAddStoreChip = () => {
    const clean = newStoreInput.trim().slice(0, 80);
    if (!clean) return;
    if (storesList.some((s) => s.toLowerCase() === clean.toLowerCase())) {
      setNewStoreInput('');
      return;
    }
    if (storesList.length >= 30) {
      setErrorMsg('Limite máximo de 30 lojas no cadastro inicial.');
      return;
    }
    setStoresList((prev) => {
      if (prev.length === 0) setPrimaryStore(clean);
      return [...prev, clean];
    });
    setNewStoreInput('');
    setErrorMsg(null);
  };

  const handleRemoveStoreChip = (target: string) => {
    setStoresList((prev) => {
      const next = prev.filter((item) => item !== target);
      if (primaryStore === target) {
        setPrimaryStore(next[0] || '');
      }
      return next;
    });
  };

  const validateAccountStep = (
    rawName: string,
    rawEmail: string,
    rawPass: string,
    rawConfirm: string
  ): string | null => {
    if (!rawName.trim()) return 'Informe seu nome completo.';
    if (!rawEmail.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawEmail.trim())) {
      return 'Informe um endereço de e-mail válido.';
    }
    if (!rawPass || rawPass.length < 6) {
      return 'A senha precisa ter no mínimo 6 caracteres.';
    }
    if (rawPass !== rawConfirm) {
      return 'As senhas digitadas não conferem.';
    }
    return null;
  };

  const completeRegistration = async (options?: { skipSetup?: boolean }) => {
    const cleanName = displayName.trim();
    const cleanEmail = email.trim();
    const stepErr = validateAccountStep(cleanName, cleanEmail, password, confirmPassword);
    if (stepErr) {
      setRegisterStep(1);
      setErrorMsg(stepErr);
      return;
    }

    let meta: RegistrationMeta;
    if (options?.skipSetup) {
      meta = {
        displayName: cleanName,
        storeName: 'Loja Principal',
        stores: ['Loja Principal'],
        mode: 'stores',
        teamName: '',
        inviteCode: '',
        email: cleanEmail,
      };
    } else if (storeSetupMode === 'invite') {
      const cleanCode = inviteCodeInput.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
      if (cleanCode.length < 6 || cleanCode.length > 24) {
        setErrorMsg('Informe um código de convite válido (6 a 24 letras ou números).');
        return;
      }
      meta = {
        displayName: cleanName,
        storeName: 'Loja Principal',
        stores: ['Loja Principal'],
        mode: 'invite',
        inviteCode: cleanCode,
        email: cleanEmail,
      };
    } else {
      const pendingTyped = newStoreInput.trim().slice(0, 80);
      const combined = pendingTyped ? [...storesList, pendingTyped] : [...storesList];
      if (combined.length === 0) {
        setErrorMsg('Adicione pelo menos uma loja ou clique em "Configurar depois".');
        return;
      }
      const normalized = normalizeStoreList(combined, primaryStore || combined[0]);
      meta = {
        displayName: cleanName,
        storeName: normalized.storeName,
        stores: normalized.stores,
        mode: 'stores',
        teamName: teamNameInput.trim().slice(0, 80),
        email: cleanEmail,
      };
    }

    setErrorMsg(null);
    setInfoMsg(null);
    setIsSubmitting(true);
    try {
      savePendingRegistrationDraft(meta);
      onRegistrationMeta(meta);
      const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
      await updateProfile(cred.user, { displayName: cleanName });
      await sendVerificationSafely(cred.user);
      onNotify('Conta criada! Verifique sua caixa de entrada para confirmar o e-mail.', 'info');
    } catch (error) {
      clearPendingRegistrationDraft();
      setErrorMsg(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoMsg(null);

    if (mode === 'register') {
      if (registerStep === 1) {
        const formElements = e.currentTarget.elements;
        const rawEmail =
          (formElements.namedItem('email') as HTMLInputElement | null)?.value ?? email;
        const rawPassword =
          (formElements.namedItem('password') as HTMLInputElement | null)?.value ?? password;
        const rawConfirmPassword =
          (formElements.namedItem('confirmPassword') as HTMLInputElement | null)?.value ??
          confirmPassword;
        const rawDisplayName =
          (formElements.namedItem('displayName') as HTMLInputElement | null)?.value ?? displayName;

        setDisplayName(rawDisplayName);
        setEmail(rawEmail);
        setPassword(rawPassword);
        setConfirmPassword(rawConfirmPassword);

        const err = validateAccountStep(rawDisplayName, rawEmail, rawPassword, rawConfirmPassword);
        if (err) {
          setErrorMsg(err);
          return;
        }
        setRegisterStep(2);
        return;
      }
      await completeRegistration();
      return;
    }

    const formElements = e.currentTarget.elements;
    const rawEmail =
      (formElements.namedItem('email') as HTMLInputElement | null)?.value ?? email;
    const rawPassword =
      (formElements.namedItem('password') as HTMLInputElement | null)?.value ?? password;

    const cleanEmail = rawEmail.trim();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setErrorMsg('Informe um endereço de e-mail válido.');
      return;
    }

    if (mode === 'reset') {
      setIsSubmitting(true);
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        setInfoMsg('Enviamos um link de redefinição de senha para o seu e-mail.');
        onNotify('E-mail de recuperação enviado!', 'success');
      } catch (error) {
        setErrorMsg(mapFirebaseAuthError(error));
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!rawPassword) {
      setErrorMsg('Informe sua senha.');
      return;
    }

    setIsSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, rawPassword);
      onNotify('Login realizado com sucesso!', 'success');
    } catch (error) {
      setErrorMsg(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResendVerification = async () => {
    if (!unverifiedUser) return;
    setErrorMsg(null);
    setInfoMsg(null);
    setIsSubmitting(true);
    try {
      await sendVerificationSafely(unverifiedUser);
      setInfoMsg('Novo e-mail de verificação enviado! Confira também a pasta de spam.');
      onNotify('Link de verificação reenviado.', 'success');
    } catch (error) {
      setErrorMsg(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleApplyManualVerification = async () => {
    const code = extractOobCodeFromInput(manualVerifyInput);
    if (!code) {
      setErrorMsg(
        'Cole o link completo recebido no e-mail (mesmo que ele não abra no navegador) ou apenas o código de verificação.'
      );
      return;
    }
    setErrorMsg(null);
    setInfoMsg(null);
    setIsApplyingCode(true);
    try {
      await applyActionCode(auth, code);
      setManualVerifyInput('');
      setShowManualVerify(false);
      setInfoMsg('E-mail confirmado com sucesso! Liberando seu painel...');
      await onVerifiedRefresh();
    } catch (error) {
      setErrorMsg(mapActionCodeError(error));
    } finally {
      setIsApplyingCode(false);
    }
  };

  const handleConfirmPasswordResetSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!initialResetOobCode) return;
    if (newResetPassword.length < 6) {
      setResetOobError('A nova senha deve ter pelo menos 6 caracteres.');
      return;
    }
    if (newResetPassword !== confirmResetPassword) {
      setResetOobError('As senhas não coincidem.');
      return;
    }
    setResetOobError(null);
    setIsSubmitting(true);
    try {
      await confirmPasswordReset(auth, initialResetOobCode, newResetPassword);
      setNewResetPassword('');
      setConfirmResetPassword('');
      setInfoMsg('Senha redefinida com sucesso! Entre com sua nova senha.');
      onNotify('Senha atualizada com sucesso!', 'success');
      onResetOobCodeDone?.();
    } catch (error) {
      setResetOobError(mapActionCodeError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCheckVerification = async () => {
    setErrorMsg(null);
    setIsSubmitting(true);
    try {
      await onVerifiedRefresh();
    } catch (error) {
      setErrorMsg(mapFirebaseAuthError(error));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOutUnverified = async () => {
    await signOut(auth);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  const highlights = [
    {
      num: '01.',
      title: 'Espaço Privado ou Equipe da Loja em Tempo Real',
      desc: 'Mantenha seu ambiente individual isolado ou use um código de convite para toda a loja acompanhar e atualizar as mesmas tratativas ao vivo.',
      delay: '[animation-delay:220ms]',
    },
    {
      num: '02.',
      title: 'Fluxo Completo de Indenizações e NFD',
      desc: 'Leitura de XML NFD, acompanhamento de SLA em Kanban, romaneio de coleta e recibo de garantia CDC.',
      delay: '[animation-delay:290ms]',
    },
    {
      num: '03.',
      title: 'Câmera Direta + Sincronização de Fotos e Histórico',
      desc: 'Fotografe avarias direto pelo celular e mantenha evidências, NFDs e linha do tempo disponíveis em qualquer dispositivo.',
      delay: '[animation-delay:360ms]',
    },
  ] as const;

  return (
    <div className="min-h-[100dvh] relative flex flex-col justify-between p-4 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-6 lg:p-10">
      {/* Top Bar (Brand + PWA Install + Theme Toggle) */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4 animate-fade-slide-up motion-reduce:animate-none">
        <div className="group flex items-center gap-3 cursor-default">
          <BrandLogo className="w-10 h-10 shrink-0 drop-shadow-md transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-105 group-hover:-rotate-3" />
          <span className="text-base sm:text-lg font-bold tracking-tight whitespace-nowrap transition-colors duration-200 group-hover:text-sky-700 dark:group-hover:text-sky-300">
            Tratativa de Indenizações
          </span>
        </div>

        <div className="flex items-center gap-2">
          <PWAInstallButton compact />

          <button
            type="button"
            onClick={onToggleTheme}
            title="Alternar Tema Claro / Escuro"
            aria-label="Alternar tema"
            className="apple-btn-secondary px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5 transition-all duration-200 active:scale-95"
          >
            {theme === 'dark' ? (
              <>
                <Sun className="w-4 h-4 text-amber-400 transition-transform duration-300 hover:rotate-45" />
                <span className="hidden sm:inline">Modo Claro</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-indigo-600 transition-transform duration-300 hover:-rotate-12" />
                <span className="hidden sm:inline">Modo Escuro</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Main Split Liquid Glass Experience */}
      <main className="max-w-6xl w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch">
        {/* Editorial Left Panel */}
        <section className="lg:col-span-6 flex flex-col justify-between p-2 sm:p-4 space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-semibold text-sky-700 dark:text-sky-300 animate-fade-slide-up [animation-delay:60ms] motion-reduce:animate-none">
              Acesso Individual · Gestão Calçadista, SETA &amp; NFD
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-tight leading-[1.12] text-slate-900 dark:text-white [text-wrap:balance] animate-fade-slide-up [animation-delay:120ms] motion-reduce:animate-none">
              Cada usuário com seu login, suas tratativas e seu controle isolado.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl animate-fade-slide-up [animation-delay:170ms] motion-reduce:animate-none">
              Entre com seu e-mail e senha para acessar marcas cadastradas, fotos, NFDs, carteira de créditos por fabricante, ocorrências CDC e relatórios executivos sincronizados em nuvem.
            </p>
          </div>

          <div className="space-y-0 border-t border-slate-300/60 dark:border-white/10">
            {highlights.map((item, idx) => (
              <div
                key={item.num}
                className={`group py-4 flex items-start gap-3.5 animate-fade-slide-up ${item.delay} motion-reduce:animate-none transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:translate-x-1.5 motion-reduce:hover:translate-x-0 ${
                  idx < highlights.length - 1
                    ? 'border-b border-slate-300/50 dark:border-white/10'
                    : ''
                }`}
              >
                <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400 pt-0.5 tabular-nums transition-all duration-300 group-hover:scale-110 group-hover:text-sky-500 dark:group-hover:text-sky-300 shrink-0">
                  {item.num}
                </span>
                <div>
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white transition-colors duration-200 group-hover:text-sky-700 dark:group-hover:text-sky-300">
                    {item.title}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Liquid Glass Auth Card */}
        <section className="lg:col-span-6 flex items-center justify-center">
          <div className="liquid-glass-modal group/card relative overflow-hidden w-full max-w-md p-6 sm:p-8 space-y-6 animate-glass-pop [animation-delay:110ms] motion-reduce:animate-none transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-sky-300/70 dark:hover:border-sky-400/30 hover:shadow-[0_32px_72px_-16px_rgba(14,165,233,0.22)] dark:hover:shadow-[0_32px_80px_-16px_rgba(14,165,233,0.20)]">
            {/* Subtle Top Rim Highlight */}
            <span
              aria-hidden="true"
              className="pointer-events-none absolute top-0 left-8 right-8 h-px bg-gradient-to-r from-transparent via-sky-400/55 to-transparent opacity-60 transition-opacity duration-300 group-hover/card:opacity-100"
            />

            {unverifiedUser ? (
              <div key="unverified" className="space-y-5 animate-mode-switch motion-reduce:animate-none">
                <div className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-amber-500 to-orange-600 text-white flex items-center justify-center shadow-md shrink-0">
                    <MailCheck className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-slate-900 dark:text-white">
                      Confirme seu e-mail
                    </h2>
                    <p className="text-xs text-slate-600 dark:text-slate-300">
                      Verificação obrigatória para proteger seus dados
                    </p>
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                  Enviamos um link de confirmação para{' '}
                  <strong className="font-semibold text-slate-900 dark:text-white">
                    {unverifiedUser.email}
                  </strong>
                  . Clique no link recebido e depois confirme abaixo para liberar seu painel.
                </p>

                {pendingDraftForUnverified && (
                  <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-400/30 text-xs text-sky-900 dark:text-sky-100 flex items-start gap-2">
                    {pendingDraftForUnverified.mode === 'invite' &&
                    pendingDraftForUnverified.inviteCode ? (
                      <Users className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                    ) : (
                      <Store className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0 leading-relaxed">
                      {pendingDraftForUnverified.mode === 'invite' &&
                      pendingDraftForUnverified.inviteCode ? (
                        <span>
                          Ao confirmar, você entrará direto na equipe com o código{' '}
                          <strong className="font-mono">
                            {pendingDraftForUnverified.inviteCode}
                          </strong>
                          .
                        </span>
                      ) : (
                        <span>
                          Lojas salvas para ativar ao confirmar:{' '}
                          <strong>{pendingDraftForUnverified.stores.join(', ')}</strong>
                          {pendingDraftForUnverified.teamName
                            ? ` (Grupo: ${pendingDraftForUnverified.teamName})`
                            : ''}
                          .
                        </span>
                      )}
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2 animate-mode-switch"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-400/35 text-xs text-emerald-700 dark:text-emerald-200 flex items-start gap-2 animate-mode-switch">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                <div className="space-y-2.5">
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleCheckVerification}
                    className="apple-btn-primary w-full py-2.5 px-4 text-sm font-semibold inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <RefreshCw className={`w-4 h-4 ${isSubmitting ? 'animate-spin' : ''}`} />
                    <span>Já confirmei — Entrar no Painel</span>
                  </button>

                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleResendVerification}
                    className="apple-btn-secondary w-full py-2.5 px-4 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <Mail className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                    <span>Reenviar e-mail de confirmação</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleSignOutUnverified}
                    className="w-full py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors inline-flex items-center justify-center gap-1.5"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Usar outra conta</span>
                  </button>
                </div>

                {/* Fallback when firebaseapp.com times out on user network */}
                <div className="pt-3 border-t border-slate-300/40 dark:border-white/10">
                  <button
                    type="button"
                    onClick={() => {
                      setShowManualVerify((prev) => !prev);
                      setErrorMsg(null);
                    }}
                    className="w-full flex items-center justify-center gap-1.5 text-[11px] font-semibold text-sky-700 dark:text-sky-300 hover:text-sky-600 dark:hover:text-sky-200 transition-colors"
                  >
                    <Link2 className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {showManualVerify
                        ? 'Ocultar confirmação por link colado'
                        : 'O link do e-mail não abriu? Confirmar aqui'}
                    </span>
                  </button>

                  {showManualVerify && (
                    <div className="mt-3 p-3.5 rounded-xl bg-white/55 dark:bg-white/5 border border-white/75 dark:border-white/15 space-y-2.5 animate-mode-switch">
                      <p className="text-[11px] font-semibold text-slate-800 dark:text-slate-100">
                        Confirmar direto por aqui (sem abrir{' '}
                        <span className="font-mono text-[10px]">firebaseapp.com</span>):
                      </p>
                      <ol className="text-[11px] text-slate-600 dark:text-slate-300 space-y-0.5 list-decimal list-inside leading-relaxed">
                        <li>Abra o e-mail de confirmação recebido.</li>
                        <li>Segure ou clique com o botão direito no link e copie o endereço.</li>
                        <li>Cole abaixo e toque em <strong>Confirmar e-mail agora</strong>.</li>
                      </ol>
                      <div className="flex items-center gap-1.5">
                        <input
                          type="text"
                          value={manualVerifyInput}
                          onChange={(e) => setManualVerifyInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              void handleApplyManualVerification();
                            }
                          }}
                          placeholder="Cole o link do e-mail ou código aqui..."
                          className="glass-input flex-1 min-w-0 px-3 py-2 text-[11px] font-mono"
                        />
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const text = await navigator.clipboard.readText();
                              if (text) {
                                setManualVerifyInput(text.trim());
                                setErrorMsg(null);
                              }
                            } catch {
                              setErrorMsg('Não foi possível ler a área de transferência. Cole manualmente no campo.');
                            }
                          }}
                          className="apple-btn-secondary px-2.5 py-2 text-[11px] font-semibold shrink-0"
                        >
                          Colar
                        </button>
                      </div>
                      <button
                        type="button"
                        disabled={isApplyingCode || !manualVerifyInput.trim()}
                        onClick={() => void handleApplyManualVerification()}
                        className="apple-btn-primary w-full py-2 px-3 text-xs font-semibold inline-flex items-center justify-center gap-1.5 disabled:opacity-55"
                      >
                        <CheckCircle2 className={`w-3.5 h-3.5 ${isApplyingCode ? 'animate-pulse' : ''}`} />
                        <span>
                          {isApplyingCode ? 'Confirmando e-mail...' : 'Confirmar e-mail agora'}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ) : initialResetOobCode ? (
              <div className="space-y-4 animate-mode-switch motion-reduce:animate-none">
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                      Definir nova senha
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {resetOobEmail
                        ? `Conta: ${resetOobEmail}`
                        : 'Validando link de redefinição'}
                    </p>
                  </div>
                  <div className="w-10 h-10 rounded-xl bg-sky-500/12 border border-sky-400/25 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                    <KeyRound className="w-5 h-5" />
                  </div>
                </div>

                {resetOobLoading && (
                  <div className="p-4 rounded-xl bg-white/45 dark:bg-white/5 text-xs text-slate-600 dark:text-slate-300 flex items-center gap-2">
                    <RefreshCw className="w-4 h-4 animate-spin text-sky-600 dark:text-sky-400" />
                    <span>Verificando link de segurança...</span>
                  </div>
                )}

                {resetOobError && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{resetOobError}</span>
                  </div>
                )}

                {!resetOobLoading && resetOobEmail && (
                  <form onSubmit={handleConfirmPasswordResetSubmit} className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Nova senha
                      </label>
                      <input
                        type="password"
                        value={newResetPassword}
                        onChange={(e) => setNewResetPassword(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        autoComplete="new-password"
                        className="glass-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1">
                        Confirmar nova senha
                      </label>
                      <input
                        type="password"
                        value={confirmResetPassword}
                        onChange={(e) => setConfirmResetPassword(e.target.value)}
                        placeholder="Repita a nova senha"
                        autoComplete="new-password"
                        className="glass-input w-full px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="apple-btn-primary w-full py-2.5 px-4 text-sm font-semibold disabled:opacity-60"
                    >
                      {isSubmitting ? 'Salvando nova senha...' : 'Salvar nova senha'}
                    </button>
                  </form>
                )}

                <button
                  type="button"
                  onClick={() => onResetOobCodeDone?.()}
                  className="w-full py-2 text-xs font-semibold text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white transition-colors"
                >
                  Voltar para o login
                </button>
              </div>
            ) : (
              <>
                {/* Card Title + Sliding Segmented Pill */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div key={`header-${mode}-${registerStep}`} className="animate-mode-switch motion-reduce:animate-none">
                      <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                        {mode === 'login' && 'Entrar no sistema'}
                        {mode === 'register' && registerStep === 1 && 'Criar nova conta'}
                        {mode === 'register' && registerStep === 2 && 'Configurar lojas'}
                        {mode === 'reset' && 'Recuperar senha'}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {mode === 'login' && 'Acesse seu painel individual de tratativas'}
                        {mode === 'register' &&
                          registerStep === 1 &&
                          'Etapa 1 de 2 · Informe seus dados de acesso'}
                        {mode === 'register' &&
                          registerStep === 2 &&
                          'Etapa 2 de 2 · Cadastre suas lojas ou entre com código'}
                        {mode === 'reset' && 'Receba um link de redefinição no seu e-mail'}
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-sky-500/12 border border-sky-400/25 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0 transition-transform duration-300 group-hover/card:scale-105 group-hover/card:border-sky-400/45">
                      {mode === 'register' && registerStep === 2 ? (
                        <Store className="w-5 h-5" />
                      ) : (
                        <ShieldCheck className="w-5 h-5" />
                      )}
                    </div>
                  </div>

                  {mode !== 'reset' && (
                    <div className="liquid-pill-bar relative p-1 grid grid-cols-2">
                      {/* Sliding Liquid Glass Pill Indicator */}
                      <span
                        aria-hidden="true"
                        className={`pointer-events-none absolute top-1 bottom-1 left-1 w-[calc(50%-0.25rem)] rounded-xl bg-white dark:bg-white/15 shadow-sm transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] ${
                          mode === 'register' ? 'translate-x-full' : 'translate-x-0'
                        }`}
                      />
                      <button
                        type="button"
                        onClick={() => switchMode('login')}
                        className={`relative z-10 py-2 rounded-xl text-xs font-semibold transition-colors duration-200 ${
                          mode === 'login'
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Entrar
                      </button>
                      <button
                        type="button"
                        onClick={() => switchMode('register')}
                        className={`relative z-10 py-2 rounded-xl text-xs font-semibold transition-colors duration-200 ${
                          mode === 'register'
                            ? 'text-slate-900 dark:text-white'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Criar Conta
                      </button>
                    </div>
                  )}

                  {mode === 'register' && (
                    <div
                      aria-label="Etapas do cadastro"
                      className="flex items-center gap-2 pt-0.5"
                    >
                      <button
                        type="button"
                        onClick={() => {
                          setRegisterStep(1);
                          setErrorMsg(null);
                        }}
                        className={`flex items-center gap-1.5 text-[11px] font-semibold transition-colors ${
                          registerStep === 1
                            ? 'text-sky-700 dark:text-sky-300'
                            : 'text-emerald-700 dark:text-emerald-300 hover:text-sky-600'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center transition ${
                            registerStep === 1
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                          }`}
                        >
                          {registerStep === 2 ? <Check className="w-3 h-3" /> : '1'}
                        </span>
                        <span>Conta</span>
                      </button>

                      <span
                        aria-hidden="true"
                        className={`flex-1 h-px rounded-full transition-colors ${
                          registerStep === 2
                            ? 'bg-gradient-to-r from-emerald-500/60 to-sky-500/60'
                            : 'bg-slate-300/60 dark:bg-white/15'
                        }`}
                      />

                      <span
                        className={`flex items-center gap-1.5 text-[11px] font-semibold transition-colors ${
                          registerStep === 2
                            ? 'text-sky-700 dark:text-sky-300'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        <span
                          className={`w-5 h-5 rounded-full text-[10px] font-bold flex items-center justify-center transition ${
                            registerStep === 2
                              ? 'bg-sky-600 text-white shadow-sm'
                              : 'bg-slate-500/12 text-slate-500 dark:text-slate-400'
                          }`}
                        >
                          2
                        </span>
                        <span>Lojas</span>
                      </span>
                    </div>
                  )}
                </div>

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2 leading-relaxed animate-mode-switch motion-reduce:animate-none"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-400/35 text-xs text-emerald-700 dark:text-emerald-200 flex items-start gap-2 leading-relaxed animate-mode-switch motion-reduce:animate-none">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                {/* Animated Form */}
                <form
                  key={`${mode}-${registerStep}`}
                  onSubmit={handleSubmit}
                  className="space-y-3.5 animate-mode-switch motion-reduce:animate-none"
                >
                  {mode === 'register' && registerStep === 2 ? (
                    <div className="space-y-3.5">
                      <div className="liquid-pill-bar p-1 grid grid-cols-2 gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            setStoreSetupMode('stores');
                            setErrorMsg(null);
                          }}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                            storeSetupMode === 'stores'
                              ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <Store className="w-3.5 h-3.5" />
                          <span>Minhas lojas</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setStoreSetupMode('invite');
                            setErrorMsg(null);
                          }}
                          className={`py-1.5 px-2 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                            storeSetupMode === 'invite'
                              ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                              : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                          }`}
                        >
                          <Users className="w-3.5 h-3.5" />
                          <span>Código de equipe</span>
                        </button>
                      </div>

                      {storeSetupMode === 'stores' ? (
                        <div className="space-y-3">
                          <div>
                            <label
                              htmlFor="regNewStoreInput"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                            >
                              Adicionar loja / filial
                            </label>
                            <div className="flex items-center gap-2">
                              <div className="relative group/input flex-1">
                                <Store className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors group-focus-within/input:text-sky-500" />
                                <input
                                  id="regNewStoreInput"
                                  type="text"
                                  maxLength={80}
                                  value={newStoreInput}
                                  onChange={(e) => setNewStoreInput(e.target.value)}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Enter') {
                                      e.preventDefault();
                                      handleAddStoreChip();
                                    }
                                  }}
                                  placeholder="Ex: Filial Shopping, Centro..."
                                  className="glass-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm"
                                />
                              </div>
                              <button
                                type="button"
                                onClick={handleAddStoreChip}
                                aria-label="Adicionar loja"
                                title="Adicionar loja"
                                className="apple-btn-secondary px-3 py-2 text-xs font-semibold text-sky-700 dark:text-sky-300 inline-flex items-center gap-1 shrink-0"
                              >
                                <Plus className="w-4 h-4" />
                                <span>Add</span>
                              </button>
                            </div>
                          </div>

                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                              <span>Lojas cadastradas ({storesList.length})</span>
                              {storesList.length > 0 && (
                                <span>Clique na estrela para marcar a principal</span>
                              )}
                            </div>
                            {storesList.length === 0 ? (
                              <p className="text-[11px] text-slate-500 dark:text-slate-400 italic py-1">
                                Nenhuma loja adicionada ainda. Digite o nome acima e clique em Add.
                              </p>
                            ) : (
                              <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pr-0.5">
                                {storesList.map((st) => {
                                  const isPrimary = primaryStore === st;
                                  return (
                                    <div
                                      key={st}
                                      className={`inline-flex items-center gap-1 pl-2 pr-1 py-1 rounded-xl border text-xs font-semibold transition ${
                                        isPrimary
                                          ? 'bg-sky-500/15 border-sky-400/45 text-sky-900 dark:text-sky-100'
                                          : 'bg-white/60 dark:bg-white/5 border-slate-300/45 dark:border-white/15 text-slate-700 dark:text-slate-200'
                                      }`}
                                    >
                                      <button
                                        type="button"
                                        onClick={() => setPrimaryStore(st)}
                                        title={
                                          isPrimary
                                            ? 'Loja principal'
                                            : `Definir ${st} como loja principal`
                                        }
                                        className="inline-flex items-center gap-1"
                                      >
                                        <Star
                                          className={`w-3 h-3 shrink-0 ${
                                            isPrimary
                                              ? 'fill-sky-500 text-sky-500'
                                              : 'text-slate-400 hover:text-sky-500'
                                          }`}
                                        />
                                        <span className="max-w-[140px] truncate">{st}</span>
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleRemoveStoreChip(st)}
                                        aria-label={`Remover loja ${st}`}
                                        className="p-0.5 rounded-md text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 transition"
                                      >
                                        <X className="w-3 h-3" />
                                      </button>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <div>
                            <label
                              htmlFor="regTeamNameInput"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                            >
                              Nome da rede / equipe <span className="text-slate-400 font-normal">(opcional)</span>
                            </label>
                            <div className="relative group/input">
                              <Users className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none transition-colors group-focus-within/input:text-sky-500" />
                              <input
                                id="regTeamNameInput"
                                type="text"
                                maxLength={80}
                                value={teamNameInput}
                                onChange={(e) => setTeamNameInput(e.target.value)}
                                placeholder="Ex: Rede Super Moda"
                                className="glass-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm"
                              />
                            </div>
                            <p className="text-[10px] text-slate-500 dark:text-slate-400 mt-1 leading-relaxed">
                              Se preencher, já criamos o espaço compartilhado com código de convite após confirmar seu e-mail.
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-2.5 py-1">
                          <div>
                            <label
                              htmlFor="regInviteCodeInput"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                            >
                              Código de convite da equipe *
                            </label>
                            <div className="relative group/input">
                              <Users className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-colors group-focus-within/input:text-sky-500" />
                              <input
                                id="regInviteCodeInput"
                                type="text"
                                maxLength={24}
                                value={inviteCodeInput}
                                onChange={(e) =>
                                  setInviteCodeInput(
                                    e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '')
                                  )
                                }
                                placeholder="EX: AB12CD34"
                                className="glass-input w-full pl-10 pr-3.5 py-2.5 text-sm font-mono tracking-widest uppercase"
                              />
                            </div>
                          </div>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 leading-relaxed">
                            Peça o código ao administrador da loja. Após confirmar seu e-mail, sua conta entra direto no painel compartilhado da equipe.
                          </p>
                        </div>
                      )}

                      <div className="flex items-center gap-2 pt-1">
                        <button
                          type="button"
                          disabled={isSubmitting}
                          onClick={() => {
                            setRegisterStep(1);
                            setErrorMsg(null);
                          }}
                          className="apple-btn-secondary px-3.5 py-2.5 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center gap-1.5 shrink-0 disabled:opacity-60"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" />
                          <span>Voltar</span>
                        </button>
                        <button
                          type="submit"
                          disabled={isSubmitting}
                          className="group/btn apple-btn-primary relative overflow-hidden flex-1 py-2.5 px-4 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:shadow-[0_14px_28px_-8px_rgba(37,99,235,0.52)] active:scale-[0.985]"
                        >
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out group-hover/btn:translate-x-full motion-reduce:hidden"
                          />
                          <span className="relative">
                            {isSubmitting ? 'Criando...' : 'Concluir Cadastro'}
                          </span>
                          <ArrowRight className="relative w-4 h-4 transition-transform duration-200 ease-out group-hover/btn:translate-x-1" />
                        </button>
                      </div>

                      <button
                        type="button"
                        disabled={isSubmitting}
                        onClick={() => void completeRegistration({ skipSetup: true })}
                        className="w-full py-1 text-[11px] font-semibold text-slate-500 dark:text-slate-400 hover:text-sky-600 dark:hover:text-sky-300 transition-colors disabled:opacity-50"
                      >
                        Configurar depois
                      </button>
                    </div>
                  ) : (
                    <>
                      {mode === 'register' && (
                        <div>
                          <label
                            htmlFor="authName"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                          >
                            Nome Completo *
                          </label>
                          <div className="relative group/input">
                            <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-all duration-200 group-focus-within/input:text-sky-500 group-focus-within/input:scale-110" />
                            <input
                              id="authName"
                              name="displayName"
                              type="text"
                              required
                              autoComplete="name"
                              value={displayName}
                              onChange={(e) => setDisplayName(e.target.value)}
                              placeholder="Seu nome completo"
                              className="glass-input w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm"
                            />
                          </div>
                        </div>
                      )}

                      <div>
                        <label
                          htmlFor="authEmail"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                        >
                          E-mail *
                        </label>
                        <div className="relative group/input">
                          <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-all duration-200 group-focus-within/input:text-sky-500 group-focus-within/input:scale-110" />
                          <input
                            id="authEmail"
                            name="email"
                            type="email"
                            required
                            autoComplete="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="operador@loja.com.br"
                            className="glass-input w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm"
                          />
                        </div>
                      </div>

                      {mode !== 'reset' && (
                        <div>
                          <div className="flex items-center justify-between mb-1">
                            <label
                              htmlFor="authPassword"
                              className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                            >
                              Senha *
                            </label>
                            {mode === 'login' && (
                              <button
                                type="button"
                                onClick={() => switchMode('reset')}
                                className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:text-sky-500 hover:underline transition-colors"
                              >
                                Esqueci minha senha
                              </button>
                            )}
                          </div>
                          <div className="relative group/input">
                            <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-all duration-200 group-focus-within/input:text-sky-500 group-focus-within/input:scale-110" />
                            <input
                              id="authPassword"
                              name="password"
                              type={showPassword ? 'text' : 'password'}
                              required
                              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                              value={password}
                              onChange={(e) => setPassword(e.target.value)}
                              placeholder={mode === 'register' ? 'Mínimo 6 caracteres' : 'Sua senha'}
                              className="glass-input w-full pl-10 pr-10 py-2.5 text-xs sm:text-sm"
                            />
                            <button
                              type="button"
                              onClick={() => setShowPassword((v) => !v)}
                              aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-all duration-200 hover:scale-110 active:scale-95"
                            >
                              {showPassword ? (
                                <EyeOff className="w-4 h-4" />
                              ) : (
                                <Eye className="w-4 h-4" />
                              )}
                            </button>
                          </div>
                        </div>
                      )}

                      {mode === 'register' && (
                        <div>
                          <label
                            htmlFor="authConfirmPassword"
                            className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                          >
                            Confirmar Senha *
                          </label>
                          <div className="relative group/input">
                            <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none transition-all duration-200 group-focus-within/input:text-sky-500 group-focus-within/input:scale-110" />
                            <input
                              id="authConfirmPassword"
                              name="confirmPassword"
                              type={showPassword ? 'text' : 'password'}
                              required
                              autoComplete="new-password"
                              value={confirmPassword}
                              onChange={(e) => setConfirmPassword(e.target.value)}
                              placeholder="Repita a senha"
                              className="glass-input w-full pl-10 pr-3.5 py-2.5 text-xs sm:text-sm"
                            />
                          </div>
                        </div>
                      )}

                      <button
                        type="submit"
                        disabled={isSubmitting}
                        className="group/btn apple-btn-primary relative overflow-hidden w-full py-2.5 px-4 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 mt-2 transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] hover:shadow-[0_14px_28px_-8px_rgba(37,99,235,0.52)] active:scale-[0.985]"
                      >
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-700 ease-out group-hover/btn:translate-x-full motion-reduce:hidden"
                        />
                        <span className="relative">
                          {isSubmitting
                            ? 'Processando...'
                            : mode === 'login'
                            ? 'Entrar no Painel'
                            : mode === 'register'
                            ? 'Próximo: Cadastrar Lojas'
                            : 'Enviar Link de Recuperação'}
                        </span>
                        <ArrowRight className="relative w-4 h-4 transition-transform duration-200 ease-out group-hover/btn:translate-x-1" />
                      </button>

                      {mode === 'reset' && (
                        <button
                          type="button"
                          onClick={() => switchMode('login')}
                          className="w-full py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
                        >
                          Voltar para o login
                        </button>
                      )}
                    </>
                  )}
                </form>
              </>
            )}
          </div>
        </section>
      </main>

      {/* Footer with Liquid Glass Dev Seal & GitHub */}
      <footer className="max-w-6xl w-full mx-auto text-center sm:text-left text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-300/40 dark:border-white/10 animate-fade-slide-up [animation-delay:320ms] motion-reduce:animate-none">
        <span>Tratativa de Indenizações · Autenticação Segura por Usuário</span>

        <div className="flex flex-wrap items-center justify-center sm:justify-end gap-2.5">
          <a
            href="https://github.com/RyannBreston"
            target="_blank"
            rel="noopener noreferrer"
            title="Acessar GitHub de RyannBreston (Desenvolvedor)"
            aria-label="GitHub de RyannBreston — Selo Dev"
            className="group inline-flex items-center gap-2 rounded-2xl px-3.5 py-2 backdrop-blur-xl bg-white/65 dark:bg-slate-900/55 border border-white/80 dark:border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_10px_28px_-12px_rgba(15,23,42,0.14)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_12px_30px_-10px_rgba(0,0,0,0.55)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-sky-400/60 dark:hover:border-sky-400/40 hover:shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_14px_32px_-10px_rgba(14,165,233,0.28)]"
          >
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-gradient-to-r from-sky-600 via-blue-600 to-indigo-600 text-white font-bold text-[10px] tracking-wide uppercase shadow-sm shadow-blue-600/25 shrink-0">
              <Code2 className="w-3 h-3 shrink-0" />
              <span>Dev</span>
            </span>

            <span className="w-px h-4 bg-slate-300/60 dark:bg-white/15 shrink-0" aria-hidden="true" />

            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-100 group-hover:text-sky-700 dark:group-hover:text-sky-300 transition-colors">
              <GitHubIcon className="w-4 h-4 shrink-0" />
              <span className="font-mono">@RyannBreston</span>
            </span>

            <ExternalLink className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover:text-sky-600 dark:group-hover:text-sky-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
          </a>

          <a
            href="https://ko-fi.com/ryannbreston"
            target="_blank"
            rel="noopener noreferrer"
            title="Apoiar o desenvolvedor no Ko-fi"
            aria-label="Donate — Apoiar RyannBreston no Ko-fi"
            className="group inline-flex items-center gap-2 rounded-2xl px-3.5 py-2 backdrop-blur-xl bg-white/65 dark:bg-slate-900/55 border border-white/80 dark:border-white/15 shadow-[inset_0_1px_1px_rgba(255,255,255,0.9),0_10px_28px_-12px_rgba(15,23,42,0.14)] dark:shadow-[inset_0_1px_1px_rgba(255,255,255,0.16),0_12px_30px_-10px_rgba(0,0,0,0.55)] transition-all duration-300 ease-out hover:-translate-y-0.5 hover:border-rose-400/60 dark:hover:border-rose-400/40 hover:shadow-[inset_0_1px_1px_rgba(255,255,255,0.95),0_14px_32px_-10px_rgba(244,63,94,0.28)]"
          >
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-gradient-to-r from-[#ff5e5b] to-rose-500 text-white font-bold text-[10px] tracking-wide uppercase shadow-sm shadow-rose-500/25 shrink-0">
              <Coffee className="w-3 h-3 shrink-0" />
              <span>Donate</span>
            </span>

            <span className="w-px h-4 bg-slate-300/60 dark:bg-white/15 shrink-0" aria-hidden="true" />

            <span className="text-xs font-semibold text-slate-800 dark:text-slate-100 group-hover:text-rose-600 dark:group-hover:text-rose-300 transition-colors">
              Ko-fi
            </span>

            <ExternalLink className="w-3.5 h-3.5 text-slate-400 dark:text-slate-500 group-hover:text-rose-500 dark:group-hover:text-rose-400 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all shrink-0" />
          </a>
        </div>
      </footer>
    </div>
  );
};

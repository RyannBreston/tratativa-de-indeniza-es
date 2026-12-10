import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Code2,
  Copy,
  ExternalLink,
  Eye,
  EyeOff,
  Footprints,
  KeyRound,
  Lock,
  LogOut,
  Mail,
  MailCheck,
  Moon,
  RefreshCw,
  ShieldCheck,
  Store,
  Sun,
  User as UserIcon,
} from 'lucide-react';
import firebaseConfig from '../../firebase-applet-config.json';
import { auth, googleProvider } from '../firebase';
import { GitHubIcon } from './GitHubDevSeal';
import type { ThemeMode } from '../types/indemnity';

type AuthMode = 'login' | 'register' | 'reset';

interface LoginScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  unverifiedUser: User | null;
  onRegistrationMeta: (meta: { displayName: string; storeName: string }) => void;
  onVerifiedRefresh: () => Promise<void>;
  onNotify: (message: string, type?: 'success' | 'error' | 'warning' | 'info') => void;
}

function mapFirebaseAuthError(error: unknown): {
  message: string;
  needsConsoleProvider?: boolean;
  unauthorizedDomain?: string;
} {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return { message: 'E-mail ou senha incorretos. Verifique os dados e tente novamente.' };
    case 'auth/invalid-email':
      return { message: 'Informe um endereço de e-mail válido.' };
    case 'auth/email-already-in-use':
      return { message: 'Este e-mail já está cadastrado. Use a aba "Entrar" para acessar.' };
    case 'auth/weak-password':
      return { message: 'A senha deve ter pelo menos 6 caracteres.' };
    case 'auth/too-many-requests':
      return { message: 'Muitas tentativas seguidas. Aguarde alguns instantes antes de tentar novamente.' };
    case 'auth/popup-closed-by-user':
      return { message: 'A janela de login do Google foi fechada antes da conclusão.' };
    case 'auth/popup-blocked':
      return { message: 'O navegador bloqueou o pop-up do Google. Permita pop-ups para continuar.' };
    case 'auth/network-request-failed':
      return { message: 'Falha de conexão com a internet. Verifique sua rede.' };
    case 'auth/unauthorized-domain': {
      const currentHost = typeof window !== 'undefined' ? window.location.hostname : '';
      return {
        message: `O domínio "${currentHost || 'atual'}" ainda não está autorizado no Firebase Authentication do projeto "${firebaseConfig.projectId}".`,
        unauthorizedDomain: currentHost || undefined,
      };
    }
    case 'auth/operation-not-allowed':
      return {
        message:
          'O login por E-mail/Senha ainda não foi ativado no Firebase Console deste projeto. Você pode entrar imediatamente usando o botão "Entrar com Google" acima ou ativar "E-mail/senha" em Authentication > Sign-in method no Console do Firebase.',
        needsConsoleProvider: true,
      };
    default:
      return {
        message:
          error instanceof Error && error.message
            ? error.message
            : 'Não foi possível concluir a autenticação. Tente novamente.',
      };
  }
}

export const LoginScreen: React.FC<LoginScreenProps> = ({
  theme,
  onToggleTheme,
  unverifiedUser,
  onRegistrationMeta,
  onVerifiedRefresh,
  onNotify,
}) => {
  const [mode, setMode] = useState<AuthMode>('login');
  const [displayName, setDisplayName] = useState('');
  const [storeName, setStoreName] = useState('Matriz');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isGoogleLoading, setIsGoogleLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [unauthorizedHost, setUnauthorizedHost] = useState<string | null>(null);
  const [copiedHost, setCopiedHost] = useState(false);
  const [infoMsg, setInfoMsg] = useState<string | null>(null);

  const handleCopyDomain = async () => {
    if (!unauthorizedHost) return;
    try {
      await navigator.clipboard.writeText(unauthorizedHost);
      setCopiedHost(true);
      onNotify('Domínio copiado para a área de transferência.', 'success');
      setTimeout(() => setCopiedHost(false), 2000);
    } catch {
      onNotify('Copie o domínio exibido manualmente.', 'info');
    }
  };

  const handleGoogleLogin = async () => {
    setErrorMsg(null);
    setUnauthorizedHost(null);
    setInfoMsg(null);
    setIsGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onNotify('Sessão iniciada com Google!', 'success');
    } catch (error) {
      const parsed = mapFirebaseAuthError(error);
      setErrorMsg(parsed.message);
      setUnauthorizedHost(parsed.unauthorizedDomain || null);
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setUnauthorizedHost(null);
    setInfoMsg(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setErrorMsg('Informe seu endereço de e-mail.');
      return;
    }

    if (mode === 'reset') {
      setIsSubmitting(true);
      try {
        await sendPasswordResetEmail(auth, cleanEmail);
        setInfoMsg('Enviamos um link de redefinição de senha para o seu e-mail.');
        onNotify('E-mail de recuperação enviado!', 'success');
      } catch (error) {
        const parsed = mapFirebaseAuthError(error);
        setErrorMsg(parsed.message);
        setUnauthorizedHost(parsed.unauthorizedDomain || null);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!password) {
      setErrorMsg('Informe sua senha.');
      return;
    }

    if (mode === 'register') {
      const cleanName = displayName.trim();
      const cleanStore = storeName.trim() || 'Matriz';
      if (!cleanName) {
        setErrorMsg('Informe seu nome completo.');
        return;
      }
      if (password.length < 6) {
        setErrorMsg('A senha precisa ter no mínimo 6 caracteres.');
        return;
      }
      if (password !== confirmPassword) {
        setErrorMsg('As senhas digitadas não conferem.');
        return;
      }

      setIsSubmitting(true);
      try {
        onRegistrationMeta({ displayName: cleanName, storeName: cleanStore });
        const cred = await createUserWithEmailAndPassword(auth, cleanEmail, password);
        await updateProfile(cred.user, { displayName: cleanName });
        await sendEmailVerification(cred.user);
        onNotify('Conta criada! Verifique sua caixa de entrada para confirmar o e-mail.', 'info');
      } catch (error) {
        const parsed = mapFirebaseAuthError(error);
        setErrorMsg(parsed.message);
        setUnauthorizedHost(parsed.unauthorizedDomain || null);
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      await signInWithEmailAndPassword(auth, cleanEmail, password);
      onNotify('Login realizado com sucesso!', 'success');
    } catch (error) {
      const parsed = mapFirebaseAuthError(error);
      setErrorMsg(parsed.message);
      setUnauthorizedHost(parsed.unauthorizedDomain || null);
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
      await sendEmailVerification(unverifiedUser);
      setInfoMsg('Novo e-mail de verificação enviado! Confira também a pasta de spam.');
      onNotify('Link de verificação reenviado.', 'success');
    } catch (error) {
      const parsed = mapFirebaseAuthError(error);
      setErrorMsg(parsed.message);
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
      const parsed = mapFirebaseAuthError(error);
      setErrorMsg(parsed.message);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSignOutUnverified = async () => {
    await signOut(auth);
    setErrorMsg(null);
    setInfoMsg(null);
  };

  return (
    <div className="min-h-screen relative flex flex-col justify-between p-4 sm:p-6 lg:p-10">
      {/* Top Bar (Brand + Theme Toggle) */}
      <div className="max-w-6xl w-full mx-auto flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-sky-500 via-blue-600 to-indigo-600 flex items-center justify-center text-white shadow-md shadow-blue-500/25">
            <Footprints className="w-5 h-5" />
          </div>
          <span className="text-base sm:text-lg font-bold tracking-tight whitespace-nowrap">
            Tratativa de Indenizações
          </span>
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          title="Alternar Tema Claro / Escuro"
          aria-label="Alternar tema"
          className="apple-btn-secondary px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5"
        >
          {theme === 'dark' ? (
            <>
              <Sun className="w-4 h-4 text-amber-400" />
              <span className="hidden sm:inline">Modo Claro</span>
            </>
          ) : (
            <>
              <Moon className="w-4 h-4 text-indigo-600" />
              <span className="hidden sm:inline">Modo Escuro</span>
            </>
          )}
        </button>
      </div>

      {/* Main Split Liquid Glass Experience */}
      <main className="max-w-6xl w-full mx-auto my-auto py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-stretch view-animate">
        {/* Editorial Left Panel */}
        <section className="lg:col-span-6 flex flex-col justify-between p-2 sm:p-4 space-y-8">
          <div className="space-y-4">
            <p className="text-xs font-semibold text-sky-700 dark:text-sky-300">
              Acesso Individual · Gestão Calçadista, SETA &amp; NFD
            </p>
            <h1 className="text-3xl sm:text-4xl lg:text-[2.65rem] font-extrabold tracking-tight leading-[1.12] text-slate-900 dark:text-white [text-wrap:balance]">
              Cada usuário com seu login, suas tratativas e seu controle isolado.
            </h1>
            <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed max-w-xl">
              Entre com sua conta individual para acessar marcas cadastradas, NFDs, carteira de créditos por fabricante, ocorrências CDC e relatórios executivos sincronizados com segurança.
            </p>
          </div>

          <div className="space-y-0 border-t border-slate-300/60 dark:border-white/10">
            <div className="py-4 border-b border-slate-300/50 dark:border-white/10 flex items-start gap-3.5">
              <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400 pt-0.5 tabular-nums">
                01.
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Espaço de Trabalho Privado por Usuário
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Cada conta mantém suas próprias tratativas, lojas, marcas e créditos separados com regras de segurança no banco de dados.
                </p>
              </div>
            </div>

            <div className="py-4 border-b border-slate-300/50 dark:border-white/10 flex items-start gap-3.5">
              <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400 pt-0.5 tabular-nums">
                02.
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Fluxo Completo de Indenizações e NFD
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Leitura de XML NFD, acompanhamento de SLA em Kanban, romaneio de coleta e recibo de garantia CDC.
                </p>
              </div>
            </div>

            <div className="py-4 flex items-start gap-3.5">
              <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-400 pt-0.5 tabular-nums">
                03.
              </span>
              <div>
                <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                  Anexos Rápidos + Sincronização em Nuvem
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-0.5 leading-relaxed">
                  Seus protocolos e saldos ficam salvos na conta do usuário e disponíveis ao entrar novamente.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Liquid Glass Auth Card */}
        <section className="lg:col-span-6 flex items-center justify-center">
          <div className="liquid-glass-modal w-full max-w-md p-6 sm:p-8 space-y-6">
            {unverifiedUser ? (
              <div className="space-y-5 view-animate">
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

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-700 dark:text-rose-200 flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-400/35 text-xs text-emerald-700 dark:text-emerald-200 flex items-start gap-2">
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
              </div>
            ) : (
              <>
                {/* Card Title + Mode Switcher */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <h2 className="text-xl font-bold tracking-tight text-slate-900 dark:text-white">
                        {mode === 'login' && 'Entrar no sistema'}
                        {mode === 'register' && 'Criar nova conta'}
                        {mode === 'reset' && 'Recuperar senha'}
                      </h2>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        {mode === 'login' && 'Acesse seu painel individual de tratativas'}
                        {mode === 'register' && 'Cadastre um acesso individual para sua loja'}
                        {mode === 'reset' && 'Receba um link de redefinição no seu e-mail'}
                      </p>
                    </div>
                    <div className="w-10 h-10 rounded-xl bg-sky-500/12 border border-sky-400/25 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <ShieldCheck className="w-5 h-5" />
                    </div>
                  </div>

                  {mode !== 'reset' && (
                    <div className="liquid-pill-bar p-1 grid grid-cols-2 gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setMode('login');
                          setErrorMsg(null);
                          setInfoMsg(null);
                        }}
                        className={`py-2 rounded-xl text-xs font-semibold transition-all ${
                          mode === 'login'
                            ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Entrar
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMode('register');
                          setErrorMsg(null);
                          setInfoMsg(null);
                        }}
                        className={`py-2 rounded-xl text-xs font-semibold transition-all ${
                          mode === 'register'
                            ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                            : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        Criar Conta
                      </button>
                    </div>
                  )}
                </div>

                {/* One-Click Google Sign-In */}
                {mode !== 'reset' && (
                  <>
                    <button
                      type="button"
                      disabled={isGoogleLoading || isSubmitting}
                      onClick={handleGoogleLogin}
                      className="apple-btn-secondary w-full py-2.5 px-4 text-sm font-semibold text-slate-800 dark:text-slate-100 flex items-center justify-center gap-2.5 disabled:opacity-60"
                    >
                      <svg className="w-4.5 h-4.5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                        <path
                          fill="#4285F4"
                          d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                        />
                        <path
                          fill="#34A853"
                          d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                        />
                        <path
                          fill="#FBBC05"
                          d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
                        />
                        <path
                          fill="#EA4335"
                          d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
                        />
                      </svg>
                      <span>
                        {isGoogleLoading ? 'Conectando ao Google...' : 'Continuar com Google'}
                      </span>
                    </button>

                    <div className="relative flex items-center gap-3 text-[11px] text-slate-400 dark:text-slate-500">
                      <span className="flex-1 h-px bg-slate-300/60 dark:bg-white/10" />
                      <span>ou com e-mail e senha</span>
                      <span className="flex-1 h-px bg-slate-300/60 dark:bg-white/10" />
                    </div>
                  </>
                )}

                {errorMsg && (
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-700 dark:text-rose-200 space-y-2 leading-relaxed"
                  >
                    <div className="flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                      <span>{errorMsg}</span>
                    </div>

                    {unauthorizedHost && (
                      <div className="pl-6 space-y-2 pt-1 border-t border-rose-400/20">
                        <p className="text-[11px] text-rose-800/90 dark:text-rose-100/90">
                          Acesse <strong>Authentication &gt; Configurações &gt; Domínios autorizados</strong> e adicione:
                        </p>
                        <div className="flex flex-wrap items-center gap-2">
                          <code className="px-2 py-1 rounded-lg bg-white/70 dark:bg-slate-900/70 border border-rose-300/50 dark:border-white/15 font-mono text-[11px] text-slate-900 dark:text-slate-100 break-all">
                            {unauthorizedHost}
                          </code>
                          <button
                            type="button"
                            onClick={handleCopyDomain}
                            className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/20 text-[11px] font-semibold text-slate-800 dark:text-white border border-rose-300/40 dark:border-white/15 transition-colors"
                          >
                            {copiedHost ? (
                              <>
                                <Check className="w-3 h-3 text-emerald-600 dark:text-emerald-400" />
                                <span>Copiado</span>
                              </>
                            ) : (
                              <>
                                <Copy className="w-3 h-3" />
                                <span>Copiar domínio</span>
                              </>
                            )}
                          </button>
                          <a
                            href={`https://console.firebase.google.com/project/${firebaseConfig.projectId}/authentication/settings`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-semibold transition-colors"
                          >
                            <span>Autorizar no Firebase</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {infoMsg && (
                  <div className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-400/35 text-xs text-emerald-700 dark:text-emerald-200 flex items-start gap-2 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{infoMsg}</span>
                  </div>
                )}

                {/* Email / Password Form */}
                <form onSubmit={handleSubmit} className="space-y-3.5">
                  {mode === 'register' && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="authName"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                        >
                          Nome Completo *
                        </label>
                        <div className="relative">
                          <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="authName"
                            type="text"
                            required
                            value={displayName}
                            onChange={(e) => setDisplayName(e.target.value)}
                            placeholder="Seu nome"
                            className="glass-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm"
                          />
                        </div>
                      </div>
                      <div>
                        <label
                          htmlFor="authStore"
                          className="block text-xs font-semibold text-slate-700 dark:text-slate-200 mb-1"
                        >
                          Loja / Unidade
                        </label>
                        <div className="relative">
                          <Store className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                          <input
                            id="authStore"
                            type="text"
                            value={storeName}
                            onChange={(e) => setStoreName(e.target.value)}
                            placeholder="Matriz"
                            className="glass-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm"
                          />
                        </div>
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
                    <div className="relative">
                      <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        id="authEmail"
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
                            onClick={() => {
                              setMode('reset');
                              setErrorMsg(null);
                              setInfoMsg(null);
                            }}
                            className="text-[11px] font-semibold text-sky-600 dark:text-sky-400 hover:underline"
                          >
                            Esqueci minha senha
                          </button>
                        )}
                      </div>
                      <div className="relative">
                        <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="authPassword"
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
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors"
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
                      <div className="relative">
                        <KeyRound className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                        <input
                          id="authConfirmPassword"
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
                    disabled={isSubmitting || isGoogleLoading}
                    className="apple-btn-primary w-full py-2.5 px-4 text-sm font-semibold flex items-center justify-center gap-2 disabled:opacity-60 mt-2"
                  >
                    <span>
                      {isSubmitting
                        ? 'Processando...'
                        : mode === 'login'
                        ? 'Entrar no Painel'
                        : mode === 'register'
                        ? 'Criar Minha Conta'
                        : 'Enviar Link de Recuperação'}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>

                  {mode === 'reset' && (
                    <button
                      type="button"
                      onClick={() => {
                        setMode('login');
                        setErrorMsg(null);
                        setInfoMsg(null);
                      }}
                      className="w-full py-1.5 text-xs font-semibold text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors"
                    >
                      Voltar para o login
                    </button>
                  )}
                </form>
              </>
            )}
          </div>
        </section>
      </main>

      {/* Footer with Liquid Glass Dev Seal & GitHub */}
      <footer className="max-w-6xl w-full mx-auto text-center sm:text-left text-xs text-slate-500 dark:text-slate-400 flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-slate-300/40 dark:border-white/10">
        <span>Tratativa de Indenizações · Autenticação Segura por Usuário</span>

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
      </footer>
    </div>
  );
};

export interface AuthActionParams {
  mode: string;
  oobCode: string;
}

const ACTION_QUERY_KEYS = ['mode', 'oobCode', 'apiKey', 'continueUrl', 'lang'];

export function readAuthActionParamsFromUrl(): AuthActionParams | null {
  if (typeof window === 'undefined') return null;

  const searchParams = new URLSearchParams(window.location.search);
  const mode = searchParams.get('mode')?.trim() || '';
  const oobCode = searchParams.get('oobCode')?.trim() || '';

  if (mode && oobCode) {
    return { mode, oobCode };
  }

  return null;
}

export function clearAuthActionParamsFromUrl(): void {
  if (typeof window === 'undefined') return;

  const url = new URL(window.location.href);
  let changed = false;
  for (const key of ACTION_QUERY_KEYS) {
    if (url.searchParams.has(key)) {
      url.searchParams.delete(key);
      changed = true;
    }
  }

  if (changed) {
    const nextSearch = url.searchParams.toString();
    const nextUrl = `${url.pathname}${nextSearch ? `?${nextSearch}` : ''}${url.hash}`;
    window.history.replaceState({}, document.title, nextUrl);
  }
}

export function extractOobCodeFromInput(rawInput: string): string | null {
  const trimmed = rawInput.trim();
  if (!trimmed) return null;

  // 1. Try parsing as a full URL (e.g. https://...firebaseapp.com/__/auth/action?mode=verifyEmail&oobCode=XYZ)
  try {
    const parsed = new URL(trimmed);
    const fromSearch = parsed.searchParams.get('oobCode')?.trim();
    if (fromSearch) return fromSearch;
  } catch {
    // Not a standalone valid URL; try regex / query parsing below.
  }

  // 2. Try matching oobCode=... inside pasted text or partial URL
  const match = trimmed.match(/[?&]?oobCode=([^&\s#]+)/i);
  if (match && match[1]) {
    try {
      return decodeURIComponent(match[1]).trim();
    } catch {
      return match[1].trim();
    }
  }

  // 3. Otherwise allow pasting the raw oobCode directly (avoid strings with spaces or URLs missing the code)
  if (!/\s/.test(trimmed) && !/^https?:\/\//i.test(trimmed) && trimmed.length >= 10) {
    return trimmed;
  }

  return null;
}

export function mapActionCodeError(error: unknown): string {
  const code =
    typeof error === 'object' && error !== null && 'code' in error
      ? String((error as { code?: unknown }).code || '')
      : '';

  switch (code) {
    case 'auth/expired-action-code':
      return 'Este link de confirmação expirou. Clique em "Reenviar e-mail de confirmação" para receber um novo.';
    case 'auth/invalid-action-code':
      return 'Link ou código inválido (ou já utilizado). Se já clicou antes, toque em "Já confirmei — Entrar no Painel".';
    case 'auth/user-disabled':
      return 'Esta conta foi desativada. Entre em contato com o administrador.';
    case 'auth/user-not-found':
      return 'Não encontramos uma conta associada a este link.';
    case 'auth/weak-password':
      return 'A nova senha deve ter pelo menos 6 caracteres.';
    case 'auth/network-request-failed':
      return 'Falha de conexão com a internet. Verifique sua rede e tente novamente.';
    default:
      return error instanceof Error && error.message
        ? error.message
        : 'Não foi possível validar o código de confirmação. Tente novamente.';
  }
}

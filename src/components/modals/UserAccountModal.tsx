import React, { useEffect, useState } from 'react';
import { Cloud, LogOut, Save, ShieldCheck, Store, User as UserIcon, X } from 'lucide-react';
import type { UserProfileData } from '../../types/indemnity';

interface UserAccountModalProps {
  isOpen: boolean;
  userProfile: UserProfileData;
  stores: string[];
  hasLegacyLocalData: boolean;
  isSyncingCloud: boolean;
  onClose: () => void;
  onSaveProfile: (patch: { displayName: string; storeName: string; roleTitle: string }) => Promise<void>;
  onMigrateLegacyToAccount: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

export const UserAccountModal: React.FC<UserAccountModalProps> = ({
  isOpen,
  userProfile,
  stores,
  hasLegacyLocalData,
  isSyncingCloud,
  onClose,
  onSaveProfile,
  onMigrateLegacyToAccount,
  onSignOut,
}) => {
  const [displayName, setDisplayName] = useState(userProfile.displayName);
  const [storeName, setStoreName] = useState(userProfile.storeName);
  const [roleTitle, setRoleTitle] = useState(userProfile.roleTitle);
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setDisplayName(userProfile.displayName);
    setStoreName(userProfile.storeName);
    setRoleTitle(userProfile.roleTitle);
  }, [isOpen, userProfile]);

  if (!isOpen) return null;

  const initials = (userProfile.displayName || userProfile.email || 'U')
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    try {
      await onSaveProfile({
        displayName: displayName.trim() || userProfile.displayName,
        storeName: storeName.trim() || 'Matriz',
        roleTitle: roleTitle.trim() || 'Operador de Indenizações',
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[65] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-md"
    >
      <div className="liquid-glass-modal modal-panel-animate w-full max-w-md p-6 space-y-5">
        <div className="flex items-center justify-between pb-3 border-b border-slate-300/40 dark:border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            {userProfile.photoUrl ? (
              <img
                src={userProfile.photoUrl}
                alt={userProfile.displayName}
                referrerPolicy="no-referrer"
                className="w-11 h-11 rounded-2xl object-cover border border-white/60 shadow-sm shrink-0"
              />
            ) : (
              <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white font-bold text-sm flex items-center justify-center shadow-sm shrink-0">
                {initials}
              </div>
            )}
            <div className="min-w-0">
              <h3 className="text-base font-bold truncate">{userProfile.displayName}</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                {userProfile.email}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-full hover:bg-slate-500/10"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center justify-between gap-2 text-xs text-slate-600 dark:text-slate-300 px-1">
          <span className="inline-flex items-center gap-1.5 font-medium">
            <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
            <span>Conta autenticada e isolada</span>
          </span>
          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-700 dark:text-sky-300">
            <Cloud className="w-3.5 h-3.5" />
            <span>{isSyncingCloud ? 'Sincronizando...' : 'Nuvem ativa'}</span>
          </span>
        </div>

        {hasLegacyLocalData && (
          <div className="p-3.5 rounded-2xl bg-sky-500/10 border border-sky-400/30 space-y-2">
            <p className="text-xs font-semibold text-slate-800 dark:text-slate-100">
              Encontramos dados salvos neste navegador antes do login
            </p>
            <p className="text-[11px] text-slate-600 dark:text-slate-300 leading-relaxed">
              Você pode importar marcas, tratativas e créditos anteriores diretamente para esta conta.
            </p>
            <button
              type="button"
              disabled={isSyncingCloud}
              onClick={onMigrateLegacyToAccount}
              className="apple-btn-primary px-3.5 py-1.5 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
            >
              <Cloud className="w-3.5 h-3.5" />
              <span>Importar para minha conta</span>
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label className="block text-xs font-semibold mb-1">Nome de Exibição</label>
            <div className="relative">
              <UserIcon className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={80}
                className="glass-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">Loja / Unidade Padrão</label>
              <div className="relative">
                <Store className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  value={stores.includes(storeName) ? storeName : stores[0] || 'Matriz'}
                  onChange={(e) => setStoreName(e.target.value)}
                  className="glass-input w-full pl-9 pr-3 py-2 text-xs sm:text-sm"
                >
                  {stores.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Função / Cargo</label>
              <input
                type="text"
                value={roleTitle}
                onChange={(e) => setRoleTitle(e.target.value)}
                maxLength={50}
                placeholder="Operador de Indenizações"
                className="glass-input w-full px-3 py-2 text-xs sm:text-sm"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-300/40 dark:border-white/10">
            <button
              type="button"
              onClick={onSignOut}
              className="apple-btn-secondary px-3.5 py-2 text-xs font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Sair da Conta</span>
            </button>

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
                disabled={isSaving}
                className="apple-btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5 disabled:opacity-60"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{isSaving ? 'Salvando...' : 'Salvar Perfil'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

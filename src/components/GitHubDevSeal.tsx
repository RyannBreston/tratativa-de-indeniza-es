import React, { useEffect, useState } from 'react';
import { Code2, ExternalLink, Pencil, ShieldCheck, X } from 'lucide-react';
import type { DevProfile } from '../types/indemnity';

export const GitHubIcon: React.FC<{ className?: string }> = ({
  className = 'w-4 h-4',
}) => (
  <svg
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
    className={className}
  >
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
    />
  </svg>
);

interface GitHubDevSealProps {
  devProfile: DevProfile;
  onEditClick: () => void;
}

export const GitHubDevSeal: React.FC<GitHubDevSealProps> = ({
  devProfile,
  onEditClick,
}) => {
  const cleanUser = (devProfile.githubUser || 'RyannBreston').replace(/^@/, '');
  const githubProfileUrl = `https://github.com/${cleanUser}`;

  return (
    <div className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900/5 dark:bg-white/8 border border-slate-300/50 dark:border-white/15 px-2.5 py-1.5 text-xs">
      {/* Selo Dev */}
      <span
        title="Desenvolvedor Responsável"
        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gradient-to-r from-sky-600 to-indigo-600 text-white font-bold text-[10px] tracking-wide shadow-sm shrink-0"
      >
        <Code2 className="w-3 h-3 shrink-0" />
        <span>{devProfile.devTitle || 'Dev'}</span>
      </span>

      {/* GitHub Link + Icon */}
      <a
        href={githubProfileUrl}
        target="_blank"
        rel="noopener noreferrer"
        title={`Abrir GitHub: @${cleanUser}`}
        className="inline-flex items-center gap-1.5 font-semibold text-slate-800 dark:text-slate-100 hover:text-sky-600 dark:hover:text-sky-400 transition-colors"
      >
        <GitHubIcon className="w-3.5 h-3.5 shrink-0" />
        <span className="font-mono">@{cleanUser}</span>
        <ExternalLink className="w-3 h-3 opacity-60 shrink-0" />
      </a>

      {/* Edit Trigger */}
      <button
        type="button"
        onClick={onEditClick}
        title="Alterar usuário GitHub e Selo Dev"
        aria-label="Editar GitHub e Selo Dev"
        className="p-1 rounded-md text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white hover:bg-slate-900/5 dark:hover:bg-white/10 transition-colors"
      >
        <Pencil className="w-3 h-3" />
      </button>
    </div>
  );
};

interface DevProfileModalProps {
  isOpen: boolean;
  devProfile: DevProfile;
  onClose: () => void;
  onSave: (nextProfile: DevProfile) => void;
}

export const DevProfileModal: React.FC<DevProfileModalProps> = ({
  isOpen,
  devProfile,
  onClose,
  onSave,
}) => {
  const [githubUser, setGithubUser] = useState(devProfile.githubUser);
  const [repoName, setRepoName] = useState(devProfile.repoName);
  const [branchName, setBranchName] = useState(devProfile.branchName);
  const [devTitle, setDevTitle] = useState(devProfile.devTitle);

  useEffect(() => {
    if (!isOpen) return;
    setGithubUser(devProfile.githubUser);
    setRepoName(devProfile.repoName);
    setBranchName(devProfile.branchName);
    setDevTitle(devProfile.devTitle);
  }, [isOpen, devProfile]);

  if (!isOpen) return null;

  const cleanPreviewUser = (githubUser || 'RyannBreston').trim().replace(/^@/, '');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      githubUser: cleanPreviewUser || 'RyannBreston',
      repoName: repoName.trim() || 'tratativa-indenizacoes',
      branchName: branchName.trim() || 'main',
      devTitle: devTitle.trim() || 'Dev',
    });
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[65] flex items-center justify-center p-4 bg-slate-950/55 backdrop-blur-md"
    >
      <div className="liquid-glass-modal modal-panel-animate w-full max-w-md p-6 space-y-4">
        <div className="flex items-center justify-between pb-2.5 border-b border-slate-300/40 dark:border-white/10">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-slate-900 dark:bg-white/15 text-white flex items-center justify-center">
              <GitHubIcon className="w-4.5 h-4.5" />
            </div>
            <div>
              <h3 className="text-base font-bold">Perfil GitHub &amp; Selo Dev</h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Personalize seu @usuário do GitHub e o selo de desenvolvedor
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

        {/* Live Seal Preview */}
        <div className="p-3.5 rounded-2xl bg-slate-900/5 dark:bg-white/5 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
            Prévia do Selo:
          </span>
          <div className="inline-flex items-center gap-1.5 rounded-xl bg-white/80 dark:bg-slate-900/80 border border-slate-300/60 dark:border-white/15 px-2.5 py-1.5 text-xs">
            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-gradient-to-r from-sky-600 to-indigo-600 text-white font-bold text-[10px]">
              <Code2 className="w-3 h-3" />
              <span>{devTitle.trim() || 'Dev'}</span>
            </span>
            <span className="inline-flex items-center gap-1 font-mono font-semibold text-slate-800 dark:text-slate-100">
              <GitHubIcon className="w-3.5 h-3.5" />
              <span>@{cleanPreviewUser}</span>
            </span>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <div>
            <label className="block text-xs font-semibold mb-1">
              Usuário do GitHub *
            </label>
            <input
              type="text"
              value={githubUser}
              onChange={(e) => setGithubUser(e.target.value.replace(/^@/, ''))}
              placeholder="ex: RyannBreston"
              className="glass-input w-full px-3.5 py-2 text-xs sm:text-sm font-mono"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">
                Texto do Selo Dev
              </label>
              <input
                type="text"
                value={devTitle}
                onChange={(e) => setDevTitle(e.target.value)}
                placeholder="Dev"
                maxLength={20}
                className="glass-input w-full px-3.5 py-2 text-xs sm:text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">Branch</label>
              <input
                type="text"
                value={branchName}
                onChange={(e) => setBranchName(e.target.value)}
                placeholder="main"
                className="glass-input w-full px-3.5 py-2 text-xs sm:text-sm font-mono"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">
              Nome do Repositório no GitHub
            </label>
            <input
              type="text"
              value={repoName}
              onChange={(e) => setRepoName(e.target.value)}
              placeholder="tratativa-indenizacoes"
              className="glass-input w-full px-3.5 py-2 text-xs sm:text-sm font-mono"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-slate-300/40 dark:border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="apple-btn-secondary px-4 py-2 text-xs font-medium"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="apple-btn-primary px-4 py-2 text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>Salvar Perfil Dev</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

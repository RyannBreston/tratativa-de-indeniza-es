import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Eye,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Shield,
  Store,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import {
  loadDevOverviewFromCloud,
  updateTeamStoresInCloud,
  type DevTeamSummary,
  type DevUserSummary,
} from '../../services/firestoreSync';
import { copyTextToClipboard, formatCurrency } from '../../utils/storage';

interface DevOwnerPanelModalProps {
  isOpen: boolean;
  inspectedTeamId: string | null;
  activeTeamId: string;
  onClose: () => void;
  onInspectTeam: (teamId: string, teamName: string) => void;
  onExitInspect: () => void;
  onNotify: (msg: string, type?: 'success' | 'warning' | 'info' | 'error') => void;
}

type DevTab = 'teams' | 'users';

export const DevOwnerPanelModal: React.FC<DevOwnerPanelModalProps> = ({
  isOpen,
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
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [copiedTeamId, setCopiedTeamId] = useState<string | null>(null);
  const [expandedTeamId, setExpandedTeamId] = useState<string | null>(null);
  const [newStoreInputs, setNewStoreInputs] = useState<Record<string, string>>({});
  const [renamingKey, setRenamingKey] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [storeBusyTeamId, setStoreBusyTeamId] = useState<string | null>(null);

  const fetchOverview = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const result = await loadDevOverviewFromCloud();
      setTeams(result.teams);
      setUsers(result.users);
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

  useEffect(() => {
    if (!isOpen) return;
    void fetchOverview();
  }, [isOpen, fetchOverview]);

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

  const totals = useMemo(() => {
    const totalClaims = teams.reduce((sum, t) => sum + t.claimCount, 0);
    const totalVolume = teams.reduce((sum, t) => sum + t.totalValue, 0);
    const totalStores = teams.reduce((sum, t) => sum + t.stores.length, 0);
    return {
      teamsCount: teams.length,
      usersCount: users.length,
      totalClaims,
      totalVolume,
      totalStores,
    };
  }, [teams, users]);

  const q = search.trim().toLowerCase();

  const filteredTeams = useMemo(() => {
    if (!q) return teams;
    return teams.filter((t) => {
      const owner = userByUid.get(t.ownerId);
      return (
        t.name.toLowerCase().includes(q) ||
        t.inviteCode.toLowerCase().includes(q) ||
        t.stores.some((s) => s.toLowerCase().includes(q)) ||
        (owner?.displayName || '').toLowerCase().includes(q) ||
        (owner?.email || '').toLowerCase().includes(q)
      );
    });
  }, [teams, q, userByUid]);

  const filteredUsers = useMemo(() => {
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.storeName.toLowerCase().includes(q) ||
        (teamNameById.get(u.activeTeamId) || '').toLowerCase().includes(q)
    );
  }, [users, q, teamNameById]);

  if (!isOpen) return null;

  const handleCopyInvite = async (team: DevTeamSummary) => {
    if (!team.inviteCode) return;
    await copyTextToClipboard(team.inviteCode);
    setCopiedTeamId(team.id);
    onNotify(`Código de convite de "${team.name}" copiado!`, 'success');
    window.setTimeout(() => setCopiedTeamId((prev) => (prev === team.id ? null : prev)), 2000);
  };

  const persistTeamStores = async (teamId: string, nextStores: string[], successMsg: string) => {
    setStoreBusyTeamId(teamId);
    try {
      await updateTeamStoresInCloud(teamId, nextStores);
      setTeams((prev) =>
        prev.map((t) => (t.id === teamId ? { ...t, stores: nextStores } : t))
      );
      onNotify(successMsg, 'success');
    } catch (err) {
      onNotify(
        err instanceof Error ? err.message : 'Erro ao atualizar lojas da equipe.',
        'error'
      );
    } finally {
      setStoreBusyTeamId(null);
    }
  };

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
    await persistTeamStores(team.id, [...team.stores, clean], `Loja "${clean}" adicionada em ${team.name}.`);
    setNewStoreInputs((prev) => ({ ...prev, [team.id]: '' }));
  };

  const handleRenameStore = async (team: DevTeamSummary, oldName: string) => {
    const clean = renameDraft.trim().slice(0, 80);
    if (!clean) return;
    if (clean === oldName) {
      setRenamingKey(null);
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
    const nextStores = team.stores.map((s) => (s === oldName ? clean : s));
    await persistTeamStores(
      team.id,
      nextStores,
      `Loja "${oldName}" renomeada para "${clean}".`
    );
    setRenamingKey(null);
  };

  const handleRemoveStore = async (team: DevTeamSummary, storeName: string) => {
    if (team.stores.length <= 1) {
      onNotify('A equipe precisa manter pelo menos 1 loja.', 'warning');
      return;
    }
    const nextStores = team.stores.filter((s) => s !== storeName);
    await persistTeamStores(
      team.id,
      nextStores,
      `Loja "${storeName}" removida de ${team.name}.`
    );
  };

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="modal-overlay fixed inset-0 z-[70] flex items-center justify-center p-3 sm:p-4 bg-slate-950/60 backdrop-blur-md"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Painel do Proprietário / DEV"
        className="liquid-glass-modal modal-panel-animate w-full max-w-4xl max-h-[90vh] flex flex-col overflow-hidden"
      >
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-300/35 dark:border-white/10 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <span className="w-10 h-10 rounded-2xl bg-gradient-to-br from-sky-600 to-indigo-600 text-white flex items-center justify-center shadow-md shadow-sky-600/25 shrink-0">
              <Shield className="w-5 h-5" />
            </span>
            <div className="min-w-0">
              <h2 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate">
                Painel do Proprietário / DEV
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                Acesso exclusivo · Visão geral de equipes, lojas e contas cadastradas
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              disabled={loading}
              onClick={() => void fetchOverview()}
              title="Atualizar dados"
              aria-label="Atualizar dados"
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
        <div className="px-5 pt-4 pb-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5 shrink-0">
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
              Contas Cadastradas
            </span>
            <span className="text-lg font-extrabold text-slate-900 dark:text-white tabular-nums">
              {totals.usersCount}
            </span>
          </div>
          <div className="p-3 rounded-2xl bg-sky-500/10 border border-sky-400/25">
            <span className="text-[11px] font-semibold text-sky-700 dark:text-sky-300 block">
              Tratativas (Equipes)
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
        </div>

        {/* Tabs + Search */}
        <div className="px-5 pb-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 shrink-0">
          <div className="liquid-pill-bar p-1 inline-grid grid-cols-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setTab('teams')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                tab === 'teams'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Building2 className="w-3.5 h-3.5" />
              <span>Equipes &amp; Lojas ({teams.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('users')}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition ${
                tab === 'users'
                  ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>Usuários ({users.length})</span>
            </button>
          </div>

          <div className="relative flex-1 sm:max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={
                tab === 'teams' ? 'Buscar equipe, loja ou código...' : 'Buscar nome, e-mail ou loja...'
              }
              className="glass-input w-full pl-8 pr-3 py-1.5 text-xs"
            />
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="px-5 pb-5 flex-1 overflow-y-auto space-y-2.5">
          {errorMsg && (
            <div
              role="alert"
              className="p-3 rounded-xl bg-rose-500/12 border border-rose-400/35 text-xs text-rose-700 dark:text-rose-200"
            >
              {errorMsg}
            </div>
          )}

          {loading && teams.length === 0 && users.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400 flex flex-col items-center gap-2">
              <RefreshCw className="w-5 h-5 animate-spin text-sky-600 dark:text-sky-400" />
              <span>Carregando equipes e contas...</span>
            </div>
          ) : tab === 'teams' ? (
            filteredTeams.length === 0 ? (
              <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
                Nenhuma equipe encontrada para este filtro.
              </p>
            ) : (
              filteredTeams.map((team) => {
                const owner = userByUid.get(team.ownerId);
                const isExpanded = expandedTeamId === team.id;
                const isInspecting = inspectedTeamId === team.id;
                const isOwnActive = !inspectedTeamId && activeTeamId === team.id;
                const busy = storeBusyTeamId === team.id;

                return (
                  <div
                    key={team.id}
                    className={`p-3.5 sm:p-4 rounded-2xl border transition space-y-3 ${
                      isInspecting
                        ? 'bg-sky-500/10 border-sky-400/45'
                        : 'bg-white/55 dark:bg-white/5 border-white/75 dark:border-white/12'
                    }`}
                  >
                    <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                      <div className="min-w-0 space-y-1 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-sm font-bold text-slate-900 dark:text-white truncate">
                            {team.name}
                          </h3>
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
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-slate-300">
                          Responsável: <strong>{owner?.displayName || '—'}</strong>
                          {owner?.email ? ` (${owner.email})` : ''}
                        </p>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                          <span>{team.stores.length} loja(s)</span>
                          <span>{team.memberCount} membro(s)</span>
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
                          onClick={() => void handleCopyInvite(team)}
                          title="Copiar código de convite"
                          className="apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1.5"
                        >
                          {copiedTeamId === team.id ? (
                            <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                          ) : (
                            <Copy className="w-3.5 h-3.5" />
                          )}
                          <span className="font-mono">{team.inviteCode}</span>
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            setExpandedTeamId((prev) => (prev === team.id ? null : team.id))
                          }
                          className="apple-btn-secondary px-2.5 py-1.5 text-[11px] font-semibold inline-flex items-center gap-1"
                        >
                          <Store className="w-3.5 h-3.5 text-sky-600 dark:text-sky-400" />
                          <span>Lojas</span>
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
                            <span>Consultar painel</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {isExpanded && (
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
                            disabled={busy}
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
                            const isRenaming = renamingKey === key;
                            return (
                              <div
                                key={key}
                                className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white/50 dark:bg-slate-900/40 border border-slate-300/30 dark:border-white/10 text-xs"
                              >
                                {isRenaming ? (
                                  <div className="flex items-center gap-1.5 flex-1 min-w-0">
                                    <input
                                      type="text"
                                      value={renameDraft}
                                      onChange={(e) => setRenameDraft(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') {
                                          e.preventDefault();
                                          void handleRenameStore(team, st);
                                        }
                                        if (e.key === 'Escape') setRenamingKey(null);
                                      }}
                                      autoFocus
                                      className="glass-input flex-1 min-w-0 px-2.5 py-1 text-xs"
                                    />
                                    <button
                                      type="button"
                                      disabled={busy}
                                      onClick={() => void handleRenameStore(team, st)}
                                      className="apple-btn-primary p-1.5 shrink-0 disabled:opacity-50"
                                      title="Salvar"
                                    >
                                      <Check className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setRenamingKey(null)}
                                      className="apple-btn-secondary p-1.5 shrink-0"
                                      title="Cancelar"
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
                                        disabled={busy}
                                        onClick={() => {
                                          setRenamingKey(key);
                                          setRenameDraft(st);
                                        }}
                                        className="text-sky-600 dark:text-sky-400 hover:underline font-semibold inline-flex items-center gap-1"
                                      >
                                        <Pencil className="w-3 h-3" />
                                        <span>Editar</span>
                                      </button>
                                      {team.stores.length > 1 && (
                                        <button
                                          type="button"
                                          disabled={busy}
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
                  </div>
                );
              })
            )
          ) : filteredUsers.length === 0 ? (
            <p className="py-10 text-center text-xs text-slate-500 dark:text-slate-400">
              Nenhum usuário encontrado para este filtro.
            </p>
          ) : (
            <div className="space-y-1.5">
              {filteredUsers.map((u) => {
                const tName = u.activeTeamId ? teamNameById.get(u.activeTeamId) : '';
                return (
                  <div
                    key={u.uid}
                    className="p-3 rounded-2xl bg-white/55 dark:bg-white/5 border border-white/75 dark:border-white/12 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900 dark:text-white truncate">
                        {u.displayName}
                      </p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-300 truncate">
                        {u.email}
                      </p>
                    </div>
                    <div className="flex flex-wrap sm:flex-col sm:items-end gap-x-3 gap-y-0.5 text-[11px] text-slate-500 dark:text-slate-400 shrink-0 tabular-nums">
                      <span className="font-semibold text-slate-700 dark:text-slate-200">
                        {tName ? `Equipe: ${tName}` : `Loja: ${u.storeName}`}
                      </span>
                      <span>Atualizado: {u.updatedAtLabel}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

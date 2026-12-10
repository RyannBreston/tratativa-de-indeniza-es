import React, { useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  FileCode2,
  GitBranch,
  Globe,
  KeyRound,
  Rocket,
  Terminal,
  Workflow,
} from 'lucide-react';
import { Code2 } from 'lucide-react';
import type { DevProfile, ToastType } from '../types/indemnity';
import { copyTextToClipboard } from '../utils/storage';
import { GitHubDevSeal, GitHubIcon } from './GitHubDevSeal';

interface DeployGuideTabProps {
  devProfile: DevProfile;
  onUpdateDevProfile: (next: DevProfile) => void;
  onOpenDevProfileModal: () => void;
  onNotify: (msg: string, type: ToastType) => void;
}

type DeployMode = 'netlify-native' | 'github-actions';

const NETLIFY_TOML_PREVIEW = `[build]
  command = "npm run build"
  publish = "dist"

[build.environment]
  NODE_VERSION = "20"

[[redirects]]
  from = "/*"
  to = "/index.html"
  status = 200`;

const GITHUB_WORKFLOW_PREVIEW = `name: Build & Deploy para Netlify

on:
  push:
    branches:
      - main
  workflow_dispatch:

jobs:
  build-and-deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '20'
          cache: 'npm'
      - run: npm ci
      - run: npm run lint
      - run: npm run build
      - uses: nwtgck/actions-netlify@v3.0
        with:
          publish-dir: './dist'
          production-branch: main
          github-token: \${{ secrets.GITHUB_TOKEN }}
        env:
          NETLIFY_AUTH_TOKEN: \${{ secrets.NETLIFY_AUTH_TOKEN }}
          NETLIFY_SITE_ID: \${{ secrets.NETLIFY_SITE_ID }}`;

export const DeployGuideTab: React.FC<DeployGuideTabProps> = ({
  devProfile,
  onUpdateDevProfile,
  onOpenDevProfileModal,
  onNotify,
}) => {
  const [deployMode, setDeployMode] = useState<DeployMode>('netlify-native');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>({
    step1: false,
    step2: false,
    step3: false,
    step4: false,
  });

  const cleanUser = (devProfile.githubUser || 'RyannBreston').trim().replace(/^@/, '') || 'RyannBreston';
  const cleanRepo = (devProfile.repoName || 'tratativa-indenizacoes').trim() || 'tratativa-indenizacoes';
  const cleanBranch = (devProfile.branchName || 'main').trim() || 'main';

  const repoUrl = `https://github.com/${cleanUser}/${cleanRepo}.git`;

  const readmeBadgesSnippet = `[![Dev](https://img.shields.io/badge/${encodeURIComponent(
    devProfile.devTitle || 'Dev'
  )}-${encodeURIComponent('@' + cleanUser)}-0284c7?style=for-the-badge&logo=github)](https://github.com/${cleanUser})
[![Netlify Status](https://img.shields.io/badge/Deploy-Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://app.netlify.com)`;

  const localBuildCmd = `npm install
npm run lint
npm run build`;

  const gitPushCmd = useMemo(
    () => `git init
git add .
git commit -m "feat: aplicação web Tratativa de Indenizações"
git branch -M ${cleanBranch}
git remote add origin ${repoUrl}
git push -u origin ${cleanBranch}`,
    [cleanBranch, repoUrl]
  );

  const subsequentPushCmd = useMemo(
    () => `git add .
git commit -m "chore: atualização de tratativas e layout"
git push origin ${cleanBranch}`,
    [cleanBranch]
  );

  const handleCopy = async (id: string, text: string, label: string) => {
    const ok = await copyTextToClipboard(text);
    if (ok) {
      setCopiedId(id);
      onNotify(`${label} copiado para a área de transferência!`, 'success');
      window.setTimeout(() => {
        setCopiedId((cur) => (cur === id ? null : cur));
      }, 2000);
    } else {
      onNotify('Não foi possível copiar automaticamente.', 'warning');
    }
  };

  const toggleStep = (stepKey: string) => {
    setCompletedSteps((prev) => ({ ...prev, [stepKey]: !prev[stepKey] }));
  };

  const doneCount = Object.values(completedSteps).filter(Boolean).length;

  const projectConfigFiles = [
    {
      path: 'netlify.toml',
      desc: 'Build command, pasta dist/, Node 20, redirect SPA e headers de segurança',
    },
    {
      path: 'public/_redirects',
      desc: 'Fallback universal /* -> /index.html 200 para rotas no Netlify',
    },
    {
      path: '.github/workflows/deploy-netlify.yml',
      desc: 'Pipeline CI/CD no GitHub Actions (lint + build + deploy automático)',
    },
    {
      path: '.gitignore',
      desc: 'Ignora node_modules/, dist/ e arquivos .env locais antes do push',
    },
  ];

  return (
    <section className="space-y-6 view-animate">
      {/* Header Banner */}
      <div className="liquid-glass p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1 max-w-2xl">
          <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
            Guia Interativo de Publicação · GitHub &amp; Netlify
          </p>
          <h2 className="text-xl sm:text-2xl font-bold tracking-tight">
            Publicação e Deploy Automatizado
          </h2>
          <p className="text-xs sm:text-sm text-slate-500 dark:text-slate-400">
            Personalize os dados do seu repositório abaixo para gerar os comandos exatos e configurar o deploy contínuo no Netlify sem servidor externo.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <div className="text-right">
            <span className="text-xs text-slate-500 dark:text-slate-400 block">
              Progresso do Checklist
            </span>
            <span className="text-xl font-extrabold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {doneCount} de 4 etapas
            </span>
          </div>
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-sky-500 to-indigo-600 text-white flex items-center justify-center shadow-md">
            <Rocket className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Repository Customizer + Preconfigured Files */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 items-stretch">
        <div className="lg:col-span-2 liquid-glass p-5 sm:p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
                <GitBranch className="w-4 h-4 text-sky-600 dark:text-sky-400" />
                <span>Dados do Seu Repositório GitHub</span>
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sincronizado com o seu Selo Dev e atualizado em tempo real nos comandos
              </p>
            </div>
            <GitHubDevSeal
              devProfile={devProfile}
              onEditClick={onOpenDevProfileModal}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Usuário ou Organização
              </label>
              <input
                type="text"
                value={devProfile.githubUser}
                onChange={(e) =>
                  onUpdateDevProfile({
                    ...devProfile,
                    githubUser: e.target.value.replace(/^@/, ''),
                  })
                }
                placeholder="ex: RyannBreston"
                className="glass-input w-full px-3.5 py-2 text-xs sm:text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Nome do Repositório
              </label>
              <input
                type="text"
                value={devProfile.repoName}
                onChange={(e) =>
                  onUpdateDevProfile({ ...devProfile, repoName: e.target.value })
                }
                placeholder="ex: tratativa-indenizacoes"
                className="glass-input w-full px-3.5 py-2 text-xs sm:text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1.5">
                Branch Principal
              </label>
              <input
                type="text"
                value={devProfile.branchName}
                onChange={(e) =>
                  onUpdateDevProfile({ ...devProfile, branchName: e.target.value })
                }
                placeholder="main"
                className="glass-input w-full px-3.5 py-2 text-xs sm:text-sm font-mono"
              />
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/5 dark:bg-white/5 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="text-slate-500 dark:text-slate-400">
              URL Remota:{' '}
              <strong className="font-mono text-slate-800 dark:text-slate-200">
                {repoUrl}
              </strong>
            </span>
            <div className="liquid-pill-bar p-0.5 flex items-center gap-0.5">
              <button
                type="button"
                onClick={() => setDeployMode('netlify-native')}
                className={`px-3 py-1 rounded-xl text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  deployMode === 'netlify-native'
                    ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                Netlify + GitHub (Recomendado)
              </button>
              <button
                type="button"
                onClick={() => setDeployMode('github-actions')}
                className={`px-3 py-1 rounded-xl text-[11px] font-semibold transition-colors whitespace-nowrap ${
                  deployMode === 'github-actions'
                    ? 'bg-white dark:bg-white/15 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-600 dark:text-slate-300'
                }`}
              >
                GitHub Actions CI/CD
              </button>
            </div>
          </div>
        </div>

        {/* Files Included in Project */}
        <div className="liquid-glass p-5 sm:p-6 flex flex-col justify-between space-y-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              <span>Arquivos Já Configurados</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              Prontos na raiz do seu projeto
            </p>
          </div>
          <div className="space-y-2.5">
            {projectConfigFiles.map((f) => (
              <div key={f.path} className="flex items-start gap-2 text-xs">
                <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <div className="font-mono font-bold truncate">{f.path}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 leading-snug">
                    {f.desc}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Step-by-Step Guide Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Step 01 */}
        <div className="liquid-glass p-5 sm:p-6 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
                01. Validação Local
              </span>
              <h3 className="text-base font-bold mt-0.5">
                Instalar dependências e testar o build
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Valide os tipos TypeScript e gere a pasta estática <code className="font-mono">dist/</code> localmente antes de subir.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={completedSteps.step1}
                onChange={() => toggleStep('step1')}
                className="rounded text-emerald-600"
              />
              <span>Concluído</span>
            </label>
          </div>

          <div className="rounded-2xl bg-slate-900 text-slate-100 p-4 font-mono text-xs space-y-2 relative">
            <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1 border-b border-white/10">
              <span className="inline-flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5" />
                <span>Terminal do Projeto</span>
              </span>
              <button
                type="button"
                onClick={() => handleCopy('local-build', localBuildCmd, 'Comandos de build')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
              >
                {copiedId === 'local-build' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === 'local-build' ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
            <pre className="overflow-x-auto leading-relaxed">{localBuildCmd}</pre>
          </div>
        </div>

        {/* Step 02 */}
        <div className="liquid-glass p-5 sm:p-6 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
                02. Envio ao GitHub
              </span>
              <h3 className="text-base font-bold mt-0.5">
                Criar repositório e fazer o primeiro push
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Crie um repositório vazio no GitHub (sem README inicial) e execute os comandos abaixo.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={completedSteps.step2}
                onChange={() => toggleStep('step2')}
                className="rounded text-emerald-600"
              />
              <span>Concluído</span>
            </label>
          </div>

          <div className="rounded-2xl bg-slate-900 text-slate-100 p-4 font-mono text-xs space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1 border-b border-white/10">
              <span className="inline-flex items-center gap-1.5">
                <GitBranch className="w-3.5 h-3.5" />
                <span>Primeiro Push ({cleanBranch})</span>
              </span>
              <button
                type="button"
                onClick={() => handleCopy('git-push', gitPushCmd, 'Comandos Git')}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
              >
                {copiedId === 'git-push' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === 'git-push' ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
            <pre className="overflow-x-auto leading-relaxed">{gitPushCmd}</pre>
          </div>
        </div>

        {/* Step 03 */}
        <div className="liquid-glass p-5 sm:p-6 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
                03. Configuração no Netlify
              </span>
              <h3 className="text-base font-bold mt-0.5">
                {deployMode === 'netlify-native'
                  ? 'Conectar GitHub ao Netlify (Deploy Contínuo)'
                  : 'Configurar Secrets do GitHub Actions'}
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {deployMode === 'netlify-native'
                  ? 'O Netlify lê o arquivo netlify.toml automaticamente ao importar seu repositório.'
                  : 'Para publicar diretamente pelo workflow do GitHub Actions, adicione as chaves no repositório.'}
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={completedSteps.step3}
                onChange={() => toggleStep('step3')}
                className="rounded text-emerald-600"
              />
              <span>Concluído</span>
            </label>
          </div>

          {deployMode === 'netlify-native' ? (
            <div className="space-y-3 text-xs">
              <ol className="space-y-2 text-slate-700 dark:text-slate-200 list-decimal list-inside">
                <li>
                  Acesse <strong>app.netlify.com</strong> e clique em{' '}
                  <strong>Add new site → Import an existing project</strong>.
                </li>
                <li>
                  Escolha <strong>Deploy with GitHub</strong> e selecione{' '}
                  <code className="font-mono font-bold">
                    {cleanUser}/{cleanRepo}
                  </code>
                  .
                </li>
                <li>
                  Confirme os parâmetros detectados pelo <code className="font-mono">netlify.toml</code> e clique em{' '}
                  <strong>Deploy site</strong>.
                </li>
              </ol>

              <div className="grid grid-cols-3 gap-2 pt-1 tabular-nums">
                <div className="p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5">
                  <span className="text-[10px] text-slate-500 block">Branch</span>
                  <span className="font-mono font-bold">{cleanBranch}</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5">
                  <span className="text-[10px] text-slate-500 block">Build Command</span>
                  <span className="font-mono font-bold">npm run build</span>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-900/5 dark:bg-white/5">
                  <span className="text-[10px] text-slate-500 block">Publish Dir</span>
                  <span className="font-mono font-bold">dist</span>
                </div>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-400/30 space-y-1.5">
                <div className="font-bold text-amber-800 dark:text-amber-200 inline-flex items-center gap-1.5">
                  <KeyRound className="w-3.5 h-3.5" />
                  <span>Segredos necessários em Settings → Secrets → Actions</span>
                </div>
                <p className="text-slate-700 dark:text-slate-300">
                  <code className="font-mono font-bold">NETLIFY_AUTH_TOKEN</code>: gerado no Netlify em{' '}
                  <em>User Settings → Applications → Personal access tokens</em>.
                </p>
                <p className="text-slate-700 dark:text-slate-300">
                  <code className="font-mono font-bold">NETLIFY_SITE_ID</code>: copiado no Netlify em{' '}
                  <em>Site configuration → General → Site details → Site ID</em>.
                </p>
              </div>
              <p className="text-slate-500 dark:text-slate-400">
                O workflow <code className="font-mono">.github/workflows/deploy-netlify.yml</code> já está configurado para rodar <code className="font-mono">npm ci</code>, <code className="font-mono">npm run lint</code>, <code className="font-mono">npm run build</code> e publicar <code className="font-mono">./dist</code>.
              </p>
            </div>
          )}
        </div>

        {/* Step 04 */}
        <div className="liquid-glass p-5 sm:p-6 space-y-3.5">
          <div className="flex items-start justify-between gap-3">
            <div>
              <span className="text-xs font-bold text-sky-600 dark:text-sky-400">
                04. Atualizações Futuras &amp; Arquitetura
              </span>
              <h3 className="text-base font-bold mt-0.5">
                Manutenção automática a cada push
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Sempre que alterar o código, basta enviar para a branch{' '}
                <code className="font-mono">{cleanBranch}</code> que o site atualiza sozinho no Netlify.
              </p>
            </div>
            <label className="inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={completedSteps.step4}
                onChange={() => toggleStep('step4')}
                className="rounded text-emerald-600"
              />
              <span>Concluído</span>
            </label>
          </div>

          <div className="rounded-2xl bg-slate-900 text-slate-100 p-4 font-mono text-xs space-y-2">
            <div className="flex items-center justify-between text-[11px] text-slate-400 pb-1 border-b border-white/10">
              <span className="inline-flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5" />
                <span>Publicar novas alterações</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  handleCopy('git-update', subsequentPushCmd, 'Comando de atualização')
                }
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white transition"
              >
                {copiedId === 'git-update' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === 'git-update' ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
            <pre className="overflow-x-auto leading-relaxed">{subsequentPushCmd}</pre>
          </div>

          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            Nota sobre dados: no Netlify, cada navegador salva suas tratativas, fotos e NFDs localmente via IndexedDB. Use <strong>Exportar Backup</strong> no rodapé para transferir ou arquivar a base entre computadores.
          </p>
        </div>
      </div>

      {/* Config Reference Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="liquid-glass p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <FileCode2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Configuração netlify.toml</span>
            </h3>
            <button
              type="button"
              onClick={() =>
                handleCopy('netlify-toml', NETLIFY_TOML_PREVIEW, 'Conteúdo do netlify.toml')
              }
              className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1"
            >
              {copiedId === 'netlify-toml' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedId === 'netlify-toml' ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
          <pre className="rounded-2xl bg-slate-900 text-slate-100 p-4 font-mono text-xs overflow-x-auto leading-relaxed">
            {NETLIFY_TOML_PREVIEW}
          </pre>
        </div>

        <div className="liquid-glass p-5 sm:p-6 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold flex items-center gap-2">
              <Workflow className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
              <span>Pipeline .github/workflows/deploy-netlify.yml</span>
            </h3>
            <button
              type="button"
              onClick={() =>
                handleCopy(
                  'gh-workflow',
                  GITHUB_WORKFLOW_PREVIEW,
                  'Workflow GitHub Actions'
                )
              }
              className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1"
            >
              {copiedId === 'gh-workflow' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedId === 'gh-workflow' ? 'Copiado' : 'Copiar'}</span>
            </button>
          </div>
          <pre className="rounded-2xl bg-slate-900 text-slate-100 p-4 font-mono text-xs overflow-x-auto leading-relaxed">
            {GITHUB_WORKFLOW_PREVIEW}
          </pre>
        </div>
      </div>

      {/* Selo Dev & Badges para README.md */}
      <div className="liquid-glass p-5 sm:p-6 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-sm sm:text-base font-bold flex items-center gap-2">
              <Code2 className="w-4 h-4 text-sky-600 dark:text-sky-400" />
              <span>Selo Dev &amp; Badges para o GitHub README.md</span>
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Copie os selos abaixo para destacar seu perfil GitHub e o status do Netlify no README do repositório
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold">
              <GitHubIcon className="w-3.5 h-3.5" />
              <span>{devProfile.devTitle || 'Dev'}</span>
              <span className="text-sky-400 font-mono">@{cleanUser}</span>
            </span>
            <button
              type="button"
              onClick={() =>
                handleCopy('readme-badges', readmeBadgesSnippet, 'Badges Markdown')
              }
              className="apple-btn-secondary px-3 py-1.5 text-xs font-semibold flex items-center gap-1"
            >
              {copiedId === 'readme-badges' ? (
                <Check className="w-3.5 h-3.5 text-emerald-600" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedId === 'readme-badges' ? 'Copiado' : 'Copiar Markdown'}</span>
            </button>
          </div>
        </div>
        <pre className="rounded-2xl bg-slate-900 text-slate-100 p-4 font-mono text-xs overflow-x-auto leading-relaxed">
          {readmeBadgesSnippet}
        </pre>
      </div>
    </section>
  );
};

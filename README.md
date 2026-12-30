# Tratativa de Indenizações — Gestão & Relatórios de Calçados

[![Dev](https://img.shields.io/badge/Dev-%40RyannBreston-0284c7?style=for-the-badge&logo=github)](https://github.com/RyannBreston)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com)
[![Netlify](https://img.shields.io/badge/Online-portal--indenizacoes.netlify.app-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://portal-indenizacoes.netlify.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=0A0A0A)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=0A0A0A)](https://firebase.google.com)

Aplicação web moderna em estilo **Liquid Glass** para controle completo de tratativas de indenizações de calçados, autenticação por e-mail/senha, gestão de equipe com permissões de administrador, integração operacional com códigos **SETA**, leitura de **NFD (XML/PDF)**, carteira de créditos por fabricante, garantia ao consumidor (**CDC**), visualizações em **Grade / Tabela / Kanban** e relatórios executivos em CSV e PDF.

## Principais Funcionalidades

### Autenticação, Equipes e Permissões
- **Perfil de Usuário Aprimorado:** Avatar com fallback de iniciais, selo de e-mail verificado, cópia rápida do e-mail, segurança/alteração de senha (com suporte a provedor e-mail/senha e Google), tema Claro/Escuro sincronizado e confirmação em duas etapas para sair.
- **Espaço Pessoal ou Equipe Compartilhada em Tempo Real:** Trabalhe de forma isolada (`users/{userId}`) ou crie uma **Equipe da Loja** (`teams/{teamId}`) com código de convite para edição ao vivo.
- **Papéis e Proteção de ADM:** Proprietário pode promover ou remover **Administradores** delegados da equipe. Exclusões de marcas, tratativas e abatimentos são restritas a administradores, com fluxo de solicitação e sino de notificações no cabeçalho. Usuários comuns podem editar dados e atualizar tratativas normalmente conforme as regras da equipe.
- **Código de Autorização para Saída da Equipe:** A saída de membros não proprietários exige código exclusivo do proprietário, isolado em subcoleção privada e rotacionado automaticamente após cada saída.

### Interface Liquid Glass, Operação e Filtros
- **Layout Clean e Responsivo:** Cabeçalho alinhado em uma única linha no tablet e desktop, barra de navegação inferior otimizada para celular, tema **Liquid Glass** translúcido preservado e foco em leitura rápida nos cartões.
- **Gráficos Recolhíveis e Painel Completo:** KPIs fluidos, comparativo **Recuperado vs Perda**, indenizações por marca (com opção *Ver todas*) e ranking de defeitos — com botão para ocultar/mostrar gráficos e preferência salva automaticamente.
- **Grade, Tabela e Kanban (5 colunas):** Ordenação em tabela, arrastar e soltar no Kanban, mudança de status em lote, duplicação de tratativas, status **Descarte** com motivo obrigatório e atalhos de teclado (`/` buscar, `N` nova tratativa, `M` nova marca, `T` tema, `?` atalhos).
- **Filtros Inteligentes e Alertas Roláveis:** Busca principal e status sempre visíveis, filtros avançados recolhíveis (**Origem**, **Loja**, **Marca**, **Destino Físico** e **Pagamento**) e tira de alertas rápidos rolável no celular (**SLA vencido**, **Sem NFD**, **Sem pgto**, **Lote 3+** e **Exclusões**).
- **Fila de Cobrança Rápida (SLA Vencido):** Painel recolhível ordenado por dias de atraso com botões diretos para cobrança via WhatsApp e abertura de detalhes.
- **Ações com Segurança e Desfazer:** Confirmação visual com opção **Desfazer** em mudanças de status e exclusões, rollback automático caso falhe a gravação na nuvem, validação detalhada na importação de CSV/JSON e acessibilidade com foco travado nos modais.
- **Comentários, Auditoria e Pós-Liquidação:** Linha do tempo com comentários por autor e atualização segura de evidências fotográficas e anexos de NFD mesmo em tratativas marcadas como **Paga / Creditada**.

### Marcas, Financeiro e Documentos
- **Gestão Completa de Marcas:** Consulta automática de CNPJ via BrasilAPI, dados do representante, importação/exportação em CSV, filtros rápidos, ordenação e proteção contra exclusão de marcas vinculadas a abatimentos.
- **Carteira de Créditos Aprimorada:** Totais gerais (**Crédito Total Aprovado**, **Total Abatido / PIX** e **Saldo Livre Geral**), filtro **Somente com saldo** e edição de abatimentos já lançados.
- **Relatórios e Produtividade da Equipe:** Exportação CSV/PDF, comparativo de recuperação vs. perda e indicador de **Produtividade por Colaborador**.
- **Documentos, Backup e PWA Offline:** Etiqueta da caixa, dossiê técnico, recibo CDC, romaneio de coleta, menu **Dados e backup** no rodapé (CSV SETA, exportar/restaurar JSON e limpeza segura), instalação como PWA e cache local em **IndexedDB**.

## Tecnologias
- **React 19** + **TypeScript 7**
- **Vite** + **vite-plugin-pwa** + **Tailwind CSS v4**
- **Firebase Authentication** & **Cloud Firestore** (tempo real e regras com validação estrita)
- **IndexedDB** (cache local por conta ou equipe para acesso rápido offline)
- **Lucide React** (ícones)

## Configuração do Firebase (Autenticação e Segurança)
1. **Login por E-mail e Senha:** Habilite **E-mail/senha** em **Firebase Console → Authentication → Sign-in method**.
2. **Domínios Autorizados:** Adicione o domínio publicado na Vercel (ex.: `seu-projeto.vercel.app` ou domínio próprio) e, se mantiver, o do Netlify (`portal-indenizacoes.netlify.app`) em **Authentication → Settings → Authorized domains**.
3. **Regras do Firestore:** As regras estão definidas em `firestore.rules` (auditáveis com `npx eslint firestore.rules`).
4. **Variáveis de Ambiente:** Utilize `.env.example` como referência sem expor segredos no repositório.

## Rodando localmente

```bash
npm install
npm run dev
```

## Verificação e Build de Produção

```bash
npm run lint
npm run build
npx eslint firestore.rules
```

A pasta final de publicação será gerada em `dist/`.

## Como subir no GitHub

```bash
git init
git add .
git commit -m "feat: layout Liquid Glass refinado e configuração Vercel"
git branch -M main
git remote add origin https://github.com/RyannBreston/tratativa-indenizacoes.git
git push -u origin main
```

## Deploy na Vercel (Recomendado)

Este repositório já inclui o arquivo **`vercel.json`** pronto para Vite + React SPA + PWA (rotas reescritas para `/index.html`, cabeçalhos de segurança, cache imutável para `/assets/*` e atualização imediata do `sw.js` e `manifest.webmanifest`).

### Opção A — Deploy Automático via GitHub (Mais Simples)
1. Acesse [vercel.com/new](https://vercel.com/new) e conecte sua conta do **GitHub**.
2. Importe o repositório `tratativa-indenizacoes`.
3. A Vercel detectará automaticamente pelo `vercel.json`:
   - **Framework Preset:** `Vite`
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Clique em **Deploy**. A cada `git push` na branch `main`, uma nova versão será publicada automaticamente (e cada Pull Request ganha preview próprio).
5. Copie o domínio gerado (ex.: `tratativa-indenizacoes.vercel.app`) e adicione em **Firebase Console → Authentication → Settings → Authorized domains**.

### Opção B — Deploy via Vercel CLI
```bash
npx vercel login
npx vercel
npx vercel --prod
```

## Deploy Alternativo no Netlify

### Opção A — Importação Nativa via Netlify
1. Acesse [app.netlify.com](https://app.netlify.com) e clique em **Add new site** → **Import an existing project**.
2. Conecte o repositório do GitHub. O arquivo `netlify.toml` já define build (`npm run build`), pasta (`dist`), Node `20` e redirects SPA.
3. Clique em **Deploy site**.

### Opção B — GitHub Actions (`.github/workflows/deploy-netlify.yml`)
1. No Netlify, gere um **Personal Access Token** (*User Settings → Applications → New access token*) e copie o **Site ID** (*Site configuration → General → Site details*).
2. No GitHub (*Settings → Secrets and variables → Actions*), adicione os segredos `NETLIFY_AUTH_TOKEN` e `NETLIFY_SITE_ID`.
3. A cada push na `main`, a Action executa `npm ci`, `npm run lint`, `npm run build` e publica automaticamente no Netlify.

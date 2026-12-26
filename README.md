# Tratativa de Indenizações — Gestão & Relatórios de Calçados

[![Dev](https://img.shields.io/badge/Dev-%40RyannBreston-0284c7?style=for-the-badge&logo=github)](https://github.com/RyannBreston)
[![Live Demo](https://img.shields.io/badge/Online-portal--indenizacoes.netlify.app-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://portal-indenizacoes.netlify.app)
[![React](https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=0A0A0A)](https://react.dev)
[![TypeScript](https://img.shields.io/badge/TypeScript-7-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Firebase](https://img.shields.io/badge/Firebase-Auth%20%26%20Firestore-FFCA28?style=for-the-badge&logo=firebase&logoColor=0A0A0A)](https://firebase.google.com)

Aplicação web moderna em estilo **Liquid Glass** para controle completo de tratativas de indenizações de calçados, autenticação por e-mail/senha, gestão de equipe com permissões de administrador, integração operacional com códigos **SETA**, leitura de **NFD (XML/PDF)**, carteira de créditos por fabricante, garantia ao consumidor (**CDC**), quadro **Kanban** com arrastar e soltar e relatórios executivos em CSV e PDF.

## Principais Funcionalidades

### Autenticação, Equipes e Permissões
- **Login por E-mail e Senha:** Autenticação dedicada com cadastro, verificação de e-mail, recuperação de senha e tema Claro/Escuro sincronizado.
- **Espaço Pessoal ou Equipe Compartilhada em Tempo Real:** Trabalhe de forma isolada (`users/{userId}`) ou crie uma **Equipe da Loja** (`teams/{teamId}`) com código de convite para edição ao vivo.
- **Papéis e Proteção de ADM:** Proprietário pode promover ou remover **Administradores** delegados da equipe. Exclusões de marcas, tratativas e abatimentos são restritas a administradores, com fluxo de solicitação e sino de notificações no cabeçalho.
- **Troca de Senha para Administradores:** Alteração direta da própria senha (com reautenticação) e envio de link de redefinição para membros da equipe.
- **Código de Autorização para Saída da Equipe:** A saída de membros não proprietários exige código exclusivo do proprietário, isolado em subcoleção privada e rotacionado automaticamente após cada saída.

### Operação, Filtros e Auditoria
- **Painel Interativo & Kanban (5 colunas):** Destaque visual para itens em foco, mudança de status em lote, seletor rápido de status, duplicação de tratativas e suporte a status **Descarte** com motivo obrigatório.
- **Fila de Cobrança Rápida (SLA Vencido):** Painel recolhível ordenado por dias de atraso com botões diretos para cobrança via WhatsApp e abertura de detalhes.
- **Filtros Avançados:** Busca e filtros por **Origem** (Estoque vs. Garantia CDC) e **Destino Físico do Calçado** (incluindo *Aguardando tratativa*) tanto no painel quanto no relatório.
- **Comentários e Histórico de Auditoria:** Linha do tempo com comentários livres identificados por autor, registro de aprovações/recusas e seletor rápido de destino físico dentro dos detalhes.
- **Fotos e NFD mesmo após liquidação:** Atualização segura de evidências fotográficas e anexos de NFD em tratativas marcadas como **Paga / Creditada**.

### Financeiro, Produtividade e Documentos
- **Carteira de Créditos Aprimorada:** Totais gerais (**Crédito Total Aprovado**, **Total Abatido / PIX** e **Saldo Livre Geral**), filtro **Somente com saldo** e edição de abatimentos já lançados.
- **Relatórios e Produtividade da Equipe:** Comparativo de recuperação vs. perda e indicador de **Produtividade por Colaborador** (tratativas, pares, aprovadas/pagas, recusadas/descartes, comentários, valor recuperado e taxa de recuperação).
- **Documentos & PWA Offline:** Etiqueta da caixa, dossiê técnico, recibo CDC, romaneio de coleta, importação de CSV do SETA, backup em JSON e instalação como PWA com câmera traseira e cache local em **IndexedDB**.

## Tecnologias
- **React 19** + **TypeScript**
- **Vite** + **vite-plugin-pwa** + **Tailwind CSS v4**
- **Firebase Authentication** & **Cloud Firestore** (tempo real e regras com validação estrita)
- **IndexedDB** (cache local por conta ou equipe para acesso rápido offline)
- **Lucide React** (ícones) e **Motion** (animações)

## Configuração do Firebase (Autenticação e Segurança)
1. **Login por E-mail e Senha:** Habilite **E-mail/senha** em **Firebase Console → Authentication → Sign-in method** e adicione o domínio publicado (ex.: `portal-indenizacoes.netlify.app`) em **Authentication → Settings → Authorized domains**.
2. **Regras do Firestore:** As regras estão definidas em `firestore.rules` (auditáveis com `npx eslint firestore.rules`). Revise-as antes de compartilhar o aplicativo amplamente.
3. **Variáveis de Ambiente:** Utilize `.env.example` como referência sem expor segredos no repositório.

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

## Como encaminhar para o GitHub e automatizar o deploy no Netlify

### 1. Subir o projeto para o GitHub
```bash
git init
git add .
git commit -m "feat: aplicação web Tratativa de Indenizações"
git branch -M main
git remote add origin https://github.com/RyannBreston/tratativa-indenizacoes.git
git push -u origin main
```

### 2. Opção A — Deploy Automático Nativo via Netlify (Mais Simples)
1. Acesse [app.netlify.com](https://app.netlify.com) e clique em **Add new site** → **Import an existing project**.
2. Conecte sua conta do **GitHub** e selecione o repositório.
3. O arquivo `netlify.toml` já configura automaticamente:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
   - **Node version:** `20`
   - **SPA Redirects:** `/* -> /index.html (200)`
4. Clique em **Deploy site**. A cada `git push` na branch `main`, o Netlify fará o build e publicará automaticamente.

### 3. Opção B — Deploy Automatizado via GitHub Actions (`.github/workflows/deploy-netlify.yml`)
Este repositório já inclui o workflow `.github/workflows/deploy-netlify.yml` que executa `npm ci`, `npm run lint`, `npm run build` e publica no Netlify automaticamente:
1. No Netlify, gere um **Personal Access Token** em *User Settings → Applications → New access token* e copie o **Site ID** em *Site configuration → General → Site details*.
2. No GitHub, acesse *Settings → Secrets and variables → Actions* e adicione dois segredos:
   - `NETLIFY_AUTH_TOKEN`
   - `NETLIFY_SITE_ID`
3. A cada push na branch `main`, a Action validará o TypeScript e fará o deploy no Netlify.

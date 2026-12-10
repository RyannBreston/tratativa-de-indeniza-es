# Tratativa de Indenizações — Gestão & Relatórios de Calçados

[![Dev](https://img.shields.io/badge/Dev-%40RyannBreston-0284c7?style=for-the-badge&logo=github)](https://github.com/RyannBreston)
[![Netlify Status](https://img.shields.io/badge/Deploy-Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://app.netlify.com)

Aplicação web moderna em estilo **Liquid Glass** para controle de tratativas de indenizações de calçados, autenticação individual por usuário, integração operacional com códigos **SETA**, leitura automática de **NFD (XML/PDF)**, carteira de créditos por fabricante, garantia ao consumidor (**CDC**), romaneio de coleta assinado, quadro Kanban com drag-and-drop e relatórios executivos em CSV e PDF.

## Principais Funcionalidades
- **Login Multiusuário (Liquid Glass):** Tela de autenticação dedicada com **Google Login**, cadastro/entrada por **E-mail e Senha**, verificação de e-mail, recuperação de senha e tema Claro/Escuro sincronizado.
- **Espaço Pessoal ou Equipe Compartilhada em Tempo Real:** Trabalhe de forma isolada (`users/{userId}`) ou crie uma **Equipe da Loja** (`teams/{teamId}`) com código de convite para vários colaboradores acompanharem e editarem as mesmas tratativas ao vivo.
- **Sincronização na Nuvem de Fotos, NFDs e Histórico:** Fotos comprimidas, arquivos NFD (XML/imagem/PDF) e a linha do tempo de cobranças ficam salvos no **Cloud Firestore** com fallback e cache local rápido em **IndexedDB**.
- **PWA Instalável + Câmera Direta no Celular:** Instale no Android, iOS ou computador (com suporte offline via Service Worker) e fotografe avarias diretamente pela câmera traseira no cadastro ou nos detalhes da tratativa.
- **Painel Interativo & Kanban:** Cards de tratativa com animações suaves, destaque visual para itens em foco/selecionados, barra de resumo para seleção múltipla, alertas de SLA e recorrência de lote.
- **Gestão Financeira & Documentos:** Carteira de créditos com abatimentos manuais/PIX, etiqueta da caixa, dossiê técnico, recibo CDC, romaneio de coleta, importação de CSV do SETA e backup completo em JSON.

## Tecnologias
- **React 19** + **TypeScript**
- **Vite** + **vite-plugin-pwa** + **Tailwind CSS v4**
- **Firebase Authentication** & **Cloud Firestore** (tempo real e regras por membro)
- **IndexedDB** (cache local por conta ou equipe para acesso rápido offline)

## Configuração do Firebase (Autenticação e Segurança)
1. **Login com Google:** Já funciona por padrão após o provisionamento. Ao publicar no Netlify, adicione o domínio do seu site (ex.: `seu-site.netlify.app`) em **Firebase Console → Authentication → Settings → Authorized domains**.
2. **Login por E-mail e Senha (Opcional):** Caso deseje permitir cadastro/acesso com e-mail e senha além do Google, habilite **E-mail/senha** em **Firebase Console → Authentication → Sign-in method**.
3. **Regras do Firestore:** As regras estão definidas em `firestore.rules` (auditáveis com `npx eslint firestore.rules`). Revise-as antes de compartilhar o aplicativo amplamente.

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

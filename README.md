<div align="center">

<!-- Animated Liquid Glass Header Banner -->
<img
  src="https://capsule-render.vercel.app/api?type=waving&color=0:0284c7,50:2563eb,100:4f46e5&height=210&section=header&text=Tratativa%20de%20Indeniza%C3%A7%C3%B5es&fontSize=44&fontColor=ffffff&fontAlignY=38&desc=Gest%C3%A3o%20Inteligente%20%26%20Relat%C3%B3rios%20de%20Cal%C3%A7ados&descAlignY=60&descSize=18&animation=fadeIn"
  alt="Tratativa de Indenizações"
  width="100%"
/>

<!-- Animated Typing Subtitle -->
<a href="https://github.com/RyannBreston">
  <img
    src="https://readme-typing-svg.demolab.com?font=Inter&weight=600&size=20&duration=3200&pause=1100&color=0EA5E9&center=true&vCenter=true&width=720&lines=Visual+Liquid+Glass+r%C3%A1pido%2C+leve+e+responsivo;Cadastro+r%C3%A1pido+%22Salvar+e+%2B1%22+e+cobran%C3%A7a+por+marca;Metas%2C+comparativo+mensal%2C+NFD+(XML%2FPDF)+e+PIX;Central+DEV+com+CSV%2C+diagn%C3%B3stico+PWA+e+auditoria;Relat%C3%B3rios+CDC%2C+permiss%C3%B5es+por+loja+e+offline+PWA"
    alt="Recursos principais do sistema"
  />
</a>

<br />

<!-- Badges -->
[![Dev](https://img.shields.io/badge/Dev-%40RyannBreston-0284c7?style=for-the-badge&logo=github&logoColor=white)](https://github.com/RyannBreston)
[![Donate Ko-fi](https://img.shields.io/badge/Donate-Ko--fi-ff5e5b?style=for-the-badge&logo=kofi&logoColor=white)](https://ko-fi.com/ryannbreston)
[![Vercel](https://img.shields.io/badge/Deploy-Vercel-000000?style=for-the-badge&logo=vercel&logoColor=white)](https://vercel.com)
[![Netlify](https://img.shields.io/badge/Online-Netlify-00C7B7?style=for-the-badge&logo=netlify&logoColor=white)](https://portal-indenizacoes.netlify.app)

[![React 19](https://img.shields.io/badge/React-19-61DAFB?style=flat-square&logo=react&logoColor=0A0A0A)](https://react.dev)
[![TypeScript 7](https://img.shields.io/badge/TypeScript-7-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev)
[![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS-v4-38BDF8?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com)
[![Firebase](https://img.shields.io/badge/Firebase-Auth_%26_Firestore-FFCA28?style=flat-square&logo=firebase&logoColor=0A0A0A)](https://firebase.google.com)
[![PWA](https://img.shields.io/badge/PWA-Offline_Ready-5A0FC8?style=flat-square&logo=pwa&logoColor=white)](https://web.dev/progressive-web-apps/)

<br />

<p>
  <a href="#sobre-o-projeto"><strong>Sobre</strong></a> •
  <a href="#principais-funcionalidades"><strong>Funcionalidades</strong></a> •
  <a href="#tecnologias"><strong>Tecnologias</strong></a> •
  <a href="#configura%C3%A7%C3%A3o-do-firebase"><strong>Firebase</strong></a> •
  <a href="#como-rodar-localmente"><strong>Instalação</strong></a> •
  <a href="#deploy-na-vercel-recomendado"><strong>Deploy</strong></a> •
  <a href="#apoie-o-projeto"><strong>Donate</strong></a>
</p>

</div>

---

## Sobre o Projeto

O **Tratativa de Indenizações** é uma aplicação web moderna em estilo **Liquid Glass** desenvolvida para redes e lojas de calçados controlarem todo o ciclo de devoluções e indenizações com agilidade, segurança e colaboração em tempo real.

Da abertura da ocorrência e anexação de **NFD (XML/PDF)** e **evidências fotográficas** até o **abatimento de créditos por marca**, **comparativo de desempenho entre lojas** e emissão de **documentos prontos para impressão e garantia (CDC)**.

---

## Principais Funcionalidades

<details open>
<summary><strong>1. Autenticação, Equipes e Permissões por Loja</strong></summary>

- **Cadastro guiado em 2 etapas:** `1. Conta` (nome, e-mail e senha) → `2. Lojas` (adicione suas lojas reais marcando a principal ou informe um código de convite da equipe).
- **Confirmação de e-mail à prova de bloqueio:** caso o domínio padrão `firebaseapp.com` demore ou fique bloqueado na rede do usuário, a própria tela de verificação já traz o campo pronto com botão **Colar** para validar o link recebido direto pelo app — sem sair do sistema.
- **Processamento direto no app:** links de verificação de e-mail e redefinição de senha também são tratados diretamente pela aplicação quando o endereço personalizado estiver configurado no Firebase Console.
- **Espaço pessoal ou equipe em tempo real:** trabalhe de forma isolada (`users/{userId}`) ou em uma **Equipe da Loja** (`teams/{teamId}`) com sincronização ao vivo via Firestore.
- **Gestão exclusiva do ADM proprietário:** apenas o **ADM proprietário** pode adicionar, renomear (inclusive a **Loja / Unidade Padrão**) ou remover lojas da equipe — protegido na interface e nas regras do banco (`firestore.rules`).
- **Permissões granulares por loja:** cada membro pode visualizar todas as lojas da equipe e editar apenas as lojas autorizadas para ele (*"Vê todas, mas edita apenas as suas lojas"*).
- **Notificações focadas no que importa:** o sino do cabeçalho exibe exclusivamente **solicitações de exclusão pendentes**, permitindo abrir e resolver em um clique.
- **Segurança na saída da equipe:** membros não proprietários precisam do código exclusivo do proprietário, rotacionado automaticamente após cada uso.

</details>

<details open>
<summary><strong>2. Visual Liquid Glass, Operação Ágil no Celular e Atalhos</strong></summary>

- **Design translúcido otimizado:** tema claro e escuro **Liquid Glass** com fundo leve no celular, esqueletos de carregamento suaves, barra de tema dinâmica (`theme-color`), `og:image` para compartilhamento e respeito a áreas seguras (*notch* e barra inferior).
- **Três modos de visualização com carregamento progressivo:** **Grade**, **Tabela** (com ordenação por coluna) e **Kanban (5 colunas)** com arrastar e soltar — exibindo de 30 em 30 itens com botão **Carregar mais** / **Mostrar todas** para máxima fluidez.
- **Cadastro rápido em sequência ("Salvar e +1"):** salva a tratativa mantendo **loja e marca** preenchidas, mostra contador do lote e recolhe automaticamente os campos opcionais (rastreio, pagamento e NFD) no celular.
- **Cobrança WhatsApp agrupada por marca:** ao selecionar várias tratativas na lista, gera mensagens organizadas por fabricante (ordenadas pelo maior valor), permite editar cada texto, copiar resumo geral e registra o contato no histórico.
- **Painel, metas e comparativo mensal:** indicadores financeiros, **Metas e Pontualidade**, **Comparativo Mensal**, **Recuperado vs Perda**, desempenho por marca e ranking de defeitos.
- **Filtros inteligentes e fila de SLA:** busca rápida, filtros recolhíveis (**Origem**, **Loja**, **Marca**, **Destino Físico** e **Pagamento**), alertas rápidos e fila de cobrança via WhatsApp para itens com SLA vencido.
- **Evidências e comprovantes seguros:** anexo de fotos, **NFD (XML/PDF)** e **comprovante de PIX / duplicata**, com confirmação antes de excluir qualquer arquivo.
- **Ações com Desfazer e atalhos:** rollback automático em caso de falha na nuvem, status **Descarte** com motivo obrigatório e atalhos de teclado:

| Atalho | Ação |
| :---: | :--- |
| `/` | Focar na busca principal |
| `N` | Abrir nova tratativa |
| `M` | Cadastrar nova marca |
| `V` | Alternar Grade / Tabela / Kanban |
| `↑` `↓` `J` `K` | Navegar entre tratativas no painel de detalhes |
| `T` | Alternar tema Claro / Escuro |
| `1` `2` `3` `4` | Trocar aba (Painel, Aprovadas, Marcas, Relatório) |
| `?` | Exibir lista de atalhos |
| `Esc` | Fechar a janela ativa no topo |

</details>

<details open>
<summary><strong>3. Marcas, Financeiro, Comparativos e Documentos</strong></summary>

- **Gestão completa de marcas:** consulta automática de CNPJ via BrasilAPI, representante, importação/exportação em CSV e proteção contra exclusão de marcas com abatimentos vinculados.
- **Carteira de créditos por fabricante:** visão clara de **Crédito Total Aprovado**, **Total Abatido / PIX** e **Saldo Livre Geral**, com filtro *Somente com saldo* e edição de lançamentos.
- **Comparativo entre lojas e produtividade:** análise gerencial lado a lado no relatório comparando volume, valores e desempenho por loja e por colaborador.
- **Documentos prontos e backup:** etiqueta da caixa, dossiê técnico, recibo **CDC**, romaneio de coleta, importação de **CSV (SETA)**, backup/restauração em JSON e cache local offline em **IndexedDB**.

</details>

<details open>
<summary><strong>4. Central do Proprietário / DEV</strong></summary>

- **Gestão completa de equipes:** criação, renomeação, exclusão segura, filtros rápidos (*Todas*, *Com exclusões*, *Convite pausado / dessinc.*, *Sem tratativas*), painel de **Status por equipe** (ticket médio e distribuição), modo consulta com saída rápida no topo e transferência de propriedade.
- **Lojas, convites e permissões:** adição, renomeação com migração automática de tratativas, remoção de lojas, alternância/renovação de convites, botão **Copiar mensagem de convite**, código de saída e edição granular de lojas por membro.
- **Diretório de usuários e exclusões:** filtros (*Todos*, *Sem equipe*, *Vínculo órfão*), inspeção/backup de espaço pessoal, vínculo/desvínculo, limpeza de vínculos órfãos e fila global de aprovação/recusa de exclusões.
- **Exportações e diagnóstico em tempo real:** **Backup Global JSON**, **CSV de Equipes**, **CSV de Usuários**, **Preferências Locais (JSON)**, **Relatório DEV copiável**, cópia rápida do domínio para o Firebase Authorized Domains, status de **Conexão / PWA / Service Worker** com verificação de atualização e inspetor de chaves `localStorage` e quota do navegador.

</details>

---

## Tecnologias

| Camada | Tecnologia |
| :--- | :--- |
| **Interface** | React 19, TypeScript 7, Tailwind CSS v4, Lucide React |
| **Build & PWA** | Vite 8 (`manualChunks` otimizado), `vite-plugin-pwa`, IndexedDB (cache offline) |
| **Backend Serverless** | Firebase Authentication & Cloud Firestore (tempo real) |
| **Segurança** | `firestore.rules` auditadas com `@firebase/eslint-plugin-security-rules`, CSV sanitizado |
| **Hospedagem** | Vercel (`vercel.json` com `HSTS` e `Permissions-Policy`) e Netlify (`netlify.toml`) |

---

## Configuração do Firebase

1. **Login por E-mail e Senha:** ative **E-mail/senha** em **Firebase Console → Authentication → Sign-in method**.
2. **Domínios Autorizados:** adicione o domínio publicado (ex.: `seu-projeto.vercel.app` ou domínio próprio) em **Authentication → Settings → Authorized domains**.
3. **URL de Ação Personalizada (opcional, recomendado):** em **Authentication → Templates → Verificação de endereço de e-mail → Personalizar URL de ação**, aponte para o domínio do seu app para que os links do e-mail abram direto no sistema sem passar pelo `firebaseapp.com`.
4. **Regras de Segurança:** definidas em `firestore.rules` e validáveis com:
   ```bash
   npx eslint firestore.rules
   ```
5. **Variáveis de Ambiente:** use `.env.example` como referência e nunca publique chaves privadas no repositório.

---

## Como Rodar Localmente

```bash
# 1. Instale as dependências
npm install

# 2. Inicie o servidor de desenvolvimento
npm run dev
```

O aplicativo abrirá em `http://localhost:3000`.

## Verificação e Build de Produção

```bash
npm run lint
npm run build
npx eslint firestore.rules
```

A build final otimizada será gerada na pasta `dist/`.

---

## Como Subir no GitHub

```bash
git init
git add .
git commit -m "feat: cadastro em 2 etapas, confirmação direta de e-mail e README atualizado"
git branch -M main
git remote add origin https://github.com/RyannBreston/tratativa-indenizacoes.git
git push -u origin main
```

---

## Deploy na Vercel (Recomendado)

O repositório já possui **`vercel.json`** e build otimizado para Vite + SPA + PWA:
- **Rewrites precisos:** arquivos estáticos (`/assets/`, `sw.js`, `workbox-*.js`, `manifest.webmanifest`, `icon.svg`, `og-image.jpg`, `apple-touch-icon.png` e ícones PWA) são servidos diretamente sem cair no fallback SPA.
- **Cache e segurança:** cabeçalhos `Strict-Transport-Security`, `Permissions-Policy`, `X-Frame-Options`, `X-Content-Type-Options`, cache imutável em `/assets/*`, cache de 7 dias em `/og-image.jpg` e `must-revalidate` em `/index.html`, `/sw.js` e `/manifest.webmanifest`.
- **Bundle enxuto e dividido:** dependências não utilizadas foram removidas (`package-lock.json` sincronizado para `npm ci`) e o Vite separa `vendor-firebase`, `vendor-react` e `vendor-icons` para carregamento mais rápido.

### Opção A — Automático pelo GitHub
1. Acesse [vercel.com/new](https://vercel.com/new) e conecte sua conta do **GitHub**.
2. Importe o repositório `tratativa-indenizacoes`.
3. O `vercel.json` configura automaticamente:
   - **Framework Preset:** `Vite`
   - **Install Command:** `npm ci`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
4. Clique em **Deploy**. A cada `git push` na branch `main`, uma nova versão será publicada automaticamente.
5. Adicione o domínio gerado em **Firebase Console → Authentication → Settings → Authorized domains**.

### Opção B — Via Vercel CLI
```bash
npx vercel login
npx vercel
npx vercel --prod
```

## Deploy Alternativo no Netlify

### Opção A — Importação Nativa
1. Acesse [app.netlify.com](https://app.netlify.com) e clique em **Add new site → Import an existing project**.
2. Conecte o repositório do GitHub. O arquivo `netlify.toml` já define `npm run build`, pasta `dist` e redirects SPA.
3. Clique em **Deploy site**.

### Opção B — GitHub Actions
O workflow em `.github/workflows/deploy-netlify.yml` publica automaticamente a cada push na `main` usando os segredos `NETLIFY_AUTH_TOKEN` e `NETLIFY_SITE_ID`.

---

## Apoie o Projeto

<div align="center">

Gostou do sistema e quer apoiar o desenvolvimento contínuo?

[![Apoiar no Ko-fi](https://img.shields.io/badge/Me_pague_um_caf%C3%A9-Ko--fi-ff5e5b?style=for-the-badge&logo=kofi&logoColor=white)](https://ko-fi.com/ryannbreston)
[![GitHub @RyannBreston](https://img.shields.io/badge/GitHub-%40RyannBreston-181717?style=for-the-badge&logo=github&logoColor=white)](https://github.com/RyannBreston)

<!-- Animated Liquid Glass Footer Wave -->
<img
  src="https://capsule-render.vercel.app/api?type=waving&color=0:4f46e5,50:2563eb,100:0284c7&height=120&section=footer&animation=fadeIn"
  alt="Rodapé Tratativa de Indenizações"
  width="100%"
/>

</div>

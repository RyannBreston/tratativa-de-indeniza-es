# Tratativa de Indenizações — Gestão & Relatórios de Calçados

Aplicação web completa para controle de tratativas de indenizações de calçados, integração operacional com códigos **SETA**, leitura automática de **NFD (XML/PDF)**, carteira de créditos por fabricante, garantia ao consumidor (**CDC**), romaneio de coleta assinado, quadro Kanban e relatórios executivos em CSV e PDF.

Todos os dados e evidências fotográficas são armazenados localmente no navegador via **IndexedDB** de alta capacidade, com exportação/importação de backup em JSON e importação em lote via CSV do SETA — funcionando 100% sem necessidade de servidor externo, pronto para hospedagem gratuita no **Netlify**.

## Tecnologias
- **React 19** + **TypeScript**
- **Vite** + **Tailwind CSS v4**
- **IndexedDB** (armazenamento local persistente com suporte a anexos de fotos e NFDs)

## Rodando localmente

```bash
npm install
npm run dev
```

## Build de produção

```bash
npm run build
```

## Como encaminhar para o GitHub e publicar no Netlify

### 1. Subir o projeto para o GitHub
```bash
git init
git add .
git commit -m "feat: aplicação web Tratativa de Indenizações"
git branch -M main
git remote add origin https://github.com/SEU_USUARIO/SEU_REPOSITORIO.git
git push -u origin main
```

### 2. Publicar no Netlify
**Opção A — Integração contínua via GitHub (Recomendado):**
1. Acesse [app.netlify.com](https://app.netlify.com) e clique em **Add new site** → **Import an existing project**.
2. Conecte sua conta do **GitHub** e selecione o repositório.
3. O arquivo `netlify.toml` já configura automaticamente:
   - **Build command:** `npm run build`
   - **Publish directory:** `dist`
4. Clique em **Deploy site**.

**Opção B — Deploy manual rápido:**
1. Execute `npm run build` localmente.
2. Arraste a pasta `dist/` gerada para a área de deploy manual no painel do Netlify.

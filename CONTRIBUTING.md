# Como Contribuir

Obrigado por contribuir com o **Tratativa de Indenizações**! Siga o fluxo abaixo para manter o projeto organizado e seguro.

## Fluxo de Pull Requests
1. Crie uma branch a partir da `main` com um nome descritivo (ex.: `feat/filtro-marcas`, `fix/ajuste-sla`, `docs/readme`).
2. Faça suas alterações de forma focada e objetiva.
3. Antes de abrir o Pull Request, valide o projeto localmente:

```bash
npm run lint
npm run build
npx eslint firestore.rules
```

4. Abra um **Pull Request** para a branch `main` descrevendo claramente o que foi alterado.

## Boas Práticas
- Não envie segredos, chaves privadas ou arquivos `.env` no repositório.
- Caso altere `firestore.rules`, atualize também `firebase-blueprint.json` e execute `npx eslint firestore.rules`.
- Use mensagens de commit claras (`feat:`, `fix:`, `docs:`, `refactor:`).

## Reportando Problemas ou Ideias
Abra uma **Issue** usando os templates disponíveis em `.github/ISSUE_TEMPLATE/` para relatar erros ou sugerir melhorias.

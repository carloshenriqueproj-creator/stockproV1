# Contribuindo

## Fluxo de branches

- `main`: branch de produção
- `develop`: branch de integração das funcionalidades
- `feature/*`: branches para novas funcionalidades
- `fix/*`: branches para correções

## Fluxo recomendado

1. Atualize sua base:

   ```bash
   git checkout develop
   git pull
   ```

2. Crie sua branch de trabalho:

   ```bash
   git checkout -b feature/nome-da-feature
   ```

3. Faça commits pequenos e objetivos.
4. Abra Pull Request para `develop`.
5. Após validação, faça merge.

## Padrão de commit

Use mensagens claras no formato:

```text
tipo: descrição curta
```

Exemplos de tipos:

- `feat`: nova funcionalidade
- `fix`: correção de bug
- `docs`: documentação
- `refactor`: melhoria interna sem alterar comportamento
- `chore`: tarefas de manutenção

Exemplos:

- `feat: adicionar filtro por status na tela de manutenção`
- `fix: corrigir cálculo de vencimento de manutenção`

## Checklist antes do PR

- Código funcionando localmente
- Sem arquivos desnecessários no commit
- Descrição do PR com contexto e impacto
- Testes manuais realizados (quando aplicável)
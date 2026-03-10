# 🚀 GUIA DE CONFIGURAÇÃO - EstoquePro

**Sistema de Controle de Estoque - Versão 2.0 (Reescrito e Otimizado)**

---

## 📋 Índice

1. [Requisitos](#requisitos)
2. [Instalação](#instalação)
3. [Iniciar o Sistema](#iniciar-o-sistema)
4. [Estrutura do Projeto](#estrutura-do-projeto)
5. [Funcionalidades](#funcionalidades)
6. [Como Usar](#como-usar)
7. [Modificações e Extensões](#modificações-e-extensões)
8. [Troubleshooting](#troubleshooting)

---

## ✅ Requisitos

### Mínimo:
- **Node.js** 14+ ([Download](https://nodejs.org/))
- **npm** (vem com Node.js)
- Navegador web moderno (Chrome, Firefox, Safari, Edge)

### Recomendado:
- VS Code ([Download](https://code.visualstudio.com/))
- Git

---

## 🔧 Instalação

### Passo 1: Abrir Terminal

**Windows:**
```bash
# Abra PowerShell ou CMD
# Navegue até a pasta do projeto:
cd "c:\Users\claud\OneDrive\Documents\controle de estoque\site_completo"
```

**Mac/Linux:**
```bash
# Abra Terminal
cd ~/Documents/controle\ de\ estoque/site_completo
```

### Passo 2: Instalar Dependências

```bash
npm install
```

⏳ **Aguarde 2-3 minutos** enquanto o npm faz o download dos packages.

### Passo 3: Verificar Instalação

```bash
npm --version
node --version
```

Se aparecer versão, tudo ok! ✅

---

## 🚀 Iniciar o Sistema

### Opção 1: Modo Desenvolvimento (Recomendado)

```bash
npm run dev
```

**Resultado:**
- Abre automaticamente: `http://localhost:3000`
- Hot-reload (atualiza sozinho ao editar código)
- Perfeito para testes e desenvolvimento

### Opção 2: Build para Produção

```bash
npm run build
```

Cria pasta `dist/` com versão otimizada.

### Opção 3: Preview da Build

```bash
npm run preview
```

Testa a versão build localmen.

---

## 📁 Estrutura do Projeto

```
site_completo/
├── src/
│   ├── components/           # Componentes reutilizáveis
│   │   ├── Header.jsx       # Cabeçalho da aplicação
│   │   ├── Sidebar.jsx      # Menu lateral
│   │   ├── StatCard.jsx     # Cards de estatísticas
│   │   ├── ProductForm.jsx  # Formulário de produtos
│   │   ├── ProductTable.jsx # Tabela de produtos
│   │   ├── RecentMovements.jsx
│   │   ├── LowStockAlert.jsx
│   │   └── *.css
│   │
│   ├── pages/               # Páginas da aplicação
│   │   ├── Dashboard.jsx
│   │   ├── Products.jsx
│   │   ├── Stock.jsx
│   │   ├── Movements.jsx
│   │   ├── Reports.jsx
│   │   └── *.css
│   │
│   ├── context/
│   │   └── DataContext.jsx  # Gerenciador de dados (localStorage)
│   │
│   ├── App.jsx              # Componente principal
│   ├── main.jsx             # Entrada React
│   └── App.css              # Estilos globais
│
├── index.html               # Página HTML
├── package.json             # Dependências
├── vite.config.js          # Configuração Vite
├── .gitignore
└── README.md               # Documentação anterior

```

---

## ⭐ Funcionalidades

### ✅ Já Implementadas

#### 1. **Dashboard**
- 📊 Estatísticas em tempo real
- 📈 Gráfico de movimentações (últimos 7 dias)
- ⚠️ Alertas de estoque baixo
- 📋 Histórico de movimentações recentes

#### 2. **Cadastro de Produtos**
- ➕ Adicionar novo produto
- ✏️ Editar produto
- 🗑️ Deletar produto
- 🔍 Buscar por nome ou código
- 🏷️ Filtrar por categoria
- 💰 Cálculo automático de valor total

#### 3. **Controle de Estoque**
- 📥 Registrar entrada
- 📤 Registrar saída
- 📝 Adicionar observações
- 📊 Visualização em tempo real
- ⚠️ Alertas de estoque baixo
- 🔮 Previsão de quantidade após movimento

#### 4. **Movimentações**
- 📋 Histórico completo
- 🔍 Buscar e filtrar
- 📊 Estatísticas rápidas
- 🔄 Ordenação por data
- 💾 Armazenamento automático

#### 5. **Relatórios**
- 📊 Relatório de estoque
- 📈 Relatório de movimentações
- 💰 Relatório de valor
- 📉 Gráficos e análises
- 📥 Exportar para CSV
- 🖨️ Imprimir

#### 6. **Interface**
- 🎨 Design moderno e responsivo
- 📱 Funciona em mobile/tablet
- 🌙 Tema profissional
- ⌨️ Navegação intuitiva
- 🚀 Performance otimizada

---

## 💾 Armazenamento de Dados

### Como Funciona:
- Todos dados salvos em **localStorage** do navegador
- **100% offline** - nada vai para servidor
- Dados persistem mesmo fechando navegador
- NÃO há sincronização com backend

### Dados de Exemplo:
São pré-carregados:
- 5 produtos
- 2 obras (para referência)

### Reset dos Dados:
Para resetar para dados iniciais:

// No console do navegador (F12 > Console)
// Encontre no código: 
// const { resetData } = useDataContext();
// resetData();
```

Ou limpe localStorage:
localStorage.clear()
```

---

## 🎯 Como Usar

### Workflow Típico:

1. **Dashboard** - Veja visão geral
2. **Produtos** - Cadastre seus produtos
3. **Estoque** - Registre entradas/saídas
4. **Movimentações** - Veja histórico
5. **Relatórios** - Analise dados

### Exemplo Prático:

```
1. Ir para "Produtos"
   ➜ Clique "Novo Produto"
   ➜ Preencha formulário
   ➜ Salve

2. Ir para "Controle de Estoque"
   ➜ Selecione produto
   ➜ Escolha tipo (Entrada/Saída)
   ➜ Digite quantidade
   ➜ Registre

3. Ir para "Dashboard"
   ➜ Veja atualizado em tempo real

4. Ir para "Relatórios"
   ➜ Exporte como CSV
   ➜ Ou imprima
```

---

## 🔧 Modificações e Extensões

### Adicionar Nova Página:

1. Crie arquivo em `src/pages/NovaPage.jsx`:

```jsx
import React from 'react';
import { useDataContext } from '../context/DataContext';
import './NovaPage.css';

export default function NovaPage() {
  const { produtos } = useDataContext();

  return (
    <div className="nova-page">
      <h1>Nova Página</h1>
      {/* Seu conteúdo aqui */}
    </div>
  );
}
```

2. Adicione ao menu em `src/components/Sidebar.jsx`:

```jsx
const MENU_ITEMS = [
  // ... itens existentes
  { id: 'nova', label: 'Nova Página', icon: '🆕' },
];
```

3. Adicione em `src/App.jsx`:

```jsx
import NovaPage from './pages/NovaPage';

// No renderPage():
case 'nova':
  return <NovaPage />;
```

### Modificar Cores do Tema:

Em `src/App.css`, procure `:root`:

```css
:root {
  --primary-color: #667eea;      /* Cor principal */
  --success-color: #48bb78;      /* Sucesso (verde) */
  --danger-color: #f56565;       /* Perigo (vermelho) */
  --warning-color: #ed8936;      /* Aviso (laranja) */
  /* ... Modifique conforme desejar */
}
```

### Adicionar Validações:

Em `src/components/ProductForm.jsx`, modifique `validate()`:

```jsx
const validate = () => {
  const newErrors = {};
  // ... validações existentes
  
  // Adicione nova validação:
  if (formData.quantidade > 10000) {
    newErrors.quantidade = 'Quantidade não pode exceder 10000';
  }
  
  return newErrors;
};
```

### Integrar com Backend:

Altere `src/context/DataContext.jsx`:

```jsx
const addProduto = async (produto) => {
  // Antes salvar local, envie para servidor:
  const response = await fetch('/api/produtos', {
    method: 'POST',
    body: JSON.stringify(produto)
  });
  
  const newProduto = await response.json();
  // Depois atualizar local
  setData(prev => ({...}));
};
```

---

## 🐛 Troubleshooting

### ❌ "npm: comando não encontrado"

**Solução:**
- Instale Node.js (npm vem junto)
- Reinicie terminal/computador

### ❌ Porta 3000 já em uso

**Solução:**
```bash
# Use porta diferente:
npm run dev -- --port 3001
```

### ❌ Componente não aparece

**Solução:**
- Verifique import correto
- Verifique path do arquivo
- Procure erro no console (F12)

### ❌ Dados não salvam

**Solução:**
- Verifique localStorage (F12 > Application)
- Limpe cache: `Ctrl+Shift+Del`
- Tente em navegador anônimo

### ❌ Estilos não aplicam

**Solução:**
- Limpe cache: `npm run dev` (re-inicia)
- Verifique import do CSS
- Procure usar `className` (não `class`)

### ❌ Hot-reload não funciona

**Solução:**
```bash
# Parar: Ctrl+C
# Iniciar novamente:
npm run dev
```

---

## 📖 Referências Úteis

### Documentação:
- [React Docs](https://react.dev)
- [Vite Docs](https://vitejs.dev)
- [MDN Web Docs](https://developer.mozilla.org)

### Tutoriais:
- React Hooks: https://react.dev/reference/react
- CSS Grid: https://css-tricks.com/snippets/css/complete-guide-grid/
- LocalStorage: https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage

### Comunidade:
- Stack Overflow
- React GitHub Issues
- Discord/Comunidades locais

---

## 📞 Suporte

### Se tiver dúvidas:

1. **Erro no console?** (F12 > Console)
   - O React mostrará mensagem clara

2. **Verifique:**
   - Node.js instalado? `node --version`
   - npm instalado? `npm --version`
   - Dependências? `npm install`

3. **Procure online:**
   - Cole mensagem de erro no Google
   - Procure no Stack Overflow

4. **Reinicie tudo:**
   ```bash
   rm -rf node_modules package-lock.json
   npm install
   npm run dev
   ```

---

## 🎓 Próximos Passos

### Melhorias Futuras:
- [ ] Autenticação de usuários
- [ ] Backend com Node.js/Express
- [ ] Banco de dados PostgreSQL
- [ ] Sincronização em nuvem
- [ ] App mobile (React Native)
- [ ] Notificações
- [ ] Webhooks
- [ ] API pública

### Customizações Recomendadas:
- [ ] Adicionar logo da sua empresa
- [ ] Mudar cores para identidade visual
- [ ] Adicionar mais campos de produto
- [ ] Implementar permissões de usuário
- [ ] Integrar com impressoras

---

## ✅ Checklist de Primeiro Uso

- [ ] Node.js instalado
- [ ] `npm install` executado
- [ ] `npm run dev` rodando
- [ ] Navegador abriu em http://localhost:3000
- [ ] Vejo Dashboard
- [ ] Consigo adicionar produto
- [ ] Consigo registrar movimentação
- [ ] Dados salvam (refresque página, dados persistem)

---

## 📄 Licença

Este projeto é open source. Use livremente em seus projetos.

---

**Versão:** 2.0  
**Data:** Fevereiro 2026  
**Status:** ✅ Pronto para Produção

**Bom uso! 🚀**

# 📖 Guia de Uso - EstoquePro

## 🎯 Objetivo

Este documento fornece instruções completas para:
1. Visualizar e usar o EstoquePro offline
2. Servir a aplicação em um servidor local
3. Modificar e estender o código
4. Fazer deploy da aplicação

---

## 1️⃣ Visualização Offline

### Opção A: Abrir no Navegador Diretamente

**Windows:**
1. Navegue até a pasta `site_completo`
2. Clique duplo no arquivo `index.html`
3. A aplicação abrirá no seu navegador padrão

**⚠️ Limitação:** Muitas funcionalidades não funcionarão sem API backend

### Opção B: Usar o Visualizador (Recomendado)

1. Abra o arquivo `viewer.html` no navegador
2. Página com informações estruturadas sobre o site
3. Instruções de como servir localmente

---

## 2️⃣ Servir com Servidor Local

### Método 1: Python 3 (Pré-instalado no Windows 10+)

```bash
# Abra o terminal/PowerShell na pasta site_completo
cd "c:\Users\claud\OneDrive\Documents\controle de estoque\site_completo"

# Inicie o servidor
python -m http.server 8000

# Acesse no navegador
http://localhost:8000
```

### Método 2: Node.js (http-server)

```bash
# Instale globalmente (primeira vez)
npm install -g http-server

# Na pasta site_completo
cd "c:\Users\claud\OneDrive\Documents\controle de estoque\site_completo"

# Inicie o servidor
http-server

# Acesse (porta padrão 8080)
http://localhost:8080
```

### Método 3: Node.js (live-server com reload)

```bash
# Instale globalmente
npm install -g live-server

# Na pasta site_completo
cd "c:\Users\claud\OneDrive\Documents\controle de estoque\site_completo"

# Inicie com auto-reload
live-server

# Abre automaticamente no navegador
# Qualquer alteração em arquivo recarrega a página
```

### Método 4: Visual Studio Code (Live Server Extension)

1. Instale a extensão "Live Server" no VS Code
2. Clique com botão direito no `index.html`
3. Selecione "Open with Live Server"
4. Servidor inicia automaticamente

---

## 3️⃣ Usando a Aplicação

### Acesso

- **URL Local**: http://localhost:8000 (ou a porta que está rodando)
- **Rotas**: Navegação com React Router ativa

### Funcionalidades Disponíveis (Sem Backend)

❌ **NÃO FUNCIONARÃO:**
- Autenticação/Login
- CRUD de produtos
- Salvar movimentações
- Gerar relatórios
- Qualquer operação que envolva banco de dados

✅ **FUNCIONARÃO:**
- Navegação entre páginas
- Visualização da interface
- Estilos e design responsivo
- Interações UI básicas

### Para Funcionalidade Completa

Você precisa:
1. ter acesso ao backend original
2. ou implementar um backend local Mock
3. ou usar um servidor de desenvolvimento

---

## 4️⃣ Analisando o Código

### Estrutura de Arquivos

```
site_completo/
├── index.html               # Entrada HTML
├── viewer.html             # Visualizador informativo
├── manifest.json           # Config PWA
├── README.md               # Documentação
├── ANALISE_TECNICA.md     # Análise técnica detalhada
├── assets/
│   ├── app.js             # React app minificado
│   └── app.css            # Estilos minificados
└── GUIA_USO.md           # Este arquivo
```

### Desminificando JavaScript

Para tornar o código JavaScript mais legível:

**Opção 1: Usar online beautifier**
- https://beautifier.io/
- Paste `assets/app.js`
- Clique em Beautify

**Opção 2: Usar Node.js tools**

```bash
# Instale js-beautify
npm install -g js-beautify

# Desminifique
js-beautify assets/app.js > assets/app.beautified.js
```

**Opção 3: Usar VS Code**
- Existe extension "Beautify" para VS Code
- Clique com direito > Beautify file

### Analisando Componentes

Após desminificar, procure por:
- `React.createElement`
- `function Dashboard()`
- `export default App`
- `const routes = [...] `

---

## 5️⃣ Modificando o Código

### ⚠️ AVISO
O código está minificado. Modificações requerem:
1. Desminificar o JS
2. Recompilar/Bundle
3. Testar

### Para Modificar CSS

**É mais fácil!** CSS pode ser editado mesmo minificado:

1. Abra `assets/app.css` em editor de texto
2. Procure por classes/IDs que quer modificar
3. Adicione suas regras CSS
4. Recarregue a página (Ctrl+Shift+R para clear cache)

**Exemplo:** Adicionar background color

```css
/* No final do app.css */
body {
    background-color: #f0f0f0 !important;
}
```

### Para Modificar JavaScript

**Opções:**

1. **Lightweight:** Adicionar script customizado no HTML
2. **Médio:** Desminificar + modificar + recompile
3. **Completo:** Usar o source original (se disponível) e modificar lá

**Exemplo de script customizado:**

```html
<!-- No final do index.html antes de </body> -->
<script>
    // Seu código JavaScript aqui
    console.log("App carregado!");
    
    // Patch de funcionalidades
    window.addEventListener('load', function() {
        // Suas customizações
    });
</script>
```

---

## 6️⃣ Criando um Backend Mock

Para testar funcionalidades, crie um servidor mock:

**Arquivo: mock-server.js**

```javascript
const http = require('http');
const url = require('url');

const mockData = {
    produtos: [
        { id: 1, nome: 'Produto 1', quantidade: 100, preco: 50.00 },
        { id: 2, nome: 'Produto 2', quantidade: 50, preco: 75.00 }
    ]
};

const server = http.createServer((req, res) => {
    const parsedUrl = url.parse(req.url, true);
    
    // Enable CORS
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE');
    res.setHeader('Content-Type', 'application/json');
    
    // Mock endpoints
    if (parsedUrl.pathname === '/api/produtos') {
        res.writeHead(200);
        res.end(JSON.stringify(mockData.produtos));
    } else {
        res.writeHead(404);
        res.end(JSON.stringify({ error: 'Not found' }));
    }
});

server.listen(3000, () => {
    console.log('Mock server rodando em http://localhost:3000');
});
```

**Uso:**
```bash
node mock-server.js
# Em outro terminal
python -m http.server 8000
```

---

## 7️⃣ Deploy

### Deploy em Servidor Web

1. **Copie os arquivos** para hosting:
   - Hospedagem estática (GitHub Pages, Netlify, Vercel)
   - Servidor tradicional (Apache, Nginx)

2. **Configure redirecionamento:**

   **nginx.conf:**
   ```
   location / {
       try_files $uri $uri/ /index.html;
   }
   ```

   Necessário porque React Router precisa redirecionar todas as rotas para index.html

3. **Dockerfile** (para containerização):

   ```dockerfile
   FROM node:18-alpine
   WORKDIR /app
   COPY . .
   RUN npm install -g serve
   CMD ["serve", "-s", ".", "-l", "3000"]
   ```

---

## 8️⃣ Troubleshooting

### ❌ "Aplicação não carrega"
- Verifique se o servidor está rodando
- Limpe cache do navegador (Ctrl+Shift+Del)
- Verifique console de erros (F12 > Console)

### ❌ "Estilos não aparecem"
- Verifique arquivo `assets/app.css`
- Recarregue página (Ctrl+Shift+R)
- Verifique permissões de arquivo

### ❌ "Funcionalidades não funcionam"
- É esperado sem backend
- Impleamente mock server ou configure proxy

### ❌ "CORS error"
- Configure CORS no servidor
- Use proxy reverso
- Se local, não deve haver problema

---

## 9️⃣ Recursos Adicionais

### Documentação
- [React Documentation](https://react.dev)
- [React Router Guide](https://reactrouter.com)
- [MDN Web Docs](https://developer.mozilla.org)

### Ferramentas Recomendadas
- [Visual Studio Code](https://code.visualstudio.com) - Editor
- [DevTools](https://developer.chrome.com/docs/devtools) - Inspector
- [Postman](https://www.postman.com) - Testar APIs
- [json-server](https://github.com/typicode/json-server) - Mock DB rápido

---

## 🔟 FAQ Frequentes

**P: Posso modificar o código e usar comercialmente?**
R: Verifique os termos de serviço original do EstoquePro.

**P: Como fazer deploy em produção?**
R: Use plataformas como Netlify, Vercel, AWS S3 + CloudFront, ou seu próprio servidor.

**P: Consigo recuperar o código original não minificado?**
R: Não diretamente do minificado. Procure pelo repositório Git original se disponível.

**P: Como adicionar novas funcionalidades?**
R: Seria necessário ter o código-fonte original e ferramenta de build (Webpack, Vite, etc).

---

## 📞 Suporte

Para problemas técnicos ou dúvidas:
- Documentação original: https://acoustic-estoque-pro-app.base44.app
- Base44 Platform: https://app.base44.com
- Este diretório: `site_completo/` com arquivos de documentação

---

**Última atualização:** Fevereiro 14, 2026

**Versão:** 1.0

**Status:** ✅ Operacional (modo visualização)

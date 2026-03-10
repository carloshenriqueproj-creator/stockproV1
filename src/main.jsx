import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './App.css'

// Permite limpar produtos ou movimentações via query params
try {
  if (typeof window !== 'undefined') {
    const params = new URLSearchParams(window.location.search);

    const stored = localStorage.getItem('estoque_data');
    let data = stored ? JSON.parse(stored) : { produtos: [], movimentacoes: [], obras: [] };

    let changed = false;
    if (params.get('clearProducts') === '1') {
      data.produtos = [];
      params.delete('clearProducts');
      changed = true;
    }

    if (params.get('clearMovements') === '1') {
      data.movimentacoes = [];
      params.delete('clearMovements');
      changed = true;
    }

    if (changed) {
      localStorage.setItem('estoque_data', JSON.stringify(data));
      // remove os params da URL sem recarregar a página
      const newSearch = params.toString();
      const newUrl = window.location.pathname + (newSearch ? '?' + newSearch : '');
      window.history.replaceState({}, document.title, newUrl);
    }
  }
} catch (e) {
  console.error('Erro ao processar parâmetros de URL:', e);
  // Se houver erro no localStorage, tenta limpar dados corrompidos
  try {
    localStorage.removeItem('estoque_data');
    console.warn('Dados corrompidos removidos do localStorage');
  } catch (cleanupError) {
    console.error('Erro ao limpar localStorage:', cleanupError);
  }
}

// Renderiza o app com tratamento de erro
try {
  const rootElement = document.getElementById('root');
  
  if (!rootElement) {
    throw new Error('Elemento #root não encontrado no DOM');
  }
  
  ReactDOM.createRoot(rootElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
} catch (renderError) {
  console.error('Erro crítico ao renderizar aplicação:', renderError);
  
  // Mostra mensagem de erro amigável
  const rootElement = document.getElementById('root');
  if (rootElement) {
    rootElement.innerHTML = `
      <div style="display: flex; align-items: center; justify-content: center; height: 100vh; background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 20px;">
        <div style="max-width: 600px; text-align: center;">
          <h1 style="margin-bottom: 20px;">⚠️ Erro ao Iniciar</h1>
          <p style="margin-bottom: 20px; font-size: 18px;">Ocorreu erro ao carregar o aplicativo</p>
          <div style="display: flex; gap: 10px; justify-content: center; flex-wrap: wrap;">
            <button onclick="location.reload()" style="padding: 12px 24px; background: #fff; color: #667eea; border: none; border-radius: 5px; cursor: pointer; font-size: 16px; font-weight: bold;">
              Recarregar
            </button>
            <button onclick="location.href='/limpar-cache.html'" style="padding: 12px 24px; background: rgba(255,255,255,0.2); color: #fff; border: 1px solid #fff; border-radius: 5px; cursor: pointer; font-size: 16px;">
              Limpar Cache
            </button>
          </div>
          <details style="margin-top: 20px; text-align: left; background: rgba(0,0,0,0.2); padding: 15px; border-radius: 5px;">
            <summary style="cursor: pointer; font-weight: bold;">Detalhes técnicos</summary>
            <pre style="margin-top: 10px; white-space: pre-wrap; word-wrap: break-word; font-size: 13px; font-family: monospace;">${renderError.stack || renderError.message}</pre>
          </details>
        </div>
      </div>
    `;
  }
}

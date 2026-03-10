import React from 'react';
import './LowStockAlert.css';

export default function LowStockAlert({ produtos }) {
  const produtosBaixos = produtos.filter(p => p.quantidade <= p.minimo);

  if (produtosBaixos.length === 0) {
    return (
      <div className="low-stock-container">
        <h2>Status de Estoque</h2>
        <div className="no-alerts">
          <span>✅</span>
          <p>Todos os produtos estão com nível adequado de estoque</p>
        </div>
      </div>
    );
  }

  return (
    <div className="low-stock-container">
      <h2>⚠️ Estoque Baixo ({produtosBaixos.length})</h2>
      <div className="low-stock-list">
        {produtosBaixos.map(produto => (
          <div key={produto.id} className="low-stock-item">
            <div className="item-info">
              <p className="item-name">{produto.nome}</p>
              <p className="item-code">Cód: {produto.codigo}</p>
            </div>
            <div className="item-stock">
              <span className="stock-value">{produto.quantidade}</span>
              <span className="stock-minimum">Mín: {produto.minimo}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

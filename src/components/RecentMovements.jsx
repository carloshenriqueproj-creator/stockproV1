import React from 'react';
import { useDataContext } from '../context/DataContext';
import './RecentMovements.css';

export default function RecentMovements({ movimentacoes }) {
  const { getProduto } = useDataContext();

  return (
    <div className="recent-movements">
      <h2>Movimentações Recentes</h2>
      <div className="movements-list">
        {movimentacoes.slice().reverse().map(mov => {
          const produto = getProduto(mov.produto_id);
          const tempoAtras = calcularTempoAtras(new Date(mov.data));

          return (
            <div key={mov.id} className={`movement-item movement-${mov.tipo}`}>
              <div className="movement-icon">
                {mov.tipo === 'entrada' ? '📥' : '📤'}
              </div>
              <div className="movement-info">
                <p className="movement-name">{produto?.nome}</p>
                <p className="movement-time">{tempoAtras}</p>
              </div>
              <div className={`movement-qty ${mov.tipo}`}>
                {mov.tipo === 'entrada' ? '+' : '-'}{mov.quantidade}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

function calcularTempoAtras(data) {
  const agora = new Date();
  const diff = agora.getTime() - data.getTime();
  const minutos = Math.floor(diff / 60000);
  const horas = Math.floor(minutos / 60);
  const dias = Math.floor(horas / 24);

  if (minutos < 1) return 'Agora';
  if (minutos < 60) return `${minutos}m atrás`;
  if (horas < 24) return `${horas}h atrás`;
  if (dias === 1) return 'Ontem';
  return `${dias}d atrás`;
}

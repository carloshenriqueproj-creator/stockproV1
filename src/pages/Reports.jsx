import React, { useMemo, useState } from 'react';
import { useDataContext } from '../context/DataContext';
import './Reports.css';
import { downloadCsv } from '../utils/csv';

export default function Reports() {
  const { produtos, movimentacoes, orcamentos, getDadosGraficoMovimentacoes, obraAtiva } = useDataContext();
  const [reportType, setReportType] = useState('estoque');

  const graficoMov = getDadosGraficoMovimentacoes(7);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const allowedProducts = useMemo(() => {
    const keys = new Set();
    orcamentos.forEach((item) => {
      const codigo = String(item.codigo || '').trim().toLowerCase();
      const nome = String(item.nome || '').trim().toLowerCase();
      if (codigo) keys.add(`codigo:${codigo}`);
      if (nome) keys.add(`nome:${nome}`);
    });

    return produtos.filter((p) => {
      const emEstoque = (Number(p.quantidade) || 0) > 0;
      if (emEstoque) return true;
      const codigo = String(p.codigo || '').trim().toLowerCase();
      const nome = String(p.nome || '').trim().toLowerCase();
      return keys.has(`codigo:${codigo}`) || keys.has(`nome:${nome}`);
    });
  }, [produtos, orcamentos]);

  const productMap = useMemo(() => {
    const map = {};
    allowedProducts.forEach((p) => {
      map[p.id] = p;
    });
    return map;
  }, [allowedProducts]);

  const allowedMovimentacoes = useMemo(() => movimentacoes.filter((mov) => !!productMap[mov.produto_id]), [movimentacoes, productMap]);

  const categoriasEstoque = useMemo(() => {
    const categorias = {};
    allowedProducts.forEach((p) => {
      const cat = p.categoria || 'Sem categoria';
      categorias[cat] = (categorias[cat] || 0) + (Number(p.quantidade) || 0);
    });
    return {
      labels: Object.keys(categorias),
      data: Object.values(categorias),
    };
  }, [allowedProducts]);

  const getTotalValor = () => {
    return allowedProducts.reduce((sum, p) => sum + (p.quantidade * p.preco), 0);
  };

  const getProdutosValor = () => {
    return allowedProducts
      .map(p => ({
        ...p,
        valorTotal: p.quantidade * p.preco
      }))
      .sort((a, b) => b.valorTotal - a.valorTotal)
      .slice(0, 10);
  };

  const handleExportCSV = () => {
    const today = new Date();
    const y = today.getFullYear();
    const m = String(today.getMonth() + 1).padStart(2, '0');
    const d = String(today.getDate()).padStart(2, '0');
    const dateStr = `${y}-${m}-${d}`; // YYYY-MM-DD safe for filenames

    if (reportType === 'estoque') {
      const rows = [[
        'Código','Nome','Categoria','Quantidade','Mínimo','Preço','Valor Total'
      ]];
      allowedProducts.forEach(p => rows.push([
        p.codigo, p.nome, p.categoria, p.quantidade, p.minimo, p.preco.toFixed(2), (p.quantidade * p.preco).toFixed(2)
      ]));
      downloadCsv(`estoque_${dateStr}.csv`, rows);
    } else if (reportType === 'movimentacoes') {
      const rows = [[ 'Data','Tipo','Produto','Código','Quantidade','Observação' ]];
      const filtered = filterMovimentacoesByDate(allowedMovimentacoes, dateFrom, dateTo);
      filtered.forEach(mov => {
        const p = productMap[mov.produto_id];
        rows.push([ formatarData(new Date(mov.data)), mov.tipo, p?.nome || '', p?.codigo || '', mov.quantidade, mov.observacao || '' ]);
      });
      downloadCsv(`movimentacoes_${dateStr}.csv`, rows);
    } else if (reportType === 'valor') {
      const rows = [[ 'Código','Nome','Quantidade','Preço','Valor Total' ]];
      getProdutosValor().forEach(p => rows.push([ p.codigo, p.nome, p.quantidade, p.preco.toFixed(2), p.valorTotal.toFixed(2) ]));
      downloadCsv(`valor_estoque_${dateStr}.csv`, rows);
    }
  };

  function filterMovimentacoesByDate(allMovs, from, to) {
    if (!from && !to) return allMovs;
    const fromDate = from ? new Date(from) : null;
    let toDate = to ? new Date(to) : null;
    if (toDate) {
      toDate.setHours(23,59,59,999);
    }
    return allMovs.filter(m => {
      const movDate = new Date(m.data);
      if (fromDate && movDate < fromDate) return false;
      if (toDate && movDate > toDate) return false;
      return true;
    });
  }

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="reports-page">
      <h1>Relatórios</h1>
      <p className="page-subtitle">Análise e exportação de dados</p>
      <p className="obra-subtitle">Obra atual: {obraAtiva ? `${obraAtiva.codigo} - ${obraAtiva.nome}` : 'Sem obra selecionada'}</p>

      <div className="report-controls">
        <select
          value={reportType}
          onChange={(e) => setReportType(e.target.value)}
          className="report-select"
        >
          <option value="estoque">📦 Relatório de Estoque</option>
          <option value="movimentacoes">↔️ Relatório de Movimentações</option>
          <option value="valor">💰 Relatório de Valor</option>
          <option value="graficos">📊 Gráficos e Análises</option>
        </select>

        <button className="btn-secondary" onClick={handleExportCSV}>
          📥 Exportar CSV
        </button>
        <button className="btn-secondary" onClick={handlePrint}>
          🖨️ Imprimir
        </button>
      </div>

      {/* Relatório de Estoque */}
      {reportType === 'estoque' && (
        <div className="report-content">
          <h2>Relatório de Estoque Completo</h2>
          <p className="report-date">Gerado em: {new Date().toLocaleDateString('pt-BR')} às {new Date().toLocaleTimeString('pt-BR')}</p>

          <table className="report-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Nome</th>
                <th>Categoria</th>
                <th>Qtd</th>
                <th>Mín</th>
                <th>Preço (R$)</th>
                <th>Valor Total (R$)</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {allowedProducts.map(p => (
                <tr key={p.id}>
                  <td>{p.codigo}</td>
                  <td>{p.nome}</td>
                  <td>{p.categoria}</td>
                  <td>{p.quantidade}</td>
                  <td>{p.minimo}</td>
                  <td>{p.preco.toFixed(2)}</td>
                  <td>{(p.quantidade * p.preco).toFixed(2)}</td>
                  <td>
                    {p.quantidade <= p.minimo ? (
                      <span className="status-alert">⚠️ Baixo</span>
                    ) : (
                      <span className="status-ok">✓ OK</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="report-summary">
            <p><strong>Total de Produtos:</strong> {allowedProducts.length}</p>
            <p><strong>Valor Total em Estoque:</strong> R$ {getTotalValor().toFixed(2)}</p>
            <p><strong>Produtos com Estoque Baixo:</strong> {allowedProducts.filter(p => p.quantidade <= p.minimo).length}</p>
          </div>
        </div>
      )}

      {/* Relatório de Movimentações */}
      {reportType === 'movimentacoes' && (
        <div className="report-content">
          <h2>Relatório de Movimentações</h2>
          <p className="report-date">Gerado em: {new Date().toLocaleDateString('pt-BR')}</p>

          <div className="date-filters">
            <label>Período:</label>
            <input type="date" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} />
            <span>até</span>
            <input type="date" value={dateTo} onChange={(e) => setDateTo(e.target.value)} />
            <button className="btn-secondary" onClick={() => { setDateFrom(''); setDateTo(''); }}>Limpar</button>
          </div>

          <table className="report-table">
            <thead>
              <tr>
                <th>Data</th>
                <th>Tipo</th>
                <th>Produto</th>
                <th>Código</th>
                <th>Quantidade</th>
                <th>Observação</th>
              </tr>
            </thead>
            <tbody>
              {filterMovimentacoesByDate(allowedMovimentacoes, dateFrom, dateTo).slice().reverse().map(m => {
                const p = productMap[m.produto_id];
                return (
                  <tr key={m.id}>
                    <td>{formatarData(new Date(m.data))}</td>
                    <td>{m.tipo === 'entrada' ? '📥 Entrada' : '📤 Saída'}</td>
                    <td>{p?.nome}</td>
                    <td>{p?.codigo}</td>
                    <td>{m.tipo === 'entrada' ? '+' : '-'}{m.quantidade}</td>
                    <td>{m.observacao || '-'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <div className="report-summary">
            <p><strong>Total Entradas:</strong> {filterMovimentacoesByDate(allowedMovimentacoes, dateFrom, dateTo).filter(m => m.tipo === 'entrada').reduce((s, m) => s + m.quantidade, 0)}</p>
            <p><strong>Total Saídas:</strong> {filterMovimentacoesByDate(allowedMovimentacoes, dateFrom, dateTo).filter(m => m.tipo === 'saida').reduce((s, m) => s + m.quantidade, 0)}</p>
            <p><strong>Quantidade de Registros:</strong> {filterMovimentacoesByDate(allowedMovimentacoes, dateFrom, dateTo).length}</p>
          </div>
        </div>
      )}

      {/* Relatório de Valor */}
      {reportType === 'valor' && (
        <div className="report-content">
          <h2>Relatório de Valor de Estoque (Top 10)</h2>
          <p className="report-date">Gerado em: {new Date().toLocaleDateString('pt-BR')}</p>

          <table className="report-table">
            <thead>
              <tr>
                <th>Código</th>
                <th>Nome</th>
                <th>Quantidade</th>
                <th>Preço Unitário (R$)</th>
                <th>Valor Total (R$)</th>
              </tr>
            </thead>
            <tbody>
              {getProdutosValor().map(p => (
                <tr key={p.id}>
                  <td>{p.codigo}</td>
                  <td>{p.nome}</td>
                  <td>{p.quantidade}</td>
                  <td>{p.preco.toFixed(2)}</td>
                  <td><strong>{p.valorTotal.toFixed(2)}</strong></td>
                </tr>
              ))}
            </tbody>
          </table>

          <div className="report-summary">
            <p><strong>Valor Total em Estoque:</strong> R$ {getTotalValor().toFixed(2)}</p>
            <p><strong>Média por Produto:</strong> R$ {(getTotalValor() / Math.max(1, allowedProducts.length)).toFixed(2)}</p>
            <p><strong>Produto de Maior Valor:</strong> {getProdutosValor()[0]?.nome} (R$ {getProdutosValor()[0]?.valorTotal.toFixed(2)})</p>
          </div>
        </div>
      )}

      {/* Gráficos */}
      {reportType === 'graficos' && (
        <div className="report-content">
          <h2>Análises e Gráficos</h2>

          <div className="charts-grid">
            <div className="chart-box">
              <h3>Movimentações (últimos 7 dias)</h3>
              <div className="simple-chart">
                <div className="chart-bars">
                  {graficoMov.labels.map((label, idx) => (
                    <div key={idx} className="bar-group">
                      <div className="bar-item">
                        <div className="bar entrada" style={{ height: `${Math.min(graficoMov.entradas[idx] * 5, 100)}px` }}></div>
                        <span className="bar-value">{graficoMov.entradas[idx]}</span>
                      </div>
                      <div className="bar-item">
                        <div className="bar saida" style={{ height: `${Math.min(graficoMov.saidas[idx] * 5, 100)}px` }}></div>
                        <span className="bar-value">{graficoMov.saidas[idx]}</span>
                      </div>
                      <div className="bar-label">{label}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="chart-box">
              <h3>Distribuição por Categoria</h3>
              <div className="pie-chart">
                {categoriasEstoque.labels.map((label, idx) => (
                  <div key={idx} className="pie-item">
                    <div className="pie-color" style={{
                      backgroundColor: `hsl(${idx * 60}, 70%, 60%)`
                    }}></div>
                    <span>{label}: {categoriasEstoque.data[idx]}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function formatarData(data) {
  const dia = String(data.getDate()).padStart(2, '0');
  const mes = String(data.getMonth() + 1).padStart(2, '0');
  const ano = data.getFullYear();
  return `${dia}/${mes}/${ano}`;
}

import React, { useMemo, useState } from 'react';
import { useDataContext } from '../context/DataContext';
import { useAuthContext } from '../context/AuthContext';
import './Dashboard.css';
import StatCard from '../components/StatCard';
import RecentMovements from '../components/RecentMovements';
import LowStockAlert from '../components/LowStockAlert';

export default function Dashboard() {
  const {
    getEstatisticas,
    getDadosGraficoMovimentacoes,
    movimentacoes,
    produtos,
    equipamentos,
    movimentacoes_equipamentos,
    all_produtos,
    all_equipamentos,
    all_movimentacoes,
    all_movimentacoes_equipamentos,
    all_orcamentos,
    obras,
    obraAtiva,
    obraAtivaId,
  } = useDataContext();
  const { currentUser } = useAuthContext();
  const isAdmin = currentUser?.role === 'admin';
  const [adminViewMode, setAdminViewMode] = useState('geral');
  const [adminObraId, setAdminObraId] = useState('');
  const [periodDays, setPeriodDays] = useState(7);

  const stats = getEstatisticas();
  const graficoData = getDadosGraficoMovimentacoes(7);

  const adminReport = useMemo(() => {
    const selectedObraId = Number(adminObraId) || (obras[0]?.id ?? null);
    const obraMode = adminViewMode === 'obra' && selectedObraId;

    const produtosBase = obraMode
      ? all_produtos.filter(p => Number(p.obra_id) === Number(selectedObraId))
      : all_produtos;

    const equipamentosBase = obraMode
      ? all_equipamentos.filter(e => Number(e.obra_id) === Number(selectedObraId))
      : all_equipamentos;

    const movBase = obraMode
      ? all_movimentacoes.filter(m => m.obra_id === selectedObraId)
      : all_movimentacoes;

    const movEquipBase = obraMode
      ? all_movimentacoes_equipamentos.filter(m => m.obra_id === selectedObraId)
      : all_movimentacoes_equipamentos;

    const totalItens = produtosBase.length + equipamentosBase.length;
    const valorEstoque = [...produtosBase, ...equipamentosBase]
      .reduce((sum, item) => sum + ((Number(item.quantidade) || 0) * (Number(item.preco) || 0)), 0);

    const baixoEstoque = [...produtosBase, ...equipamentosBase]
      .filter(item => (Number(item.quantidade) || 0) <= (Number(item.minimo) || 0)).length;

    const start = Date.now() - (periodDays * 24 * 60 * 60 * 1000);
    const movPeriodo = movBase.filter(m => new Date(m.data).getTime() >= start);
    const movEquipPeriodo = movEquipBase.filter(m => new Date(m.data).getTime() >= start);

    const entradasPeriodo = movPeriodo
      .filter(m => m.tipo === 'entrada')
      .reduce((s, m) => s + (Number(m.quantidade) || 0), 0);
    const saidasPeriodo = movPeriodo
      .filter(m => m.tipo === 'saida')
      .reduce((s, m) => s + (Number(m.quantidade) || 0), 0);
    const retiradasPeriodo = movEquipPeriodo
      .filter(m => m.tipo === 'retirada')
      .reduce((s, m) => s + (Number(m.quantidade) || 0), 0);
    const devolucoesPeriodo = movEquipPeriodo
      .filter(m => m.tipo === 'devolucao')
      .reduce((s, m) => s + (Number(m.quantidade) || 0), 0);

    const perObra = obras.map(obra => {
      const produtosObra = all_produtos.filter(p => Number(p.obra_id) === Number(obra.id));
      const equipamentosObra = all_equipamentos.filter(e => Number(e.obra_id) === Number(obra.id));
      const valor = [...produtosObra, ...equipamentosObra]
        .reduce((sum, item) => sum + ((Number(item.quantidade) || 0) * (Number(item.preco) || 0)), 0);
      const movQtd = all_movimentacoes.filter(m => m.obra_id === obra.id && new Date(m.data).getTime() >= start).length;
      const movEquipQtd = all_movimentacoes_equipamentos.filter(m => m.obra_id === obra.id && new Date(m.data).getTime() >= start).length;

      return {
        obra,
        valor,
        movimentacoes: movQtd + movEquipQtd,
      };
    });

    const maxValor = Math.max(1, ...perObra.map(item => item.valor));
    const maxMov = Math.max(1, ...perObra.map(item => item.movimentacoes));

    return {
      selectedObraId,
      totalItens,
      valorEstoque,
      baixoEstoque,
      entradasPeriodo,
      saidasPeriodo,
      retiradasPeriodo,
      devolucoesPeriodo,
      perObra,
      maxValor,
      maxMov,
    };
  }, [
    adminObraId,
    adminViewMode,
    periodDays,
    obras,
    all_produtos,
    all_equipamentos,
    all_movimentacoes,
    all_movimentacoes_equipamentos,
  ]);

  const equipmentStats = useMemo(() => {
    const total = equipamentos.length;
    const disponiveis = equipamentos.filter(e => (Number(e.quantidade) || 0) > 0).length;
    const baixo = equipamentos.filter(e => (Number(e.quantidade) || 0) <= (Number(e.minimo) || 0)).length;
    const semEstoque = equipamentos.filter(e => (Number(e.quantidade) || 0) === 0).length;

    const hoje = Date.now();
    const seteDiasAtras = hoje - (7 * 24 * 60 * 60 * 1000);
    const movimentacoes7d = movimentacoes_equipamentos.filter(m => new Date(m.data).getTime() >= seteDiasAtras);
    const retiradas7d = movimentacoes7d
      .filter(m => m.tipo === 'retirada')
      .reduce((sum, m) => sum + (Number(m.quantidade) || 0), 0);
    const devolucoes7d = movimentacoes7d
      .filter(m => m.tipo === 'devolucao')
      .reduce((sum, m) => sum + (Number(m.quantidade) || 0), 0);

    const disponibilidade = total > 0 ? Math.round((disponiveis / total) * 100) : 0;

    return {
      total,
      disponiveis,
      baixo,
      semEstoque,
      retiradas7d,
      devolucoes7d,
      disponibilidade,
    };
  }, [equipamentos, movimentacoes_equipamentos]);

  const maxDayFlow = Math.max(
    1,
    ...graficoData.entradas,
    ...graficoData.saidas
  );

  const trends = useMemo(() => {
    const now = Date.now();
    const oneDay = 24 * 60 * 60 * 1000;
    const last7Start = now - (7 * oneDay);
    const prev7Start = now - (14 * oneDay);

    const sumByRange = (list, predicate) => list
      .filter(item => {
        const t = new Date(item.data).getTime();
        return t >= predicate.from && t < predicate.to;
      })
      .reduce((sum, item) => sum + (Number(item.quantidade) || 0), 0);

    const current = {
      entradas: sumByRange(movimentacoes.filter(m => m.tipo === 'entrada'), { from: last7Start, to: now }),
      saidas: sumByRange(movimentacoes.filter(m => m.tipo === 'saida'), { from: last7Start, to: now }),
      retiradasEquip: sumByRange(movimentacoes_equipamentos.filter(m => m.tipo === 'retirada'), { from: last7Start, to: now }),
      devolucoesEquip: sumByRange(movimentacoes_equipamentos.filter(m => m.tipo === 'devolucao'), { from: last7Start, to: now }),
    };

    const previous = {
      entradas: sumByRange(movimentacoes.filter(m => m.tipo === 'entrada'), { from: prev7Start, to: last7Start }),
      saidas: sumByRange(movimentacoes.filter(m => m.tipo === 'saida'), { from: prev7Start, to: last7Start }),
      retiradasEquip: sumByRange(movimentacoes_equipamentos.filter(m => m.tipo === 'retirada'), { from: prev7Start, to: last7Start }),
      devolucoesEquip: sumByRange(movimentacoes_equipamentos.filter(m => m.tipo === 'devolucao'), { from: prev7Start, to: last7Start }),
    };

    const getDelta = (curr, prev) => {
      if (prev === 0) {
        if (curr === 0) return { percent: 0, direction: 'stable' };
        return { percent: 100, direction: 'up' };
      }

      const percent = Math.round(((curr - prev) / prev) * 100);
      if (percent > 0) return { percent, direction: 'up' };
      if (percent < 0) return { percent, direction: 'down' };
      return { percent: 0, direction: 'stable' };
    };

    return {
      current,
      previous,
      delta: {
        entradas: getDelta(current.entradas, previous.entradas),
        saidas: getDelta(current.saidas, previous.saidas),
        retiradasEquip: getDelta(current.retiradasEquip, previous.retiradasEquip),
        devolucoesEquip: getDelta(current.devolucoesEquip, previous.devolucoesEquip),
      },
    };
  }, [movimentacoes, movimentacoes_equipamentos]);

  const desvioReport = useMemo(() => {
    const selectedObraId = Number(adminObraId) || (obras[0]?.id ?? null);
    const adminObraMode = isAdmin && adminViewMode === 'obra' && selectedObraId;

    const scoped = isAdmin
      ? (adminObraMode ? all_orcamentos.filter(item => item.obra_id === selectedObraId) : all_orcamentos)
      : all_orcamentos.filter(item => item.obra_id === obraAtivaId);

    const items = scoped.map(item => {
      const requisitada = Number(item.quantidade) || 0;
      const consumida = Number(item.quantidade_consumida) || 0;
      const desvio = consumida - requisitada;
      return {
        ...item,
        requisitada,
        consumida,
        desvio,
      };
    });

    const totalRequisitado = items.reduce((sum, item) => sum + item.requisitada, 0);
    const totalConsumido = items.reduce((sum, item) => sum + item.consumida, 0);
    const saldo = totalRequisitado - totalConsumido;

    const desvioPositivo = items.filter(item => item.desvio > 0);
    const desvioNegativo = items.filter(item => item.desvio < 0);
    const semDesvio = items.filter(item => item.desvio === 0);

    const porObraMap = new Map();
    items.forEach(item => {
      const acc = porObraMap.get(item.obra_id) || { requisitado: 0, consumido: 0, desvio: 0 };
      acc.requisitado += item.requisitada;
      acc.consumido += item.consumida;
      acc.desvio += item.desvio;
      porObraMap.set(item.obra_id, acc);
    });

    const porObra = obras
      .filter(obra => porObraMap.has(obra.id))
      .map(obra => ({
        obra,
        ...porObraMap.get(obra.id),
      }));

    const topDesvios = [...items]
      .sort((a, b) => Math.abs(b.desvio) - Math.abs(a.desvio))
      .slice(0, 8);

    const maxAbsDesvio = Math.max(1, ...topDesvios.map(item => Math.abs(item.desvio)));

    return {
      totalItens: items.length,
      totalRequisitado,
      totalConsumido,
      saldo,
      desvioPositivoQtd: desvioPositivo.length,
      desvioNegativoQtd: desvioNegativo.length,
      semDesvioQtd: semDesvio.length,
      topDesvios,
      maxAbsDesvio,
      porObra,
    };
  }, [
    all_orcamentos,
    adminObraId,
    adminViewMode,
    isAdmin,
    obraAtivaId,
    obras,
  ]);

  const renderTrend = (label, value, delta, tone = 'neutral') => {
    const trendClass = delta.direction === 'up' ? 'up' : delta.direction === 'down' ? 'down' : 'stable';
    const signal = delta.direction === 'up' ? '▲' : delta.direction === 'down' ? '▼' : '■';

    return (
      <div className={`trend-card ${tone}`}>
        <p className="trend-title">{label}</p>
        <p className="trend-value">{value}</p>
        <p className={`trend-delta ${trendClass}`}>
          {signal} {delta.percent > 0 ? '+' : ''}{delta.percent}% vs semana anterior
        </p>
      </div>
    );
  };

  const lowStockProdutosFiltrados = useMemo(() => {
    const orcamentosObra = all_orcamentos.filter(item => item.obra_id === obraAtivaId);

    const eligibleKeys = new Set();
    orcamentosObra.forEach((item) => {
      const codigo = String(item.codigo || '').trim().toLowerCase();
      const nome = String(item.nome || '').trim().toLowerCase();
      if (codigo) eligibleKeys.add(`codigo:${codigo}`);
      if (nome) eligibleKeys.add(`nome:${nome}`);
    });

    movimentacoes.forEach((mov) => {
      const produto = produtos.find(p => p.id === mov.produto_id);
      if (!produto) return;
      const codigo = String(produto.codigo || '').trim().toLowerCase();
      const nome = String(produto.nome || '').trim().toLowerCase();
      if (codigo) eligibleKeys.add(`codigo:${codigo}`);
      if (nome) eligibleKeys.add(`nome:${nome}`);
    });

    return produtos.filter((p) => {
      const low = (Number(p.quantidade) || 0) <= (Number(p.minimo) || 0);
      if (!low) return false;
      const codigo = String(p.codigo || '').trim().toLowerCase();
      const nome = String(p.nome || '').trim().toLowerCase();
      return eligibleKeys.has(`codigo:${codigo}`) || eligibleKeys.has(`nome:${nome}`);
    });
  }, [all_orcamentos, obraAtivaId, movimentacoes, produtos]);

  return (
    <div className="dashboard">
      <h1>Dashboard</h1>
      <p className="page-subtitle">Visão geral do almoxarifado</p>
      <p className="obra-subtitle">Obra atual: {obraAtiva ? `${obraAtiva.codigo} - ${obraAtiva.nome}` : 'Sem obra selecionada'}</p>

      {isAdmin && (
        <div className="chart-container modern-chart admin-report-box">
          <div className="admin-report-header">
            <h2>Relatórios Dinâmicos (Admin)</h2>
            <div className="admin-report-controls">
              <select value={adminViewMode} onChange={(e) => setAdminViewMode(e.target.value)} className="filter-select">
                <option value="geral">Panorama Geral</option>
                <option value="obra">Visão Individual por Obra</option>
              </select>

              {adminViewMode === 'obra' && (
                <select value={adminReport.selectedObraId || ''} onChange={(e) => setAdminObraId(e.target.value)} className="filter-select">
                  {obras.map(obra => (
                    <option key={obra.id} value={obra.id}>{obra.codigo} - {obra.nome}</option>
                  ))}
                </select>
              )}

              <select value={periodDays} onChange={(e) => setPeriodDays(Number(e.target.value))} className="filter-select">
                <option value={7}>Últimos 7 dias</option>
                <option value={15}>Últimos 15 dias</option>
                <option value={30}>Últimos 30 dias</option>
              </select>
            </div>
          </div>

          <div className="admin-kpi-grid">
            <div className="param-card"><p className="param-title">Total de Itens</p><p className="param-value">{adminReport.totalItens}</p></div>
            <div className="param-card"><p className="param-title">Valor em Estoque</p><p className="param-value">R$ {adminReport.valorEstoque.toFixed(2)}</p></div>
            <div className="param-card"><p className="param-title">Estoque Baixo</p><p className="param-value">{adminReport.baixoEstoque}</p></div>
            <div className="param-card"><p className="param-title">Entradas / Saídas</p><p className="param-value">{adminReport.entradasPeriodo} / {adminReport.saidasPeriodo}</p></div>
            <div className="param-card"><p className="param-title">Retiradas / Devoluções</p><p className="param-value">{adminReport.retiradasPeriodo} / {adminReport.devolucoesPeriodo}</p></div>
          </div>

          <div className="admin-bars-grid">
            <div>
              <h3>Valor por Obra</h3>
              <div className="flow-list">
                {adminReport.perObra.map(item => (
                  <div className="flow-row" key={`valor-${item.obra.id}`}>
                    <div className="flow-label">{item.obra.codigo}</div>
                    <div className="flow-bars">
                      <div className="flow-bar entrada" style={{ width: `${(item.valor / adminReport.maxValor) * 100}%` }} />
                    </div>
                    <div className="flow-values"><span className="entrada">R$ {item.valor.toFixed(0)}</span></div>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h3>Movimentações por Obra ({periodDays} dias)</h3>
              <div className="flow-list">
                {adminReport.perObra.map(item => (
                  <div className="flow-row" key={`mov-${item.obra.id}`}>
                    <div className="flow-label">{item.obra.codigo}</div>
                    <div className="flow-bars">
                      <div className="flow-bar saida" style={{ width: `${(item.movimentacoes / adminReport.maxMov) * 100}%` }} />
                    </div>
                    <div className="flow-values"><span className="saida">{item.movimentacoes}</span></div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Grid de estatísticas */}
      <div className="stats-grid">
        <StatCard
          title="Total de Produtos"
          value={stats.totalProdutos}
          icon="📦"
          color="blue"
        />
        <StatCard
          title="Valor em Estoque"
          value={`R$ ${stats.totalValor.toFixed(2)}`}
          icon="💰"
          color="green"
        />
        <StatCard
          title="Entradas Hoje"
          value={`+${stats.entradAsHoje}`}
          icon="📥"
          color="green"
        />
        <StatCard
          title="Saídas Hoje"
          value={`-${stats.saidasHoje}`}
          icon="📤"
          color="red"
        />
        <StatCard
          title="Equipamentos"
          value={equipmentStats.total}
          icon="🛠️"
          color="blue"
        />
        <StatCard
          title="Disponibilidade"
          value={`${equipmentStats.disponibilidade}%`}
          icon="✅"
          color="green"
        />
        <StatCard
          title="Retiradas 7 Dias"
          value={equipmentStats.retiradas7d}
          icon="📤"
          color="red"
        />
        <StatCard
          title="Devoluções 7 Dias"
          value={equipmentStats.devolucoes7d}
          icon="📥"
          color="green"
        />
      </div>

      <div className="dashboard-panels">
        <div className="chart-container modern-chart">
          <h2>Fluxo de Movimentações (7 dias)</h2>
          <div className="flow-list">
            {graficoData.labels.map((label, idx) => (
              <div className="flow-row" key={label}>
                <div className="flow-label">{label}</div>
                <div className="flow-bars">
                  <div
                    className="flow-bar entrada"
                    style={{ width: `${(graficoData.entradas[idx] / maxDayFlow) * 100}%` }}
                    title={`Entradas: ${graficoData.entradas[idx]}`}
                  />
                  <div
                    className="flow-bar saida"
                    style={{ width: `${(graficoData.saidas[idx] / maxDayFlow) * 100}%` }}
                    title={`Saídas: ${graficoData.saidas[idx]}`}
                  />
                </div>
                <div className="flow-values">
                  <span className="entrada">+{graficoData.entradas[idx]}</span>
                  <span className="saida">-{graficoData.saidas[idx]}</span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="chart-container modern-chart">
          <h2>Parâmetros dos Equipamentos</h2>
          <div className="equipment-params-grid">
            <div className="param-card">
              <p className="param-title">Equipamentos Disponíveis</p>
              <p className="param-value">{equipmentStats.disponiveis}</p>
            </div>
            <div className="param-card">
              <p className="param-title">Abaixo do Mínimo</p>
              <p className="param-value">{equipmentStats.baixo}</p>
            </div>
            <div className="param-card">
              <p className="param-title">Sem Estoque</p>
              <p className="param-value">{equipmentStats.semEstoque}</p>
            </div>
            <div className="param-card">
              <p className="param-title">Total de Produtos</p>
              <p className="param-value">{produtos.length}</p>
            </div>
          </div>

          <div className="availability-block">
            <div className="availability-head">
              <span>Disponibilidade Geral</span>
              <strong>{equipmentStats.disponibilidade}%</strong>
            </div>
            <div className="availability-track">
              <div className="availability-fill" style={{ width: `${equipmentStats.disponibilidade}%` }} />
            </div>
          </div>
        </div>
      </div>

      <div className="chart-container modern-chart">
        <h2>Tendência Semanal</h2>
        <div className="trend-grid">
          {renderTrend('Entradas (produtos)', trends.current.entradas, trends.delta.entradas, 'success')}
          {renderTrend('Saídas (produtos)', trends.current.saidas, trends.delta.saidas, 'danger')}
          {renderTrend('Retiradas (equip.)', trends.current.retiradasEquip, trends.delta.retiradasEquip, 'danger')}
          {renderTrend('Devoluções (equip.)', trends.current.devolucoesEquip, trends.delta.devolucoesEquip, 'success')}
        </div>
      </div>

      <div className="chart-container modern-chart">
        <h2>Relatório de Desvios (Orçamento x Consumo)</h2>
        <div className="desvio-kpi-grid">
          <div className="param-card"><p className="param-title">Itens Monitorados</p><p className="param-value">{desvioReport.totalItens}</p></div>
          <div className="param-card"><p className="param-title">Qtd. Requisitada</p><p className="param-value">{desvioReport.totalRequisitado}</p></div>
          <div className="param-card"><p className="param-title">Qtd. Consumida</p><p className="param-value">{desvioReport.totalConsumido}</p></div>
          <div className="param-card"><p className="param-title">Saldo (Req - Cons)</p><p className="param-value">{desvioReport.saldo}</p></div>
          <div className="param-card"><p className="param-title">Itens com Consumo Maior</p><p className="param-value">{desvioReport.desvioPositivoQtd}</p></div>
          <div className="param-card"><p className="param-title">Itens com Consumo Menor</p><p className="param-value">{desvioReport.desvioNegativoQtd}</p></div>
        </div>

        <div className="desvio-grid">
          <div>
            <h3>Top Desvios por Item</h3>
            <div className="flow-list">
              {desvioReport.topDesvios.length === 0 ? (
                <p className="empty-hint">Sem dados de desvio para o período atual.</p>
              ) : (
                desvioReport.topDesvios.map(item => (
                  <div className="flow-row" key={`desvio-${item.id}`}>
                    <div className="flow-label">{item.codigo || item.nome.slice(0, 10)}</div>
                    <div className="flow-bars">
                      <div
                        className={`flow-bar ${item.desvio > 0 ? 'saida' : item.desvio < 0 ? 'entrada' : ''}`}
                        style={{ width: `${(Math.abs(item.desvio) / desvioReport.maxAbsDesvio) * 100}%` }}
                      />
                    </div>
                    <div className="flow-values">
                      <span className={item.desvio > 0 ? 'saida' : item.desvio < 0 ? 'entrada' : ''}>
                        {item.desvio > 0 ? '+' : ''}{item.desvio}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {isAdmin && (
            <div>
              <h3>Desvio Acumulado por Obra</h3>
              <div className="flow-list">
                {desvioReport.porObra.length === 0 ? (
                  <p className="empty-hint">Sem desvios acumulados nas obras.</p>
                ) : (
                  desvioReport.porObra.map(item => (
                    <div className="flow-row" key={`desvio-obra-${item.obra.id}`}>
                      <div className="flow-label">{item.obra.codigo}</div>
                      <div className="flow-bars">
                        <div
                          className={`flow-bar ${item.desvio > 0 ? 'saida' : item.desvio < 0 ? 'entrada' : ''}`}
                          style={{ width: `${(Math.abs(item.desvio) / Math.max(1, ...desvioReport.porObra.map(p => Math.abs(p.desvio)))) * 100}%` }}
                        />
                      </div>
                      <div className="flow-values">
                        <span className={item.desvio > 0 ? 'saida' : item.desvio < 0 ? 'entrada' : ''}>
                          {item.desvio > 0 ? '+' : ''}{item.desvio}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Alertas de estoque baixo */}
      <LowStockAlert produtos={lowStockProdutosFiltrados} />

      {/* Movimentações recentes */}
      <RecentMovements movimentacoes={movimentacoes.slice(0, 5)} />
    </div>
  );
}

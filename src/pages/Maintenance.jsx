import React, { useMemo, useState } from 'react';
import { useDataContext } from '../context/DataContext';
import './Maintenance.css';

const formatDate = (value) => {
  if (!value) return '-';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleDateString('pt-BR');
};

const daysUntil = (value) => {
  if (!value) return null;
  const now = new Date();
  now.setHours(0, 0, 0, 0);
  const target = new Date(`${value}T00:00:00`);
  if (Number.isNaN(target.getTime())) return null;
  const diffMs = target.getTime() - now.getTime();
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
};

export default function Maintenance({ mode = 'default' }) {
  const {
    equipamentos,
    all_equipamentos,
    manutencoes_equipamentos,
    all_manutencoes_equipamentos,
    upsertManutencaoEquipamento,
    obraAtiva,
  } = useDataContext();
  const isFilialMode = mode === 'filial';

  const equipmentsSource = useMemo(() => {
    if (!isFilialMode) return equipamentos;
    return (all_equipamentos || []).filter((item) => item.scope === 'global' || item.obra_id === null);
  }, [isFilialMode, equipamentos, all_equipamentos]);

  const maintenanceSource = useMemo(() => {
    if (!isFilialMode) return manutencoes_equipamentos;
    return (all_manutencoes_equipamentos || []).filter((item) => item.obra_id === null || item.obra_id === undefined);
  }, [isFilialMode, manutencoes_equipamentos, all_manutencoes_equipamentos]);

  const [equipmentId, setEquipmentId] = useState('');
  const [ultimaManutencao, setUltimaManutencao] = useState('');
  const [periodicidadeDias, setPeriodicidadeDias] = useState(30);
  const [observacao, setObservacao] = useState('');
  const [saving, setSaving] = useState(false);

  const maintenanceByEquipmentId = useMemo(() => {
    const map = new Map();
    maintenanceSource.forEach((item) => {
      map.set(Number(item.equipamento_id), item);
    });
    return map;
  }, [maintenanceSource]);

  const enrichedRows = useMemo(() => {
    return equipmentsSource
      .map((equip) => {
        const maintenance = maintenanceByEquipmentId.get(Number(equip.id)) || null;
        const nextDays = daysUntil(maintenance?.proxima_manutencao);
        return {
          ...equip,
          maintenance,
          nextDays,
        };
      })
      .sort((a, b) => {
        const ad = a.nextDays ?? Number.POSITIVE_INFINITY;
        const bd = b.nextDays ?? Number.POSITIVE_INFINITY;
        return ad - bd;
      });
  }, [equipmentsSource, maintenanceByEquipmentId]);

  const kpis = useMemo(() => {
    return enrichedRows.reduce(
      (acc, row) => {
        const due = row.nextDays;
        if (due === null) {
          acc.semPlano += 1;
        } else if (due < 0) {
          acc.vencidas += 1;
        } else if (due <= 7) {
          acc.vencendo7Dias += 1;
        } else {
          acc.emDia += 1;
        }
        return acc;
      },
      {
        vencidas: 0,
        vencendo7Dias: 0,
        emDia: 0,
        semPlano: 0,
      }
    );
  }, [enrichedRows]);

  const handleSelectEquipment = (id) => {
    setEquipmentId(id);
    const found = maintenanceByEquipmentId.get(Number(id));
    setUltimaManutencao(found?.ultima_manutencao || '');
    setPeriodicidadeDias(found?.periodicidade_dias || 30);
    setObservacao(found?.observacao || '');
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!equipmentId) {
      alert('Selecione um equipamento');
      return;
    }

    try {
      setSaving(true);
      upsertManutencaoEquipamento({
        equipamento_id: Number(equipmentId),
        ultima_manutencao: ultimaManutencao,
        periodicidade_dias: Number(periodicidadeDias) || 30,
        observacao,
        forceGlobal: isFilialMode,
      });
      alert('Plano de manutenção salvo com sucesso!');
    } catch (error) {
      alert(error.message || 'Falha ao salvar manutenção');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="maintenance-page">
      <div className="maintenance-header">
        <h1>Manutenção de Ferramentas e Equipamentos</h1>
        <p>
          {isFilialMode
            ? 'Módulo Filial: manutenção vinculada aos equipamentos cadastrados no estoque da Filial'
            : `Obra atual: ${obraAtiva ? `${obraAtiva.codigo} - ${obraAtiva.nome}` : 'Sem obra selecionada'}`}
        </p>
      </div>

      <div className="maintenance-grid">
        <section className="maintenance-card">
          <h2>Registrar / Atualizar Manutenção</h2>
          <form onSubmit={handleSubmit} className="maintenance-form">
            <label>
              Equipamento
              <select
                value={equipmentId}
                onChange={(e) => handleSelectEquipment(e.target.value)}
                required
              >
                <option value="">Selecione</option>
                {equipmentsSource.map((equip) => (
                  <option key={equip.id} value={equip.id}>
                    {equip.nome} ({equip.codigo || '-'} | Patrimônio: {equip.patrimonio || '-'})
                  </option>
                ))}
              </select>
            </label>

            <label>
              Última manutenção
              <input
                type="date"
                value={ultimaManutencao}
                onChange={(e) => setUltimaManutencao(e.target.value)}
                required
              />
            </label>

            <label>
              Periodicidade (dias)
              <input
                type="number"
                min="1"
                value={periodicidadeDias}
                onChange={(e) => setPeriodicidadeDias(e.target.value)}
                required
              />
            </label>

            <label>
              Observação técnica
              <textarea
                rows="3"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Ex.: trocar rolamento, lubrificar engrenagens, calibração"
              />
            </label>

            <button type="submit" className="btn-primary" disabled={saving}>
              {saving ? 'Salvando...' : 'Salvar manutenção'}
            </button>
          </form>
        </section>

        <section className="maintenance-card">
          <h2>Sugestões de gestão de manutenção</h2>
          <ul className="maintenance-tips">
            <li>Padronize checklist por tipo de equipamento (visual, limpeza, lubrificação e segurança).</li>
            <li>Classifique criticidade: alta (parada de obra), média (impacto parcial), baixa (apoio).</li>
            <li>Use gatilho por uso: horas de operação ou ciclos, além da periodicidade por dias.</li>
            <li>Registre causa raiz de falhas para reduzir reincidência e custo de reposição.</li>
            <li>Mantenha peças de reposição críticas em estoque mínimo (correias, rolamentos, escovas).</li>
            <li>Planeje janelas de manutenção fora de picos de produção para não impactar cronograma.</li>
            <li>Monitore indicadores: % manutenção preventiva, MTBF e backlog de manutenção.</li>
          </ul>
        </section>
      </div>

      <section className="maintenance-kpis" aria-label="Indicadores de manutenção">
        <div className="maintenance-kpi-card kpi-danger">
          <span className="kpi-label">Vencidas</span>
          <strong className="kpi-value">{kpis.vencidas}</strong>
        </div>
        <div className="maintenance-kpi-card kpi-warning">
          <span className="kpi-label">Vencendo em 7 dias</span>
          <strong className="kpi-value">{kpis.vencendo7Dias}</strong>
        </div>
        <div className="maintenance-kpi-card kpi-ok">
          <span className="kpi-label">Em dia</span>
          <strong className="kpi-value">{kpis.emDia}</strong>
        </div>
        <div className="maintenance-kpi-card kpi-muted">
          <span className="kpi-label">Sem plano</span>
          <strong className="kpi-value">{kpis.semPlano}</strong>
        </div>
      </section>

      <section className="maintenance-card">
        <h2>Plano de manutenção (próximos vencimentos)</h2>
        {enrichedRows.length === 0 ? (
          <p>Nenhum equipamento cadastrado.</p>
        ) : (
          <table className="maintenance-table">
            <thead>
              <tr>
                <th>Equipamento</th>
                <th className="maintenance-col-codigo">Código</th>
                <th className="maintenance-col-patrimonio">Patrimônio</th>
                <th>Última manutenção</th>
                <th>Próxima manutenção</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {enrichedRows.map((row) => {
                const due = row.nextDays;
                const status = due === null
                  ? 'Sem plano'
                  : due < 0
                    ? `Atrasada (${Math.abs(due)} dia(s))`
                    : due === 0
                      ? 'Vence hoje'
                      : `Em ${due} dia(s)`;

                const className = due === null
                  ? 'status-muted'
                  : due < 0
                    ? 'status-danger'
                    : due <= 7
                      ? 'status-warning'
                      : 'status-ok';

                return (
                  <tr key={row.id}>
                    <td>{row.nome}</td>
                    <td className="maintenance-col-codigo">{row.codigo || '-'}</td>
                    <td className="maintenance-col-patrimonio">{row.patrimonio || '-'}</td>
                    <td>{formatDate(row.maintenance?.ultima_manutencao)}</td>
                    <td>{formatDate(row.maintenance?.proxima_manutencao)}</td>
                    <td><span className={className}>{status}</span></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>
    </div>
  );
}

import React, { useState } from 'react';
import './QualityControl.css';

const QualityControl = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [inspections, setInspections] = useState([
    { id: 1, type: 'Concreto', location: 'Bloco A - Piso 3', date: '2026-02-15', status: 'Aprovado', responsible: 'João Silva' },
    { id: 2, type: 'Estrutura', location: 'Bloco B - Piso 2', date: '2026-02-14', status: 'Pendente', responsible: 'Maria Santos' },
    { id: 3, type: 'Revestimento', location: 'Bloco A - Fachada', date: '2026-02-13', status: 'Reprovado', responsible: 'Carlos Souza' }
  ]);
  
  const [nonConformities, setNonConformities] = useState([
    { id: 1, title: 'Fissura na laje', severity: 'Alta', location: 'Bloco A - Piso 2', date: '2026-02-14', status: 'Em Correção' },
    { id: 2, title: 'Impermeabilização inadequada', severity: 'Média', location: 'Bloco B - Subsolo', date: '2026-02-12', status: 'Aberta' },
    { id: 3, title: 'Acabamento fora do padrão', severity: 'Baixa', location: 'Bloco A - Piso 1', date: '2026-02-10', status: 'Resolvida' }
  ]);

  const [databookDocs, setDatabookDocs] = useState([
    { id: 1, category: 'Estrutura', title: 'Laudo Estrutural - Fundação', date: '2026-01-15', status: 'Aprovado' },
    { id: 2, category: 'Instalações', title: 'Projeto Hidráulico - As Built', date: '2026-01-20', status: 'Revisão' },
    { id: 3, category: 'Certificados', title: 'Certificado de Concreto - Lote 05', date: '2026-02-10', status: 'Aprovado' },
    { id: 4, category: 'Ensaios', title: 'Ensaio de Impermeabilização', date: '2026-02-12', status: 'Aprovado' }
  ]);

  const [showInspectionModal, setShowInspectionModal] = useState(false);
  const [showNCModal, setShowNCModal] = useState(false);
  const [showDatabookModal, setShowDatabookModal] = useState(false);

  const getStatusColor = (status) => {
    switch (status.toLowerCase()) {
      case 'aprovado': return 'status-approved';
      case 'pendente': return 'status-pending';
      case 'reprovado': return 'status-rejected';
      case 'em correção': return 'status-correcting';
      case 'aberta': return 'status-open';
      case 'resolvida': return 'status-resolved';
      case 'revisão': return 'status-review';
      default: return 'status-default';
    }
  };

  const getSeverityColor = (severity) => {
    switch (severity.toLowerCase()) {
      case 'alta': return 'severity-high';
      case 'média': return 'severity-medium';
      case 'baixa': return 'severity-low';
      default: return 'severity-default';
    }
  };

  const renderDashboard = () => (
    <div className="quality-dashboard">
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon" style={{backgroundColor: '#10b981'}}>📋</div>
          <div className="stat-info">
            <h3>Total de Inspeções</h3>
            <p className="stat-value">{inspections.length}</p>
            <span className="stat-detail">Este mês</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{backgroundColor: '#f59e0b'}}>⚠️</div>
          <div className="stat-info">
            <h3>Não-Conformidades</h3>
            <p className="stat-value">{nonConformities.filter(nc => nc.status !== 'Resolvida').length}</p>
            <span className="stat-detail">Abertas/Em correção</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{backgroundColor: '#3b82f6'}}>📁</div>
          <div className="stat-info">
            <h3>Documentos Databook</h3>
            <p className="stat-value">{databookDocs.length}</p>
            <span className="stat-detail">Total cadastrado</span>
          </div>
        </div>
        <div className="stat-card">
          <div className="stat-icon" style={{backgroundColor: '#22c55e'}}>✓</div>
          <div className="stat-info">
            <h3>Taxa de Aprovação</h3>
            <p className="stat-value">85%</p>
            <span className="stat-detail">Últimas 30 inspeções</span>
          </div>
        </div>
      </div>

      <div className="quality-charts">
        <div className="chart-card">
          <h3>Inspeções por Status</h3>
          <div className="chart-placeholder">
            <div className="chart-bar" style={{height: '60%', backgroundColor: '#10b981'}}>
              <span>Aprovado (60%)</span>
            </div>
            <div className="chart-bar" style={{height: '25%', backgroundColor: '#f59e0b'}}>
              <span>Pendente (25%)</span>
            </div>
            <div className="chart-bar" style={{height: '15%', backgroundColor: '#ef4444'}}>
              <span>Reprovado (15%)</span>
            </div>
          </div>
        </div>
        <div className="chart-card">
          <h3>Não-Conformidades por Severidade</h3>
          <div className="severity-stats">
            <div className="severity-item">
              <span className="severity-badge severity-high">Alta</span>
              <span className="severity-count">3</span>
            </div>
            <div className="severity-item">
              <span className="severity-badge severity-medium">Média</span>
              <span className="severity-count">5</span>
            </div>
            <div className="severity-item">
              <span className="severity-badge severity-low">Baixa</span>
              <span className="severity-count">2</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );

  const renderInspections = () => (
    <div className="quality-section">
      <div className="section-header">
        <h2>Inspeções de Qualidade</h2>
        <button className="btn-primary" onClick={() => setShowInspectionModal(true)}>
          + Nova Inspeção
        </button>
      </div>
      <div className="table-container">
        <table className="quality-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Tipo</th>
              <th>Local</th>
              <th>Data</th>
              <th>Responsável</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {inspections.map(inspection => (
              <tr key={inspection.id}>
                <td>#{inspection.id}</td>
                <td>{inspection.type}</td>
                <td>{inspection.location}</td>
                <td>{new Date(inspection.date).toLocaleDateString('pt-BR')}</td>
                <td>{inspection.responsible}</td>
                <td>
                  <span className={`status-badge ${getStatusColor(inspection.status)}`}>
                    {inspection.status}
                  </span>
                </td>
                <td>
                  <button className="btn-icon" title="Ver Detalhes">👁️</button>
                  <button className="btn-icon" title="Editar">✏️</button>
                  <button className="btn-icon" title="Imprimir">🖨️</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderNonConformities = () => (
    <div className="quality-section">
      <div className="section-header">
        <h2>Não-Conformidades</h2>
        <button className="btn-primary" onClick={() => setShowNCModal(true)}>
          + Registrar NC
        </button>
      </div>
      <div className="table-container">
        <table className="quality-table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Título</th>
              <th>Severidade</th>
              <th>Local</th>
              <th>Data Abertura</th>
              <th>Status</th>
              <th>Ações</th>
            </tr>
          </thead>
          <tbody>
            {nonConformities.map(nc => (
              <tr key={nc.id}>
                <td>NC-{nc.id.toString().padStart(3, '0')}</td>
                <td>{nc.title}</td>
                <td>
                  <span className={`severity-badge ${getSeverityColor(nc.severity)}`}>
                    {nc.severity}
                  </span>
                </td>
                <td>{nc.location}</td>
                <td>{new Date(nc.date).toLocaleDateString('pt-BR')}</td>
                <td>
                  <span className={`status-badge ${getStatusColor(nc.status)}`}>
                    {nc.status}
                  </span>
                </td>
                <td>
                  <button className="btn-icon" title="Ver Detalhes">👁️</button>
                  <button className="btn-icon" title="Ações Corretivas">🔧</button>
                  <button className="btn-icon" title="Anexos">📎</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderDatabook = () => (
    <div className="quality-section">
      <div className="section-header">
        <h2>Databook - Documentação Técnica</h2>
        <button className="btn-primary" onClick={() => setShowDatabookModal(true)}>
          + Adicionar Documento
        </button>
      </div>
      <div className="databook-filters">
        <select className="filter-select">
          <option value="">Todas as Categorias</option>
          <option value="estrutura">Estrutura</option>
          <option value="instalacoes">Instalações</option>
          <option value="certificados">Certificados</option>
          <option value="ensaios">Ensaios</option>
          <option value="projetos">Projetos</option>
        </select>
        <input type="text" placeholder="Buscar documento..." className="search-input" />
      </div>
      <div className="databook-grid">
        {databookDocs.map(doc => (
          <div key={doc.id} className="databook-card">
            <div className="databook-icon">📄</div>
            <div className="databook-info">
              <span className="databook-category">{doc.category}</span>
              <h4>{doc.title}</h4>
              <div className="databook-meta">
                <span>📅 {new Date(doc.date).toLocaleDateString('pt-BR')}</span>
                <span className={`status-badge ${getStatusColor(doc.status)}`}>
                  {doc.status}
                </span>
              </div>
            </div>
            <div className="databook-actions">
              <button className="btn-icon" title="Visualizar">👁️</button>
              <button className="btn-icon" title="Download">⬇️</button>
              <button className="btn-icon" title="Compartilhar">📤</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderQualityPlan = () => (
    <div className="quality-section">
      <div className="section-header">
        <h2>Plano de Qualidade da Obra</h2>
        <button className="btn-primary">Editar Plano</button>
      </div>
      <div className="quality-plan-content">
        <div className="plan-section">
          <h3>Objetivos de Qualidade</h3>
          <ul>
            <li>Garantir conformidade com normas técnicas (NBR, ABNT)</li>
            <li>Alcançar taxa de aprovação de 95% nas inspeções</li>
            <li>Reduzir não-conformidades em 30%</li>
            <li>Manter documentação completa e organizada</li>
          </ul>
        </div>
        <div className="plan-section">
          <h3>Processos de Inspeção</h3>
          <ul>
            <li>Inspeção de recebimento de materiais</li>
            <li>Verificação de execução de serviços</li>
            <li>Ensaios de controle tecnológico</li>
            <li>Inspeção final de entrega</li>
          </ul>
        </div>
        <div className="plan-section">
          <h3>Responsabilidades</h3>
          <ul>
            <li>Coordenador de Qualidade: Supervisão geral</li>
            <li>Engenheiros: Inspeções técnicas</li>
            <li>Mestres de Obra: Verificações diárias</li>
            <li>Laboratorista: Ensaios e análises</li>
          </ul>
        </div>
      </div>
    </div>
  );

  const renderTests = () => (
    <div className="quality-section">
      <div className="section-header">
        <h2>Ensaios e Testes</h2>
        <button className="btn-primary">+ Novo Ensaio</button>
      </div>
      <div className="tests-grid">
        <div className="test-card">
          <h4>Ensaio de Concreto</h4>
          <p>Resistência à Compressão</p>
          <div className="test-info">
            <span>📅 15/02/2026</span>
            <span className="status-badge status-approved">Aprovado</span>
          </div>
        </div>
        <div className="test-card">
          <h4>Ensaio de Solo</h4>
          <p>Compactação e CBR</p>
          <div className="test-info">
            <span>📅 12/02/2026</span>
            <span className="status-badge status-pending">Pendente</span>
          </div>
        </div>
        <div className="test-card">
          <h4>Teste de Estanqueidade</h4>
          <p>Sistema Hidráulico</p>
          <div className="test-info">
            <span>📅 10/02/2026</span>
            <span className="status-badge status-approved">Aprovado</span>
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="quality-control">
      <div className="quality-header">
        <h1>Controle de Qualidade</h1>
        <p>Gestão da qualidade, inspeções e databook da obra</p>
      </div>

      <div className="quality-tabs">
        <button 
          className={activeTab === 'dashboard' ? 'tab-active' : ''}
          onClick={() => setActiveTab('dashboard')}
        >
          📊 Dashboard
        </button>
        <button 
          className={activeTab === 'inspections' ? 'tab-active' : ''}
          onClick={() => setActiveTab('inspections')}
        >
          📋 Inspeções
        </button>
        <button 
          className={activeTab === 'nonconformities' ? 'tab-active' : ''}
          onClick={() => setActiveTab('nonconformities')}
        >
          ⚠️ Não-Conformidades
        </button>
        <button 
          className={activeTab === 'databook' ? 'tab-active' : ''}
          onClick={() => setActiveTab('databook')}
        >
          📁 Databook
        </button>
        <button 
          className={activeTab === 'plan' ? 'tab-active' : ''}
          onClick={() => setActiveTab('plan')}
        >
          📝 Plano de Qualidade
        </button>
        <button 
          className={activeTab === 'tests' ? 'tab-active' : ''}
          onClick={() => setActiveTab('tests')}
        >
          🔬 Ensaios
        </button>
      </div>

      <div className="quality-content">
        {activeTab === 'dashboard' && renderDashboard()}
        {activeTab === 'inspections' && renderInspections()}
        {activeTab === 'nonconformities' && renderNonConformities()}
        {activeTab === 'databook' && renderDatabook()}
        {activeTab === 'plan' && renderQualityPlan()}
        {activeTab === 'tests' && renderTests()}
      </div>
    </div>
  );
};

export default QualityControl;

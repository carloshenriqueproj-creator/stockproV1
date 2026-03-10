import React, { useState } from 'react';
import './RDO.css';

const RDO = () => {
  const [selectedWork, setSelectedWork] = useState(null);
  const [activeView, setActiveView] = useState('obras'); // obras, panorama, rdos, novo-rdo
  const [rdoList, setRdoList] = useState([
    { id: 1, date: '2026-02-16', work: 'Edifício Residencial Horizonte', weather: 'Ensolarado', temp: '28°C', status: 'Finalizado' },
    { id: 2, date: '2026-02-15', work: 'Edifício Residencial Horizonte', weather: 'Parcialmente Nublado', temp: '26°C', status: 'Finalizado' },
    { id: 3, date: '2026-02-14', work: 'Edifício Residencial Horizonte', weather: 'Nublado', temp: '24°C', status: 'Finalizado' },
    { id: 4, date: '2026-02-13', work: 'Edifício Residencial Horizonte', weather: 'Chuvoso', temp: '22°C', status: 'Finalizado' },
  ]);

  // Estados para o formulário RDO
  const [maoDeObra, setMaoDeObra] = useState([
    { id: 1, nome: 'Coordenador de Obras', tipo: 'Mão de Obra Indireta', quantidade: 1 },
    { id: 2, nome: 'Encarregador', tipo: 'Mão de Obra Direta', quantidade: 1 },
    { id: 3, nome: 'Ajudante Elétrica', tipo: 'Mão de Obra Direta', quantidade: 1 },
    { id: 4, nome: 'Encarregador', tipo: 'Terceiros', quantidade: 4 },
  ]);

  const [equipamentos, setEquipamentos] = useState([
    { id: 1, nome: 'Container', quantidade: 1 },
    { id: 2, nome: 'PTA Tesoura Elétrica 08m', quantidade: 2 },
    { id: 3, nome: 'Carro', quantidade: 1 },
    { id: 4, nome: 'PTA Articulada Diesel 15m', quantidade: 1 },
  ]);

  const [atividades, setAtividades] = useState([
    { id: 1, descricao: 'INSTALAÇÃO DE ILUMINAÇÃO PROVISÓRIA', progresso: 0, status: 'Em andamento' },
  ]);

  const [fotos, setFotos] = useState([]);
  const [climaManha, setClimaManha] = useState('nublado');
  const [climaTarde, setClimaTarde] = useState('nublado');
  const [climaNoite, setClimaNoite] = useState('');
  const [condicaoManha, setCondicaoManha] = useState('praticavel');
  const [condicaoTarde, setCondicaoTarde] = useState('praticavel');
  const [condicaoNoite, setCondicaoNoite] = useState('praticavel');

  const [obras, setObras] = useState([
    {
      id: 1,
      nome: 'Edifício Residencial Horizonte',
      endereco: 'Av. Principal, 1500 - Centro',
      inicio: '2025-06-01',
      previsaoTermino: '2027-03-30',
      status: 'Em Andamento',
      progresso: 45,
      responsavel: 'Eng. João Silva',
      rdosCount: 254,
      lastRdo: '2026-02-16'
    },
    {
      id: 2,
      nome: 'Galpão Industrial TechPark',
      endereco: 'Rod. BR-101, Km 245 - Distrito Industrial',
      inicio: '2025-09-15',
      previsaoTermino: '2026-08-30',
      status: 'Em Andamento',
      progresso: 68,
      responsavel: 'Eng. Maria Santos',
      rdosCount: 152,
      lastRdo: '2026-02-15'
    },
    {
      id: 3,
      nome: 'Condomínio Residencial Parque das Flores',
      endereco: 'Rua das Acácias, 850 - Jardim Primavera',
      inicio: '2024-03-10',
      previsaoTermino: '2026-12-20',
      status: 'Em Andamento',
      progresso: 82,
      responsavel: 'Eng. Carlos Mendes',
      rdosCount: 620,
      lastRdo: '2026-02-16'
    },
  ]);

  const handleSelectWork = (obra) => {
    setSelectedWork(obra);
    setActiveView('panorama');
  };

  const renderObrasView = () => (
    <div className="rdo-obras-view">
      <div className="rdo-view-header">
        <h2>Minhas Obras</h2>
        <button className="btn-primary">+ Nova Obra</button>
      </div>
      
      <div className="obras-grid">
        {obras.map((obra) => (
          <div key={obra.id} className="obra-card" onClick={() => handleSelectWork(obra)}>
            <div className="obra-card-header">
              <h3>{obra.nome}</h3>
              <span className={`obra-status ${obra.status.toLowerCase().replace(' ', '-')}`}>
                {obra.status}
              </span>
            </div>
            <div className="obra-card-body">
              <div className="obra-info">
                <span className="info-label">📍 Endereço:</span>
                <span className="info-value">{obra.endereco}</span>
              </div>
              <div className="obra-info">
                <span className="info-label">👷 Responsável:</span>
                <span className="info-value">{obra.responsavel}</span>
              </div>
              <div className="obra-info">
                <span className="info-label">📅 Início:</span>
                <span className="info-value">{new Date(obra.inicio).toLocaleDateString('pt-BR')}</span>
              </div>
              <div className="obra-info">
                <span className="info-label">🏁 Previsão:</span>
                <span className="info-value">{new Date(obra.previsaoTermino).toLocaleDateString('pt-BR')}</span>
              </div>
              <div className="obra-info">
                <span className="info-label">📝 RDOs:</span>
                <span className="info-value">{obra.rdosCount} registros</span>
              </div>
              <div className="obra-info">
                <span className="info-label">📆 Último RDO:</span>
                <span className="info-value">{new Date(obra.lastRdo).toLocaleDateString('pt-BR')}</span>
              </div>
            </div>
            <div className="obra-card-footer">
              <div className="progress-info">
                <span>Progresso: {obra.progresso}%</span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${obra.progresso}%` }}></div>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );

  const renderPanoramaView = () => {
    if (!selectedWork) return null;

    return (
      <div className="rdo-panorama-view">
        <div className="panorama-header">
          <button className="btn-back" onClick={() => setActiveView('obras')}>
            ← Voltar para Obras
          </button>
          <h2>{selectedWork.nome}</h2>
        </div>

        <div className="panorama-tabs">
          <button 
            className={activeView === 'panorama' ? 'tab-active' : ''}
            onClick={() => setActiveView('panorama')}
          >
            📊 Visão Geral
          </button>
          <button 
            className={activeView === 'rdos' ? 'tab-active' : ''}
            onClick={() => setActiveView('rdos')}
          >
            📝 RDOs
          </button>
          <button 
            className={activeView === 'novo-rdo' ? 'tab-active' : ''}
            onClick={() => setActiveView('novo-rdo')}
          >
            ➕ Novo RDO
          </button>
        </div>

        {activeView === 'panorama' && (
          <div className="panorama-content">
            <div className="panorama-stats">
              <div className="stat-box">
                <div className="stat-icon" style={{backgroundColor: '#3b82f6'}}>📝</div>
                <div className="stat-details">
                  <h4>Total de RDOs</h4>
                  <p className="stat-number">{selectedWork.rdosCount}</p>
                  <span className="stat-label">Registros realizados</span>
                </div>
              </div>
              <div className="stat-box">
                <div className="stat-icon" style={{backgroundColor: '#10b981'}}>✓</div>
                <div className="stat-details">
                  <h4>Progresso da Obra</h4>
                  <p className="stat-number">{selectedWork.progresso}%</p>
                  <span className="stat-label">Concluído</span>
                </div>
              </div>
              <div className="stat-box">
                <div className="stat-icon" style={{backgroundColor: '#f59e0b'}}>👷</div>
                <div className="stat-details">
                  <h4>Equipe Atual</h4>
                  <p className="stat-number">42</p>
                  <span className="stat-label">Funcionários</span>
                </div>
              </div>
              <div className="stat-box">
                <div className="stat-icon" style={{backgroundColor: '#ef4444'}}>⏱️</div>
                <div className="stat-details">
                  <h4>Dias Restantes</h4>
                  <p className="stat-number">408</p>
                  <span className="stat-label">Até o prazo final</span>
                </div>
              </div>
            </div>

            <div className="panorama-info-grid">
              <div className="info-card">
                <h3>Informações da Obra</h3>
                <div className="info-list">
                  <div className="info-item">
                    <span className="info-key">Endereço:</span>
                    <span className="info-val">{selectedWork.endereco}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-key">Responsável:</span>
                    <span className="info-val">{selectedWork.responsavel}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-key">Data de Início:</span>
                    <span className="info-val">{new Date(selectedWork.inicio).toLocaleDateString('pt-BR')}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-key">Previsão de Término:</span>
                    <span className="info-val">{new Date(selectedWork.previsaoTermino).toLocaleDateString('pt-BR')}</span>
                  </div>
                  <div className="info-item">
                    <span className="info-key">Status:</span>
                    <span className="info-val">
                      <span className={`badge-status ${selectedWork.status.toLowerCase().replace(' ', '-')}`}>
                        {selectedWork.status}
                      </span>
                    </span>
                  </div>
                </div>
              </div>

              <div className="info-card">
                <h3>Últimas Atividades</h3>
                <div className="activity-list">
                  <div className="activity-item">
                    <span className="activity-date">16/02/2026</span>
                    <span className="activity-desc">RDO #254 registrado</span>
                  </div>
                  <div className="activity-item">
                    <span className="activity-date">15/02/2026</span>
                    <span className="activity-desc">Inspeção de qualidade realizada</span>
                  </div>
                  <div className="activity-item">
                    <span className="activity-date">14/02/2026</span>
                    <span className="activity-desc">Material recebido - Lote #45</span>
                  </div>
                  <div className="activity-item">
                    <span className="activity-date">13/02/2026</span>
                    <span className="activity-desc">Reunião de alinhamento</span>
                  </div>
                </div>
              </div>
            </div>

            <div className="panorama-weather">
              <h3>Condições Climáticas Recentes</h3>
              <div className="weather-grid">
                <div className="weather-day">
                  <span className="weather-icon">☀️</span>
                  <span className="weather-date">16/02</span>
                  <span className="weather-temp">28°C</span>
                  <span className="weather-desc">Ensolarado</span>
                </div>
                <div className="weather-day">
                  <span className="weather-icon">⛅</span>
                  <span className="weather-date">15/02</span>
                  <span className="weather-temp">26°C</span>
                  <span className="weather-desc">Parc. Nublado</span>
                </div>
                <div className="weather-day">
                  <span className="weather-icon">☁️</span>
                  <span className="weather-date">14/02</span>
                  <span className="weather-temp">24°C</span>
                  <span className="weather-desc">Nublado</span>
                </div>
                <div className="weather-day">
                  <span className="weather-icon">🌧️</span>
                  <span className="weather-date">13/02</span>
                  <span className="weather-temp">22°C</span>
                  <span className="weather-desc">Chuvoso</span>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderRDOsView = () => {
    if (!selectedWork) return null;

    const workRdos = rdoList.filter(rdo => rdo.work === selectedWork.nome);

    return (
      <div className="rdo-list-view">
        <div className="rdo-list-header">
          <h3>RDOs - {selectedWork.nome}</h3>
          <div className="rdo-filters">
            <input type="date" className="filter-input" placeholder="Data inicial" />
            <input type="date" className="filter-input" placeholder="Data final" />
            <button className="btn-filter">🔍 Filtrar</button>
          </div>
        </div>

        <div className="rdo-table-container">
          <table className="rdo-table">
            <thead>
              <tr>
                <th>ID</th>
                <th>Data</th>
                <th>Clima</th>
                <th>Temperatura</th>
                <th>Status</th>
                <th>Ações</th>
              </tr>
            </thead>
            <tbody>
              {workRdos.map((rdo) => (
                <tr key={rdo.id}>
                  <td>#{rdo.id.toString().padStart(3, '0')}</td>
                  <td>{new Date(rdo.date).toLocaleDateString('pt-BR')}</td>
                  <td>{rdo.weather}</td>
                  <td>{rdo.temp}</td>
                  <td>
                    <span className="badge-status finalizado">{rdo.status}</span>
                  </td>
                  <td>
                    <button className="btn-icon" title="Visualizar">👁️</button>
                    <button className="btn-icon" title="Editar">✏️</button>
                    <button className="btn-icon" title="PDF">📄</button>
                    <button className="btn-icon" title="Excluir">🗑️</button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderNovoRDOView = () => {
    if (!selectedWork) return null;

    return (
      <div className="novo-rdo-view">
        <div className="rdo-title-section">
          <h2>📋 RELATÓRIO DIÁRIO DE OBRA (RDO)</h2>
          <div className="obra-info-badge">
            <strong>{selectedWork.nome}</strong>
            <span className="obra-codigo">Código: #{selectedWork.id}</span>
          </div>
        </div>

        <form className="rdo-form-professional">
          {/* CABEÇALHO DO RDO */}
          <div className="form-section-professional">
            <div className="section-header">
              <span className="section-icon">📅</span>
              <h3>INFORMAÇÕES DO RELATÓRIO</h3>
            </div>
            <div className="form-row">
              <div className="form-col-3">
                <label className="required-label">Data do RDO</label>
                <input type="date" defaultValue={new Date().toISOString().split('T')[0]} required className="input-professional" />
              </div>
              <div className="form-col-3">
                <label>Dia da Semana</label>
                <select className="input-professional">
                  <option>Segunda-feira</option>
                  <option>Terça-feira</option>
                  <option>Quarta-feira</option>
                  <option>Quinta-feira</option>
                  <option>Sexta-feira</option>
                  <option>Sábado</option>
                  <option>Domingo</option>
                </select>
              </div>
              <div className="form-col-3">
                <label>Nº do RDO</label>
                <input type="text" defaultValue="#001/2026" readOnly className="input-professional input-readonly" />
              </div>
            </div>
            <div className="form-row">
              <div className="form-col-2">
                <label className="required-label">Horário de Início</label>
                <input type="time" defaultValue="07:00" required className="input-professional" />
              </div>
              <div className="form-col-2">
                <label className="required-label">Horário de Término</label>
                <input type="time" defaultValue="17:00" required className="input-professional" />
              </div>
            </div>
          </div>

          {/* CONDIÇÕES METEOROLÓGICAS */}
          <div className="form-section-professional">
            <div className="section-header">
              <span className="section-icon">🌤️</span>
              <h3>CONDIÇÕES METEOROLÓGICAS</h3>
            </div>
            <div className="form-row">
              <div className="form-col-2">
                <label className="required-label">Condição Climática - Manhã</label>
                <select required className="input-professional">
                  <option value="">Selecione...</option>
                  <option value="sol">☀️ Sol</option>
                  <option value="parcialmente-nublado">⛅ Parcialmente Nublado</option>
                  <option value="nublado">☁️ Nublado</option>
                  <option value="chuva-leve">🌧️ Chuva Leve</option>
                  <option value="chuva-forte">⛈️ Chuva Forte</option>
                  <option value="tempestade">🌩️ Tempestade</option>
                </select>
              </div>
              <div className="form-col-2">
                <label className="required-label">Condição Climática - Tarde</label>
                <select required className="input-professional">
                  <option value="">Selecione...</option>
                  <option value="sol">☀️ Sol</option>
                  <option value="parcialmente-nublado">⛅ Parcialmente Nublado</option>
                  <option value="nublado">☁️ Nublado</option>
                  <option value="chuva-leve">🌧️ Chuva Leve</option>
                  <option value="chuva-forte">⛈️ Chuva Forte</option>
                  <option value="tempestade">🌩️ Tempestade</option>
                </select>
              </div>
            </div>
            <div className="form-row">
              <div className="form-col-2">
                <label>Temperatura Mínima (°C)</label>
                <input type="number" placeholder="Ex: 18" className="input-professional" />
              </div>
              <div className="form-col-2">
                <label>Temperatura Máxima (°C)</label>
                <input type="number" placeholder="Ex: 28" className="input-professional" />
              </div>
            </div>
            <div className="form-checkbox-group">
              <label className="checkbox-professional">
                <input type="checkbox" />
                <span>Houve paralisação ou prejuízo nos serviços devido às condições climáticas</span>
              </label>
            </div>
            <div className="form-row">
              <div className="form-col-1">
                <label>Impacto das Condições Climáticas</label>
                <textarea rows="2" placeholder="Se houve impacto, descreva os serviços afetados e o tempo de paralisação..." className="input-professional"></textarea>
              </div>
            </div>
          </div>

          {/* EFETIVO NO CANTEIRO */}
          <div className="form-section-professional">
            <div className="section-header">
              <span className="section-icon">👷</span>
              <h3>EFETIVO NO CANTEIRO DE OBRAS</h3>
            </div>
            <div className="efetivo-table-professional">
              <table>
                <thead>
                  <tr>
                    <th>Categoria</th>
                    <th style={{width: '120px'}}>Quantidade</th>
                    <th>Função / Especialidade</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td><strong>Funcionários Próprios</strong></td>
                    <td><input type="number" min="0" defaultValue="0" className="input-small-professional" /></td>
                    <td><input type="text" placeholder="Ex: Pedreiros (3), Serventes (2), Encarregado (1)" className="input-professional" /></td>
                  </tr>
                  <tr>
                    <td><strong>Terceirizados / Subempreiteiros</strong></td>
                    <td><input type="number" min="0" defaultValue="0" className="input-small-professional" /></td>
                    <td><input type="text" placeholder="Ex: Eletricista - Empresa XYZ (2), Encanador (1)" className="input-professional" /></td>
                  </tr>
                  <tr>
                    <td><strong>Estagiários / Aprendizes</strong></td>
                    <td><input type="number" min="0" defaultValue="0" className="input-small-professional" /></td>
                    <td><input type="text" placeholder="Ex: Estagiário de Engenharia Civil (1)" className="input-professional" /></td>
                  </tr>
                  <tr>
                    <td><strong>Visitantes / Fiscalização</strong></td>
                    <td><input type="number" min="0" defaultValue="0" className="input-small-professional" /></td>
                    <td><input type="text" placeholder="Nome, empresa e motivo da visita" className="input-professional" /></td>
                  </tr>
                </tbody>
              </table>
            </div>
            <div className="form-row" style={{marginTop: '15px'}}>
              <div className="form-col-1">
                <label>Observações sobre o Efetivo</label>
                <textarea rows="2" placeholder="Ausências, atrasos, novos colaboradores, treinamentos realizados, etc." className="input-professional"></textarea>
              </div>
            </div>
          </div>

          {/* EQUIPAMENTOS E FERRAMENTAS */}
          <div className="form-section-professional">
            <div className="section-header">
              <span className="section-icon">🚜</span>
              <h3>EQUIPAMENTOS, MÁQUINAS E FERRAMENTAS</h3>
            </div>
            <div className="form-row">
              <div className="form-col-1">
                <label>Equipamentos e Ferramentas Utilizados</label>
                <textarea rows="3" placeholder="Liste todos os equipamentos utilizados:&#10;• Betoneira 400L&#10;• Andaimes metálicos&#10;• Serra circular&#10;• Compactador de solo&#10;• Martelo rompedor" className="input-professional"></textarea>
              </div>
            </div>
            <div className="form-row">
              <div className="form-col-1">
                <label>Veículos e Máquinas Pesadas</label>
                <textarea rows="2" placeholder="Ex: Caminhão basculante, Retroescavadeira CAT, Bomba de concreto, Guindaste" className="input-professional"></textarea>
              </div>
            </div>
            <div className="form-checkbox-group">
              <label className="checkbox-professional">
                <input type="checkbox" />
                <span>Houve problema ou falha em algum equipamento</span>
              </label>
            </div>
            <div className="form-row">
              <div className="form-col-1">
                <label>Descrição do Problema</label>
                <textarea rows="2" placeholder="Equipamento afetado, tipo de falha, tempo de paralisação e providências tomadas..." className="input-professional"></textarea>
              </div>
            </div>
          </div>

          {/* SERVIÇOS EXECUTADOS */}
          <div className="form-section-professional">
            <div className="section-header">
              <span className="section-icon">🔨</span>
              <h3>SERVIÇOS EXECUTADOS</h3>
            </div>
            <div className="form-row">
              <div className="form-col-1">
                <label className="required-label">Descrição Detalhada dos Serviços</label>
                <textarea 
                  rows="8"
                  required
                  placeholder="Descreva com detalhes todas as atividades executadas no dia:&#10;&#10;• Concretagem da laje do 2º pavimento - Blocos A e B (40m²)&#10;• Alvenaria de vedação - Pavimento térreo (80m²)&#10;• Instalação elétrica - Apartamentos 201, 202 e 203&#10;• Instalação hidráulica - Banheiros do 1º pavimento&#10;• Aplicação de reboco interno - Fachada norte (30m²)&#10;• Impermeabilização da caixa d'água superior&#10;• Colocação de piso cerâmico - Hall de entrada (15m²)" 
                  className="input-professional"
                ></textarea>
              </div>
            </div>
            <div className="form-row">
              <div className="form-col-2">
                <label>Local / Pavimento / Setor</label>
                <input type="text" placeholder="Ex: 1º Pavimento - Bloco B - Apartamentos" className="input-professional" />
              </div>
              <div className="form-col-2">
                <label>Percentual de Conclusão da Obra</label>
                <div className="input-with-icon">
                  <input type="number" min="0" max="100" placeholder="Ex: 65" className="input-professional" />
                  <span className="input-suffix">%</span>
                </div>
              </div>
            </div>
          </div>

          {/* CONTROLE DE MATERIAIS */}
          <div className="form-section-professional">
            <div className="section-header">
              <span className="section-icon">📦</span>
              <h3>CONTROLE DE MATERIAIS</h3>
            </div>
            <div className="materiais-subsection-professional">
              <h4 className="subsection-title">Materiais Recebidos no Dia</h4>
              <div className="form-row">
                <div className="form-col-1">
                  <textarea 
                    rows="4"
                    placeholder="Liste os materiais recebidos com quantidades, fornecedor e nº da nota fiscal:&#10;&#10;• 100 sacos de cimento CP-II (Fornecedor: CimentoX) - NF: 12345&#10;• 5m³ de areia média lavada (Fornecedor: Areia Boa)&#10;• 200m de cabo elétrico 4mm (Fornecedor: ElétricaTotal) - NF: 67890&#10;• 50 sacos de argamassa AC-II&#10;• 30 caixas de azulejo branco 30x30cm" 
                    className="input-professional"
                  ></textarea>
                </div>
              </div>
            </div>
            <div className="materiais-subsection-professional">
              <h4 className="subsection-title">Materiais Aplicados/Consumidos no Dia</h4>
              <div className="form-row">
                <div className="form-col-1">
                  <textarea 
                    rows="4"
                    placeholder="Liste os materiais consumidos nas atividades:&#10;&#10;• 80 sacos de cimento CP-II&#10;• 3m³ de areia média&#10;• 150m de cabo elétrico 4mm&#10;• 20 caixas de azulejo branco 30x30cm&#10;• 40 sacos de argamassa AC-II&#10;• 5kg de prego" 
                    className="input-professional"
                  ></textarea>
                </div>
              </div>
            </div>
            <div className="form-checkbox-group">
              <label className="checkbox-professional">
                <input type="checkbox" />
                <span>Houve falta de material que impactou o andamento da obra</span>
              </label>
            </div>
            <div className="form-row">
              <div className="form-col-1">
                <label>Descrição da Falta de Material</label>
                <textarea rows="2" placeholder="Qual material faltou? Impactou o cronograma? Providências tomadas?" className="input-professional"></textarea>
              </div>
            </div>
          </div>

          {/* OCORRÊNCIAS E EVENTOS */}
          <div className="form-section-professional">
            <div className="section-header">
              <span className="section-icon">⚠️</span>
              <h3>OCORRÊNCIAS E EVENTOS</h3>
            </div>
            <div className="form-row">
              <div className="form-col-1">
                <label>Acidentes ou Incidentes de Segurança</label>
                <textarea rows="2" placeholder="Registre qualquer acidente de trabalho, quase-acidente ou situação de risco identificada" className="input-professional"></textarea>
              </div>
            </div>
            <div className="form-row">
              <div className="form-col-1">
                <label>Problemas Técnicos ou Construtivos</label>
                <textarea rows="2" placeholder="Problemas encontrados na execução, divergências de projeto, incompatibilidades, etc." className="input-professional"></textarea>
              </div>
            </div>
            <div className="form-row">
              <div className="form-col-1">
                <label>Visitas técnicas, Reuniões e Inspeções</label>
                <textarea rows="2" placeholder="Registre visitas de clientes, fiscalização municipal, órgãos públicos, reuniões técnicas realizadas" className="input-professional"></textarea>
              </div>
            </div>
            <div className="form-row">
              <div className="form-col-1">
                <label>Outras Ocorrências Relevantes</label>
                <textarea rows="2" placeholder="Atrasos, interferências externas, reclamações de vizinhos, entregas fora do prazo, etc." className="input-professional"></textarea>
              </div>
            </div>
          </div>

          {/* REGISTRO FOTOGRÁFICO */}
          <div className="form-section-professional">
            <div className="section-header">
              <span className="section-icon">📸</span>
              <h3>REGISTRO FOTOGRÁFICO E VÍDEOS</h3>
            </div>
            <div className="upload-area-professional">
              <div className="upload-content">
                <div className="upload-icon-big">📷</div>
                <h4>Adicionar Fotos e Vídeos</h4>
                <p className="upload-description">Registre as atividades executadas, progresso da obra, antes/depois, etc.</p>
                <input type="file" multiple accept="image/*,video/*" id="rdo-fotos-prof" style={{display: 'none'}} />
                <label htmlFor="rdo-fotos-prof" className="btn-upload-prof">
                  📁 Selecionar Arquivos
                </label>
                <p className="upload-hint-prof">JPG, PNG, MP4 - Máximo 50MB por arquivo</p>
              </div>
            </div>
          </div>

          {/* OBSERVAÇÕES GERAIS */}
          <div className="form-section-professional">
            <div className="section-header">
              <span className="section-icon">📝</span>
              <h3>OBSERVAÇÕES GERAIS</h3>
            </div>
            <div className="form-row">
              <div className="form-col-1">
                <textarea 
                  rows="5"
                  placeholder="Adicione observações relevantes sobre o dia de trabalho:&#10;• Pontos de atenção para os próximos dias&#10;• Solicitações de materiais ou equipamentos&#10;• Previsão de serviços para o próximo dia&#10;• Informações adicionais importantes" 
                  className="input-professional"
                ></textarea>
              </div>
            </div>
          </div>

          {/* RESPONSÁVEIS E ASSINATURAS */}
          <div className="form-section-professional">
            <div className="section-header">
              <span className="section-icon">✍️</span>
              <h3>RESPONSÁVEIS E ASSINATURAS</h3>
            </div>
            <div className="responsaveis-grid-prof">
              <div className="responsavel-card-prof">
                <h4>Elaborado por</h4>
                <div className="form-group-prof">
                  <label>Nome Completo</label>
                  <input type="text" placeholder="Nome do Engenheiro / Mestre de Obras" className="input-professional" />
                </div>
                <div className="form-row-inline">
                  <div className="form-col-2">
                    <label>CREA / CAU / CPF</label>
                    <input type="text" placeholder="Nº do registro" className="input-professional" />
                  </div>
                  <div className="form-col-2">
                    <label>Data</label>
                    <input type="date" className="input-professional" defaultValue={new Date().toISOString().split('T')[0]} />
                  </div>
                </div>
              </div>

              <div className="responsavel-card-prof">
                <h4>Visto do Responsável Técnico</h4>
                <div className="form-group-prof">
                  <label>Nome Completo</label>
                  <input type="text" placeholder="Nome do RT da Obra" className="input-professional" />
                </div>
                <div className="form-row-inline">
                  <div className="form-col-2">
                    <label>CREA / CAU</label>
                    <input type="text" placeholder="Nº do registro" className="input-professional" />
                  </div>
                  <div className="form-col-2">
                    <label>Data</label>
                    <input type="date" className="input-professional" />
                  </div>
                </div>
              </div>

              <div className="responsavel-card-prof">
                <h4>Visto da Fiscalização (se houver)</h4>
                <div className="form-group-prof">
                  <label>Nome Completo</label>
                  <input type="text" placeholder="Nome do Fiscal" className="input-professional" />
                </div>
                <div className="form-row-inline">
                  <div className="form-col-2">
                    <label>Matrícula / CPF</label>
                    <input type="text" placeholder="Identificação" className="input-professional" />
                  </div>
                  <div className="form-col-2">
                    <label>Data</label>
                    <input type="date" className="input-professional" />
                  </div>
                </div>
              </div>
            </div>
            <div className="signature-notice">
              <p>ℹ️ <strong>Informação:</strong> As assinaturas digitais serão solicitadas após a finalização do RDO</p>
            </div>
          </div>

          {/* BOTÕES DE AÇÃO */}
          <div className="form-actions-professional">
            <button type="button" className="btn-cancel-prof" onClick={() => setActiveView('rdos')}>
              ❌ Cancelar
            </button>
            <button type="button" className="btn-draft-prof">
              💾 Salvar Rascunho
            </button>
            <button type="submit" className="btn-submit-prof">
              ✅ Finalizar e Enviar RDO
            </button>
          </div>
        </form>
      </div>
    );
  };

  return (
    <div className="rdo-container">
      <div className="rdo-header">
        <h1>RDO - Relatório Diário de Obra</h1>
        <p>Gestão completa dos relatórios diários de obra</p>
      </div>

      <div className="rdo-content">
        {activeView === 'obras' && renderObrasView()}
        {(activeView === 'panorama' || activeView === 'rdos' || activeView === 'novo-rdo') && (
          <>
            {renderPanoramaView()}
            {activeView === 'rdos' && renderRDOsView()}
            {activeView === 'novo-rdo' && renderNovoRDOView()}
          </>
        )}
      </div>
    </div>
  );
};

export default RDO;

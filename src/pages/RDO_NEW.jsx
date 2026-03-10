import React, { useState } from 'react';
import './RDO.css';

const RDO_DiarioDeObra = () => {
  const [selectedWork, setSelectedWork] = useState(null);
  const [activeTab, setActiveTab] = useState('detalhes');
  
  // Estados do formulário
  const [rdoData, setRdoData] = useState({
    numero: '160',
    data: '30/08/2025',
    diaSemana: 'Sábado',
    numeroContrato: '2413',
    prazoContratual: '345',
    prazoDecorrido: '223',
    prazoVencer: '122',
    entrada: '07:25',
    saida: '17:25',
    intervaloEntrada: '11:30',
    intervaloSaida: '12:30',
    hsTrabalh: '09:00'
  });

  const [climaData, setClimaData] = useState({
    manha: { periodo: true, tempo: 'nublado', condicao: 'praticavel' },
    tarde: { periodo: true, tempo: 'nublado', condicao: 'praticavel' },
    noite: { periodo: false, tempo: '', condicao: 'praticavel' },
    indicePluviometrico: ''
  });

  const [maoDeObra, setMaoDeObra] = useState([
    { id: 1, nome: 'Coordenador de Obras', tipo: 'Mão de Obra Indireta', quantidade: 1 },
    { id: 2, nome: 'Encarregador', tipo: 'Mão de Obra Direta', quantidade: 1 },
    { id: 3, nome: 'Ajudante Elétrica', tipo: 'Mão de Obra Direta', quantidade: 1 },
    { id: 4, nome: 'Encarregador', tipo: 'Terceiros', quantidade: 4 },
    { id: 5, nome: 'Técnico Segurança do Trabalho', tipo: 'Mão de Obra Indireta', quantidade: 1 },
    { id: 6, nome: 'Montador', tipo: 'Mão de Obra Direta', quantidade: 0 },
    { id: 7, nome: 'Ajudante', tipo: 'Mão de Obra Direta', quantidade: 2 },
    { id: 8, nome: 'Ajudante', tipo: 'Terceiros', quantidade: 2 },
    { id: 9, nome: 'Eletricista', tipo: 'Mão de Obra Direta', quantidade: 1 },
    { id: 10, nome: '1/2 Oficial', tipo: 'Mão de Obra Direta', quantidade: 0 },
    { id: 11, nome: 'Almoxarife', tipo: 'Mão de Obra Direta', quantidade: 1 },
  ]);

  const [equipamentos, setEquipamentos] = useState([
    { id: 1, nome: 'Container', quantidade: 1 },
    { id: 2, nome: 'PTA Tesoura Elétrica 08m', quantidade: 2 },
    { id: 3, nome: 'Carro', quantidade: 1 },
    { id: 4, nome: 'PTA Articulada Diesel 15m', quantidade: 1 },
    { id: 5, nome: 'Mini-escavadeira', quantidade: 1 },
    { id: 6, nome: 'PTA Articulada Elétrica 30m', quantidade: 1 },
  ]);

  const [atividades, setAtividades] = useState([
    { 
      id: 1, 
      descricao: 'INSTALAÇÃO DE ILUMINAÇÃO PROVISÓRIA', 
      progresso: 0, 
      status: 'Em andamento',
      fotos: 0
    },
    {
      id: 2,
      codigo: '1.0 - 2413 - THÁ NEODENT',
      descricao: '1.4.4.1 - PRÉDIO DE PRODUÇÃO | ESGOTO | SETOR A | Térreo Enterrada',
      progresso: 82,
      status: 'Em andamento',
      fotos: 15,
      subItens: [
        'Eixo D-E: Abertura de vala tubulação drenos',
        'Eixo D-E: Instalação de tubulação drenos',
        'Eixo D-E: Fechamento de vala tubulação drenos',
        'Eixo H: Montagem de tubulação de esgoto para alocação na vala',
        'Eixo H: Instalação de tubulação de esgoto'
      ]
    }
  ]);

  const [fotos, setFotos] = useState([]);
  const [aprovacao, setAprovacao] = useState({
    status: 'revisar', // 'preenchendo' ou 'revisar'
    aprovacoes: [
      { ordem: 1, email: 'carlos.silva@elco.com.br', nome: 'Carlos Silva', status: 'Aguardando aprovação', cargo: '' },
      { ordem: 2, email: 'joao.nascimento@elco.com.br', nome: 'João Henrique Nascimento', cargo: 'Gerente de Operações', status: '' },
      { ordem: 3, email: 'joao.silva@tha.com.br', nome: 'João Silva', cargo: 'Engenheiro de Instalações', status: '' }
    ]
  });

  const getTotalMaoObra = () => {
    return maoDeObra.reduce((total, item) => total + item.quantidade, 0);
  };

  const renderDetalhesRelatorio = () => {
    return (
      <div className="rdo-section detalhes-section">
        <div className="section-header-rdo">
          <h3 className="section-title-orange">Detalhes do relatório</h3>
          <button className="btn-revisar">Revisar Relatório</button>
        </div>

        <div className="rdo-cabecalho">
          <div className="logos-empresas">
            <div className="logo-placeholder">ELCO</div>
            <div className="logo-placeholder">THA</div>
            <div className="logo-placeholder">C</div>
          </div>

          <div className="titulo-rdo">
            <h2>Relatório Diário de Obra (RDO)</h2>
          </div>

          <div className="info-obra-grid">
            <div className="info-item"><label>Obra</label><span>2413 - THÁ NEODENT</span></div>
            <div className="info-item"><label>Endereço</label><span>CIC - Curitiba</span></div>
            <div className="info-item"><label>Contratante:</label><span>Indústria</span></div>
            <div className="info-item"><label>Responsável</label><span>João Nascimento</span></div>
          </div>

          <div className="info-rdo-grid">
            <div className="info-field">
              <label>Relatório n°</label>
              <input type="text" value={rdoData.numero} readOnly />
            </div>
            <div className="info-field">
              <label>Data</label>
              <input type="date" value="2025-08-30" />
            </div>
            <div className="info-field">
              <label>Dia da semana</label>
              <select value={rdoData.diaSemana}>
                <option>Sábado</option>
                <option>Domingo</option>
                <option>Segunda-feira</option>
                <option>Terça-feira</option>
                <option>Quarta-feira</option>
                <option>Quinta-feira</option>
                <option>Sexta-feira</option>
              </select>
            </div>
            <div className="info-field">
              <label>N° do contrato</label>
              <input type="text" value={rdoData.numeroContrato} />
            </div>
            <div className="info-field">
              <label>Prazo contratual</label>
              <div className="input-with-suffix">
                <input type="text" value={rdoData.prazoContratual} />
                <span>dias</span>
              </div>
            </div>
            <div className="info-field">
              <label>Prazo decorrido</label>
              <div className="input-with-suffix">
                <input type="text" value={rdoData.prazoDecorrido} />
                <span>dias</span>
              </div>
            </div>
            <div className="info-field">
              <label>Prazo a vencer</label>
              <div className="input-with-suffix">
                <input type="text" value={rdoData.prazoVencer} />
                <span>dias</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  };

  const renderHorarioTrabalho = () => {
    return (
      <div className="rdo-section">
        <h3 className="section-title-orange">Horário de trabalho</h3>
        
        <div className="horario-grid">
          <div className="form-field">
            <label>Entrada</label>
            <input type="time" value={rdoData.entrada} />
            <small>Jornada de trabalho</small>
          </div>
          <div className="form-field">
            <label>Saída</label>
            <input type="time" value={rdoData.saida} />
          </div>
          <div className="form-field">
            <label>Intervalo entrada</label>
            <input type="time" value={rdoData.intervaloEntrada} />
            <small>Horário de almoço / janta / intervalo / pausa</small>
          </div>
          <div className="form-field">
            <label>Intervalo saída</label>
            <input type="time" value={rdoData.intervaloSaida} />
          </div>
          <div className="form-field">
            <label>Hs. trabalhadas</label>
            <input type="time" value={rdoData.hsTrabalh} readOnly />
          </div>
        </div>
      </div>
    );
  };

  const renderCondicaoClimatica = () => {
    return (
      <div className="rdo-section">
        <h3 className="section-title-orange">Condição climática</h3>
        
        <div className="clima-table">
          <table>
            <thead>
              <tr>
                <th>Tempo</th>
                <th></th>
                <th>Condição</th>
                <th></th>
                <th>Índice pluviométrico (mm)</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="periodo-cell">
                  <input type="checkbox" id="manha" checked={climaData.manha.periodo} />
                  <label htmlFor="manha">Manhã</label>
                </td>
                <td className="radio-group">
                  <label><input type="radio" name="tempo-manha" value="claro" /> Claro</label>
                  <label><input type="radio" name="tempo-manha" value="nublado" checked /> Nublado</label>
                  <label><input type="radio" name="tempo-manha" value="chuvoso" /> Chuvoso</label>
                </td>
                <td className="radio-group">
                  <label><input type="radio" name="cond-manha" value="praticavel" checked /> Praticável</label>
                  <label><input type="radio" name="cond-manha" value="impraticavel" /> Impraticável</label>
                </td>
                <td rowSpan="3" className="indice-cell">
                  <input type="text" placeholder="Ex.: 5.30" />
                </td>
              </tr>
              <tr>
                <td className="periodo-cell">
                  <input type="checkbox" id="tarde" checked={climaData.tarde.periodo} />
                  <label htmlFor="tarde">Tarde</label>
                </td>
                <td className="radio-group">
                  <label><input type="radio" name="tempo-tarde" value="claro" /> Claro</label>
                  <label><input type="radio" name="tempo-tarde" value="nublado" checked /> Nublado</label>
                  <label><input type="radio" name="tempo-tarde" value="chuvoso" /> Chuvoso</label>
                </td>
                <td className="radio-group">
                  <label><input type="radio" name="cond-tarde" value="praticavel" checked /> Praticável</label>
                  <label><input type="radio" name="cond-tarde" value="impraticavel" /> Impraticável</label>
                </td>
              </tr>
              <tr>
                <td className="periodo-cell">
                  <input type="checkbox" id="noite" />
                  <label htmlFor="noite">Noite</label>
                </td>
                <td className="radio-group">
                  <label><input type="radio" name="tempo-noite" value="claro" /> Claro</label>
                  <label><input type="radio" name="tempo-noite" value="nublado" /> Nublado</label>
                  <label><input type="radio" name="tempo-noite" value="chuvoso" /> Chuvoso</label>
                </td>
                <td className="radio-group">
                  <label><input type="radio" name="cond-noite" value="praticavel" /> Praticável</label>
                  <label><input type="radio" name="cond-noite" value="impraticavel" /> Impraticável</label>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  const renderMaoDeObra = () => {
    return (
      <div className="rdo-section">
        <div className="section-header-rdo">
          <h3 className="section-title-orange">Mão de obra ({getTotalMaoObra()})</h3>
          <div className="section-actions">
            <button className="btn-icon">☰</button>
            <button className="btn-adicionar">+ Adicionar</button>
          </div>
        </div>

        <div className="mao-obra-list">
          {maoDeObra.map((item, index) => (
            <div key={item.id} className="mao-obra-item">
              <div className="item-info">
                <div className="item-nome">{item.nome}</div>
                <div className="item-tipo">{item.tipo}</div>
              </div>
              <div className="item-controls">
                <button className="btn-qty-minus">-</button>
                <input type="number" value={item.quantidade} className="qty-input" />
                <button className="btn-qty-plus">+</button>
                <button className="btn-remove">×</button>
              </div>
            </div>
          ))}
        </div>

        <div className="padrao-badge">PADRÃO</div>
      </div>
    );
  };

  const renderEquipamentos = () => {
    return (
      <div className="rdo-section">
        <div className="section-header-rdo">
          <h3 className="section-title-orange">Equipamentos ({equipamentos.length})</h3>
          <div className="section-actions">
            <button className="btn-icon">☰</button>
            <button className="btn-adicionar">+ Adicionar</button>
          </div>
        </div>

        <div className="equipamentos-grid">
          {equipamentos.map((item) => (
            <div key={item.id} className="equipamento-item">
              <div className="item-nome">{item.nome}</div>
              <div className="item-controls">
                <input type="number" value={item.quantidade} className="qty-input-small" />
                <button className="btn-edit">✎</button>
                <button className="btn-remove">×</button>
              </div>
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderAtividades = () => {
    return (
      <div className="rdo-section">
        <div className="section-header-rdo">
          <h3 className="section-title-orange">Atividades ({atividades.length})</h3>
          <div className="section-actions">
            <button className="btn-icon">☰</button>
            <button className="btn-adicionar">+ Adicionar</button>
          </div>
        </div>

        <div className="atividades-list">
          {atividades.map((ativ) => (
            <div key={ativ.id} className="atividade-item">
              <div className="atividade-header">
                <div className="atividade-titulo">{ativ.descricao}</div>
                <div className="atividade-meta">
                  <span className="atividade-progresso">{ativ.progresso}</span>
                  <span className="atividade-status">{ativ.status}</span>
                  <button className="btn-edit">✎</button>
                  <button className="btn-remove">×</button>
                </div>
              </div>
              {ativ.codigo && (
                <div className="atividade-detalhes">
                  <div className="atividade-codigo">{ativ.codigo}</div>
                  <div className="atividade-desc-completa">{ativ.descricao}</div>
                  <div className="atividade-progresso-full">
                    <span>{ativ.progresso}% {ativ.status}</span>
                    {ativ.fotos > 0 && <span className="foto-badge">+{ativ.fotos}</span>}
                  </div>
                  {ativ.subItens && (
                    <ul className="subitens-list">
                      {ativ.subItens.map((sub, idx) => (
                        <li key={idx}>{sub}</li>
                      ))}
                    </ul>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderSecaoVazia = (titulo, count = 0) => {
    return (
      <div className="rdo-section">
        <div className="section-header-rdo">
          <h3 className="section-title-orange">{titulo} ({count})</h3>
          <button className="btn-adicionar">+ Adicionar</button>
        </div>
      </div>
    );
  };

  const renderFotos = () => {
    return (
      <div className="rdo-section">
        <div className="section-header-rdo">
          <h3 className="section-title-orange">Fotos (19)</h3>
          <div className="section-actions">
            <button className="btn-icon">☰</button>
            <button className="btn-adicionar">+ Adicionar</button>
          </div>
        </div>

        <div className="fotos-grid">
          <div className="foto-item">
            <div className="foto-thumbnail">📷</div>
            <textarea className="foto-descricao" placeholder="Descrição da foto"></textarea>
            <button className="btn-remove-foto">×</button>
          </div>
        </div>
      </div>
    );
  };

  const renderVideos = () => {
    return (
      <div className="rdo-section">
        <div className="section-header-rdo">
          <h3 className="section-title-orange">Vídeos (0)</h3>
          <button className="btn-adicionar">+ Adicionar</button>
        </div>
        <p className="hint-text">VÍDEO MP4 (50 SEGUNDOS) COM ATÉ 100MB</p>
      </div>
    );
  };

  const renderAprovacao = () => {
    return (
      <div className="rdo-section">
        <h3 className="section-title-orange">Aprovação eletrônica</h3>
        
        <div className="btn-revisar-center">
          <button className="btn-revisar">Revisar Relatório</button>
        </div>

        <div className="aprovacao-opcoes">
          <label className="radio-aprovar">
            <input type="radio" name="aprovacao-status" value="preenchendo" />
            1° Preenchendo Relatório
          </label>
          <label className="radio-aprovar">
            <input type="radio" name="aprovacao-status" value="revisar" checked />
            2° Revisar Relatório
          </label>
        </div>

        <div className="aprovacoes-grid">
          {aprovacao.aprovacoes.map((aprov) => (
            <div key={aprov.ordem} className="aprovacao-card">
              <h4>{aprov.ordem}ª APROVAÇÃO</h4>
              <div className="aprovacao-email">{aprov.email}</div>
              
              {aprov.status && (
                <div className="status-badge aguardando">{aprov.status}</div>
              )}

              <div className="divider"></div>

              <div className="aprovacao-nome">{aprov.nome}</div>
              <div className="aprovacao-email-nome">{aprov.email}</div>
              {aprov.cargo && <div className="aprovacao-cargo">{aprov.cargo}</div>}

              {aprov.ordem === 1 && (
                <div className="aprovacao-acoes">
                  <button className="btn-aprovar-acao assinar">✎ Assinar</button>
                  <button className="btn-aprovar-acao aprovar">✓ Aprovar</button>
                  <button className="btn-aprovar-acao reprovar">× Reprovar</button>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  };

  const renderRodape = () => {
    return (
      <div className="rdo-rodape">
        <div className="rodape-info">
          <span>Criado por: Camila Moura (03/09/2025 10:41)</span>
          <span>Última modificação: Camila Moura (03/09/2025 15:32)</span>
        </div>
        <div className="rodape-links">
          <a href="#">Log de edições (1)</a>
          <a href="#">Visualizações (6)</a>
        </div>
        <button className="btn-salvar-final">✓ Salvar</button>
      </div>
    );
  };

  const renderSidebar = () => {
    const sections = [
      { id: 'detalhes', label: 'Detalhes do relatório', count: null },
      { id: 'horario', label: 'Horário de trabalho', count: null },
      { id: 'clima', label: 'Condição climática', count: null },
      { id: 'mao-obra', label: 'Mão de obra', count: 14 },
      { id: 'equipamentos', label: 'Equipamentos', count: 7 },
      { id: 'atividades', label: 'Atividades', count: 3 },
      { id: 'ocorrencias', label: 'Ocorrências', count: 0 },
      { id: 'controle-materiais', label: 'Controle de materiais', count: 0 },
      { id: 'comentarios', label: 'Comentários', count: 0 },
      { id: 'fotos', label: 'Fotos', count: 19 },
      { id: 'videos', label: 'Vídeos', count: 0 },
      { id: 'anexos', label: 'Anexos', count: 0 },
      { id: 'aprovacao', label: 'Aprovação', count: null },
    ];

    return (
      <div className="rdo-sidebar">
        <h3>Detalhes do relatório</h3>
        <ul className="sidebar-menu">
          {sections.map((section) => (
            <li 
              key={section.id} 
              className={activeTab === section.id ? 'active' : ''}
              onClick={() => setActiveTab(section.id)}
            >
              <span>{section.label}</span>
              {section.count !== null && <span className="badge-count">{section.count}</span>}
            </li>
          ))}
        </ul>
      </div>
    );
  };

  return (
    <div className="rdo-container-diario">
      <div className="rdo-header-page">
        <button className="btn-voltar">← Editar relatório: 30/08/2025 n° 160</button>
      </div>

      <div className="rdo-layout">
        {renderSidebar()}

        <div className="rdo-content-main">
          <div className="breadcrumb">Informações do relatório</div>

          {activeTab === 'detalhes' && renderDetalhesRelatorio()}
          {activeTab === 'horario' && renderHorarioTrabalho()}
          {activeTab === 'clima' && renderCondicaoClimatica()}
          {activeTab === 'mao-obra' && renderMaoDeObra()}
          {activeTab === 'equipamentos' && renderEquipamentos()}
          {activeTab === 'atividades' && renderAtividades()}
          {activeTab === 'ocorrencias' && renderSecaoVazia('Ocorrências', 0)}
          {activeTab === 'controle-materiais' && (
            <>
              {renderSecaoVazia('Materiais recebidos', 0)}
              {renderSecaoVazia('Materiais utilizados', 0)}
            </>
          )}
          {activeTab === 'comentarios' && renderSecaoVazia('Comentários', 0)}
          {activeTab === 'fotos' && renderFotos()}
          {activeTab === 'videos' && renderVideos()}
          {activeTab === 'anexos' && renderSecaoVazia('Anexos', 0)}
          {activeTab === 'aprovacao' && renderAprovacao()}

          {renderRodape()}
        </div>
      </div>
    </div>
  );
};

export default RDO_DiarioDeObra;

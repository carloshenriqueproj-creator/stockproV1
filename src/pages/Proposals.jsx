import React, { useState, useMemo, useRef } from 'react';
import { useDataContext } from '../context/DataContext';
import { useAuthContext } from '../context/AuthContext';
import { loadXLSX } from '../utils/lazyModules';
import './Proposals.css';

export default function Proposals() {
  const { obras, addObra, addOrcamento, addContrato } = useDataContext();
  const { currentUser } = useAuthContext();

  const [proposals, setProposals] = useState(() => {
    const stored = localStorage.getItem('commercial_proposals');
    return stored ? JSON.parse(stored) : [];
  });

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterStatus, setFilterStatus] = useState('todos');
  const fileInputRef = useRef(null);

  const [formData, setFormData] = useState({
    cliente_nome: '',
    cliente_cnpj: '',
    cliente_contato: '',
    cliente_email: '',
    cliente_telefone: '',
    cliente_endereco: '',
    titulo_proposta: '',
    codigo_obra: '',
    descricao: '',
    obra_vinculada_id: '',
    valor_proposta: '',
    prazo_entrega: '',
    prazo_validade: '',
    condicoes_pagamento: '',
    status: 'rascunho',
    observacoes: '',
    orcamento_importado: null,
    data_criacao: new Date().toISOString().split('T')[0],
  });

  const saveProposals = (data) => {
    localStorage.setItem('commercial_proposals', JSON.stringify(data));
    setProposals(data);
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({ ...prev, [name]: value }));
  };

  const handleFileImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const XLSX = await loadXLSX();
        const data = new Uint8Array(event.target.result);
        const workbook = XLSX.read(data, { 
          type: 'array',
          cellDates: true,
          cellNF: true,
          cellStyles: true
        });
        
        // Pega a primeira planilha
        const sheetName = workbook.SheetNames[0];
        const worksheet = workbook.Sheets[sheetName];
        
        // Preserva os dados originais como array de arrays
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
          header: 1,
          raw: false,
          dateNF: 'dd/mm/yyyy'
        });

        // Preserva informações de largura das colunas
        const colWidths = worksheet['!cols'] || [];
        const rowHeights = worksheet['!rows'] || [];
        const merges = worksheet['!merges'] || [];
        
        // Preserva range da planilha
        const range = worksheet['!ref'];

        const importedData = {
          filename: file.name,
          sheetName,
          rows: jsonData.length,
          data: jsonData,
          colWidths: colWidths,
          rowHeights: rowHeights,
          merges: merges,
          range: range,
          importedAt: new Date().toISOString(),
        };

        setFormData(prev => ({
          ...prev,
          orcamento_importado: importedData,
          valor_proposta: prev.valor_proposta || calculateTotalFromImport(jsonData),
        }));

        alert(`Orçamento importado com sucesso!\n${jsonData.length} linhas carregadas.\nPlanilha: ${sheetName}`);
      } catch (error) {
        alert('Erro ao importar arquivo: ' + error.message);
      }
    };
    reader.readAsArrayBuffer(file);
  };

  const calculateTotalFromImport = (data) => {
    // Tenta calcular o total baseado em colunas comuns de valor
    let total = 0;
    const headers = data[0] || [];
    const valorColIndex = headers.findIndex(h => 
      String(h).toLowerCase().includes('valor') || 
      String(h).toLowerCase().includes('total')
    );

    if (valorColIndex >= 0) {
      for (let i = 1; i < data.length; i++) {
        const valor = parseFloat(String(data[i][valorColIndex]).replace(/[^\d.,]/g, '').replace(',', '.'));
        if (!isNaN(valor)) total += valor;
      }
    }

    return total > 0 ? total.toFixed(2) : '';
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!formData.cliente_nome.trim() || !formData.titulo_proposta.trim()) {
      alert('Preencha pelo menos o nome do cliente e título da proposta');
      return;
    }

    const newProposal = {
      id: editingId || Date.now(),
      ...formData,
      created_by: currentUser?.nome || 'Sistema',
      updated_at: new Date().toISOString(),
    };

    let updatedProposals;
    if (editingId) {
      updatedProposals = proposals.map(p => p.id === editingId ? newProposal : p);
    } else {
      updatedProposals = [...proposals, newProposal];
    }

    saveProposals(updatedProposals);
    resetForm();
    alert(editingId ? 'Proposta atualizada!' : 'Proposta cadastrada!');
  };

  const handleEdit = (proposal) => {
    setFormData(proposal);
    setEditingId(proposal.id);
    setShowForm(true);
  };

  const handleDelete = (id) => {
    if (!confirm('Deseja realmente excluir esta proposta?')) return;
    const updated = proposals.filter(p => p.id !== id);
    saveProposals(updated);
  };

  const resetForm = () => {
    setFormData({
      cliente_nome: '',
      cliente_cnpj: '',
      cliente_contato: '',
      cliente_email: '',
      cliente_telefone: '',
      cliente_endereco: '',
      titulo_proposta: '',
      codigo_obra: '',
      descricao: '',
      obra_vinculada_id: '',
      valor_proposta: '',
      prazo_entrega: '',
      prazo_validade: '',
      condicoes_pagamento: '',
      status: 'rascunho',
      observacoes: '',
      orcamento_importado: null,
      data_criacao: new Date().toISOString().split('T')[0],
    });
    setEditingId(null);
    setShowForm(false);
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const filteredProposals = useMemo(() => {
    let filtered = proposals;

    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      filtered = filtered.filter(p =>
        p.cliente_nome?.toLowerCase().includes(term) ||
        p.titulo_proposta?.toLowerCase().includes(term) ||
        p.cliente_cnpj?.toLowerCase().includes(term)
      );
    }

    if (filterStatus !== 'todos') {
      filtered = filtered.filter(p => p.status === filterStatus);
    }

    return filtered.sort((a, b) => new Date(b.updated_at) - new Date(a.updated_at));
  }, [proposals, searchTerm, filterStatus]);

  const getStatusBadge = (status) => {
    const badges = {
      rascunho: { label: 'Rascunho', class: 'status-draft' },
      enviada: { label: 'Enviada', class: 'status-sent' },
      aprovada: { label: 'Aprovada', class: 'status-approved' },
      rejeitada: { label: 'Rejeitada', class: 'status-rejected' },
      negociacao: { label: 'Em Negociação', class: 'status-negotiation' },
      cancelada: { label: 'Cancelada', class: 'status-cancelled' },
    };
    const badge = badges[status] || badges.rascunho;
    return <span className={`status-badge ${badge.class}`}>{badge.label}</span>;
  };

  const downloadOrcamento = async (proposal) => {
    if (!proposal.orcamento_importado?.data) {
      alert('Esta proposta não possui orçamento importado');
      return;
    }

    const imported = proposal.orcamento_importado;
    const XLSX = await loadXLSX();
    
    // Cria a planilha preservando os dados originais
    const ws = XLSX.utils.aoa_to_sheet(imported.data);
    
    // Restaura larguras de colunas se existirem
    if (imported.colWidths && imported.colWidths.length > 0) {
      ws['!cols'] = imported.colWidths;
    } else {
      // Define larguras automáticas baseadas no conteúdo
      const colWidths = [];
      if (imported.data && imported.data[0]) {
        imported.data[0].forEach((_, colIndex) => {
          let maxWidth = 10;
          imported.data.forEach(row => {
            if (row[colIndex]) {
              const cellLength = String(row[colIndex]).length;
              maxWidth = Math.max(maxWidth, Math.min(cellLength + 2, 50));
            }
          });
          colWidths.push({ wch: maxWidth });
        });
        ws['!cols'] = colWidths;
      }
    }
    
    // Restaura alturas de linhas se existirem
    if (imported.rowHeights && imported.rowHeights.length > 0) {
      ws['!rows'] = imported.rowHeights;
    }
    
    // Restaura células mescladas se existirem
    if (imported.merges && imported.merges.length > 0) {
      ws['!merges'] = imported.merges;
    }
    
    // Restaura range se existir
    if (imported.range) {
      ws['!ref'] = imported.range;
    }
    
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, imported.sheetName || 'Orçamento');
    
    // Exporta com configurações para preservar formatação
    XLSX.writeFile(wb, `Orcamento_${proposal.cliente_nome}_${proposal.id}.xlsx`, {
      bookType: 'xlsx',
      cellDates: true,
      type: 'buffer'
    });
  };

  const criarObraComOrcamento = (proposal) => {
    if (proposal.status !== 'aprovada') {
      alert('Apenas propostas aprovadas podem ser convertidas em obras!');
      return;
    }

    if (!proposal.orcamento_importado?.data) {
      if (!confirm('Esta proposta não possui orçamento importado. Deseja criar a obra mesmo assim?')) {
        return;
      }
    }

    try {
      // Verificar se já existe obra vinculada
      if (proposal.obra_vinculada_id) {
        const obraExistente = obras.find(o => o.id === Number(proposal.obra_vinculada_id));
        if (obraExistente) {
          alert(`Esta proposta já está vinculada à obra: ${obraExistente.nome}`);
          return;
        }
      }

      // Criar código da obra - usa o código da proposta se existir, senão gera automaticamente
      const codigoObra = proposal.codigo_obra?.trim() || `OBRA-${String(Date.now()).slice(-6)}`;

      // Criar obra
      const novaObra = {
        nome: proposal.titulo_proposta,
        codigo: codigoObra,
        status: 'ativa',
        data_inicio: new Date().toISOString().split('T')[0],
        responsavel: proposal.cliente_contato || proposal.cliente_nome,
        cliente_nome: proposal.cliente_nome,
        cliente_cnpj: proposal.cliente_cnpj,
        cliente_email: proposal.cliente_email,
        cliente_telefone: proposal.cliente_telefone,
        cliente_endereco: proposal.cliente_endereco,
        valor_total: proposal.valor_proposta ? parseFloat(proposal.valor_proposta) : 0,
        prazo_execucao: proposal.prazo_entrega,
        condicoes_pagamento: proposal.condicoes_pagamento,
        descricao: proposal.descricao,
        observacoes: proposal.observacoes,
        proposta_origem_id: proposal.id,
      };

      const obraCriada = addObra(novaObra);

      // Importar orçamento se existir
      let itensImportados = 0;
      if (proposal.orcamento_importado?.data && proposal.orcamento_importado.data.length > 1) {
        const data = proposal.orcamento_importado.data;
        const headers = data[0] || [];

        // Identificar colunas relevantes
        const findColumnIndex = (keywords) => {
          return headers.findIndex(h => {
            const normalized = String(h).toLowerCase();
            return keywords.some(k => normalized.includes(k));
          });
        };

        const itemCol = findColumnIndex(['item', 'código', 'codigo']);
        const descCol = findColumnIndex(['descrição', 'descricao', 'descriçao']);
        const unCol = findColumnIndex(['un', 'unidade', 'un.']);
        const qtdCol = findColumnIndex(['qtd', 'quantidade', 'total']);
        const valorUnitCol = findColumnIndex(['valor unit', 'custo unit', 'preço unit', 'preco unit']);
        const valorTotalCol = findColumnIndex(['valor total', 'custo total', 'total geral']);
        const categoriaCol = findColumnIndex(['categoria', 'grupo', 'tipo', 'disciplina', 'grupo de material']);

        // Importar linhas
        for (let i = 1; i < data.length; i++) {
          const row = data[i];
          if (!row || row.length === 0) continue;

          const descricao = descCol >= 0 ? String(row[descCol] || '').trim() : '';
          if (!descricao) continue; // Pula linhas vazias

          const valorTotal = valorTotalCol >= 0 
            ? parseFloat(String(row[valorTotalCol] || '0').replace(/[^\d.,]/g, '').replace(',', '.')) 
            : 0;

          const quantidade = qtdCol >= 0
            ? parseFloat(String(row[qtdCol] || '1').replace(/[^\d.,]/g, '').replace(',', '.'))
            : 1;

          const valorUnitario = valorUnitCol >= 0
            ? parseFloat(String(row[valorUnitCol] || '0').replace(/[^\d.,]/g, '').replace(',', '.'))
            : (valorTotal / quantidade || 0);

          let categoria = categoriaCol >= 0 ? String(row[categoriaCol] || '').trim().toLowerCase() : '';
          let tipo = 'material'; // Padrão

          // Classificar tipo baseado na categoria/descrição
          const descLower = descricao.toLowerCase();
          if (categoria.includes('equipamento') || descLower.includes('equipamento') || descLower.includes('máquina') || descLower.includes('maquina')) {
            tipo = 'equipamento';
          }

          // Classificar categoria detalhada
          let categoriaDetalhada = categoria || 'material';
          if (categoria.includes('mão de obra') || categoria.includes('mao de obra') || descLower.includes('mão de obra')) {
            categoriaDetalhada = 'Mão de Obra';
          } else if (categoria.includes('consumo') || descLower.includes('consumo') || descLower.includes('consumível')) {
            categoriaDetalhada = 'Consumo';
          } else if (categoria.includes('admin') || descLower.includes('admin') || descLower.includes('despesa')) {
            categoriaDetalhada = 'Administrativo';
          } else if (categoria.includes('equipamento') || descLower.includes('equipamento')) {
            categoriaDetalhada = 'Equipamento';
          } else if (categoria.includes('material') || descLower.includes('material')) {
            categoriaDetalhada = 'Material';
          }

          // Criar item de orçamento
          const itemOrcamento = {
            obra_id: obraCriada.id,
            tipo: tipo,
            status: 'requisitado',
            nome: descricao,
            codigo: itemCol >= 0 ? String(row[itemCol] || '') : `ITEM-${i}`,
            categoria: categoriaDetalhada,
            unidade: unCol >= 0 ? String(row[unCol] || 'un') : 'un',
            quantidade: quantidade || 1,
            valor_unitario: valorUnitario,
            fornecedor: '',
            observacao: `Importado da proposta: ${proposal.titulo_proposta}`,
            quantidade_consumida: 0,
            estoque_integrado: false,
          };

          try {
            addOrcamento(itemOrcamento);
            itensImportados++;
          } catch (error) {
            console.error('Erro ao importar item:', error);
          }
        }
      }

      // Criar contrato vinculado à obra
      const novoContrato = {
        obra_id: obraCriada.id,
        nome: `Contrato - ${proposal.titulo_proposta}`,
        tipo_contrato: 'principal',
        status: 'ativo',
        responsavel: proposal.cliente_contato || proposal.cliente_nome,
        empresa: proposal.cliente_nome,
        valor: proposal.valor_proposta ? parseFloat(proposal.valor_proposta) : 0,
        faturamento_direto: 0,
        data_inicio: new Date().toISOString().split('T')[0],
        data_fim: '',
        descricao: `Contrato gerado automaticamente da proposta aprovada: ${proposal.titulo_proposta}`,
        texto_contrato: `CONTRATO DE PRESTAÇÃO DE SERVIÇOS

CONTRATANTE: ${proposal.cliente_nome}
${proposal.cliente_cnpj ? 'CNPJ/CPF: ' + proposal.cliente_cnpj : ''}
${proposal.cliente_endereco ? 'Endereço: ' + proposal.cliente_endereco : ''}

OBJETO: ${proposal.titulo_proposta}

DESCRIÇÃO: ${proposal.descricao || ''}

VALOR TOTAL: R$ ${proposal.valor_proposta ? parseFloat(proposal.valor_proposta).toLocaleString('pt-BR', { minimumFractionDigits: 2 }) : '0,00'}

PRAZO DE EXECUÇÃO: ${proposal.prazo_entrega || 'A definir'}

CONDIÇÕES DE PAGAMENTO: ${proposal.condicoes_pagamento || 'A definir'}

${proposal.observacoes ? 'OBSERVAÇÕES:\n' + proposal.observacoes : ''}

Data de criação: ${new Date().toLocaleDateString('pt-BR')}
Proposta de origem: ${proposal.id}
`,
        proposta_origem_id: proposal.id,
      };

      try {
        const contratoCriado = addContrato(novoContrato);
      } catch (error) {
        console.error('Erro ao criar contrato:', error);
        // Não interrompe o fluxo se falhar ao criar o contrato
      }

      // Atualizar proposta com a obra vinculada
      const updatedProposals = proposals.map(p =>
        p.id === proposal.id
          ? { ...p, obra_vinculada_id: obraCriada.id, updated_at: new Date().toISOString() }
          : p
      );
      saveProposals(updatedProposals);

      alert(
        `✅ Obra e contrato criados com sucesso!\n\n` +
        `🏗️ Obra: ${obraCriada.nome}\n` +
        `📋 Código: ${codigoObra}\n` +
        `📊 Itens importados: ${itensImportados}\n` +
        `📄 Contrato: Criado automaticamente\n\n` +
        `Acesse o módulo "Orçamento" para gerenciar os itens.\n` +
        `Acesse "Contrato" para visualizar o contrato.\n` +
        `Acesse "Medição" para realizar medições.`
      );

    } catch (error) {
      alert('Erro ao criar obra: ' + error.message);
      console.error('Erro ao criar obra:', error);
    }
  };

  return (
    <div className="proposals-page">
      <div className="page-header">
        <div className="header-left">
          <h1>📄 Propostas Comerciais</h1>
          <p>Gerencie propostas e orçamentos para clientes</p>
        </div>
        <button
          className="btn-primary"
          onClick={() => setShowForm(!showForm)}
        >
          {showForm ? '❌ Cancelar' : '➕ Nova Proposta'}
        </button>
      </div>

      {showForm && (
        <div className="proposal-form-card">
          <h2>{editingId ? '✏️ Editar Proposta' : '➕ Nova Proposta'}</h2>
          <form onSubmit={handleSubmit}>
            <div className="form-section">
              <h3>📋 Informações da Proposta</h3>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="titulo_proposta">Título da Proposta *</label>
                  <input
                    type="text"
                    id="titulo_proposta"
                    name="titulo_proposta"
                    value={formData.titulo_proposta}
                    onChange={handleInputChange}
                    placeholder="Ex: Construção Galpão Industrial"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="codigo_obra">Código da Obra</label>
                  <input
                    type="text"
                    id="codigo_obra"
                    name="codigo_obra"
                    value={formData.codigo_obra}
                    onChange={handleInputChange}
                    placeholder="Ex: OBRA-2024-001"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="data_criacao">Data de Criação</label>
                  <input
                    type="date"
                    id="data_criacao"
                    name="data_criacao"
                    value={formData.data_criacao}
                    onChange={handleInputChange}
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="status">Status</label>
                  <select
                    id="status"
                    name="status"
                    value={formData.status}
                    onChange={handleInputChange}
                  >
                    <option value="rascunho">Rascunho</option>
                    <option value="enviada">Enviada</option>
                    <option value="negociacao">Em Negociação</option>
                    <option value="aprovada">Aprovada</option>
                    <option value="rejeitada">Rejeitada</option>
                    <option value="cancelada">Cancelada</option>
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="descricao">Descrição do Projeto</label>
                <textarea
                  id="descricao"
                  name="descricao"
                  value={formData.descricao}
                  onChange={handleInputChange}
                  rows="3"
                  placeholder="Descreva brevemente o escopo do projeto..."
                />
              </div>
            </div>

            <div className="form-section">
              <h3>👤 Dados do Cliente</h3>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="cliente_nome">Nome do Cliente *</label>
                  <input
                    type="text"
                    id="cliente_nome"
                    name="cliente_nome"
                    value={formData.cliente_nome}
                    onChange={handleInputChange}
                    placeholder="Nome ou Razão Social"
                    required
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="cliente_cnpj">CNPJ/CPF</label>
                  <input
                    type="text"
                    id="cliente_cnpj"
                    name="cliente_cnpj"
                    value={formData.cliente_cnpj}
                    onChange={handleInputChange}
                    placeholder="00.000.000/0000-00"
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="cliente_contato">Pessoa de Contato</label>
                  <input
                    type="text"
                    id="cliente_contato"
                    name="cliente_contato"
                    value={formData.cliente_contato}
                    onChange={handleInputChange}
                    placeholder="Nome do responsável"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="cliente_email">E-mail</label>
                  <input
                    type="email"
                    id="cliente_email"
                    name="cliente_email"
                    value={formData.cliente_email}
                    onChange={handleInputChange}
                    placeholder="email@empresa.com"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="cliente_telefone">Telefone</label>
                  <input
                    type="tel"
                    id="cliente_telefone"
                    name="cliente_telefone"
                    value={formData.cliente_telefone}
                    onChange={handleInputChange}
                    placeholder="(00) 00000-0000"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="cliente_endereco">Endereço</label>
                <input
                  type="text"
                  id="cliente_endereco"
                  name="cliente_endereco"
                  value={formData.cliente_endereco}
                  onChange={handleInputChange}
                  placeholder="Endereço completo do cliente"
                />
              </div>
            </div>

            <div className="form-section">
              <h3>💰 Valores e Prazos</h3>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="valor_proposta">Valor da Proposta (R$)</label>
                  <input
                    type="number"
                    id="valor_proposta"
                    name="valor_proposta"
                    value={formData.valor_proposta}
                    onChange={handleInputChange}
                    step="0.01"
                    placeholder="0.00"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="prazo_entrega">Prazo de Execução</label>
                  <input
                    type="text"
                    id="prazo_entrega"
                    name="prazo_entrega"
                    value={formData.prazo_entrega}
                    onChange={handleInputChange}
                    placeholder="Ex: 120 dias"
                  />
                </div>
                <div className="form-group">
                  <label htmlFor="prazo_validade">Validade da Proposta</label>
                  <input
                    type="text"
                    id="prazo_validade"
                    name="prazo_validade"
                    value={formData.prazo_validade}
                    onChange={handleInputChange}
                    placeholder="Ex: 30 dias"
                  />
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="condicoes_pagamento">Condições de Pagamento</label>
                <textarea
                  id="condicoes_pagamento"
                  name="condicoes_pagamento"
                  value={formData.condicoes_pagamento}
                  onChange={handleInputChange}
                  rows="2"
                  placeholder="Ex: 30% entrada, 40% na entrega, 30% em 30 dias"
                />
              </div>
            </div>

            <div className="form-section">
              <h3>📊 Orçamento e Vinculação</h3>
              <div className="form-row">
                <div className="form-group">
                  <label htmlFor="obra_vinculada_id">Vincular a Obra (Opcional)</label>
                  <select
                    id="obra_vinculada_id"
                    name="obra_vinculada_id"
                    value={formData.obra_vinculada_id}
                    onChange={handleInputChange}
                  >
                    <option value="">Nenhuma obra vinculada</option>
                    {obras.map(obra => (
                      <option key={obra.id} value={obra.id}>
                        {obra.nome} - {obra.codigo}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-group">
                <label htmlFor="orcamento_file">Importar Orçamento (Excel)</label>
                <input
                  type="file"
                  id="orcamento_file"
                  ref={fileInputRef}
                  accept=".xlsx,.xls"
                  onChange={handleFileImport}
                  className="file-input"
                />
                <p className="help-text">
                  Formatos aceitos: .xlsx, .xls - O sistema tentará extrair o valor total automaticamente
                </p>
                {formData.orcamento_importado && (
                  <div className="import-info">
                    ✅ Orçamento importado: <strong>{formData.orcamento_importado.filename}</strong>
                    <br />
                    📄 {formData.orcamento_importado.rows} linhas carregadas
                  </div>
                )}
              </div>

              <div className="form-group">
                <label htmlFor="observacoes">Observações</label>
                <textarea
                  id="observacoes"
                  name="observacoes"
                  value={formData.observacoes}
                  onChange={handleInputChange}
                  rows="3"
                  placeholder="Informações adicionais, detalhes técnicos, etc."
                />
              </div>
            </div>

            <div className="form-actions">
              <button type="button" className="btn-secondary" onClick={resetForm}>
                Cancelar
              </button>
              <button type="submit" className="btn-primary">
                {editingId ? '💾 Salvar Alterações' : '➕ Cadastrar Proposta'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="proposals-filters">
        <div className="search-box">
          <input
            type="text"
            placeholder="🔍 Buscar por cliente, título ou CNPJ..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="filter-group">
          <label>Filtrar por status:</label>
          <select value={filterStatus} onChange={(e) => setFilterStatus(e.target.value)}>
            <option value="todos">Todos</option>
            <option value="rascunho">Rascunho</option>
            <option value="enviada">Enviada</option>
            <option value="negociacao">Em Negociação</option>
            <option value="aprovada">Aprovada</option>
            <option value="rejeitada">Rejeitada</option>
            <option value="cancelada">Cancelada</option>
          </select>
        </div>
      </div>

      <div className="proposals-list">
        {filteredProposals.length === 0 ? (
          <div className="empty-state">
            <p>📄 Nenhuma proposta encontrada</p>
            <p className="empty-hint">
              {proposals.length === 0
                ? 'Clique em "Nova Proposta" para começar'
                : 'Tente ajustar os filtros de busca'}
            </p>
          </div>
        ) : (
          <div className="proposals-grid">
            {filteredProposals.map(proposal => (
              <div key={proposal.id} className="proposal-card">
                <div className="proposal-header">
                  <div>
                    <h3>{proposal.titulo_proposta}</h3>
                    <p className="proposal-client">{proposal.cliente_nome}</p>
                    {proposal.codigo_obra && (
                      <p className="proposal-code" style={{fontSize: '0.85em', color: '#666', marginTop: '4px'}}>
                        📌 Código: {proposal.codigo_obra}
                      </p>
                    )}
                  </div>
                  {getStatusBadge(proposal.status)}
                </div>

                <div className="proposal-details">
                  <div className="detail-row">
                    <span className="label">📧 E-mail:</span>
                    <span>{proposal.cliente_email || '-'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="label">📞 Telefone:</span>
                    <span>{proposal.cliente_telefone || '-'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="label">💰 Valor:</span>
                    <span className="proposal-value">
                      {proposal.valor_proposta
                        ? `R$ ${parseFloat(proposal.valor_proposta).toLocaleString('pt-BR', {
                            minimumFractionDigits: 2,
                          })}`
                        : '-'}
                    </span>
                  </div>
                  <div className="detail-row">
                    <span className="label">⏱️ Prazo:</span>
                    <span>{proposal.prazo_entrega || '-'}</span>
                  </div>
                  <div className="detail-row">
                    <span className="label">📅 Criada em:</span>
                    <span>{new Date(proposal.data_criacao).toLocaleDateString('pt-BR')}</span>
                  </div>
                  {proposal.orcamento_importado && (
                    <div className="detail-row">
                      <span className="label">📊 Orçamento:</span>
                      <span className="has-budget">✅ Anexado</span>
                    </div>
                  )}
                  {proposal.obra_vinculada_id && (
                    <div className="detail-row">
                      <span className="label">🏗️ Obra:</span>
                      <span className="obra-vinculada" style={{color: '#28a745', fontWeight: 'bold'}}>
                        ✅ Vinculada (ID: {proposal.obra_vinculada_id})
                      </span>
                    </div>
                  )}
                </div>

                <div className="proposal-actions">
                  {proposal.status === 'aprovada' && (
                    <button
                      className="btn-icon btn-create-obra"
                      onClick={() => criarObraComOrcamento(proposal)}
                      title="Converter em Obra"
                      style={{
                        backgroundColor: '#28a745',
                        color: 'white',
                        fontSize: '18px'
                      }}
                    >
                      🏗️
                    </button>
                  )}
                  <button
                    className="btn-icon btn-edit"
                    onClick={() => handleEdit(proposal)}
                    title="Editar proposta"
                  >
                    ✏️
                  </button>
                  {proposal.orcamento_importado && (
                    <button
                      className="btn-icon btn-download"
                      onClick={() => downloadOrcamento(proposal)}
                      title="Baixar orçamento"
                    >
                      📥
                    </button>
                  )}
                  <button
                    className="btn-icon btn-delete"
                    onClick={() => handleDelete(proposal.id)}
                    title="Excluir proposta"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="proposals-summary">
        <div className="summary-item">
          <span className="summary-label">Total de Propostas:</span>
          <span className="summary-value">{proposals.length}</span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Aprovadas:</span>
          <span className="summary-value success">
            {proposals.filter(p => p.status === 'aprovada').length}
          </span>
        </div>
        <div className="summary-item">
          <span className="summary-label">Em Negociação:</span>
          <span className="summary-value warning">
            {proposals.filter(p => p.status === 'negociacao').length}
          </span>
        </div>
      </div>
    </div>
  );
}

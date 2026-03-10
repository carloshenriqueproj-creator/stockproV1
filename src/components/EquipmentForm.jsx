import React, { useRef, useState } from 'react';
import './ProductForm.css';

export default function EquipmentForm({ onSubmit, onCancel, initialData = null }) {
  const nomeInputRef = useRef(null);
  const categoriaSelectRef = useRef(null);
  const codigoInputRef = useRef(null);
  const [formData, setFormData] = useState(initialData || {
    nome: '',
    codigo: '',
    descricao_ferramenta: '',
    patrimonio: '',
    categoria: 'Equipamento',
    marca: '',
    modelo: '',
    numero_serie: '',
    data_aquisicao: '',
    valor_aquisicao: '',
    vida_util_estimada: '',
    local_armazenamento: 'obra',
    quantidade_total: 1,
    quantidade_disponivel: 1,
    status: 'Disponível',
    quantidade: 1,
    minimo: 1,
    preco: '',
    descricao: '',
    unidade: 'un'
  });

  const [errors, setErrors] = useState({});

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData(prev => ({
      ...prev,
      [name]: name === 'minimo' ? Number(value) || 0 : value
    }));

    if (errors[name]) {
      setErrors(prev => ({ ...prev, [name]: '' }));
    }
  };

  const validate = () => {
    const newErrors = {};

    if (!formData.nome.trim()) newErrors.nome = 'Nome é obrigatório';
    if (!formData.codigo.trim()) newErrors.codigo = 'Código é obrigatório';
    if (!formData.categoria.trim()) newErrors.categoria = 'Categoria é obrigatória';
    if (!formData.unidade.trim()) newErrors.unidade = 'Unidade é obrigatória';
    if (formData.minimo < 0) newErrors.minimo = 'Mínimo não pode ser negativo';
    if (formData.preco !== '' && Number(formData.preco) < 0) newErrors.preco = 'Preço não pode ser negativo';

    return newErrors;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const validationErrors = validate();

    if (Object.keys(validationErrors).length > 0) {
      setErrors(validationErrors);
      return;
    }

    try {
      const statusSelecionado = String(formData.status || 'Disponível').trim();
      const quantidadeTotal = statusSelecionado === 'Baixado' ? 0 : 1;
      const quantidadeDisponivel = statusSelecionado === 'Disponível' ? 1 : 0;
      const valorAquisicao = formData.valor_aquisicao === '' ? 0 : parseFloat(formData.valor_aquisicao);

      const payload = {
        ...formData,
        descricao_ferramenta: formData.descricao_ferramenta || formData.descricao || '',
        quantidade_total: quantidadeTotal,
        quantidade_disponivel: quantidadeDisponivel,
        quantidade: quantidadeDisponivel,
        valor_aquisicao: Number.isFinite(valorAquisicao) ? valorAquisicao : 0,
        preco: formData.preco === '' ? (Number.isFinite(valorAquisicao) ? valorAquisicao : 0) : parseFloat(formData.preco),
      };
      onSubmit(payload);
      // Limpar formulário após sucesso (apenas para modo novo, não edição)
      if (!initialData) {
        setFormData({
          nome: '',
          codigo: '',
          descricao_ferramenta: '',
          patrimonio: '',
          categoria: 'Equipamento',
          marca: '',
          modelo: '',
          numero_serie: '',
          data_aquisicao: '',
          valor_aquisicao: '',
          vida_util_estimada: '',
          local_armazenamento: 'obra',
          quantidade_total: 1,
          quantidade_disponivel: 1,
          status: 'Disponível',
          quantidade: 1,
          minimo: 1,
          preco: '',
          descricao: '',
          unidade: 'un'
        });
      }
      setErrors({});
    } catch (error) {
      // Capturar erro de duplicidade e exibir no campo código
      if (error.message && error.message.toLowerCase().includes('código')) {
        setErrors({
          nome: 'Verifique nome, categoria e código para evitar duplicidade',
          categoria: 'Verifique nome, categoria e código para evitar duplicidade',
          codigo: error.message,
        });

        requestAnimationFrame(() => {
          if (codigoInputRef.current) {
            codigoInputRef.current.focus();
            codigoInputRef.current.select();
            return;
          }
          if (nomeInputRef.current) {
            nomeInputRef.current.focus();
            nomeInputRef.current.select();
            return;
          }
          if (categoriaSelectRef.current) {
            categoriaSelectRef.current.focus();
          }
        });
      } else {
        setErrors({ geral: error.message || 'Erro ao salvar equipamento' });
      }
    }
  };

  return (
    <form className="product-form" onSubmit={handleSubmit}>
      {errors.geral && <div className="error-msg" style={{marginBottom: '1rem', padding: '0.5rem', backgroundColor: '#fee', borderRadius: '4px'}}>{errors.geral}</div>}
      <div className="form-group">
        <label htmlFor="nome">Nome do Equipamento *</label>
        <input
          id="nome"
          ref={nomeInputRef}
          name="nome"
          type="text"
          value={formData.nome}
          onChange={handleChange}
          className={errors.nome ? 'error' : ''}
          placeholder="Ex: Furadeira de Impacto"
        />
        {errors.nome && <span className="error-msg">{errors.nome}</span>}
      </div>

      <div className="form-group">
        <label htmlFor="descricao_ferramenta">Descrição da ferramenta</label>
        <input
          id="descricao_ferramenta"
          name="descricao_ferramenta"
          type="text"
          value={formData.descricao_ferramenta || ''}
          onChange={handleChange}
          placeholder="Ex: Furadeira elétrica 750W"
        />
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="codigo">Código *</label>
          <input
            id="codigo"
            ref={codigoInputRef}
            name="codigo"
            type="text"
            value={formData.codigo}
            onChange={handleChange}
            className={errors.codigo ? 'error' : ''}
            placeholder="Ex: EQ-001"
          />
          {errors.codigo && <span className="error-msg">{errors.codigo}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="patrimonio">Patrimônio</label>
          <input
            id="patrimonio"
            name="patrimonio"
            type="text"
            value={formData.patrimonio || ''}
            onChange={handleChange}
            placeholder="Ex: PAT-000123"
          />
        </div>

        <div className="form-group">
          <label htmlFor="categoria">Categoria *</label>
          <select
            id="categoria"
            ref={categoriaSelectRef}
            name="categoria"
            type="text"
            value={formData.categoria}
            onChange={handleChange}
            className={errors.categoria ? 'error' : ''}
          >
            <option value="Equipamento">Equipamento</option>
            <option value="Elétrica">Elétrica</option>
            <option value="Manual">Manual</option>
            <option value="Medição">Medição</option>
          </select>
          {errors.categoria && <span className="error-msg">{errors.categoria}</span>}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="marca">Marca</label>
          <input id="marca" name="marca" type="text" value={formData.marca || ''} onChange={handleChange} />
        </div>
        <div className="form-group">
          <label htmlFor="modelo">Modelo</label>
          <input id="modelo" name="modelo" type="text" value={formData.modelo || ''} onChange={handleChange} />
        </div>
        <div className="form-group">
          <label htmlFor="numero_serie">Número de série</label>
          <input id="numero_serie" name="numero_serie" type="text" value={formData.numero_serie || ''} onChange={handleChange} />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="data_aquisicao">Data de aquisição</label>
          <input id="data_aquisicao" name="data_aquisicao" type="date" value={formData.data_aquisicao || ''} onChange={handleChange} />
        </div>
        <div className="form-group">
          <label htmlFor="valor_aquisicao">Valor de aquisição (R$)</label>
          <input id="valor_aquisicao" name="valor_aquisicao" type="number" min="0" step="0.01" value={formData.valor_aquisicao || ''} onChange={handleChange} />
        </div>
        <div className="form-group">
          <label htmlFor="vida_util_estimada">Vida útil estimada</label>
          <input id="vida_util_estimada" name="vida_util_estimada" type="text" value={formData.vida_util_estimada || ''} onChange={handleChange} placeholder="Ex: 36 meses" />
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="status">Status</label>
          <select id="status" name="status" value={formData.status || 'Disponível'} onChange={handleChange}>
            <option value="Disponível">Disponível</option>
            <option value="Em uso">Em uso</option>
            <option value="Em manutenção">Em manutenção</option>
            <option value="Baixado">Baixado</option>
          </select>
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="minimo">Mínimo *</label>
          <input
            id="minimo"
            name="minimo"
            type="number"
            min="0"
            value={formData.minimo}
            onChange={handleChange}
            className={errors.minimo ? 'error' : ''}
          />
          {errors.minimo && <span className="error-msg">{errors.minimo}</span>}
        </div>

        <div className="form-group">
          <label htmlFor="preco">Preço (R$)</label>
          <input
            id="preco"
            name="preco"
            type="number"
            min="0"
            step="0.01"
            value={formData.preco}
            onChange={handleChange}
            className={errors.preco ? 'error' : ''}
          />
          {errors.preco && <span className="error-msg">{errors.preco}</span>}
        </div>
      </div>

      <div className="form-row">
        <div className="form-group">
          <label htmlFor="unidade">Unidade *</label>
          <select
            id="unidade"
            name="unidade"
            value={formData.unidade}
            onChange={handleChange}
            className={errors.unidade ? 'error' : ''}
          >
            <option value="un">un</option>
            <option value="pc">pc</option>
            <option value="kg">kg</option>
            <option value="m">m</option>
            <option value="l">l</option>
            <option value="cx">cx</option>
          </select>
          {errors.unidade && <span className="error-msg">{errors.unidade}</span>}
        </div>
      </div>

      <div className="form-group">
        <label htmlFor="descricao">Descrição</label>
        <textarea
          id="descricao"
          name="descricao"
          rows="3"
          value={formData.descricao}
          onChange={handleChange}
          placeholder="Informações adicionais do equipamento"
        />
      </div>

      <div className="form-buttons">
        <button type="submit" className="btn-success">✅ Salvar</button>
        <button type="button" className="btn-cancel" onClick={onCancel}>✖ Cancelar</button>
      </div>
    </form>
  );
}

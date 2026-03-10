import React from 'react';
import './ProductTable.css';
import EquipmentForm from './EquipmentForm';

export default function EquipmentTable({
  equipments,
  onEdit,
  onDelete,
  onMove,
  showMoveAction = false,
  editingId,
  onCancelEdit,
  onSaveEdit,
  selectedIds = [],
  onToggleSelect,
  onToggleSelectAll,
}) {
  const equipmentBeingEdited = equipments.find(e => e.id === editingId);
  const selectedSet = new Set(selectedIds);
  const allSelected = equipments.length > 0 && equipments.every(e => selectedSet.has(e.id));

  if (equipments.length === 0) {
    return (
      <div className="empty-state">
        <p>🛠️ Nenhum equipamento cadastrado</p>
      </div>
    );
  }

  return (
    <div className="equipment-table-container">
      {editingId && equipmentBeingEdited && (
        <div className="edit-form-container">
          <h3>Editar Equipamento</h3>
          <EquipmentForm
            initialData={equipmentBeingEdited}
            onSubmit={(data) => onSaveEdit(editingId, data)}
            onCancel={onCancelEdit}
          />
        </div>
      )}

      <table className="equipment-table">
        <thead>
          <tr>
            <th>
              <input
                type="checkbox"
                checked={allSelected}
                onChange={(e) => onToggleSelectAll?.(e.target.checked)}
                title="Selecionar todos"
              />
            </th>
            <th>Código</th>
            <th>Patrimônio</th>
            <th>Nome</th>
            <th>Categoria</th>
            <th>Qtd</th>
            <th>Mín</th>
            <th>Preço</th>
            <th>Valor Total</th>
            <th>Ações</th>
          </tr>
        </thead>
        <tbody>
          {equipments.map(equipment => {
            const preco = Number(equipment.preco) || 0;
            const quantidade = Number(equipment.quantidade) || 0;
            const minimo = Number(equipment.minimo) || 0;

            return (
              <tr key={equipment.id} className={quantidade <= minimo ? 'low-stock' : ''}>
                <td>
                  <input
                    type="checkbox"
                    checked={selectedSet.has(equipment.id)}
                    onChange={() => onToggleSelect?.(equipment.id)}
                    title="Selecionar item"
                  />
                </td>
                <td className="code">{equipment.codigo}</td>
                <td>{equipment.patrimonio || '-'}</td>
                <td className="name">{equipment.nome}</td>
                <td className="category">{equipment.categoria}</td>
                <td className="qty">
                  <span className={quantidade <= minimo ? 'alert' : ''}>
                    {quantidade}
                  </span>
                </td>
                <td className="minimum">{minimo}</td>
                <td className="price">R$ {preco.toFixed(2)}</td>
                <td className="total">R$ {(quantidade * preco).toFixed(2)}</td>
                <td className="actions">
                  {showMoveAction && (
                    <button
                      className="btn-small btn-move"
                      onClick={() => onMove(equipment.id)}
                      title="Registrar retirada/devolução"
                    >
                      🔄
                    </button>
                  )}
                  <button
                    className="btn-small btn-edit"
                    onClick={() => onEdit(equipment.id)}
                    title="Editar"
                  >
                    ✏️
                  </button>
                  <button
                    className="btn-small btn-delete"
                    onClick={() => onDelete(equipment.id)}
                    title="Deletar"
                  >
                    🗑️
                  </button>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

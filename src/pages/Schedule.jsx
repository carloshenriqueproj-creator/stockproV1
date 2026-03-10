import React from 'react';
import { useDataContext } from '../context/DataContext';
import ObraManagementPage from '../components/ObraManagementPage';

export default function Schedule() {
  const { cronograma, addCronograma, updateCronograma, deleteCronograma } = useDataContext();

  return (
    <ObraManagementPage
      title="Cronograma"
      subtitle="Planejamento e acompanhamento das etapas"
      items={cronograma}
      onAdd={addCronograma}
      onUpdate={updateCronograma}
      onDelete={deleteCronograma}
      showValue={false}
      showCompany={false}
    />
  );
}

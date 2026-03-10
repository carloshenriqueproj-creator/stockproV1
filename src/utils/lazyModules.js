let xlsxPromise;
let jsPdfPromise;
let autoTablePromise;

export async function loadXLSX() {
  if (!xlsxPromise) {
    xlsxPromise = import('xlsx');
  }
  const mod = await xlsxPromise;
  return mod.default || mod;
}

export async function loadJsPDF() {
  if (!jsPdfPromise) {
    jsPdfPromise = import('jspdf');
  }
  const mod = await jsPdfPromise;
  return mod.jsPDF || mod.default || mod;
}

export async function loadAutoTable() {
  if (!autoTablePromise) {
    autoTablePromise = import('jspdf-autotable');
  }
  const mod = await autoTablePromise;
  return mod.default || mod;
}

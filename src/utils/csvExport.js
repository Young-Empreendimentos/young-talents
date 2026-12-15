/**
 * Gera CSV, XLS e PDF a partir de candidatos e lista de campos (keys).
 * Usado na exportação filtrada (Banco de Talentos / Relatórios).
 */

import { formatCandidateDate, formatCandidateTimestamp, formatCandidateChildren, getCandidateAge } from './candidateDisplay';
// xlsx/jspdf são pesados (~centenas de KB) e só servem na exportação — carregados
// sob demanda (import dinâmico) para não entrarem no pacote inicial do app.

const UTF8_BOM = '\uFEFF';

/**
 * Escapa um valor para célula CSV (quotes e quebras de linha).
 */
function escapeCsvCell(value) {
  if (value == null) return '';
  const str = String(value);
  if (str.includes('"') || str.includes(',') || str.includes('\n') || str.includes('\r')) {
    return '"' + str.replace(/"/g, '""') + '"';
  }
  return str;
}

// Chaves de CANDIDATE_FIELDS que não batem com o nome do campo no candidato carregado.
// CANDIDATE_FIELDS também serve à importação de planilha, por isso o conserto fica aqui:
// antes, "Email Secundário" e "Referências" saíam sempre em branco.
const APELIDOS = { email_secondary: 'emailSecondary', references: 'professionalReferences' };

/** Campos da lista que não existem no banco: sairiam sempre em branco, então nem são oferecidos. */
export const CAMPOS_SEM_DADO = new Set(['testNotes', 'external_id', 'jobId']);

function valorBruto(candidate, key) {
  const v = candidate?.[key];
  return (v == null || v === '') && APELIDOS[key] ? candidate?.[APELIDOS[key]] : v;
}

/**
 * Formata o valor de um campo do candidato para a exportação (CSV, Excel e PDF).
 */
export function formatCellValue(candidate, key, fieldType) {
  // Idade de hoje (pela data de nascimento), não a do dia da inscrição que fica na coluna.
  if (key === 'age') {
    const idade = getCandidateAge(candidate);
    return idade == null ? '' : String(idade);
  }

  const raw = valorBruto(candidate, key);
  if (raw == null || raw === '') return '';
  if (key === 'childrenCount') return formatCandidateChildren(raw) ?? String(raw);

  switch (fieldType) {
    case 'date':
      return formatCandidateDate(raw) ?? '';
    case 'datetime':
      return formatCandidateTimestamp(raw) ?? '';
    case 'boolean': {
      // No banco estes campos são TEXTO ("Sim", "Não", "Talvez", "Sou formado"...).
      // Antes só valia true/false de verdade, e a coluna saía em branco.
      if (raw === true) return 'Sim';
      if (raw === false) return 'Não';
      const texto = String(raw).trim();
      if (texto.toLowerCase() === 'true') return 'Sim';
      if (texto.toLowerCase() === 'false') return 'Não';
      return texto;
    }
    case 'tags':
      return Array.isArray(raw) ? raw.join(', ') : (raw && typeof raw === 'string' ? raw : '');
    default:
      return String(raw);
  }
}

/**
 * Gera o conteúdo CSV (string) a partir dos candidatos e das colunas selecionadas.
 *
 * @param {object[]} candidates - Lista de candidatos (já filtrada)
 * @param {string[]} fieldKeys - Keys dos campos a exportar (ex.: ['email', 'fullName', 'phone'])
 * @param {object} options - Opções
 * @param {object} options.headerLabels - Mapa key -> label para cabeçalho (ex.: de CANDIDATE_FIELDS)
 * @param {string} options.separator - Separador (default ',')
 * @returns {string} Conteúdo CSV (sem BOM; o caller pode adicionar)
 */
export function buildCsvFromCandidates(candidates, fieldKeys, options = {}) {
  const headerLabels = options.headerLabels || {};
  const separator = options.separator || ',';
  const fields = fieldKeys.map(key => ({ key, label: headerLabels[key] || key }));

  const headerRow = fields.map(f => escapeCsvCell(f.label)).join(separator);
  const rows = [headerRow];

  for (const candidate of candidates) {
    const cells = fieldKeys.map(key => {
      const type = (options.fieldTypes && options.fieldTypes[key]) || 'text';
      const value = formatCellValue(candidate, key, type);
      return escapeCsvCell(value);
    });
    rows.push(cells.join(separator));
  }

  return rows.join('\r\n');
}

/**
 * Retorna cabeçalhos e linhas formatadas para uso em XLS/PDF (reutiliza formatação do CSV).
 * @returns {{ headers: string[], rows: string[][] }}
 */
export function getExportData(candidates, fieldKeys, options = {}) {
  const headerLabels = options.headerLabels || {};
  const headers = fieldKeys.map(key => headerLabels[key] || key);
  const rows = candidates.map(c =>
    fieldKeys.map(key => {
      const type = (options.fieldTypes && options.fieldTypes[key]) || 'text';
      return formatCellValue(c, key, type);
    })
  );
  return { headers, rows };
}

/**
 * Gera e dispara download de arquivo Excel (.xlsx).
 */
export async function downloadXls(candidates, fieldKeys, options = {}, filename) {
  const XLSX = await import('xlsx');
  const { headers, rows } = getExportData(candidates, fieldKeys, options);
  const data = [headers, ...rows];
  const ws = XLSX.utils.aoa_to_sheet(data);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Candidatos');
  XLSX.writeFile(wb, filename || defaultExportFilename('xlsx'));
}

// Largura de cada coluna no PDF (mm), pelo tipo do campo. Texto longo ganha espaço para ser lido.
const LARGURA_PDF = { textarea: 78, url: 52, email: 50, text: 36, select: 32, tags: 32, phone: 30, datetime: 28, boolean: 26, date: 21, number: 15 };
const LARGURA_PDF_POR_CAMPO = { fullName: 46 };
const MARGEM_PDF = 8;

/**
 * Monta o PDF da lista (sem baixar). Separado do download para poder ser conferido em teste.
 *
 * Com poucas colunas a tabela ocupa a largura da folha. Com muitas, cada coluna mantém uma
 * largura legível e a tabela continua nas folhas seguintes, repetindo a 1ª coluna (o nome)
 * em todas — antes tudo era espremido numa folha só e os textos viravam tiras ilegíveis.
 */
export async function montarPdf(candidates, fieldKeys, options = {}) {
  const { jsPDF } = await import('jspdf');
  const autoTable = (await import('jspdf-autotable')).default;
  const { headers, rows } = getExportData(candidates, fieldKeys, options);
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  const larguraUtil = doc.internal.pageSize.getWidth() - MARGEM_PDF * 2;

  const larguras = fieldKeys.map((k) => LARGURA_PDF_POR_CAMPO[k] || LARGURA_PDF[(options.fieldTypes || {})[k]] || LARGURA_PDF.text);
  const cabeNaFolha = larguras.reduce((a, b) => a + b, 0) <= larguraUtil;
  const columnStyles = {};
  if (!cabeNaFolha) larguras.forEach((w, i) => { columnStyles[i] = { cellWidth: w }; });

  const agora = options.agora ? new Date(options.agora) : new Date();
  const titulo = `Candidatos (${candidates.length}) · exportado em ${agora.toLocaleDateString('pt-BR')} às ${agora.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;

  autoTable(doc, {
    head: [headers],
    body: rows,
    startY: 15,
    margin: { top: 15, right: MARGEM_PDF, bottom: 11, left: MARGEM_PDF },
    styles: { fontSize: 7.5, cellPadding: 1.4, overflow: 'linebreak', valign: 'top', textColor: [23, 20, 15], lineColor: [230, 225, 215], lineWidth: 0.1 },
    headStyles: { fillColor: [12, 12, 12], textColor: [255, 255, 255], fontStyle: 'bold' },
    alternateRowStyles: { fillColor: [246, 245, 242] },
    columnStyles,
    rowPageBreak: 'avoid', // não corta a linha de um candidato entre duas folhas (só se ela for maior que a folha)
    ...(cabeNaFolha ? {} : { horizontalPageBreak: true, horizontalPageBreakRepeat: 0 }),
    didDrawPage: () => {
      const largura = doc.internal.pageSize.getWidth();
      const altura = doc.internal.pageSize.getHeight();
      doc.setFontSize(10); doc.setTextColor(23, 20, 15);
      doc.text(titulo, MARGEM_PDF, 10);
      doc.setFontSize(7.5); doc.setTextColor(114, 107, 96);
      doc.text(`Página ${doc.internal.getNumberOfPages()}`, largura - MARGEM_PDF, altura - 5, { align: 'right' });
    },
  });
  return doc;
}

/**
 * Gera e dispara download de PDF com tabela de candidatos.
 */
export async function downloadPdf(candidates, fieldKeys, options = {}, filename) {
  const doc = await montarPdf(candidates, fieldKeys, options);
  doc.save(filename || defaultExportFilename('pdf'));
}

/**
 * Dispara o download do CSV no navegador.
 * Usa UTF-8 com BOM para o Excel abrir corretamente em pt-BR.
 *
 * @param {string} csvContent - Conteúdo CSV (sem BOM)
 * @param {string} filename - Nome do arquivo (ex.: candidatos_2025-03-10.csv)
 */
export function downloadCsv(csvContent, filename = 'candidatos_export.csv') {
  const blob = new Blob([UTF8_BOM + csvContent], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

/**
 * Gera nome de arquivo com data e hora.
 * @param {string} [ext='csv'] - Extensão: 'csv' | 'xlsx' | 'pdf'
 */
export function defaultExportFilename(ext = 'csv') {
  const now = new Date();
  const date = now.toISOString().slice(0, 10);
  const time = now.toTimeString().slice(0, 5).replace(':', '-');
  const base = `candidatos_export_${date}_${time}`;
  const suffix = ext === 'xlsx' ? '.xlsx' : ext === 'pdf' ? '.pdf' : '.csv';
  return base + suffix;
}

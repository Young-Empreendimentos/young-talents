// Avaliações de RESPOSTA ESCRITA — contas usadas pelas telas do RH.
// A nota que vale é a que a RPC talents_aval_corrigir_escrita grava no banco. Aqui é o mesmo
// cálculo, para mostrar a prévia enquanto a pessoa corrige (conferido em correcaoEscrita.test.js).

export const NOTA_MAX = 10; // cada questão vale de 0 a 10; a nota final vai de 0 a 100

export const ehProvaEscrita = (prova) =>
  Array.isArray(prova) && prova.length > 0 && prova.every((q) => q?.formato === 'escrita');

export const respostaDe = (respostas, slot) => String(respostas?.[slot] ?? '').trim();

export const notaValida = (n) => typeof n === 'number' && Number.isFinite(n) && n >= 0 && n <= NOTA_MAX;

/**
 * Como está a correção com as notas dadas até agora.
 * Resposta em branco vale zero e já conta como corrigida. A nota final (0 a 100) só existe
 * quando todas as questões têm nota: média das notas × 10, com uma casa decimal.
 */
export function resumoCorrecao(prova, respostas, itens) {
  const lista = Array.isArray(prova) ? prova : [];
  let corrigidas = 0;
  let emBranco = 0;
  let soma = 0;
  for (const q of lista) {
    if (respostaDe(respostas, q.slot) === '') { emBranco++; corrigidas++; continue; }
    const n = itens?.[q.slot]?.nota;
    if (notaValida(n)) { corrigidas++; soma += n; }
  }
  const total = lista.length;
  const completa = total > 0 && corrigidas === total;
  return {
    total, corrigidas, emBranco, faltam: total - corrigidas, completa,
    nota: completa ? Math.round((soma / total) * 100) / 10 : null,
  };
}

/** Situação gravada de uma tentativa escrita já entregue (para as listas). */
export function situacaoCorrecao(t) {
  const c = t?.correcao || null;
  const total = Number(c?.total) || 0;
  const corrigidas = Number(c?.corrigidas) || 0;
  if (t?.corrigido_em && t?.nota != null) return { key: 'corrigida', label: 'Corrigida', corrigidas: total, total, nota: Number(t.nota) };
  if (c && total > 0) return { key: 'parcial', label: `Correção ${corrigidas} de ${total}`, corrigidas, total, nota: null };
  return { key: 'pendente', label: 'Aguardando correção', corrigidas: 0, total, nota: null };
}

/** O que os sensores registraram, em frases curtas para quem corrige. */
export function sinaisDaTentativa(eventos) {
  const e = eventos || {};
  const out = [];
  if (e.saiu_aba_qtd > 0) out.push({ key: 'saiu', texto: `Saiu da aba ${e.saiu_aba_qtd}×`, seg: e.saiu_aba_seg || 0 });
  if (e.colou_qtd > 0) out.push({ key: 'colou', texto: `Colou texto ${e.colou_qtd}×` });
  if (e.copiou_qtd > 0) out.push({ key: 'copiou', texto: `Tentou copiar o enunciado ${e.copiou_qtd}×` });
  if (e.recarregou_qtd > 0) out.push({ key: 'recarregou', texto: `Recarregou a página ${e.recarregou_qtd}×` });
  if (e.atraso_seg > 0) out.push({ key: 'atraso', texto: 'Enviou depois do tempo', seg: e.atraso_seg });
  else if (e.encerrado_por === 'tempo') out.push({ key: 'tempo', texto: 'Encerrada pelo tempo' });
  return out;
}

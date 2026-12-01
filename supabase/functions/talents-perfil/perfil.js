// Lógica pura do "Perfil de trabalho" (escolha forçada em pares).
// Usada pela edge function talents-perfil e testada em src/avaliacoes/perfil.test.js.
//
// Cada questão (talents_aval_questoes.spec) é um PAR de frases:
//   { formato:'par', polo:'positivo'|'negativo'|'sinceridade', a:{texto,fator}, b:{texto,fator} }
// - positivo: duas qualidades de fatores diferentes -> o ponto vai para o fator da frase ESCOLHIDA.
// - negativo: dois pontos fracos de fatores diferentes -> admitir o fraco de um fator dá o ponto
//             ao fator da frase NÃO escolhida.
// - sinceridade: uma frase "boa demais para ser verdade" (ideal:true) contra uma admissão comum.
//             Não pontua fator; conta quantas vezes a pessoa escolheu a frase ideal.
// Como todo par dá exatamente 1 ponto a um fator, ninguém consegue sair "alto em tudo".

export const FATORES = ['Abertura', 'Organização', 'Extroversão', 'Amabilidade', 'Estabilidade emocional'];
export const ENUNCIADO_PAR = 'Qual das duas frases tem mais a ver com você no trabalho?';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffle(arr, rng) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** A questão do banco é um par de escolha forçada? */
export const ehPar = (q) => !!(q && q.spec && q.spec.formato === 'par' && q.spec.a && q.spec.b);

/** A prova guardada na tentativa já está no formato de pares? */
export const provaEhPar = (prova) => Array.isArray(prova) && prova.length > 0 && prova.every((q) => q && q.formato === 'par' && Array.isArray(q.opcoes) && q.opcoes.length === 2);

/** Monta a prova do candidato: embaralha os blocos e o lado de cada frase (pela semente do convite). */
export function montarPares(questoes, seed) {
  const rng = mulberry32(Number(seed) || 1);
  return shuffle(questoes.filter(ehPar), rng).map((q, idx) => {
    const s = q.spec;
    const lados = rng() < 0.5 ? [s.a, s.b] : [s.b, s.a];
    return {
      slot: idx,
      questao_id: q.id,
      formato: 'par',
      polo: s.polo || 'positivo',
      enunciado: ENUNCIADO_PAR,
      opcoes: lados.map((o) => {
        const op = { texto: o.texto };
        if (o.fator) op.fator = o.fator;
        if (o.ideal) op.ideal = true;
        return op;
      }),
    };
  });
}

/** O que vai para o navegador do candidato: só os textos (nunca fator, polo ou ideal). */
export function paraCliente(prova) {
  return prova.map((q) => ({ slot: q.slot, formato: 'par', enunciado: q.enunciado, opcoes: q.opcoes.map((o) => o.texto) }));
}

/** Mantém só respostas válidas (slot existente, valor 0 ou 1). */
export function limparRespostas(prova, respostas) {
  const out = {};
  for (const q of prova) {
    const r = respostas ? (respostas[q.slot] ?? respostas[String(q.slot)]) : undefined;
    if (r === 0 || r === 1 || r === '0' || r === '1') out[q.slot] = Number(r);
  }
  return out;
}

function mediana(nums) {
  const v = nums.filter((n) => Number.isFinite(n)).sort((x, y) => x - y);
  if (!v.length) return null;
  const m = Math.floor(v.length / 2);
  return v.length % 2 ? v[m] : Math.round(((v[m - 1] + v[m]) / 2) * 10) / 10;
}

/** Nível do índice de sinceridade a partir de quantas frases "ideais" foram escolhidas. */
export function nivelSinceridade(ideais, total) {
  if (!total) return 'ok';
  const p = ideais / total;
  if (p >= 0.5) return 'alto';
  if (p >= 0.33) return 'atencao';
  return 'ok';
}

/** Pontua a prova. Devolve { <fator>: {pontos,max,pct}, _meta: {...} }. */
export function pontuarPares(prova, respostas, eventos) {
  const limpas = limparRespostas(prova, respostas);
  const pts = {}; const max = {};
  for (const f of FATORES) { pts[f] = 0; max[f] = 0; }
  let pares = 0; let respondidos = 0; let ideais = 0; let totalSinc = 0;

  for (const q of prova) {
    const idx = Object.prototype.hasOwnProperty.call(limpas, q.slot) ? limpas[q.slot] : null;
    if (q.polo === 'sinceridade') {
      totalSinc++;
      if (idx != null && q.opcoes[idx].ideal) ideais++;
      continue;
    }
    pares++;
    for (const o of q.opcoes) {
      if (!o.fator) continue;
      if (!(o.fator in max)) { max[o.fator] = 0; pts[o.fator] = 0; }
      max[o.fator]++;
    }
    if (idx == null) continue;
    respondidos++;
    const ganhou = q.polo === 'negativo' ? q.opcoes[1 - idx].fator : q.opcoes[idx].fator;
    if (ganhou) pts[ganhou]++;
  }

  const perfil = {};
  for (const f of Object.keys(max)) {
    if (!max[f]) continue;
    perfil[f] = { pontos: pts[f], max: max[f], pct: Math.round((pts[f] / max[f]) * 100) };
  }

  const tpq = (eventos && eventos.tempo_por_questao) || {};
  const tempos = prova.map((q) => Number(tpq[q.slot] ?? tpq[String(q.slot)])).filter((n) => Number.isFinite(n));

  perfil._meta = {
    formato: 'escolha_forcada',
    versao: 1,
    pares,
    respondidos,
    sinceridade: { ideais, total: totalSinc, nivel: nivelSinceridade(ideais, totalSinc) },
    tempo_mediano_seg: mediana(tempos),
  };
  return perfil;
}

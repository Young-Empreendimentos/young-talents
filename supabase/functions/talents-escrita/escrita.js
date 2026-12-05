// Avaliação de RESPOSTA ESCRITA: o candidato digita, alguém da equipe dá a nota depois.
// Lógica pura (sem banco), usada pela edge function talents-escrita e pelos testes
// (src/avaliacoes/escrita.test.js). O que o corretor lê ("o que observar") nunca vai ao navegador
// do candidato: paraCliente() devolve só o número e o enunciado.

export const MAX_CARACTERES = 4000; // por resposta
export const TOLERANCIA_SEG = 120; // folga do cronômetro (rede lenta, relógio do navegador)
export const FOLGA_SEM_LIMITE_MIN = 120; // sem cronômetro: quem começou dentro do prazo ainda envia até 2 h depois

const LIMITE_NUM = 1000000;
const CONTADORES = ['saiu_aba_qtd', 'saiu_aba_seg', 'colou_qtd', 'copiou_qtd', 'saiu_tela_cheia_qtd'];
const POR_QUESTAO = ['tempo_por_questao', 'fora_por_questao', 'colou_por_questao', 'colou_chars_por_questao'];
// Só o servidor escreve estas chaves; o que vier do navegador com esses nomes é descartado.
export const CHAVES_SERVIDOR = ['comecou_em', 'recarregou_qtd', 'encerrado_por', 'atraso_seg'];

export const ehEscrita = (q) => !!q && !!q.spec && q.spec.formato === 'escrita';

export const provaEhEscrita = (prova) =>
  Array.isArray(prova) && prova.length > 0 && prova.every((q) => q && q.formato === 'escrita');

const ordemDe = (q) => {
  const n = Number(q && q.spec && q.spec.ordem);
  return Number.isFinite(n) ? n : Number.MAX_SAFE_INTEGER;
};

/** Monta a prova na ordem do cadastro (spec.ordem). Não embaralha: todos respondem na mesma sequência. */
export function montarEscrita(questoes) {
  return (questoes || [])
    .filter(ehEscrita)
    .map((q, i) => ({ q, i }))
    .sort((a, b) => ordemDe(a.q) - ordemDe(b.q) || a.i - b.i)
    .map(({ q }, idx) => ({
      slot: idx,
      questao_id: q.id,
      formato: 'escrita',
      titulo: String(q.assunto || '').trim(),
      enunciado: String(q.enunciado || ''),
      criterio: String(q.explicacao || '').trim(),
    }));
}

/** O que o navegador do candidato recebe: nada de título nem de critério de correção. */
export const paraCliente = (prova) => (prova || []).map((q) => ({ slot: q.slot, enunciado: q.enunciado }));

const limparTexto = (v) =>
  String(v)
    .replace(/\r\n?/g, '\n')
    // tira caracteres de controle, menos tab e quebra de linha
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .slice(0, MAX_CARACTERES);

/** Só texto, só das questões que existem, cortado no limite. Resposta vazia não é gravada. */
export function limparRespostas(prova, respostas) {
  const out = {};
  const r = respostas && typeof respostas === 'object' ? respostas : {};
  for (const q of prova || []) {
    const v = r[q.slot];
    if (typeof v !== 'string') continue;
    const t = limparTexto(v);
    if (t.trim() !== '') out[q.slot] = t;
  }
  return out;
}

const inteiro = (v) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) && n > 0 ? Math.min(n, LIMITE_NUM) : 0;
};

/** Do navegador só entram contadores numéricos conhecidos, e só das questões que existem. */
export function limparEventos(prova, eventos) {
  const e = eventos && typeof eventos === 'object' ? eventos : {};
  const out = {};
  for (const k of CONTADORES) {
    const n = inteiro(e[k]);
    if (n) out[k] = n;
  }
  for (const k of POR_QUESTAO) {
    const origem = e[k] && typeof e[k] === 'object' ? e[k] : {};
    const mapa = {};
    for (const q of prova || []) {
      const n = inteiro(origem[q.slot]);
      if (n) mapa[q.slot] = n;
    }
    if (Object.keys(mapa).length) out[k] = mapa;
  }
  return out;
}

/** Mantém o que o servidor já tinha gravado (início, recargas…) e troca só os contadores do navegador. */
export function juntarEventos(prova, gravados, doNavegador) {
  const out = limparEventos(prova, doNavegador);
  const g = gravados && typeof gravados === 'object' ? gravados : {};
  for (const k of CHAVES_SERVIDOR) if (g[k] != null) out[k] = g[k];
  return out;
}

const ms = (v) => {
  if (v == null || v === '') return null;
  const n = typeof v === 'number' ? v : new Date(v).getTime();
  return Number.isFinite(n) ? n : null;
};

/** Segundos que faltam no cronômetro. null = sem limite de tempo. Antes de começar, o tempo cheio. */
export function restanteSeg(duracaoMin, comecouEm, agora) {
  const d = Number(duracaoMin);
  if (!Number.isFinite(d) || d <= 0) return null;
  const ini = ms(comecouEm);
  if (ini == null) return Math.round(d * 60);
  return Math.max(0, Math.round(d * 60 - (ms(agora) - ini) / 1000));
}

/** Segundos desde o começo (o que vale como tempo total é o relógio do servidor). */
export function decorridoSeg(comecouEm, agora) {
  const ini = ms(comecouEm);
  if (ini == null) return null;
  return Math.max(0, Math.round((ms(agora) - ini) / 1000));
}

/**
 * Situação do prazo:
 *  - 'tempo_esgotado': tem cronômetro, começou e o tempo acabou (com a folga);
 *  - 'expirado': o convite venceu e a pessoa não estava no meio da avaliação;
 *  - 'ok': pode carregar, salvar rascunho e enviar.
 * Quem começou antes de o convite vencer termina: com cronômetro, até o tempo acabar;
 * sem cronômetro, até FOLGA_SEM_LIMITE_MIN depois do vencimento.
 */
export function situacaoPrazo({ expiraEm, comecouEm, duracaoMin, agora }) {
  const now = ms(agora);
  const exp = ms(expiraEm);
  const ini = ms(comecouEm);
  const d = Number(duracaoMin);
  const temLimite = Number.isFinite(d) && d > 0;
  if (ini != null && temLimite && now > ini + d * 60000 + TOLERANCIA_SEG * 1000) return 'tempo_esgotado';
  if (exp != null && now > exp) {
    const comecouNoPrazo = ini != null && ini <= exp;
    if (!comecouNoPrazo) return 'expirado';
    if (!temLimite && now > exp + FOLGA_SEM_LIMITE_MIN * 60000) return 'expirado';
  }
  return 'ok';
}

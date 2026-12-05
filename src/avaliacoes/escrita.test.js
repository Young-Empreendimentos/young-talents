import { describe, it, expect } from 'vitest';
import {
  MAX_CARACTERES, TOLERANCIA_SEG, FOLGA_SEM_LIMITE_MIN, ehEscrita, provaEhEscrita, montarEscrita, paraCliente,
  limparRespostas, limparEventos, juntarEventos, restanteSeg, decorridoSeg, situacaoPrazo,
} from '../../supabase/functions/talents-escrita/escrita.js';
import { AVALIACAO, QUESTOES, linhasQuestoes, canonico } from '../../scripts/avaliacoes/comercial-itens.mjs';
import { ehProvaEscrita, resumoCorrecao, situacaoCorrecao, sinaisDaTentativa } from './correcaoEscrita.js';

const questoes = linhasQuestoes().map((l, i) => ({ id: `q${i + 1}`, tipo: 'fixa', ...l }));
const prova = montarEscrita(questoes);
const q = (id) => QUESTOES.find((x) => x.id === id);

describe('banco da avaliação Comercial', () => {
  it('tem 12 questões escritas: 6 da Caroline e 6 novas, com título, enunciado e guia de correção', () => {
    expect(QUESTOES).toHaveLength(12);
    expect(QUESTOES.filter((x) => x.autora === 'Caroline')).toHaveLength(6);
    expect(new Set(QUESTOES.map((x) => x.id)).size).toBe(12);
    expect(new Set(QUESTOES.map((x) => x.titulo)).size).toBe(12);
    for (const x of QUESTOES) {
      expect(x.titulo.length).toBeGreaterThan(5);
      expect(x.enunciado.length).toBeGreaterThan(80);
      expect(x.observar.length).toBeGreaterThan(40);
    }
    expect(linhasQuestoes().map((l) => l.spec)).toEqual(QUESTOES.map((_, i) => ({ formato: 'escrita', ordem: i + 1 })));
    expect(canonico()).toBe(canonico(linhasQuestoes()));
  });

  it('nada que o candidato lê usa a palavra "prova"', () => {
    for (const texto of [AVALIACAO.nome, AVALIACAO.descricao, ...QUESTOES.map((x) => x.enunciado)]) {
      expect(texto).not.toMatch(/\bprovas?\b/i);
    }
  });

  it('gabarito das questões de conta confere', () => {
    const moeda = (n) => `R$ ${n.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`;

    // 5 — entrada, ato, saldo e comissão
    const tabela = 200000;
    const entrada = tabela * 0.10;
    expect(q('conta_entrada').enunciado).toContain(moeda(tabela));
    for (const v of [entrada, entrada * 0.5, (entrada * 0.5) / 5, tabela - entrada, tabela * 0.005]) {
      expect(q('conta_entrada').observar).toContain(moeda(v));
    }

    // 6 — terrenos e visitas para bater a meta
    const terrenos = Math.ceil(500000 / 75000);
    expect(terrenos).toBe(7);
    expect(6 * 75000).toBeLessThan(500000);
    expect(q('meta_vgv').observar).toContain('7 terrenos');
    expect(q('meta_vgv').observar).toContain(`${terrenos / 0.5} visitas`);

    // 11 — parcela e limite de renda
    const lote = 150000;
    const parcela10 = (lote * 0.90) / 120;
    const parcela20 = (lote * 0.80) / 120;
    const limite = 4200 * 0.25;
    expect(parcela10).toBe(1125);
    expect(parcela20).toBe(1000);
    expect(parcela10).toBeGreaterThan(limite);
    expect(parcela20).toBeLessThanOrEqual(limite);
    for (const v of [parcela10, limite, parcela20, lote * 0.90, lote * 0.80, lote * 0.20, lote * 0.10]) {
      expect(q('conta_parcela').observar).toContain(moeda(v));
    }

    // 12 — taxas do funil
    const g = q('funil').observar;
    expect(24 / 120).toBe(0.2);
    expect(32 / 80).toBe(0.4);
    expect(6 / 24).toBe(0.25);
    expect(4 / 32).toBe(0.125);
    expect(120 * 0.4 * (6 / 24)).toBe(12);
    for (const trecho of ['A 20%', 'B 40%', 'A 25%', 'B 12,5%', '12 vendas', '48 visitas']) expect(g).toContain(trecho);
  });
});

describe('montagem da avaliação escrita', () => {
  it('segue a ordem do cadastro, mesmo que as questões cheguem fora de ordem', () => {
    expect(provaEhEscrita(prova)).toBe(true);
    expect(prova.map((p) => p.slot)).toEqual([...Array(12).keys()]);
    expect(prova.map((p) => p.titulo)).toEqual(QUESTOES.map((x) => x.titulo));
    const embaralhadas = [...questoes].reverse();
    expect(montarEscrita(embaralhadas).map((p) => p.questao_id)).toEqual(prova.map((p) => p.questao_id));
  });

  it('ignora questão que não é de resposta escrita', () => {
    const mistas = [...questoes, { id: 'x', enunciado: '2 + 2?', spec: { opcoes: ['4', '5'], correta: 0 } }];
    expect(mistas.filter(ehEscrita)).toHaveLength(12);
    expect(montarEscrita(mistas)).toHaveLength(12);
    expect(provaEhEscrita([])).toBe(false);
    expect(provaEhEscrita([{ slot: 0, enunciado: 'x', opcoes: [], correta: -1 }])).toBe(false);
  });

  it('o candidato recebe só número e enunciado: título e guia de correção ficam no servidor', () => {
    const cliente = paraCliente(prova);
    expect(cliente).toHaveLength(12);
    for (const c of cliente) expect(Object.keys(c).sort()).toEqual(['enunciado', 'slot']);
    const enviado = JSON.stringify(cliente);
    for (const x of QUESTOES) {
      expect(enviado).not.toContain(x.observar.slice(0, 40));
      if (!x.enunciado.includes(x.titulo)) expect(enviado).not.toContain(JSON.stringify(x.titulo).slice(1, -1));
    }
    expect(enviado).not.toMatch(/Gabarito/i);
  });
});

describe('limpeza do que vem do navegador', () => {
  it('guarda só texto das questões que existem, cortado no limite', () => {
    const r = limparRespostas(prova, {
      0: 'Bom dia!\r\nEntendo a comparação.', 1: '   ', 2: 7, 3: null, 4: 'x'.repeat(MAX_CARACTERES + 500),
      99: 'questão que não existe', 5: 'com\u0000controle\u0007',
    });
    expect(Object.keys(r).sort()).toEqual(['0', '4', '5']);
    expect(r[0]).toBe('Bom dia!\nEntendo a comparação.');
    expect(r[4]).toHaveLength(MAX_CARACTERES);
    expect(r[5]).toBe('comcontrole');
    expect(limparRespostas(prova, null)).toEqual({});
    expect(limparRespostas(prova, 'texto')).toEqual({});
  });

  it('dos sensores entram só contadores conhecidos; o que é do servidor não pode ser forjado', () => {
    const doNavegador = {
      saiu_aba_qtd: 2, saiu_aba_seg: 70.4, colou_qtd: '3', copiou_qtd: -1, saiu_tela_cheia_qtd: 'abc',
      tempo_por_questao: { 0: 120, 1: 0, 99: 50 }, colou_por_questao: { 3: 2 }, colou_chars_por_questao: { 3: 480 },
      comecou_em: '2000-01-01T00:00:00Z', atraso_seg: 0, recarregou_qtd: 0, encerrado_por: 'x', qualquer: 'coisa',
    };
    expect(limparEventos(prova, doNavegador)).toEqual({
      saiu_aba_qtd: 2, saiu_aba_seg: 70, colou_qtd: 3,
      tempo_por_questao: { 0: 120 }, colou_por_questao: { 3: 2 }, colou_chars_por_questao: { 3: 480 },
    });
    const gravados = { comecou_em: '2026-12-04T12:00:00.000Z', recarregou_qtd: 1, saiu_aba_qtd: 9 };
    const juntos = juntarEventos(prova, gravados, doNavegador);
    expect(juntos.comecou_em).toBe('2026-12-04T12:00:00.000Z');
    expect(juntos.recarregou_qtd).toBe(1);
    expect(juntos.saiu_aba_qtd).toBe(2);
    expect(juntos.encerrado_por).toBeUndefined();
    expect(juntos.qualquer).toBeUndefined();
  });
});

describe('cronômetro e prazo', () => {
  const t0 = Date.parse('2026-12-04T12:00:00Z');
  const min = 60000;

  it('o tempo que falta sai do relógio do servidor', () => {
    expect(restanteSeg(null, null, t0)).toBeNull();
    expect(restanteSeg(0, t0, t0)).toBeNull();
    expect(restanteSeg(60, null, t0)).toBe(3600);
    expect(restanteSeg(60, new Date(t0).toISOString(), t0 + 10 * min)).toBe(3000);
    expect(restanteSeg(60, t0, t0 + 90 * min)).toBe(0);
    expect(decorridoSeg(null, t0)).toBeNull();
    expect(decorridoSeg(t0, t0 + 125000)).toBe(125);
  });

  it('com cronômetro: vale até o tempo acabar, mais a folga', () => {
    const base = { expiraEm: t0 + 24 * 60 * min, comecouEm: t0, duracaoMin: 60 };
    expect(situacaoPrazo({ ...base, agora: t0 + 59 * min })).toBe('ok');
    expect(situacaoPrazo({ ...base, agora: t0 + 60 * min + (TOLERANCIA_SEG - 1) * 1000 })).toBe('ok');
    expect(situacaoPrazo({ ...base, agora: t0 + 60 * min + (TOLERANCIA_SEG + 1) * 1000 })).toBe('tempo_esgotado');
  });

  it('convite vencido: quem não começou não entra; quem começou no prazo termina', () => {
    const exp = t0 + 24 * 60 * min;
    expect(situacaoPrazo({ expiraEm: exp, comecouEm: null, duracaoMin: 60, agora: exp + 1 })).toBe('expirado');
    expect(situacaoPrazo({ expiraEm: exp, comecouEm: exp + min, duracaoMin: 60, agora: exp + 2 * min })).toBe('expirado');
    // começou 10 min antes de vencer, com 60 min de cronômetro
    const ini = exp - 10 * min;
    expect(situacaoPrazo({ expiraEm: exp, comecouEm: ini, duracaoMin: 60, agora: exp + 30 * min })).toBe('ok');
    expect(situacaoPrazo({ expiraEm: exp, comecouEm: ini, duracaoMin: 60, agora: exp + 60 * min })).toBe('tempo_esgotado');
    // sem cronômetro: folga fixa depois do vencimento
    expect(situacaoPrazo({ expiraEm: exp, comecouEm: ini, duracaoMin: null, agora: exp + (FOLGA_SEM_LIMITE_MIN - 1) * min })).toBe('ok');
    expect(situacaoPrazo({ expiraEm: exp, comecouEm: ini, duracaoMin: null, agora: exp + (FOLGA_SEM_LIMITE_MIN + 1) * min })).toBe('expirado');
    expect(situacaoPrazo({ expiraEm: null, comecouEm: null, duracaoMin: null, agora: t0 })).toBe('ok');
  });
});

describe('correção (prévia da tela, igual à conta da RPC)', () => {
  const respostas = Object.fromEntries(prova.map((p) => [p.slot, `resposta ${p.slot + 1}`]));

  it('só fecha a nota quando todas as questões têm nota', () => {
    expect(ehProvaEscrita(prova)).toBe(true);
    const itens = {};
    expect(resumoCorrecao(prova, respostas, itens)).toMatchObject({ total: 12, corrigidas: 0, faltam: 12, completa: false, nota: null });
    for (let i = 0; i < 11; i++) itens[i] = { nota: 8 };
    expect(resumoCorrecao(prova, respostas, itens)).toMatchObject({ corrigidas: 11, faltam: 1, completa: false, nota: null });
    itens[11] = { nota: 5 };
    // (11 × 8 + 5) ÷ 12 = 7,75 → 77,5
    expect(resumoCorrecao(prova, respostas, itens)).toMatchObject({ corrigidas: 12, faltam: 0, completa: true, nota: 77.5 });
  });

  it('resposta em branco vale zero e não precisa de nota; nota inválida não conta', () => {
    const comBrancos = { ...respostas, 0: '', 1: '   ' };
    delete comBrancos[2];
    const itens = Object.fromEntries(prova.map((p) => [p.slot, { nota: 10 }]));
    // 9 respostas com 10 e 3 em branco: 90 ÷ 12 = 7,5 → 75
    expect(resumoCorrecao(prova, comBrancos, itens)).toMatchObject({ emBranco: 3, corrigidas: 12, completa: true, nota: 75 });
    const invalidas = { ...itens, 5: { nota: 11 }, 6: { nota: '9' }, 7: { nota: -1 }, 8: {} };
    expect(resumoCorrecao(prova, respostas, invalidas)).toMatchObject({ corrigidas: 8, completa: false, nota: null });
    expect(resumoCorrecao(prova, {}, {})).toMatchObject({ emBranco: 12, completa: true, nota: 0 });
  });

  it('situação gravada e sinais para quem corrige', () => {
    expect(situacaoCorrecao({ concluido_em: 'x' })).toMatchObject({ key: 'pendente', label: 'Aguardando correção' });
    expect(situacaoCorrecao({ correcao: { corrigidas: 5, total: 12 } })).toMatchObject({ key: 'parcial', label: 'Correção 5 de 12' });
    expect(situacaoCorrecao({ correcao: { corrigidas: 12, total: 12 }, corrigido_em: 'x', nota: '77.5' })).toMatchObject({ key: 'corrigida', nota: 77.5 });
    expect(sinaisDaTentativa(null)).toEqual([]);
    const sinais = sinaisDaTentativa({ saiu_aba_qtd: 2, saiu_aba_seg: 70, colou_qtd: 1, copiou_qtd: 3, recarregou_qtd: 1, atraso_seg: 600, encerrado_por: 'tempo' });
    expect(sinais.map((s) => s.key)).toEqual(['saiu', 'colou', 'copiou', 'recarregou', 'atraso']);
    expect(sinaisDaTentativa({ encerrado_por: 'tempo' }).map((s) => s.key)).toEqual(['tempo']);
  });
});

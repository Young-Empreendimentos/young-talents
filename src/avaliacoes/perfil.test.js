import { describe, it, expect } from 'vitest';
import { FATORES, montarPares, paraCliente, pontuarPares, provaEhPar, nivelSinceridade } from '../../supabase/functions/talents-perfil/perfil.js';
import { FATORES as SIGLAS, PARES, SINCERIDADE, linhasQuestoes } from '../../scripts/avaliacoes/perfil-itens.mjs';

const questoes = linhasQuestoes().map((l, i) => ({ id: `q${i + 1}`, ...l }));
const prova = montarPares(questoes, 12345);

// responde escolhendo, em cada par, o lado indicado por fn(q) -> 0 | 1 | null
const responder = (fn) => Object.fromEntries(prova.map((q) => [q.slot, fn(q)]).filter(([, v]) => v != null));
const somaPontos = (perfil) => FATORES.reduce((s, f) => s + perfil[f].pontos, 0);

describe('banco de itens', () => {
  it('tem 30 pares pontuados + 6 de sinceridade', () => {
    expect(PARES).toHaveLength(30);
    expect(SINCERIDADE).toHaveLength(6);
    expect(questoes).toHaveLength(36);
  });

  it('cada combinação de fatores tem 2 pares positivos e 1 negativo', () => {
    const cont = {};
    for (const [polo, fa, , fb] of PARES) {
      expect(fa).not.toBe(fb);
      const k = [fa, fb].sort().join('-');
      cont[k] = cont[k] || { positivo: 0, negativo: 0 };
      cont[k][polo]++;
    }
    expect(Object.keys(cont)).toHaveLength(10);
    for (const k of Object.keys(cont)) expect(cont[k]).toEqual({ positivo: 2, negativo: 1 });
  });

  it('cada fator aparece em 12 pares (8 positivos + 4 negativos)', () => {
    for (const sigla of Object.keys(SIGLAS)) {
      const meus = PARES.filter(([, fa, , fb]) => fa === sigla || fb === sigla);
      expect(meus).toHaveLength(12);
      expect(meus.filter(([polo]) => polo === 'negativo')).toHaveLength(4);
    }
  });

  it('não repete frase', () => {
    const textos = [...PARES.flatMap(([, , ta, , tb]) => [ta, tb]), ...SINCERIDADE.flat()];
    expect(new Set(textos).size).toBe(textos.length);
  });
});

describe('montagem da prova', () => {
  it('é determinística pela semente e muda com outra semente', () => {
    expect(montarPares(questoes, 12345)).toEqual(prova);
    expect(montarPares(questoes, 999).map((q) => q.questao_id)).not.toEqual(prova.map((q) => q.questao_id));
  });

  it('guarda 36 blocos no formato de pares', () => {
    expect(prova).toHaveLength(36);
    expect(provaEhPar(prova)).toBe(true);
    expect(provaEhPar([{ slot: 0, enunciado: 'x', fator: 'Geral' }])).toBe(false);
  });

  it('não manda fator, polo nem "ideal" para o candidato', () => {
    const cli = paraCliente(prova);
    expect(cli).toHaveLength(36);
    for (const q of cli) {
      expect(Object.keys(q).sort()).toEqual(['enunciado', 'formato', 'opcoes', 'slot']);
      expect(q.opcoes).toHaveLength(2);
      for (const o of q.opcoes) expect(typeof o).toBe('string');
    }
    const txt = JSON.stringify(cli);
    for (const f of FATORES) expect(txt).not.toContain(f);
    expect(txt).not.toContain('sinceridade');
    expect(txt).not.toContain('ideal');
  });
});

describe('pontuação', () => {
  it('todo par respondido vale 1 ponto: a soma é sempre 30', () => {
    for (const semente of [1, 2, 3, 4, 5]) {
      let s = semente;
      const rnd = () => { s = (s * 1103515245 + 12345) % 2147483648; return s / 2147483648; };
      const perfil = pontuarPares(prova, responder(() => (rnd() < 0.5 ? 0 : 1)), {});
      expect(somaPontos(perfil)).toBe(30);
      expect(perfil._meta.respondidos).toBe(30);
    }
  });

  it('quem puxa sempre para um fator chega a 12 nele — e os outros dividem os 18 restantes', () => {
    for (const alvo of FATORES) {
      const perfil = pontuarPares(prova, responder((q) => {
        if (q.polo === 'sinceridade') return q.opcoes.findIndex((o) => !o.ideal);
        const i = q.opcoes.findIndex((o) => o.fator === alvo);
        if (i < 0) return 0;
        return q.polo === 'negativo' ? 1 - i : i; // no negativo, admite o ponto fraco do OUTRO fator
      }), {});
      expect(perfil[alvo]).toEqual({ pontos: 12, max: 12, pct: 100 });
      expect(somaPontos(perfil)).toBe(30);
      for (const f of FATORES) if (f !== alvo) expect(perfil[f].pontos).toBeLessThanOrEqual(9);
    }
  });

  it('no par negativo, admitir o ponto fraco de um fator dá o ponto ao outro', () => {
    const neg = prova.find((q) => q.polo === 'negativo');
    const perfil = pontuarPares(prova, { [neg.slot]: 0 }, {});
    expect(perfil[neg.opcoes[1].fator].pontos).toBe(1);
    expect(perfil[neg.opcoes[0].fator].pontos).toBe(0);
  });

  it('índice de sinceridade conta as frases "boas demais"', () => {
    const tudoIdeal = pontuarPares(prova, responder((q) => (q.polo === 'sinceridade' ? q.opcoes.findIndex((o) => o.ideal) : 0)), {});
    expect(tudoIdeal._meta.sinceridade).toEqual({ ideais: 6, total: 6, nivel: 'alto' });
    const honesto = pontuarPares(prova, responder((q) => (q.polo === 'sinceridade' ? q.opcoes.findIndex((o) => !o.ideal) : 0)), {});
    expect(honesto._meta.sinceridade).toEqual({ ideais: 0, total: 6, nivel: 'ok' });
    expect(nivelSinceridade(1, 6)).toBe('ok');
    expect(nivelSinceridade(2, 6)).toBe('atencao');
    expect(nivelSinceridade(3, 6)).toBe('alto');
  });

  it('ignora respostas inválidas e blocos em branco', () => {
    const perfil = pontuarPares(prova, { 0: 7, 1: 'x', 999: 1 }, { tempo_por_questao: { 0: 4, 1: 6, 2: 8 } });
    expect(somaPontos(perfil)).toBe(0);
    expect(perfil._meta.respondidos).toBe(0);
    expect(perfil._meta.tempo_mediano_seg).toBe(6);
    for (const f of FATORES) expect(perfil[f].max).toBe(12);
  });
});

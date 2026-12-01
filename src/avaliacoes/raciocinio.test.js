import { describe, it, expect } from 'vitest';
import { QUESTOES, linhasQuestoes } from '../../scripts/avaliacoes/raciocinio-itens.mjs';
import { gerarQuestao } from './gerador.js';

const q = (id) => QUESTOES.find((x) => x.id === id);
const certa = (id) => q(id).opcoes[0];

// todas as ordens possíveis de uma lista
const permutacoes = (arr) => (arr.length <= 1 ? [arr] : arr.flatMap((x, i) => permutacoes([...arr.slice(0, i), ...arr.slice(i + 1)]).map((p) => [x, ...p])));

describe('banco de Raciocínio Lógico', () => {
  it('tem 12 questões em escada: 4 fáceis, 5 médias, 3 difíceis', () => {
    expect(QUESTOES).toHaveLength(12);
    const porNivel = [1, 2, 3].map((n) => QUESTOES.filter((x) => x.dificuldade === n).length);
    expect(porNivel).toEqual([4, 5, 3]);
    expect(new Set(QUESTOES.map((x) => x.id)).size).toBe(12);
    expect(new Set(QUESTOES.map((x) => x.enunciado)).size).toBe(12);
  });

  it('cada questão tem 5 opções diferentes, sem opção que dependa da posição', () => {
    for (const x of QUESTOES) {
      expect(x.opcoes).toHaveLength(5);
      expect(new Set(x.opcoes).size).toBe(5);
      for (const o of x.opcoes) expect(o).not.toMatch(/anteriores|acima|alternativa [A-E]\b/i);
      expect(x.explicacao.length).toBeGreaterThan(10);
    }
  });

  it('no banco a correta é a primeira; o motor embaralha e continua apontando para ela', () => {
    for (const l of linhasQuestoes()) {
      expect(l.spec.correta).toBe(0);
      const posicoes = new Set();
      for (const seed of [1, 22, 333, 4444, 55555, 666666]) {
        const g = gerarQuestao({ tipo: 'fixa', enunciado: l.enunciado, assunto: l.assunto, dificuldade: l.dificuldade, spec: l.spec }, seed);
        expect(g.opcoes[g.correta]).toBe(l.spec.opcoes[0]);
        expect([...g.opcoes].sort()).toEqual([...l.spec.opcoes].sort());
        posicoes.add(g.correta);
      }
      expect(posicoes.size).toBeGreaterThan(1); // a correta não fica sempre na mesma letra
    }
  });
});

describe('gabarito conferido por cálculo', () => {
  it('ordenação: só existe uma ordem de chegada e o último é o Diego', () => {
    const ordens = permutacoes(['Ana', 'Bruno', 'Carla', 'Diego']).filter((o) => {
      const p = (n) => o.indexOf(n);
      return p('Carla') < p('Bruno') && p('Diego') > p('Bruno') && p('Ana') < p('Carla');
    });
    expect(ordens).toEqual([['Ana', 'Carla', 'Bruno', 'Diego']]);
    expect(certa('ordem')).toBe('Diego');
  });

  it('dias da semana: anteontem quinta -> depois de amanhã segunda', () => {
    const dias = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];
    const hoje = (dias.indexOf('Quinta-feira') + 2) % 7;
    expect(dias[(hoje + 2) % 7]).toBe(certa('dias'));
  });

  it('conjuntos: 18 + 15 - (30 - 5) = 8', () => {
    expect(String(18 + 15 - (30 - 5))).toBe(certa('conjuntos'));
  });

  it('sequências: diferenças crescentes e sequência intercalada', () => {
    const s = [2, 3, 5, 8, 12, 17];
    const difs = s.slice(1).map((v, i) => v - s[i]);
    expect(difs).toEqual([1, 2, 3, 4, 5]);
    expect(String(s[s.length - 1] + 6)).toBe(certa('sequencia'));

    const t = [3, 10, 6, 20, 12, 40, 24];
    const impares = t.filter((_, i) => i % 2 === 0); // 3, 6, 12, 24
    const pares = t.filter((_, i) => i % 2 === 1);   // 10, 20, 40
    for (const serie of [impares, pares]) serie.slice(1).forEach((v, i) => expect(v).toBe(serie[i] * 2));
    expect(String(pares[pares.length - 1] * 2)).toBe(certa('intercalada')); // o 8º termo continua a série 10, 20, 40
  });

  it('cadeiras: só existe um arranjo e a cadeira 3 é do Caio', () => {
    const arranjos = permutacoes(['Ana', 'Beto', 'Caio', 'Duda']).filter((a) => {
      const cad = (n) => a.indexOf(n) + 1;
      return cad('Duda') === 1 && cad('Ana') !== 1 && cad('Ana') !== 4 && cad('Beto') === cad('Caio') + 1;
    });
    expect(arranjos).toEqual([['Duda', 'Ana', 'Caio', 'Beto']]);
    expect(arranjos[0][2]).toBe(certa('cadeiras'));
  });

  it('verdade e mentira: só um responsável deixa exatamente uma frase verdadeira', () => {
    const frases = (culpado) => [culpado === 'Bruno', culpado !== 'Bruno', culpado !== 'Carlos']; // André, Bruno, Carlos
    const possiveis = ['André', 'Bruno', 'Carlos'].filter((c) => frases(c).filter(Boolean).length === 1);
    expect(possiveis).toEqual(['Carlos']);
    expect(certa('verdade')).toBe('Carlos');
  });

  it('as de lógica pura apontam para a conclusão válida', () => {
    expect(certa('parentesco')).toBe('Tia');
    expect(certa('analogia')).toBe('Prédio');
    expect(certa('silogismo')).toBe('Nenhum gerente é estagiário.');
    expect(certa('condicional')).toBe('Não é possível saber se choveu.');
    expect(certa('negacao')).toBe('Pelo menos um contrato não foi assinado.');
  });
});

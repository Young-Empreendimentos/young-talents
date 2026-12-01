import { describe, it, expect } from 'vitest';
import { GRUPOS, TRACOS, TRACO_GERAL, FONTE, gruposDoTraco, leituraAreas } from './areasPerfil';
import { FATORES } from '../../supabase/functions/talents-perfil/perfil.js';

// perfil no formato que a edge function grava; pontos por fator somam 30
const perfil = (pontos) => {
  const p = { _meta: { formato: 'escolha_forcada', sinceridade: { ideais: 0, total: 6, nivel: 'ok' } } };
  FATORES.forEach((f, i) => { p[f] = { pontos: pontos[i], max: 12, pct: Math.round((pontos[i] / 12) * 100) }; });
  return p;
};
// ordem de FATORES: Abertura, Organização, Extroversão, Amabilidade, Estabilidade emocional
const ids = (grupos) => grupos.map((g) => g.id);

describe('base publicada (Wilmot & Ones, 2021, Tabela 2)', () => {
  it('tem os 6 grupos de ocupação com os 5 traços que o teste mede', () => {
    expect(ids(GRUPOS)).toEqual(['vendas', 'escritorio', 'atendimento', 'gestao', 'profissional', 'operacional']);
    expect([...TRACOS].sort()).toEqual([...FATORES].sort());
    expect(FONTE.url).toBe('https://doi.org/10.1016/j.jvb.2021.103655');
    for (const g of GRUPOS) {
      expect(Object.keys(g.rho)).toEqual(TRACOS);
      expect(Object.keys(g.peso)).toEqual(TRACOS);
      expect(Object.values(g.peso).reduce((a, b) => a + b, 0)).toBe(100); // importância relativa soma 100%
      for (const r of Object.values(g.rho)) { expect(r).toBeGreaterThanOrEqual(0.02); expect(r).toBeLessThanOrEqual(0.33); }
      expect(g.areas.length).toBeGreaterThan(0);
    }
  });

  it('confere valores-chave com o artigo', () => {
    const g = Object.fromEntries(GRUPOS.map((x) => [x.id, x]));
    expect([g.vendas.rho['Organização'], g.vendas.peso['Organização']]).toEqual([0.27, 75]);
    expect([g.vendas.rho['Extroversão'], g.vendas.peso['Extroversão']]).toEqual([0.14, 15]);
    expect([g.gestao.rho['Extroversão'], g.gestao.peso['Extroversão']]).toEqual([0.14, 32]);
    expect([g.profissional.rho['Abertura'], g.profissional.peso['Abertura']]).toEqual([0.20, 66]);
    expect([g.escritorio.rho['Amabilidade'], g.escritorio.peso['Amabilidade']]).toEqual([0.18, 16]);
    expect([g.operacional.rho['Estabilidade emocional'], g.operacional.peso['Estabilidade emocional']]).toEqual([0.14, 18]);
    // conscienciosidade (Organização) tem a maior correlação em todos os grupos, menos no profissional
    for (const x of GRUPOS) {
      const maior = TRACOS.reduce((a, b) => (x.rho[b] > x.rho[a] ? b : a));
      expect(maior).toBe(x.id === 'profissional' ? 'Abertura' : TRACO_GERAL);
    }
  });

  it('liga cada traço aos grupos em que ele tem importância relativa >= 10%', () => {
    expect(ids(gruposDoTraco('Organização'))).toHaveLength(6); // conta em todos
    expect(ids(gruposDoTraco('Extroversão'))).toEqual(['vendas', 'atendimento', 'gestao']);
    expect(ids(gruposDoTraco('Abertura'))).toEqual(['escritorio', 'profissional']);
    expect(ids(gruposDoTraco('Amabilidade'))).toEqual(['escritorio']);
    expect(ids(gruposDoTraco('Estabilidade emocional'))).toEqual(['escritorio', 'atendimento', 'operacional']);
  });
});

describe('leitura do perfil', () => {
  it('Extroversão em destaque aponta vendas, atendimento e gestão', () => {
    const l = leituraAreas(perfil([5, 6, 12, 4, 3]));
    expect(l.destaques.map((d) => d.traco)).toEqual(['Extroversão']);
    expect(ids(l.grupos)).toEqual(['vendas', 'atendimento', 'gestao']);
    expect(l.organizacao).toEqual({ pontos: 6, max: 12, pct: 50, nivel: 'média' });
  });

  it('Abertura em destaque aponta o trabalho técnico e profissional', () => {
    const l = leituraAreas(perfil([10, 7, 4, 5, 4]));
    expect(l.destaques.map((d) => d.traco)).toEqual(['Abertura']);
    expect(ids(l.grupos)).toEqual(['escritorio', 'profissional']);
    expect(l.grupos.find((g) => g.id === 'profissional').areas).toEqual(['Engenharia', 'Projetos', 'TI', 'Marketing']);
  });

  it('Organização nunca entra como destaque: vira o sinal geral', () => {
    const alta = leituraAreas(perfil([4, 12, 4, 5, 5]));
    expect(alta.destaques).toEqual([]);
    expect(alta.grupos).toEqual([]);
    expect(alta.organizacao.nivel).toBe('alta');
    expect(leituraAreas(perfil([8, 2, 8, 6, 6])).organizacao.nivel).toBe('baixa');
  });

  it('considera no máximo dois traços de destaque, do mais alto para o mais baixo', () => {
    const l = leituraAreas(perfil([8, 0, 12, 2, 8])); // Abertura e Estabilidade empatadas em 8; Extroversão 12
    expect(l.destaques).toHaveLength(2);
    expect(l.destaques[0].traco).toBe('Extroversão');
  });

  it('perfil equilibrado não recebe indicação; perfil antigo ou vazio devolve null', () => {
    const l = leituraAreas(perfil([6, 6, 6, 6, 6]));
    expect(l.destaques).toEqual([]);
    expect(l.grupos).toEqual([]);
    expect(leituraAreas(null)).toBeNull();
    expect(leituraAreas({ Abertura: { media: 4.2, pct: 80, n: 4 } })).toBeNull();
  });
});

import { describe, it, expect } from 'vitest';
import { AREAS_YOUNG, ADERENCIA_MINIMA, rankingAreas, melhoresAreas } from './areasPerfil';
import { FATORES } from '../../supabase/functions/talents-perfil/perfil.js';

// perfil no formato que a edge function grava; pontos por fator somam 30
const perfil = (pontos) => {
  const p = { _meta: { formato: 'escolha_forcada', sinceridade: { ideais: 0, total: 6, nivel: 'ok' } } };
  FATORES.forEach((f, i) => { p[f] = { pontos: pontos[i], max: 12, pct: Math.round((pontos[i] / 12) * 100) }; });
  return p;
};
// ordem de FATORES: Abertura, Organização, Extroversão, Amabilidade, Estabilidade emocional

describe('tabela de áreas', () => {
  it('usa só fatores que o teste mede, com pesos 3, 2 e 1', () => {
    expect(AREAS_YOUNG).toHaveLength(11);
    for (const { area, pesos } of AREAS_YOUNG) {
      expect(area).toBeTruthy();
      for (const f of Object.keys(pesos)) expect(FATORES).toContain(f);
      expect(Object.values(pesos).sort()).toEqual([1, 2, 3]);
    }
    expect(new Set(AREAS_YOUNG.map((a) => a.area)).size).toBe(11);
  });
});

describe('indicação de áreas', () => {
  it('perfil de vendedor (Extroversão e Estabilidade altas) aponta Comercial primeiro', () => {
    const p = perfil([3, 0, 12, 6, 9]);
    const top = melhoresAreas(p);
    expect(top.map((a) => a.area)).toEqual(['Comercial', 'Novos Negócios', 'Recursos Humanos']);
    expect(top[0]).toEqual({ area: 'Comercial', aderencia: 83, tracos: ['Extroversão', 'Estabilidade emocional', 'Amabilidade'] });
    for (const a of top) expect(a.aderencia).toBeGreaterThanOrEqual(ADERENCIA_MINIMA);
  });

  it('perfil organizado e calmo aponta as áreas de processo', () => {
    const top = melhoresAreas(perfil([3, 12, 0, 6, 9])).map((a) => a.area);
    expect(top).toHaveLength(3);
    for (const a of top) expect(['Engenharia', 'Financeiro', 'Licenciamento', 'Administrativo', 'Suprimentos']).toContain(a);
    expect(top).not.toContain('Comercial');
  });

  it('perfil equilibrado não recebe indicação', () => {
    const p = perfil([6, 6, 6, 6, 6]);
    expect(rankingAreas(p)).toHaveLength(11);
    expect(rankingAreas(p).every((a) => a.aderencia === 50)).toBe(true);
    expect(melhoresAreas(p)).toEqual([]);
  });

  it('não calcula para perfil antigo (escala 1 a 5) nem vazio', () => {
    expect(rankingAreas(null)).toEqual([]);
    expect(melhoresAreas({ Abertura: { media: 4.2, pct: 80, n: 4 } })).toEqual([]);
  });
});

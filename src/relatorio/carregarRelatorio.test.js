import { describe, it, expect, vi } from 'vitest';

vi.mock('../supabase', () => ({ supabase: null }));

import { lerTudo, carregarRelatorio } from './carregarRelatorio';
import { LIMITE_WHATSAPP } from './relatorioCandidato';

/**
 * Banco de mentira: `tabelas[nome]` é a lista de linhas (ou um Error, para simular falha).
 * Anota os filtros de cada consulta e respeita o intervalo pedido (.range), como a API real.
 */
function bancoFalso(tabelas, rpcs = {}) {
  const consultas = [];
  const consulta = (nome, origem) => {
    const c = { nome, filtros: {}, de: 0, ate: Infinity, limite: Infinity, unica: false };
    consultas.push(c);
    const q = {
      select: () => q,
      eq: (k, v) => { c.filtros[k] = v; return q; },
      order: () => q,
      limit: (n) => { c.limite = n; return q; },
      range: (de, ate) => { c.de = de; c.ate = ate; return q; },
      maybeSingle: () => { c.unica = true; return q; },
      then: (ok, falha) => {
        const fonte = origem[nome];
        if (fonte instanceof Error) return Promise.resolve({ data: null, error: fonte }).then(ok, falha);
        const linhas = (fonte || []).slice(c.de, Math.min(c.ate + 1, c.de + c.limite));
        return Promise.resolve({ data: c.unica ? (linhas[0] ?? null) : linhas, error: null }).then(ok, falha);
      },
    };
    return q;
  };
  return {
    consultas,
    schema: () => ({ from: (nome) => consulta(nome, tabelas) }),
    rpc: (nome, args) => { const q = consulta(nome, rpcs); consultas[consultas.length - 1].args = args; return q; },
  };
}

const linhas = (n, extra = {}) => Array.from({ length: n }, (_, i) => ({ id: `l${i}`, ...extra }));

describe('lerTudo', () => {
  it('lê página por página até acabar', async () => {
    const pedidos = [];
    const todas = linhas(2500);
    const lidas = await lerTudo(async (de, ate) => { pedidos.push([de, ate]); return { data: todas.slice(de, ate + 1), error: null }; });
    expect(lidas).toHaveLength(2500);
    expect(pedidos).toEqual([[0, 999], [1000, 1999], [2000, 2999]]);
  });
  it('para no teto', async () => {
    const todas = linhas(5000);
    const lidas = await lerTudo(async (de, ate) => ({ data: todas.slice(de, ate + 1), error: null }), { teto: 2000 });
    expect(lidas).toHaveLength(2000);
  });
  it('erro em qualquer página interrompe', async () => {
    await expect(lerTudo(async () => ({ data: null, error: new Error('caiu') }))).rejects.toThrow('caiu');
  });
});

describe('carregarRelatorio', () => {
  const cheio = () => ({
    talents_candidates: [{ id: 'c1', full_name: 'Maria' }],
    talents_interactions: linhas(1200, { candidate_id: 'c1' }),
    talents_applications: linhas(2),
    talents_mappings: linhas(1),
    talents_candidate_tests: linhas(1),
    talents_test_types: linhas(3),
    talents_background_checks: [{ id: 'b1', status: 'Nada consta' }],
    talents_aval_convites: linhas(2),
    talents_activity_log: linhas(4),
  });

  it('traz tudo, inclusive além das 1000 linhas por chamada', async () => {
    const sb = bancoFalso(cheio(), { talents_whatsapp_candidato: linhas(1500) });
    const d = await carregarRelatorio('c1', sb);
    expect(d.candidato.full_name).toBe('Maria');
    expect(d.interacoes).toHaveLength(1200);
    expect(d.whatsapp).toHaveLength(1500);
    expect(d.whatsappCortado).toBe(false);
    expect(d.antecedentes.status).toBe('Nada consta');
    expect(d.convites).toHaveLength(2);
    expect(d.historico).toHaveLength(4);
    expect(d.historicoVisivel).toBe(true);
    expect(d.falhas).toEqual([]);
  });

  it('filtra sempre pelo candidato pedido', async () => {
    const sb = bancoFalso(cheio(), { talents_whatsapp_candidato: [] });
    await carregarRelatorio('c1', sb);
    const de = (nome) => sb.consultas.filter((c) => c.nome === nome);
    for (const t of ['talents_interactions', 'talents_applications', 'talents_mappings', 'talents_candidate_tests', 'talents_background_checks', 'talents_aval_convites']) {
      expect(de(t).length).toBeGreaterThan(0);
      de(t).forEach((c) => expect(c.filtros.candidate_id).toBe('c1'));
    }
    expect(de('talents_candidates')[0].filtros.id).toBe('c1');
    expect(de('talents_whatsapp_candidato')[0].args).toEqual({ p_candidate_id: 'c1', p_limite: LIMITE_WHATSAPP });
    const historico = de('talents_activity_log').find((c) => c.filtros.entity_id);
    expect(historico.filtros).toEqual({ entity_type: 'candidate', entity_id: 'c1' });
  });

  it('uma busca que falha não derruba as outras, e a falha é informada', async () => {
    const t = cheio();
    t.talents_interactions = new Error('sem permissão');
    const sb = bancoFalso(t, { talents_whatsapp_candidato: new Error('tempo esgotado') });
    const d = await carregarRelatorio('c1', sb);
    expect(d.interacoes).toEqual([]);
    expect(d.whatsapp).toEqual([]);
    expect(d.candidaturas).toHaveLength(2);
    expect(d.falhas.sort()).toEqual(['interacoes', 'whatsapp']);
  });

  it('candidato que não veio do banco é falha, não tela em branco', async () => {
    const t = cheio();
    t.talents_candidates = [];
    const d = await carregarRelatorio('c1', bancoFalso(t, { talents_whatsapp_candidato: [] }));
    expect(d.candidato).toBeNull();
    expect(d.falhas).toEqual(['candidato']);
  });

  it('avisa quando a conversa bate no limite da função', async () => {
    const sb = bancoFalso(cheio(), { talents_whatsapp_candidato: linhas(LIMITE_WHATSAPP + 300) });
    const d = await carregarRelatorio('c1', sb);
    expect(d.whatsapp).toHaveLength(LIMITE_WHATSAPP);
    expect(d.whatsappCortado).toBe(true);
  });

  it('quem não é administrador recebe o histórico vazio, e isso é reconhecido', async () => {
    const t = cheio();
    t.talents_activity_log = [];
    const d = await carregarRelatorio('c1', bancoFalso(t, { talents_whatsapp_candidato: [] }));
    expect(d.historico).toEqual([]);
    expect(d.historicoVisivel).toBe(false);
    expect(d.falhas).toEqual([]);
  });

  it('sem candidato informado, recusa', async () => {
    await expect(carregarRelatorio('', bancoFalso({}))).rejects.toThrow();
  });
});

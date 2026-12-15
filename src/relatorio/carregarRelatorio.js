// Relatório completo do candidato — busca no banco TUDO o que existe sobre a pessoa.
// Cada busca é independente: se uma falhar, as outras continuam e a falha vai em `falhas`,
// para a tela avisar (um relatório incompleto não pode parecer completo).

import { supabase } from '../supabase';
import { LIMITE_WHATSAPP } from './relatorioCandidato';

const PAGINA = 1000; // a API devolve no máximo 1000 linhas por chamada

const CONVITES_SELECT = [
  'id, status, enviado_em, enviado_por, expira_em, canal_email, canal_whatsapp, retorno_path, retorno_nome, retorno_em',
  'avaliacao:talents_aval_avaliacoes(nome, tipo, categoria)',
  'tentativa:talents_aval_tentativas(id, prova, respostas, eventos, nota, acertos, total, indice_confianca, tempo_segundos, iniciado_em, concluido_em, assuntos_errados, perfil, correcao, corrigido_em, corrigido_por)',
].join(', ');

/** Lê todas as páginas de uma consulta. `consulta(de, ate)` devolve a consulta já com o intervalo. */
export async function lerTudo(consulta, { pagina = PAGINA, teto = Infinity } = {}) {
  const linhas = [];
  for (let de = 0; de < teto; de += pagina) {
    const { data, error } = await consulta(de, de + pagina - 1);
    if (error) throw error;
    const lote = Array.isArray(data) ? data : [];
    linhas.push(...lote);
    if (lote.length < pagina) break;
  }
  return linhas;
}

export async function carregarRelatorio(candidateId, sb = supabase) {
  if (!sb || !candidateId) throw new Error('Candidato não informado.');
  const rh = () => sb.schema('rh');
  const falhas = [];

  const tentar = async (chave, fn, vazio) => {
    try { return await fn(); }
    catch (e) {
      console.warn(`[Relatório] não foi possível carregar "${chave}":`, e?.message || e);
      falhas.push(chave);
      return vazio;
    }
  };
  const lista = async (q) => { const { data, error } = await q; if (error) throw error; return data || []; };
  const doCandidato = (tabela, colunas = '*') => (de, ate) =>
    rh().from(tabela).select(colunas).eq('candidate_id', candidateId).order('created_at', { ascending: true }).order('id', { ascending: true }).range(de, ate);

  const [candidato, interacoes, candidaturas, mapeamentos, testes, tiposTeste, antecedentes, convites, whatsapp, historico, historicoVisivel] = await Promise.all([
    tentar('candidato', async () => {
      const { data, error } = await rh().from('talents_candidates').select('*').eq('id', candidateId).maybeSingle();
      if (error) throw error;
      if (!data) throw new Error('Candidato não encontrado.');
      return data;
    }, null),
    tentar('interacoes', () => lerTudo(doCandidato('talents_interactions')), []),
    tentar('candidaturas', () => lerTudo(doCandidato('talents_applications')), []),
    tentar('mapeamentos', () => lerTudo(doCandidato('talents_mappings')), []),
    tentar('testes', () => lerTudo(doCandidato('talents_candidate_tests')), []),
    // Inclui os tipos desativados: o teste antigo continua precisando do nome.
    tentar('testes', () => lista(rh().from('talents_test_types').select('id, name, category')), []),
    tentar('antecedentes', async () => {
      const linhas = await lista(rh().from('talents_background_checks').select('*').eq('candidate_id', candidateId).order('updated_at', { ascending: false }).limit(1));
      return linhas[0] || null;
    }, null),
    tentar('convites', () => lerTudo((de, ate) =>
      rh().from('talents_aval_convites').select(CONVITES_SELECT).eq('candidate_id', candidateId).order('enviado_em', { ascending: true }).order('id', { ascending: true }).range(de, ate)), []),
    tentar('whatsapp', () => lerTudo((de, ate) =>
      sb.rpc('talents_whatsapp_candidato', { p_candidate_id: candidateId, p_limite: LIMITE_WHATSAPP }).order('msg_em', { ascending: true }).order('id', { ascending: true }).range(de, ate),
      { teto: LIMITE_WHATSAPP }), []),
    tentar('historico', () => lerTudo((de, ate) =>
      rh().from('talents_activity_log').select('id, user_email, user_name, action, details, created_at')
        .eq('entity_type', 'candidate').eq('entity_id', String(candidateId))
        .order('created_at', { ascending: true }).order('id', { ascending: true }).range(de, ate)), []),
    // O banco só entrega o histórico a administradores e, para os demais, devolve vazio sem erro.
    // Lendo uma linha qualquer dá para saber qual dos dois é o caso deste usuário.
    tentar('historico', async () => (await lista(rh().from('talents_activity_log').select('id').limit(1))).length > 0, false),
  ]);

  return {
    candidato, interacoes, candidaturas, mapeamentos, testes, tiposTeste, antecedentes, convites,
    whatsapp, whatsappCortado: whatsapp.length >= LIMITE_WHATSAPP,
    historico, historicoVisivel,
    falhas: [...new Set(falhas)],
  };
}

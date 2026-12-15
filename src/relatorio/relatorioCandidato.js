// Relatório completo do candidato — parte PURA (sem banco e sem React).
// carregarRelatorio.js busca tudo o que existe sobre a pessoa; aqui isso vira a estrutura que a
// tela desenha (RelatorioCandidato.jsx). Conferido em relatorioCandidato.test.js.

import { mapCandidateFromSupabase } from '../utils/candidateFromSupabase';
import { getCandidateAge } from '../utils/candidateDisplay';
import { fmtScore } from '../utils/tests';
import { formatChildrenForDisplay } from '../utils/childrenNormalizer';
import { NIVEIS, nivelEfetivo, mappingLabel } from '../utils/mappings';
import { mapMappingFromSupabase, mapApplicationFromSupabase } from '../utils/fromSupabase';
import { situacao, situacaoPratica, avaliacaoDe, tentativaDe } from '../avaliacoes/situacaoConvite';
import { situacaoCorrecao, sinaisDaTentativa, respostaDe } from '../avaliacoes/correcaoEscrita';
import { leituraAreas } from '../avaliacoes/areasPerfil';
import { fatoresDoPerfil, ehEscolhaForcada } from '../components/avaliacoes/PerfilEscolhaForcada';

/** Partes do relatório que a pessoa pode ligar e desligar antes de imprimir. Tudo começa ligado. */
export const SECOES = [
  { key: 'linha', label: 'Linha do tempo' },
  { key: 'curriculo', label: 'Currículo e dados pessoais' },
  { key: 'processo', label: 'Candidaturas e mapeamentos' },
  { key: 'conversas', label: 'Entrevistas e comentários' },
  { key: 'testes', label: 'Testes e avaliações' },
  { key: 'respostas', label: 'Respostas das avaliações, questão a questão', dependeDe: 'testes' },
  { key: 'antecedentes', label: 'Pesquisa de antecedentes' },
  { key: 'whatsapp', label: 'Conversa de WhatsApp' },
  { key: 'historico', label: 'Histórico de alterações (só administradores enxergam)' },
];

/** Nome de cada busca, para avisar quando uma delas falha (o relatório não pode ficar incompleto calado). */
export const ROTULO_BUSCA = {
  candidato: 'dados atualizados da ficha (foram usados os que já estavam na tela)',
  interacoes: 'entrevistas e comentários',
  candidaturas: 'candidaturas',
  mapeamentos: 'mapeamentos de interesse',
  testes: 'testes',
  antecedentes: 'pesquisa de antecedentes',
  convites: 'avaliações online',
  whatsapp: 'conversa de WhatsApp',
  historico: 'histórico de alterações',
};

export const LIMITE_WHATSAPP = 2000; // teto da função talents_whatsapp_candidato
export const NAO_CARREGOU = 'não carregou';

// ---------- datas (sempre no horário de Brasília, para o relatório sair igual em qualquer máquina) ----------
const TZ = 'America/Sao_Paulo';
const SO_DIA = /^(\d{4})-(\d{2})-(\d{2})$/;

export const soDia = (v) => typeof v === 'string' && SO_DIA.test(v);

function paraData(v) {
  if (v == null || v === '') return null;
  if (v instanceof Date) return Number.isNaN(v.getTime()) ? null : v;
  const s = String(v);
  // Dia sem hora (nascimento, data do teste): meio-dia de Brasília, para não escorregar de dia.
  const d = SO_DIA.test(s) ? new Date(`${s}T12:00:00-03:00`) : new Date(s);
  return Number.isNaN(d.getTime()) ? null : d;
}

export function fmtDia(v) {
  const d = paraData(v);
  return d ? d.toLocaleDateString('pt-BR', { timeZone: TZ, day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
}

export function fmtHora(v) {
  const d = paraData(v);
  return d ? d.toLocaleTimeString('pt-BR', { timeZone: TZ, hour: '2-digit', minute: '2-digit' }) : '';
}

export function fmtDiaHora(v) {
  if (soDia(v)) return fmtDia(v);
  const d = paraData(v);
  return d ? `${fmtDia(d)} ${fmtHora(d)}` : '';
}

export function fmtDur(seg) {
  const s = Math.round(Number(seg) || 0);
  return s >= 60 ? `${Math.floor(s / 60)}min${String(s % 60).padStart(2, '0')}s` : `${s}s`;
}

export const fmtNota = (n) => (n == null || n === '' || Number.isNaN(Number(n)) ? '' : Number(n).toLocaleString('pt-BR', { maximumFractionDigits: 1 }));

const ms = (v) => { const d = paraData(v); return d ? d.getTime() : null; };
const texto = (v) => (v == null ? '' : String(v).trim());

/** Nome de quem registrou: o nome salvo, ou o começo do e-mail quando só há e-mail. */
export function quem(nome, email) {
  const n = texto(nome);
  if (n && !n.includes('@')) return n;
  const e = texto(email) || n;
  return e ? e.split('@')[0] : '';
}

/** Campos de sim/não chegam como texto ("Sim", "Não", "Talvez", "false"...) ou booleano. */
export function simNao(v) {
  if (v === true) return 'Sim';
  if (v === false) return 'Não';
  const s = texto(v);
  if (s.toLowerCase() === 'true') return 'Sim';
  if (s.toLowerCase() === 'false') return 'Não';
  return s;
}

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;

// ---------- currículo ----------
function montarCurriculo(c) {
  const idade = getCandidateAge(c); // pela data de nascimento; a coluna `age` é a idade do dia da inscrição
  const grupo = (titulo, itens) => ({ titulo, itens: itens.filter((i) => texto(i.valor) !== '') });
  return [
    grupo('Dados pessoais', [
      { rotulo: 'Data de nascimento', valor: fmtDia(c.birthDate) },
      { rotulo: 'Idade', valor: idade != null && !Number.isNaN(idade) ? `${idade} anos` : '' },
      { rotulo: 'Estado civil', valor: c.maritalStatus },
      { rotulo: 'Filhos', valor: formatChildrenForDisplay(c.childrenCount) || '' },
      { rotulo: 'CNH tipo B', valor: simNao(c.hasLicense) },
      { rotulo: 'Cidade', valor: c.city },
      { rotulo: 'Disponível para mudar de cidade', valor: simNao(c.canRelocate) },
    ]),
    grupo('Contato', [
      { rotulo: 'E-mail', valor: c.email },
      { rotulo: 'E-mail secundário', valor: c.emailSecondary },
      { rotulo: 'Telefone', valor: c.phone },
    ]),
    grupo('Formação', [
      { rotulo: 'Escolaridade', valor: c.schoolingLevel },
      { rotulo: 'Formação', valor: c.education },
      { rotulo: 'Instituição', valor: c.institution },
      { rotulo: 'Data de formatura', valor: fmtDia(c.graduationDate) },
      { rotulo: 'Está cursando', valor: simNao(c.isStudying) },
      { rotulo: 'Áreas de interesse', valor: c.interestAreas },
    ]),
    grupo('Experiência', [
      { rotulo: 'Experiências anteriores', valor: c.experience, longo: true },
      { rotulo: 'Cursos', valor: c.courses, longo: true },
      { rotulo: 'Certificações', valor: c.certifications, longo: true },
      { rotulo: 'Referências profissionais', valor: c.professionalReferences, longo: true },
    ]),
    grupo('Sobre a inscrição', [
      { rotulo: 'Onde nos encontrou', valor: c.source },
      { rotulo: 'Indicação', valor: c.referral },
      { rotulo: 'Pretensão salarial', valor: c.salaryExpectation },
      { rotulo: 'Tipo de candidatura', valor: c.typeOfApp },
      { rotulo: 'Currículo', valor: c.cvUrl, link: true },
      { rotulo: 'Portfólio', valor: c.portfolioUrl, link: true },
    ]),
    grupo('Campo livre do candidato ("Seja você")', [
      { rotulo: '', valor: c.freeField, longo: true },
    ]),
  ].filter((g) => g.itens.length > 0);
}

// Anotações que ficavam em campos soltos da ficha, antes de existirem as interações.
function montarAnotacoesAntigas(c) {
  const out = [];
  const por = (rotulo, valor, quando) => { if (texto(valor) !== '') out.push({ rotulo, valor: texto(valor), quando: quando ? fmtDiaHora(quando) : '' }); };
  por('1ª entrevista', c.interview1Notes, c.interview1Date);
  por('2ª entrevista', c.interview2Notes, c.interview2Date);
  por('Parecer do gestor', c.managerFeedback);
  por('Resultado dos testes', c.testResults);
  const retorno = simNao(c.returnSent);
  if (retorno !== '' || texto(c.returnNotes) !== '') {
    por('Retorno dado ao candidato', [retorno, texto(c.returnNotes)].filter(Boolean).join(' — '), c.returnDate);
  }
  por('Motivo da reprovação', c.rejectionReason);
  return out;
}

// ---------- processo ----------
function montarCandidaturas(rows) {
  return (rows || []).map(mapApplicationFromSupabase).filter(Boolean)
    .sort((a, b) => (ms(a.appliedAt || a.createdAt) || 0) - (ms(b.appliedAt || b.createdAt) || 0))
    .map((a) => ({
      id: a.id,
      vaga: texto(a.jobTitle) || 'Vaga não identificada',
      empresa: texto(a.jobCompany),
      status: texto(a.status),
      em: fmtDiaHora(a.appliedAt || a.createdAt),
      ts: ms(a.appliedAt || a.createdAt),
      encerradaEm: fmtDiaHora(a.closedAt),
      motivo: texto(a.closedReason),
      notas: (a.notes || []).map((n) => {
        if (n && typeof n === 'object') return { texto: texto(n.text), por: quem(n.userName, n.userEmail), quando: fmtDiaHora(n.timestamp) };
        const s = texto(n);
        return ['', '[]', '{}', 'null'].includes(s) ? null : { texto: s, por: '', quando: '' };
      }).filter((n) => n && n.texto !== ''),
    }));
}

function montarMapeamentos(rows, opts) {
  return (rows || []).map(mapMappingFromSupabase).filter(Boolean)
    .map((m) => ({ ...m, alternativa: opts.alternativaPorId?.get?.(m.id) || null }))
    .sort((a, b) => (ms(a.createdAt) || 0) - (ms(b.createdAt) || 0))
    .map((m) => ({
      id: m.id,
      rotulo: mappingLabel(m, opts.labelOpts) || 'Sem função definida',
      nivel: NIVEIS[nivelEfetivo(m)]?.label || '',
      status: texto(m.status),
      cidade: texto(m.city),
      obs: texto(m.notes),
      por: quem(m.mappedByName, m.mappedBy),
      em: fmtDiaHora(m.createdAt),
      ts: ms(m.createdAt),
    }));
}

// ---------- entrevistas e comentários (interações) ----------
function montarConversas(rows) {
  return (rows || [])
    .slice()
    .sort((a, b) => (ms(a.occurred_at || a.created_at) || 0) - (ms(b.occurred_at || b.created_at) || 0))
    .map((r) => ({
      id: r.id,
      tipo: texto(r.interaction_type) || 'Interação',
      quando: fmtDiaHora(r.occurred_at || r.created_at),
      ts: ms(r.occurred_at || r.created_at),
      relato: texto(r.notes),
      por: quem(r.created_by_name, r.created_by_email),
    }));
}

// ---------- testes registrados à mão ----------
function montarTestes(rows, tipos) {
  const nomeTipo = new Map((tipos || []).map((t) => [t.id, t]));
  return (rows || [])
    .slice()
    .sort((a, b) => (ms(a.test_date || a.created_at) || 0) - (ms(b.test_date || b.created_at) || 0))
    .map((r) => ({
      id: r.id,
      tipo: texto(nomeTipo.get(r.test_type_id)?.name) || 'Tipo de teste removido',
      categoria: texto(nomeTipo.get(r.test_type_id)?.category),
      data: fmtDia(r.test_date || r.created_at),
      ts: ms(r.test_date || r.created_at),
      status: texto(r.status) || 'Pendente',
      resultado: texto(r.result),
      nota: fmtScore(r.score),
      obs: texto(r.notes),
      por: quem(r.created_by_name, r.created_by),
    }));
}

// ---------- avaliações online ----------
const TIPO_LABEL = { objetiva: 'Múltipla escolha', pratica: 'Prática', personalidade: 'Personalidade', escrita: 'Resposta escrita' };

function canaisDe(conv) {
  const c = [conv.canal_email && 'e-mail', conv.canal_whatsapp && 'WhatsApp'].filter(Boolean);
  return c.join(' e ');
}

function textoSinceridade(meta) {
  const s = meta?.sinceridade;
  if (!s || !s.total) return '';
  const base = `${s.ideais} de ${s.total} frases "boas demais para ser verdade"`;
  if (s.nivel === 'ok') return `Sinceridade ok (${base}).`;
  if (s.nivel === 'alto') return `Resultado pode estar maquiado: escolheu ${base}. Confirmar na entrevista.`;
  return `Atenção à sinceridade: escolheu ${base}.`;
}

function montarAvaliacao(conv, agora) {
  const av = avaliacaoDe(conv);
  const tipo = av.tipo || 'objetiva';
  const base = {
    id: conv.id,
    nome: texto(av.nome) || 'Avaliação',
    tipo,
    tipoLabel: TIPO_LABEL[tipo] || tipo,
    enviadaEm: fmtDiaHora(conv.enviado_em),
    tsEnvio: ms(conv.enviado_em),
    canais: canaisDe(conv),
    enviadaPor: quem(null, conv.enviado_por),
    concluidaEm: '', tsFim: null, nota: '', tempo: '', sinais: [], resumo: [],
    perfil: null, escrita: null, questoes: [],
  };

  if (tipo === 'pratica') {
    const s = situacaoPratica(conv, agora);
    return {
      ...base,
      situacao: s.label,
      concluida: s.key === 'devolvido',
      concluidaEm: fmtDiaHora(conv.retorno_em),
      tsFim: ms(conv.retorno_em),
      resumo: conv.retorno_nome ? [`Arquivo devolvido: ${conv.retorno_nome}`] : [],
    };
  }

  const s = situacao(conv, agora);
  const t = tentativaDe(conv);
  const concluida = s.key === 'concluido';
  const temRespostas = !!t && (concluida || s.key === 'nao_finalizou');
  const out = { ...base, situacao: s.label, concluida, concluidaEm: fmtDiaHora(t?.concluido_em), tsFim: ms(t?.concluido_em) };
  if (!temRespostas) return out;

  const prova = Array.isArray(t.prova) ? t.prova : [];
  const respostas = t.respostas || {};
  const ev = t.eventos || {};
  const tpq = ev.tempo_por_questao || {};
  if (t.tempo_segundos != null) out.tempo = fmtDur(t.tempo_segundos);
  out.sinais = sinaisDaTentativa(ev).map((x) => `${x.texto}${x.seg ? ` (${fmtDur(x.seg)})` : ''}`);

  if (tipo === 'personalidade') {
    const perfil = t.perfil || null;
    if (!perfil) return out;
    const forcada = ehEscolhaForcada(perfil);
    out.perfil = {
      forcada,
      fatores: fatoresDoPerfil(perfil).map((f) => ({ nome: f, pontos: perfil[f]?.pontos ?? null, max: perfil[f]?.max ?? null, pct: Math.max(0, Math.min(100, Number(perfil[f]?.pct) || 0)) })),
      sinceridade: forcada ? textoSinceridade(perfil._meta) : '',
      combinaCom: (leituraAreas(perfil)?.grupos || []).map((g) => g.nome),
    };
    return out;
  }

  if (tipo === 'escrita') {
    const corr = situacaoCorrecao(t);
    const itens = t.correcao?.itens || {};
    const colou = ev.colou_por_questao || {};
    out.nota = corr.key === 'corrigida' ? fmtNota(corr.nota) : '';
    out.escrita = {
      entregue: concluida,
      correcao: corr.label,
      parecer: texto(t.correcao?.parecer),
      corrigidoPor: quem(null, t.corrigido_por),
      corrigidoEm: fmtDiaHora(t.corrigido_em),
    };
    out.questoes = prova.map((q, i) => {
      const resposta = respostaDe(respostas, q.slot);
      const nota = itens[q.slot]?.nota;
      return {
        n: i + 1,
        titulo: texto(q.titulo),
        enunciado: texto(q.enunciado),
        resposta,
        // Em branco vale zero sem ninguém precisar dar nota (mesma regra da correção).
        nota: resposta === '' ? '0' : fmtNota(nota),
        comentario: texto(itens[q.slot]?.comentario),
        tempo: tpq[q.slot] != null ? fmtDur(tpq[q.slot]) : '',
        colou: Number(colou[q.slot]) > 0,
      };
    });
    return out;
  }

  // Múltipla escolha
  if (concluida) {
    out.nota = fmtNota(t.nota);
    if (t.acertos != null && t.total != null) out.resumo.push(`${t.acertos} de ${t.total} acertos`);
    if (t.indice_confianca != null) out.resumo.push(`Confiança ${t.indice_confianca}%`);
    const errados = t.assuntos_errados && typeof t.assuntos_errados === 'object' ? Object.entries(t.assuntos_errados).filter(([k]) => !k.startsWith('_')) : [];
    if (errados.length) out.resumo.push(`Errou em: ${errados.map(([a, n]) => `${a} (${n})`).join(', ')}`);
  }
  const letra = (i) => String.fromCharCode(65 + i);
  out.questoes = prova.map((q, i) => {
    const bruto = respostas[q.slot];
    const marcou = bruto == null || bruto === '' ? null : Number(bruto);
    const opcoes = Array.isArray(q.opcoes) ? q.opcoes : [];
    const rotuloOpcao = (k) => (k == null || opcoes[k] == null ? '' : `${letra(k)}) ${opcoes[k]}`);
    return {
      n: i + 1,
      titulo: texto(q.assunto),
      enunciado: texto(q.enunciado),
      resultado: marcou == null ? 'Em branco' : marcou === q.correta ? 'Acertou' : 'Errou',
      marcou: rotuloOpcao(marcou),
      correta: rotuloOpcao(q.correta),
      tempo: tpq[q.slot] != null ? fmtDur(tpq[q.slot]) : '',
    };
  });
  return out;
}

// ---------- antecedentes ----------
function montarAntecedentes(row) {
  if (!row) return null;
  return {
    status: texto(row.status) || 'Pendente',
    data: fmtDia(row.check_date),
    ts: ms(row.check_date || row.created_at),
    obs: texto(row.notes),
    anexos: (Array.isArray(row.attachments) ? row.attachments : []).map((a) => texto(a?.name)).filter(Boolean),
    por: quem(row.created_by_name, row.created_by),
    atualizadoEm: fmtDiaHora(row.updated_at || row.created_at),
  };
}

// ---------- WhatsApp ----------
const MIDIA = { image: 'Imagem', file: 'Arquivo', audio: 'Áudio', video: 'Vídeo' };

function montarWhatsapp(rows, cortado) {
  const lista = (rows || []).slice().sort((a, b) => (ms(a.msg_em) || 0) - (ms(b.msg_em) || 0));
  const dias = [];
  for (const m of lista) {
    const dia = fmtDia(m.msg_em);
    let grupo = dias[dias.length - 1];
    if (!grupo || grupo.dia !== dia) { grupo = { dia, ts: ms(m.msg_em), mensagens: [] }; dias.push(grupo); }
    const deYoung = m.direcao === 'out';
    const ext = Array.isArray(m.anexos) && m.anexos[0]?.extensao ? ` (${m.anexos[0].extensao})` : '';
    grupo.mensagens.push({
      id: m.id,
      hora: fmtHora(m.msg_em),
      deYoung,
      autor: deYoung ? (texto(m.autor) || 'Young') : (texto(m.contato_nome) || 'Candidato'),
      texto: texto(m.conteudo),
      midia: m.tipo && m.tipo !== 'text' ? `${MIDIA[m.tipo] || m.tipo}${ext}` : '',
    });
  }
  return {
    total: lista.length,
    cortado: !!cortado,
    primeira: lista.length ? fmtDia(lista[0].msg_em) : '',
    ultima: lista.length ? fmtDia(lista[lista.length - 1].msg_em) : '',
    dias,
  };
}

// ---------- histórico de alterações (activity log; o banco só entrega para administradores) ----------
function montarHistorico(rows) {
  return (rows || [])
    .slice()
    .sort((a, b) => (ms(a.created_at) || 0) - (ms(b.created_at) || 0))
    .map((r, i) => ({ id: r.id || i, quando: fmtDiaHora(r.created_at), ts: ms(r.created_at), quem: quem(r.user_name, r.user_email), oque: texto(r.details) || texto(r.action) }));
}

// ---------- linha do tempo ----------
function montarLinhaDoTempo(r, c) {
  const ev = [];
  const por = (ts, quando, titulo, detalhe = '') => { if (ts != null) ev.push({ ts, quando, titulo, detalhe: texto(detalhe) }); };
  const inscricao = c.original_timestamp || c.createdAt;
  por(ms(inscricao), fmtDiaHora(inscricao), 'Inscrição recebida', c.source ? `Fonte: ${c.source}` : '');
  r.candidaturas.forEach((a) => por(a.ts, a.em, `Candidatura: ${a.vaga}`, a.empresa));
  r.mapeamentos.forEach((m) => por(m.ts, m.em, `Mapeado como interesse: ${m.rotulo}`, [m.nivel, m.por && `por ${m.por}`].filter(Boolean).join(' · ')));
  r.conversas.forEach((i) => por(i.ts, i.quando, i.tipo, i.por ? `Registrado por ${i.por}` : ''));
  r.testes.forEach((t) => por(t.ts, t.data, `Teste: ${t.tipo}`, [t.status, t.resultado, t.nota && `nota ${t.nota}`].filter(Boolean).join(' · ')));
  r.avaliacoes.forEach((a) => {
    por(a.tsEnvio, a.enviadaEm, `Avaliação enviada: ${a.nome}`, a.canais ? `por ${a.canais}` : '');
    if (a.tsFim != null) por(a.tsFim, a.concluidaEm, `${a.tipo === 'pratica' ? 'Avaliação devolvida' : 'Avaliação concluída'}: ${a.nome}`, a.nota ? `nota ${a.nota}` : '');
  });
  if (r.antecedentes) por(r.antecedentes.ts, r.antecedentes.data || r.antecedentes.atualizadoEm, `Pesquisa de antecedentes: ${r.antecedentes.status}`);
  r.whatsapp.dias.forEach((d) => { if (d.ts != null) ev.push({ ts: d.ts, quando: d.dia, titulo: 'Conversa no WhatsApp', detalhe: '', zap: d.mensagens.length }); });
  // Mudanças de etapa vêm do histórico, quando a pessoa que gerou o relatório pode vê-lo.
  r.historico.filter((h) => /^status alterado/i.test(h.oque)).forEach((h) => por(h.ts, h.quando, h.oque, h.quem ? `por ${h.quem}` : ''));
  if (c.closedAt) por(ms(c.closedAt), fmtDiaHora(c.closedAt), 'Processo encerrado', c.motivoArquivamento ? `Motivo: ${c.motivoArquivamento}` : '');
  ev.sort((a, b) => a.ts - b.ts);

  // Dias seguidos de conversa, sem nada no meio, viram uma linha só ("03/11/2026 a 07/11/2026").
  const linha = [];
  for (const e of ev) {
    const anterior = linha[linha.length - 1];
    if (e.zap && anterior?.zap) { anterior.zap += e.zap; anterior.ate = e.quando; continue; }
    linha.push({ ...e });
  }
  return linha.map(({ zap, ate, ...e }) => (zap
    ? { ...e, quando: ate ? `${e.quando} a ${ate}` : e.quando, detalhe: plural(zap, 'mensagem', 'mensagens') }
    : e));
}

/**
 * Junta tudo.
 * @param {object} d    o que carregarRelatorio devolveu (linhas do banco, como vieram)
 * @param {object} opts { agora, labelOpts: {funcoesById, equipesById}, alternativaPorId: Map }
 */
export function montarRelatorio(d = {}, opts = {}) {
  const agora = opts.agora ? new Date(opts.agora) : new Date();
  // Sem a linha fresca do banco (a busca falhou), vale a ficha que já estava aberta na tela.
  const c = mapCandidateFromSupabase(d.candidato) || d.candidatoDaTela || {};
  const inscricao = c.original_timestamp || c.createdAt;
  const dias = ms(inscricao) != null ? Math.max(0, Math.floor((agora.getTime() - ms(inscricao)) / 86400000)) : null;

  const r = {
    cabecalho: {
      id: c.id,
      nome: texto(c.fullName) || 'Candidato',
      email: texto(c.email),
      telefone: texto(c.phone),
      cidade: texto(c.city),
      fotoUrl: c.photoUrl || null,
      status: texto(c.status) || 'Inscrito',
      motivoArquivamento: texto(c.motivoArquivamento),
      inscritoEm: fmtDiaHora(inscricao),
      diasDesdeInscricao: dias,
      tags: Array.isArray(c.tags) ? c.tags.filter(Boolean) : [],
    },
    curriculo: montarCurriculo(c),
    anotacoesAntigas: montarAnotacoesAntigas(c),
    candidaturas: montarCandidaturas(d.candidaturas),
    mapeamentos: montarMapeamentos(d.mapeamentos, opts),
    conversas: montarConversas(d.interacoes),
    testes: montarTestes(d.testes, d.tiposTeste),
    avaliacoes: (d.convites || []).slice()
      .sort((a, b) => (ms(a.enviado_em) || 0) - (ms(b.enviado_em) || 0))
      .map((conv) => montarAvaliacao(conv, agora.getTime())),
    antecedentes: montarAntecedentes(d.antecedentes),
    whatsapp: montarWhatsapp(d.whatsapp, d.whatsappCortado),
    historico: montarHistorico(d.historico),
    // false = o banco não entrega o histórico a este usuário (só administradores leem).
    historicoVisivel: d.historicoVisivel !== false,
    falhas: (d.falhas || []).map((k) => ROTULO_BUSCA[k] || k),
    // Por parte: o que não carregou não pode aparecer como "não tem".
    falhou: Object.fromEntries((d.falhas || []).map((k) => [k, true])),
  };
  r.linhaDoTempo = montarLinhaDoTempo(r, c);

  const concluidas = r.avaliacoes.filter((a) => a.concluida).length;
  const ou = (chave, valor) => (r.falhou[chave] ? NAO_CARREGOU : valor);
  r.resumo = [
    { rotulo: 'Etapa atual', valor: r.cabecalho.status + (r.cabecalho.motivoArquivamento ? ` (${r.cabecalho.motivoArquivamento})` : '') },
    { rotulo: 'Inscrição', valor: r.cabecalho.inscritoEm ? `${fmtDia(inscricao)}${dias != null ? ` · há ${plural(dias, 'dia', 'dias')}` : ''}` : 'sem data' },
    { rotulo: 'Candidaturas', valor: ou('candidaturas', String(r.candidaturas.length)) },
    { rotulo: 'Entrevistas e comentários', valor: ou('interacoes', String(r.conversas.length + r.anotacoesAntigas.length)) },
    { rotulo: 'Testes', valor: ou('testes', String(r.testes.length)) },
    { rotulo: 'Avaliações online', valor: ou('convites', r.avaliacoes.length ? `${r.avaliacoes.length} (${plural(concluidas, 'concluída', 'concluídas')})` : '0') },
    { rotulo: 'Mensagens no WhatsApp', valor: ou('whatsapp', String(r.whatsapp.total)) },
    { rotulo: 'Antecedentes', valor: ou('antecedentes', r.antecedentes ? r.antecedentes.status : 'Não registrada') },
  ];
  return r;
}

/** Nome sugerido para o PDF (vira o título da página na hora de imprimir). */
export function nomeArquivo(nome, agora = new Date()) {
  const limpo = texto(nome).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim() || 'Candidato';
  const dia = new Date(agora).toLocaleDateString('sv-SE', { timeZone: TZ }); // aaaa-mm-dd
  return `Relatorio - ${limpo} - ${dia}`;
}

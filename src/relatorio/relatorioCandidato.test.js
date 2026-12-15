import { describe, it, expect } from 'vitest';
import { montarRelatorio, nomeArquivo, simNao, quem, fmtDia, fmtDiaHora, fmtDur, SECOES } from './relatorioCandidato';

const AGORA = '2026-12-15T15:00:00Z'; // 12h em Brasília

const candidato = {
  id: 'c1', full_name: 'Maria Conceição Souza', email: 'maria@exemplo.com', email_secondary: 'maria2@exemplo.com',
  phone: '(51) 99999-0000', birth_date: '1995-03-10', age: null, marital_status: 'Solteira', children_count: '0',
  has_license: 'Sim', city: 'Guaíba', can_relocate: 'Talvez', is_studying: 'Sou formado',
  education: 'Administração', experience: 'Linha 1\nLinha 2', professional_references: 'João, gerente',
  source: 'Instagram', referral: '', status: 'Entrevista I', motivo_arquivamento: null,
  interview1_date: '2026-11-02T13:00:00Z', interview1_notes: 'Boa comunicação.', test_results: 'Aprovada',
  return_sent: 'false', return_notes: null, rejection_reason: null, tags: ['comercial'],
  original_timestamp: '2026-10-01T12:00:00Z', created_at: '2026-10-01T12:00:05Z', cv_url: 'https://exemplo.com/cv.pdf',
};

const base = () => ({
  candidato,
  interacoes: [
    { id: 'i2', interaction_type: 'Contato de retorno', occurred_at: '2026-11-20T14:00:00Z', notes: 'Avisada do resultado.', created_by_name: 'ana@young.com', created_by_email: 'ana@young.com' },
    { id: 'i1', interaction_type: 'Entrevista Presencial', occurred_at: '2026-11-05T17:30:00Z', notes: 'Relato longo\ncom duas linhas.', created_by_name: 'Suelen', created_by_email: 'suelen@young.com' },
  ],
  candidaturas: [
    { id: 'a1', job_title: 'Corretor', job_company: 'Young', status: 'Em análise', applied_at: '2026-10-02T12:00:00Z', notes: '[]' },
    { id: 'a2', job_title: 'Assistente', status: 'Reprovado', applied_at: '2026-10-10T12:00:00Z', closed_at: '2026-10-20T12:00:00Z', closed_reason: 'Perfil', notes: [{ text: 'Sem experiência', userName: 'Carla', timestamp: '2026-10-19T12:00:00Z' }] },
  ],
  mapeamentos: [{ id: 'm1', funcao_id: 'f1', equipe_id: 'e1', especificacao: 'loteamentos', nivel: 'forte', status: 'Ativo', mapped_by_name: 'Suelen', created_at: '2026-11-06T12:00:00Z', notes: 'Ótima' }],
  testes: [{ id: 't1', test_type_id: 'tt1', test_date: '2026-11-07', status: 'Concluído', result: 'Aprovado', score: 82.5, notes: 'Rápida', created_by_name: 'Carla' }],
  tiposTeste: [{ id: 'tt1', name: 'Excel', category: 'Técnico' }],
  antecedentes: { status: 'Nada consta', check_date: '2026-11-08', notes: 'ok', attachments: [{ name: 'certidao.pdf', path: 'x/y.pdf' }], created_by_name: 'Carla', updated_at: '2026-11-08T12:00:00Z' },
  convites: [],
  whatsapp: [
    { id: 'w2', direcao: 'in', contato_nome: 'Maria', conteudo: 'Bom dia 😀', tipo: 'text', msg_em: '2026-11-03T12:05:00Z' },
    { id: 'w1', direcao: 'out', autor: 'Suelen', conteudo: 'Olá, Maria', tipo: 'text', msg_em: '2026-11-03T12:00:00Z' },
    { id: 'w3', direcao: 'in', contato_nome: 'Maria', conteudo: null, tipo: 'audio', anexos: [{ extensao: 'ogg' }], msg_em: '2026-11-04T02:30:00Z' },
  ],
  historico: [
    { id: 'h1', user_name: 'Suelen', action: 'update', details: 'Status alterado para Entrevista I', created_at: '2026-11-01T12:00:00Z' },
    { id: 'h2', user_email: 'carla@young.com', action: 'update', details: 'Candidato atualizado', created_at: '2026-11-02T12:00:00Z' },
  ],
  historicoVisivel: true,
  falhas: [],
});

const opts = {
  agora: AGORA,
  labelOpts: { funcoesById: new Map([['f1', { name: 'Corretor' }]]), equipesById: new Map([['e1', { name: 'Comercial' }]]) },
};

describe('formatos', () => {
  it('datas saem no horário de Brasília, e dia sem hora não escorrega', () => {
    expect(fmtDiaHora('2026-11-04T02:30:00Z')).toBe('03/11/2026 23:30');
    expect(fmtDia('1995-03-10')).toBe('10/03/1995');
    expect(fmtDiaHora('2026-11-07')).toBe('07/11/2026');
    expect(fmtDiaHora(null)).toBe('');
    expect(fmtDiaHora('não é data')).toBe('');
  });
  it('duração', () => {
    expect(fmtDur(45)).toBe('45s');
    expect(fmtDur(125)).toBe('2min05s');
  });
  it('sim/não aceita texto e booleano', () => {
    expect(simNao(true)).toBe('Sim');
    expect(simNao('false')).toBe('Não');
    expect(simNao('Talvez')).toBe('Talvez');
    expect(simNao(null)).toBe('');
  });
  it('quem registrou: nome salvo, ou o começo do e-mail', () => {
    expect(quem('Suelen', 's@y.com')).toBe('Suelen');
    expect(quem('ana@young.com', 'ana@young.com')).toBe('ana');
    expect(quem(null, null)).toBe('');
  });
  it('nome do arquivo sem acento nem símbolo', () => {
    expect(nomeArquivo('Maria Conceição  Souza / Jr.', AGORA)).toBe('Relatorio - Maria Conceicao Souza Jr - 2026-12-15');
    expect(nomeArquivo('', AGORA)).toBe('Relatorio - Candidato - 2026-12-15');
  });
});

describe('montarRelatorio', () => {
  const r = montarRelatorio(base(), opts);

  it('cabeçalho e resumo', () => {
    expect(r.cabecalho.nome).toBe('Maria Conceição Souza');
    expect(r.cabecalho.status).toBe('Entrevista I');
    expect(r.cabecalho.diasDesdeInscricao).toBe(75);
    const resumo = Object.fromEntries(r.resumo.map((x) => [x.rotulo, x.valor]));
    expect(resumo['Etapa atual']).toBe('Entrevista I');
    expect(resumo['Candidaturas']).toBe('2');
    expect(resumo['Entrevistas e comentários']).toBe('5'); // 2 interações + 3 anotações antigas
    expect(resumo['Mensagens no WhatsApp']).toBe('3');
    expect(resumo['Antecedentes']).toBe('Nada consta');
    expect(resumo['Inscrição']).toBe('01/10/2026 · há 75 dias');
  });

  it('currículo: só o que está preenchido, com os campos de texto sim/não', () => {
    const itens = r.curriculo.flatMap((g) => g.itens);
    const de = (rotulo) => itens.find((i) => i.rotulo === rotulo)?.valor;
    expect(de('CNH tipo B')).toBe('Sim');
    expect(de('Disponível para mudar de cidade')).toBe('Talvez');
    expect(de('Está cursando')).toBe('Sou formado');
    expect(de('E-mail secundário')).toBe('maria2@exemplo.com');
    expect(de('Referências profissionais')).toBe('João, gerente');
    expect(de('Filhos')).toBe('Não tenho filhos');
    // Idade de hoje, pela data de nascimento (10/03/1995).
    const hoje = new Date();
    const fezAniversario = hoje.getMonth() > 2 || (hoje.getMonth() === 2 && hoje.getDate() >= 10);
    expect(de('Idade')).toBe(`${hoje.getFullYear() - 1995 - (fezAniversario ? 0 : 1)} anos`);
    expect(de('Indicação')).toBeUndefined(); // vazio não entra
    expect(itens.find((i) => i.rotulo === 'Currículo').link).toBe(true);
  });

  it('entrevistas e comentários: em ordem, com o relato inteiro e quem registrou', () => {
    expect(r.conversas.map((c) => c.id)).toEqual(['i1', 'i2']);
    expect(r.conversas[0]).toMatchObject({ tipo: 'Entrevista Presencial', quando: '05/11/2026 14:30', por: 'Suelen', relato: 'Relato longo\ncom duas linhas.' });
    expect(r.conversas[1].por).toBe('ana');
  });

  it('anotações antigas da ficha entram, e "false" vira Não', () => {
    expect(r.anotacoesAntigas.map((a) => a.rotulo)).toEqual(['1ª entrevista', 'Resultado dos testes', 'Retorno dado ao candidato']);
    expect(r.anotacoesAntigas[0]).toMatchObject({ valor: 'Boa comunicação.', quando: '02/11/2026 10:00' });
    expect(r.anotacoesAntigas[2].valor).toBe('Não');
  });

  it('candidaturas: nota guardada como texto "[]" não vira nota', () => {
    expect(r.candidaturas.map((a) => a.vaga)).toEqual(['Corretor', 'Assistente']);
    expect(r.candidaturas[0].notas).toEqual([]);
    expect(r.candidaturas[1]).toMatchObject({ status: 'Reprovado', motivo: 'Perfil', encerradaEm: '20/10/2026 09:00' });
    expect(r.candidaturas[1].notas[0]).toMatchObject({ texto: 'Sem experiência', por: 'Carla' });
  });

  it('mapeamento usa o nome da função e da equipe', () => {
    expect(r.mapeamentos[0].rotulo).toContain('Corretor');
    expect(r.mapeamentos[0].rotulo).toContain('Comercial');
    expect(r.mapeamentos[0]).toMatchObject({ nivel: 'Forte', status: 'Ativo', por: 'Suelen', obs: 'Ótima' });
  });

  it('marcador de alternativa (sucessão) muda o nível mostrado', () => {
    const r2 = montarRelatorio(base(), { ...opts, alternativaPorId: new Map([['m1', { id: 'x' }]]) });
    expect(r2.mapeamentos[0].nivel).not.toBe('Forte');
  });

  it('testes e antecedentes (anexo só pelo nome, sem caminho)', () => {
    expect(r.testes[0]).toMatchObject({ tipo: 'Excel', categoria: 'Técnico', data: '07/11/2026', nota: '82,5', resultado: 'Aprovado' });
    const quebrada = montarRelatorio({ ...base(), testes: [{ id: 't2', test_type_id: 'tt1', score: 91.67 }] }, opts);
    expect(quebrada.testes[0].nota).toBe('91,67'); // igual à ficha
    expect(r.antecedentes).toMatchObject({ status: 'Nada consta', data: '08/11/2026', anexos: ['certidao.pdf'] });
    expect(JSON.stringify(r.antecedentes)).not.toContain('x/y.pdf');
  });

  it('WhatsApp: agrupado por dia de Brasília, em ordem, com mídia indicada', () => {
    expect(r.whatsapp.total).toBe(3);
    expect(r.whatsapp.dias).toHaveLength(1); // 04/11 02:30 UTC ainda é dia 03 em Brasília
    const msgs = r.whatsapp.dias[0].mensagens;
    expect(msgs.map((m) => m.id)).toEqual(['w1', 'w2', 'w3']);
    expect(msgs[0]).toMatchObject({ deYoung: true, autor: 'Suelen', hora: '09:00', texto: 'Olá, Maria' });
    expect(msgs[1]).toMatchObject({ deYoung: false, autor: 'Maria', texto: 'Bom dia 😀' });
    expect(msgs[2]).toMatchObject({ texto: '', midia: 'Áudio (ogg)' });
    expect(r.whatsapp.cortado).toBe(false);
  });

  it('linha do tempo junta tudo em ordem de data', () => {
    const ts = r.linhaDoTempo.map((e) => e.ts);
    expect([...ts].sort((a, b) => a - b)).toEqual(ts);
    const titulos = r.linhaDoTempo.map((e) => e.titulo);
    expect(titulos[0]).toBe('Inscrição recebida');
    expect(titulos).toContain('Candidatura: Corretor');
    expect(titulos).toContain('Entrevista Presencial');
    expect(titulos).toContain('Teste: Excel');
    expect(titulos).toContain('Pesquisa de antecedentes: Nada consta');
    expect(titulos).toContain('Conversa no WhatsApp');
    expect(titulos).toContain('Status alterado para Entrevista I');
    expect(titulos).not.toContain('Candidato atualizado'); // edição comum fica só no histórico
    expect(r.historico).toHaveLength(2);
  });

  it('falhas viram nomes que a pessoa entende, e o histórico bloqueado é avisado', () => {
    const r2 = montarRelatorio({ ...base(), falhas: ['whatsapp', 'interacoes'], historicoVisivel: false, historico: [] }, opts);
    expect(r2.falhas).toEqual(['conversa de WhatsApp', 'entrevistas e comentários']);
    expect(r2.falhou).toEqual({ whatsapp: true, interacoes: true });
    expect(r2.historicoVisivel).toBe(false);
    expect(r.falhas).toEqual([]);
    expect(r.falhou).toEqual({});
  });

  it('o que não carregou não aparece como zero no resumo', () => {
    const tudo = ['candidaturas', 'interacoes', 'testes', 'convites', 'whatsapp', 'antecedentes'];
    const r2 = montarRelatorio({ candidato, falhas: tudo }, opts);
    const resumo = Object.fromEntries(r2.resumo.map((x) => [x.rotulo, x.valor]));
    for (const rotulo of ['Candidaturas', 'Entrevistas e comentários', 'Testes', 'Avaliações online', 'Mensagens no WhatsApp', 'Antecedentes']) {
      expect(resumo[rotulo]).toBe('não carregou');
    }
    expect(resumo['Etapa atual']).toBe('Entrevista I');
  });

  it('sem a linha do banco, usa a ficha que estava na tela', () => {
    const r2 = montarRelatorio({ candidato: null, candidatoDaTela: { id: 'c9', fullName: 'Da Tela', status: 'Inscrito' } }, opts);
    expect(r2.cabecalho.nome).toBe('Da Tela');
    expect(r2.conversas).toEqual([]);
    expect(r2.whatsapp.total).toBe(0);
    expect(r2.antecedentes).toBeNull();
  });

  it('candidato sem nada não quebra', () => {
    const r2 = montarRelatorio({}, opts);
    expect(r2.cabecalho.nome).toBe('Candidato');
    expect(r2.linhaDoTempo).toEqual([]);
    expect(r2.curriculo).toEqual([]);
  });
});

describe('linha do tempo — conversa de WhatsApp', () => {
  const msg = (id, quando) => ({ id, direcao: 'in', contato_nome: 'Maria', conteudo: 'oi', tipo: 'text', msg_em: quando });
  it('dias seguidos viram uma linha só; um acontecimento no meio separa', () => {
    const r = montarRelatorio({
      candidato,
      whatsapp: [msg(1, '2026-11-03T12:00:00Z'), msg(2, '2026-11-03T13:00:00Z'), msg(3, '2026-11-04T12:00:00Z'), msg(4, '2026-11-06T12:00:00Z'), msg(5, '2026-11-20T12:00:00Z')],
      interacoes: [{ id: 'i1', interaction_type: 'Entrevista Presencial', occurred_at: '2026-11-10T12:00:00Z' }],
    }, opts);
    const zap = r.linhaDoTempo.filter((e) => e.titulo === 'Conversa no WhatsApp');
    expect(zap).toEqual([
      expect.objectContaining({ quando: '03/11/2026 a 06/11/2026', detalhe: '4 mensagens' }),
      expect.objectContaining({ quando: '20/11/2026', detalhe: '1 mensagem' }),
    ]);
    expect(zap.every((e) => !('zap' in e) && !('ate' in e))).toBe(true);
    expect(r.linhaDoTempo.map((e) => e.titulo)).toEqual(['Inscrição recebida', 'Conversa no WhatsApp', 'Entrevista Presencial', 'Conversa no WhatsApp']);
    expect(r.whatsapp.dias).toHaveLength(4); // a conversa em si continua dia a dia
  });
});

describe('avaliações online no relatório', () => {
  const convite = (extra) => ({ id: 'cv', status: 'concluido', enviado_em: '2026-11-10T12:00:00Z', enviado_por: 'suelen@young.com', expira_em: '2026-11-11T12:00:00Z', canal_email: true, canal_whatsapp: true, ...extra });
  const montar = (conv) => montarRelatorio({ candidato, convites: [conv] }, opts).avaliacoes[0];

  it('múltipla escolha: nota, acertos, sinais e questão a questão', () => {
    const a = montar(convite({
      avaliacao: { nome: 'Lógica', tipo: 'objetiva' },
      tentativa: [{
        concluido_em: '2026-11-10T12:20:00Z', iniciado_em: '2026-11-10T12:05:00Z', nota: 50, acertos: 1, total: 2, indice_confianca: 80, tempo_segundos: 900,
        assuntos_errados: { Porcentagem: 1 },
        eventos: { saiu_aba_qtd: 2, saiu_aba_seg: 70, tempo_por_questao: { 0: 30, 1: 95 } },
        prova: [
          { slot: 0, assunto: 'Soma', enunciado: '2+2?', opcoes: ['3', '4'], correta: 1 },
          { slot: 1, assunto: 'Porcentagem', enunciado: '10% de 50?', opcoes: ['5', '10'], correta: 0 },
        ],
        respostas: { 0: 1, 1: 1 },
      }],
    }));
    expect(a).toMatchObject({ nome: 'Lógica', tipoLabel: 'Múltipla escolha', situacao: 'Concluída', concluida: true, nota: '50', tempo: '15min00s', canais: 'e-mail e WhatsApp', enviadaPor: 'suelen' });
    expect(a.resumo).toEqual(['1 de 2 acertos', 'Confiança 80%', 'Errou em: Porcentagem (1)']);
    expect(a.sinais).toEqual(['Saiu da aba 2× (1min10s)']);
    expect(a.questoes[0]).toMatchObject({ n: 1, resultado: 'Acertou', marcou: 'B) 4', tempo: '30s' });
    expect(a.questoes[1]).toMatchObject({ resultado: 'Errou', marcou: 'B) 10', correta: 'A) 5' });
  });

  it('resposta escrita: respostas, notas e comentários de quem corrigiu', () => {
    const a = montar(convite({
      avaliacao: { nome: 'Comercial', tipo: 'escrita' },
      tentativa: [{
        concluido_em: '2026-11-10T12:50:00Z', iniciado_em: '2026-11-10T12:05:00Z', nota: 40, tempo_segundos: 2700,
        corrigido_em: '2026-11-11T12:00:00Z', corrigido_por: 'carol@young.com',
        eventos: { colou_qtd: 1, colou_por_questao: { 0: 1 }, tempo_por_questao: { 0: 600 } },
        prova: [
          { slot: 0, formato: 'escrita', titulo: 'Abordagem', enunciado: 'Como você aborda um cliente?', criterio: 'observar empatia' },
          { slot: 1, formato: 'escrita', titulo: 'Objeção', enunciado: 'E se ele disser que está caro?' },
        ],
        respostas: { 0: 'Eu começo ouvindo.\nDepois apresento.', 1: '   ' },
        correcao: { total: 2, corrigidas: 2, parecer: 'Boa escuta.', itens: { 0: { nota: 8, comentario: 'Faltou fechamento' } } },
      }],
    }));
    expect(a.nota).toBe('40');
    expect(a.escrita).toMatchObject({ correcao: 'Corrigida', parecer: 'Boa escuta.', corrigidoPor: 'carol', corrigidoEm: '11/11/2026 09:00' });
    expect(a.questoes[0]).toMatchObject({ titulo: 'Abordagem', resposta: 'Eu começo ouvindo.\nDepois apresento.', nota: '8', comentario: 'Faltou fechamento', colou: true, tempo: '10min00s' });
    expect(a.questoes[1]).toMatchObject({ resposta: '', nota: '0', colou: false });
    expect(JSON.stringify(a)).not.toContain('observar empatia'); // critério de correção não vai para o relatório
  });

  it('escrita ainda sem correção não mostra nota', () => {
    const a = montar(convite({
      avaliacao: { nome: 'Comercial', tipo: 'escrita' },
      tentativa: [{ concluido_em: '2026-11-10T12:50:00Z', prova: [{ slot: 0, formato: 'escrita', enunciado: 'x' }], respostas: { 0: 'resposta' } }],
    }));
    expect(a.nota).toBe('');
    expect(a.escrita.correcao).toBe('Aguardando correção');
    expect(a.questoes[0].nota).toBe('');
  });

  it('personalidade: fatores do perfil', () => {
    const a = montar(convite({
      avaliacao: { nome: 'Teste de personalidade', tipo: 'personalidade' },
      tentativa: [{ concluido_em: '2026-11-10T12:20:00Z', perfil: { Abertura: { pct: 70 }, Amabilidade: { pct: 40 } }, prova: [], respostas: {} }],
    }));
    expect(a.perfil.forcada).toBe(false);
    expect(a.perfil.fatores).toEqual([{ nome: 'Abertura', pontos: null, max: null, pct: 70 }, { nome: 'Amabilidade', pontos: null, max: null, pct: 40 }]);
    expect(a.questoes).toEqual([]);
  });

  it('enviada e não respondida: situação clara e nada de respostas', () => {
    const naoAbriu = montar(convite({ status: 'enviado', avaliacao: { nome: 'Lógica', tipo: 'objetiva' }, tentativa: [] }));
    expect(naoAbriu).toMatchObject({ situacao: 'Não realizou (expirou)', concluida: false, questoes: [], nota: '' });
    const aberta = montarRelatorio({ candidato, convites: [convite({ status: 'enviado', avaliacao: { nome: 'Lógica', tipo: 'objetiva' }, tentativa: [] })] }, { ...opts, agora: '2026-11-10T13:00:00Z' }).avaliacoes[0];
    expect(aberta.situacao).toBe('Enviada — aguardando');
  });

  it('prática: devolvida com o nome do arquivo', () => {
    const a = montar(convite({ status: 'devolvido', avaliacao: { nome: 'Planilha', tipo: 'pratica' }, retorno_path: 'a/b.xlsx', retorno_nome: 'resposta.xlsx', retorno_em: '2026-11-12T12:00:00Z' }));
    expect(a).toMatchObject({ situacao: 'Devolvida', concluida: true, concluidaEm: '12/11/2026 09:00', resumo: ['Arquivo devolvido: resposta.xlsx'] });
    expect(JSON.stringify(a)).not.toContain('a/b.xlsx');
  });
});

describe('seções', () => {
  it('as chaves são únicas e a dependência existe', () => {
    const chaves = SECOES.map((s) => s.key);
    expect(new Set(chaves).size).toBe(chaves.length);
    SECOES.filter((s) => s.dependeDe).forEach((s) => expect(chaves).toContain(s.dependeDe));
  });
});

// Banco de itens do "Perfil de trabalho" (escolha forçada) — FONTE ÚNICA.
// Daqui saem: a migration 063 (gerar-perfil-seed.mjs), o teste (src/avaliacoes/perfil.test.js)
// e o documento de revisão. Para mudar uma frase: edite aqui, gere a migration nova e aplique.
//
// Fatores (Big Five, em linguagem de trabalho):
//   AB Abertura · OR Organização (conscienciosidade) · EX Extroversão · AM Amabilidade · ES Estabilidade emocional
//
// Desenho: 10 combinações de fatores × 3 pares (2 de qualidades + 1 de pontos fracos) = 30 pares.
// Cada fator aparece em 12 pares (0 a 12 pontos). Mais 6 pares de sinceridade. Total: 36.

export const FATORES = {
  AB: 'Abertura',
  OR: 'Organização',
  EX: 'Extroversão',
  AM: 'Amabilidade',
  ES: 'Estabilidade emocional',
};

export const ENUNCIADO = 'Qual das duas frases tem mais a ver com você no trabalho?';

// [polo, fatorA, textoA, fatorB, textoB]
export const PARES = [
  // ---- Abertura × Organização
  ['positivo', 'AB', 'Gosto de testar um jeito novo de fazer a tarefa, mesmo quando o atual funciona.', 'OR', 'Sigo o procedimento combinado, mesmo quando dá mais trabalho.'],
  ['positivo', 'AB', 'Gosto quando o trabalho muda bastante de um dia para o outro.', 'OR', 'Planejo o dia antes de começar a trabalhar.'],
  ['negativo', 'AB', 'Resisto quando mudam um processo que já funciona.', 'OR', 'Às vezes começo uma tarefa nova antes de terminar a anterior.'],
  // ---- Abertura × Extroversão
  ['positivo', 'AB', 'Aprendo ferramentas novas por conta própria.', 'EX', 'Trabalhar em contato com pessoas me dá energia.'],
  ['positivo', 'AB', 'Me interesso por assuntos fora da minha área.', 'EX', 'Faço contatos novos com facilidade.'],
  ['negativo', 'AB', 'Tenho pouca paciência para discutir ideias sem uso imediato.', 'EX', 'Fico quieto em reunião mesmo tendo algo a dizer.'],
  // ---- Abertura × Amabilidade
  ['positivo', 'AB', 'Costumo trazer ideias diferentes das que já estão na mesa.', 'AM', 'Abro mão da minha preferência para o grupo chegar a um acordo.'],
  ['positivo', 'AB', 'Procuro entender o porquê das coisas, não só como fazer.', 'AM', 'Percebo quando alguém da equipe não está bem.'],
  ['negativo', 'AB', 'Prefiro tarefas que já sei fazer a ter que aprender do zero.', 'AM', 'Em uma discussão, tenho dificuldade de ceder.'],
  // ---- Abertura × Estabilidade emocional
  ['positivo', 'AB', 'Penso em mais de uma saída antes de resolver um problema.', 'ES', 'Mantenho a calma quando algo dá errado em cima da hora.'],
  ['positivo', 'AB', 'Prefiro um desafio que nunca fiz a uma tarefa que já domino.', 'ES', 'Trabalho bem mesmo com prazo apertado.'],
  ['negativo', 'AB', 'Raramente busco aprender algo que o trabalho não exige.', 'ES', 'Fico ansioso quando tenho muita coisa pendente.'],
  // ---- Organização × Extroversão
  ['positivo', 'OR', 'Reviso meu trabalho antes de entregar.', 'EX', 'Tomo a frente quando o grupo está parado.'],
  ['positivo', 'OR', 'Mantenho meus arquivos e anotações em ordem.', 'EX', 'Fico à vontade para conversar com quem não conheço.'],
  ['negativo', 'OR', 'Minha mesa e meus arquivos costumam ficar bagunçados.', 'EX', 'Demoro para me entrosar com uma equipe nova.'],
  // ---- Organização × Amabilidade
  ['positivo', 'OR', 'Cumpro o prazo mesmo quando ninguém está cobrando.', 'AM', 'Paro o que estou fazendo para ajudar um colega em dificuldade.'],
  ['positivo', 'OR', 'Confiro os detalhes mesmo nas tarefas simples.', 'AM', 'Tenho paciência para explicar a mesma coisa mais de uma vez.'],
  ['negativo', 'OR', 'Às vezes deixo uma tarefa para a última hora.', 'AM', 'Tenho pouca paciência com quem demora para entender.'],
  // ---- Organização × Estabilidade emocional
  ['positivo', 'OR', 'Termino uma tarefa antes de começar outra.', 'ES', 'Mudanças de última hora não me tiram do eixo.'],
  ['positivo', 'OR', 'Anoto o que foi combinado para não depender da memória.', 'ES', 'Recebo uma crítica sem levar para o lado pessoal.'],
  ['negativo', 'OR', 'Às vezes esqueço de anotar o que foi combinado.', 'ES', 'Me irrito quando mudam os planos em cima da hora.'],
  // ---- Extroversão × Amabilidade
  ['positivo', 'EX', 'Dou minha opinião nas reuniões sem esperar ser chamado.', 'AM', 'Procuro entender o lado do outro antes de discordar.'],
  ['positivo', 'EX', 'Gosto de ser o ponto de contato com clientes ou outras áreas.', 'AM', 'Faço questão de reconhecer o trabalho dos colegas.'],
  ['negativo', 'EX', 'Evito tarefas que exigem falar com muita gente.', 'AM', 'Às vezes sou duro demais ao dizer o que penso.'],
  // ---- Extroversão × Estabilidade emocional
  ['positivo', 'EX', 'Gosto de apresentar ideias para um grupo.', 'ES', 'Depois de corrigir um erro, sigo em frente sem ficar remoendo.'],
  ['positivo', 'EX', 'Prefiro resolver falando com a pessoa a mandar mensagem.', 'ES', 'Consigo me concentrar mesmo com um problema em aberto.'],
  ['negativo', 'EX', 'Evito ligar para alguém quando posso mandar mensagem.', 'ES', 'Fico pensando em uma crítica por mais tempo do que gostaria.'],
  // ---- Amabilidade × Estabilidade emocional
  ['positivo', 'AM', 'Procuro acalmar os ânimos quando uma discussão esquenta.', 'ES', 'Lido com um cliente ou colega nervoso sem me abalar.'],
  ['positivo', 'AM', 'Parto do princípio de que as pessoas agem de boa-fé.', 'ES', 'Depois de um dia ruim, começo o seguinte sem carregar o problema.'],
  ['negativo', 'AM', 'Demoro para confiar em quem não conheço bem.', 'ES', 'Um erro meu me abala mais do que deveria.'],
];

// Pares de sinceridade: [frase "boa demais para ser verdade", admissão comum]
export const SINCERIDADE = [
  ['Nunca perdi um prazo na vida.', 'Já perdi um prazo e precisei avisar que ia atrasar.'],
  ['Gostei de todos os colegas com quem já trabalhei.', 'Já tive um colega com quem foi difícil trabalhar.'],
  ['Nunca me irritei com um cliente ou colega.', 'Já precisei respirar fundo para não responder mal a alguém.'],
  ['Nunca cometi o mesmo erro duas vezes.', 'Já repeti um erro antes de aprender de vez.'],
  ['Nunca deixei uma mensagem de trabalho sem resposta.', 'Já esqueci de responder uma mensagem de trabalho.'],
  ['Nunca falei de um colega sem ele estar presente.', 'Já comentei com alguém sobre a atitude de um colega.'],
];

/** Linhas prontas para talents_aval_questoes (assunto, enunciado, spec). */
export function linhasQuestoes() {
  const linhas = PARES.map(([polo, fa, ta, fb, tb], i) => ({
    assunto: `${FATORES[fa]} × ${FATORES[fb]}`,
    enunciado: ENUNCIADO,
    spec: { formato: 'par', ordem: i + 1, polo, a: { texto: ta, fator: FATORES[fa] }, b: { texto: tb, fator: FATORES[fb] } },
  }));
  SINCERIDADE.forEach(([ideal, real], i) => linhas.push({
    assunto: 'Sinceridade',
    enunciado: ENUNCIADO,
    spec: { formato: 'par', ordem: PARES.length + i + 1, polo: 'sinceridade', a: { texto: ideal, ideal: true }, b: { texto: real } },
  }));
  return linhas;
}

/** Texto canônico para conferir (md5) se o banco ficou igual a este arquivo. */
export function canonico(linhas = linhasQuestoes()) {
  return linhas
    .slice()
    .sort((x, y) => x.spec.ordem - y.spec.ordem)
    .map((l) => [l.spec.ordem, l.assunto, l.spec.polo, l.spec.a.texto, l.spec.a.fator || 'ideal', l.spec.b.texto, l.spec.b.fator || 'real'].join('#'))
    .join('|');
}

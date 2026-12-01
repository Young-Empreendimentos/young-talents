// Banco de questões da avaliação "Raciocínio Lógico" — FONTE ÚNICA (refeito em 01/12/2026).
// Daqui saem a migration 064 (gerar-raciocinio-seed.mjs) e o teste que confere o gabarito
// (src/avaliacoes/raciocinio.test.js).
//
// Por que foi refeito: as 12 antigas eram 6 modelos repetidos (sequência, idade, máquinas, datas),
// metade era conta e nenhuma era difícil. Agora são 12 tipos diferentes de raciocínio, sem conta
// pesada, em escada: 4 fáceis, 5 médias, 3 difíceis.
//
// Regras para escrever questão nova:
//  - a primeira opção é SEMPRE a correta (o motor embaralha as opções para cada candidato);
//  - 5 opções; nada de "todas/nenhuma das anteriores" nem opção que cite a posição de outra;
//  - uma só resposta defensável (as de quebra-cabeça são conferidas por força bruta no teste).

export const NOME_AVALIACAO = 'Raciocínio Lógico';

// dificuldade: 1 fácil · 2 média · 3 difícil
export const QUESTOES = [
  // ---------------- fáceis ----------------
  {
    id: 'ordem', assunto: 'Ordenação', dificuldade: 1,
    enunciado: 'Carla chegou antes de Bruno. Diego chegou depois de Bruno. Ana chegou antes de Carla. Quem chegou por último?',
    opcoes: ['Diego', 'Bruno', 'Carla', 'Ana', 'Não é possível saber'],
    explicacao: 'A ordem de chegada é Ana, Carla, Bruno, Diego.',
  },
  {
    id: 'parentesco', assunto: 'Relações', dificuldade: 1,
    enunciado: 'Marta é irmã de Paulo. Paulo é pai de Lia. O que Marta é de Lia?',
    opcoes: ['Tia', 'Avó', 'Prima', 'Irmã', 'Mãe'],
    explicacao: 'A irmã do pai é tia.',
  },
  {
    id: 'dias', assunto: 'Raciocínio temporal', dificuldade: 1,
    enunciado: 'Anteontem foi quinta-feira. Que dia da semana será depois de amanhã?',
    opcoes: ['Segunda-feira', 'Domingo', 'Terça-feira', 'Sábado', 'Sexta-feira'],
    explicacao: 'Se anteontem foi quinta, hoje é sábado; depois de amanhã é segunda.',
  },
  {
    id: 'analogia', assunto: 'Analogia', dificuldade: 1,
    enunciado: 'Capítulo está para livro assim como andar está para:',
    opcoes: ['Prédio', 'Escada', 'Elevador', 'Apartamento', 'Telhado'],
    explicacao: 'O capítulo é uma parte do livro; o andar é uma parte do prédio.',
  },

  // ---------------- médias ----------------
  {
    id: 'silogismo', assunto: 'Dedução', dificuldade: 2,
    enunciado: 'Todos os gerentes participaram da reunião. Nenhum estagiário participou da reunião. O que se pode concluir com certeza?',
    opcoes: [
      'Nenhum gerente é estagiário.',
      'Todos os que participaram da reunião são gerentes.',
      'Alguns estagiários são gerentes.',
      'Quem não participou da reunião é estagiário.',
      'Todo estagiário trabalha com um gerente.',
    ],
    explicacao: 'Todo gerente participou e nenhum estagiário participou; logo ninguém é as duas coisas.',
  },
  {
    id: 'condicional', assunto: 'Condicional', dificuldade: 2,
    enunciado: 'Sempre que chove, a obra para. Hoje a obra parou. O que se pode concluir com certeza?',
    opcoes: [
      'Não é possível saber se choveu.',
      'Hoje choveu.',
      'Hoje não choveu.',
      'A obra só para quando chove.',
      'Amanhã a obra vai parar de novo.',
    ],
    explicacao: 'A chuva faz a obra parar, mas a obra pode parar por outros motivos.',
  },
  {
    id: 'negacao', assunto: 'Negação lógica', dificuldade: 2,
    enunciado: 'Qual frase é a negação de "Todos os contratos foram assinados"?',
    opcoes: [
      'Pelo menos um contrato não foi assinado.',
      'Nenhum contrato foi assinado.',
      'Pelo menos um contrato foi assinado.',
      'Todos os contratos foram cancelados.',
      'Poucos contratos foram assinados.',
    ],
    explicacao: 'Basta um contrato sem assinatura para a frase "todos foram assinados" ser falsa.',
  },
  {
    id: 'conjuntos', assunto: 'Conjuntos', dificuldade: 2,
    enunciado: 'Numa equipe de 30 pessoas, 18 usam Excel, 15 usam AutoCAD e 5 não usam nenhum dos dois. Quantas pessoas usam os dois?',
    opcoes: ['8', '3', '5', '10', '13'],
    explicacao: '25 pessoas usam pelo menos um. 18 + 15 = 33; as 8 que sobram foram contadas duas vezes.',
  },
  {
    id: 'sequencia', assunto: 'Sequências', dificuldade: 2,
    enunciado: 'Qual é o próximo número da sequência: 2, 3, 5, 8, 12, 17, ... ?',
    opcoes: ['23', '22', '24', '21', '25'],
    explicacao: 'A diferença aumenta de um em um: +1, +2, +3, +4, +5 e agora +6.',
  },

  // ---------------- difíceis ----------------
  {
    id: 'cadeiras', assunto: 'Arranjo lógico', dificuldade: 3,
    enunciado: 'Ana, Beto, Caio e Duda ocupam quatro cadeiras numeradas de 1 a 4, uma pessoa por cadeira. Duda está na cadeira 1. Ana não está na cadeira 1 nem na 4. O número da cadeira de Beto é o de Caio mais 1. Quem está na cadeira 3?',
    opcoes: ['Caio', 'Ana', 'Beto', 'Duda', 'Não é possível saber'],
    explicacao: 'Com Duda na 1, Caio e Beto precisam de duas cadeiras seguidas e Ana não pode ir para a 4: Ana 2, Caio 3, Beto 4.',
  },
  {
    id: 'verdade', assunto: 'Verdade e mentira', dificuldade: 3,
    enunciado: 'Um dos três esqueceu a porta aberta. André disse: "Foi o Bruno." Bruno disse: "Não fui eu." Carlos disse: "Não fui eu." Sabe-se que apenas um dos três disse a verdade. Quem esqueceu a porta aberta?',
    opcoes: ['Carlos', 'André', 'Bruno', 'Não é possível saber', 'Nenhum dos três'],
    explicacao: 'Só com Carlos como responsável sobra uma única frase verdadeira (a de Bruno). Nos outros casos, duas frases seriam verdadeiras.',
  },
  {
    id: 'intercalada', assunto: 'Sequências', dificuldade: 3,
    enunciado: 'Qual é o próximo número da sequência: 3, 10, 6, 20, 12, 40, 24, ... ?',
    opcoes: ['80', '48', '60', '44', '36'],
    explicacao: 'São duas sequências intercaladas, cada uma dobrando: 3, 6, 12, 24 e 10, 20, 40, 80.',
  },
];

/** Linhas prontas para talents_aval_questoes. No banco, `correta` é sempre 0 (o motor embaralha). */
export function linhasQuestoes() {
  return QUESTOES.map((q, i) => ({
    ordem: i + 1,
    assunto: q.assunto,
    dificuldade: q.dificuldade,
    enunciado: q.enunciado,
    explicacao: q.explicacao,
    spec: { opcoes: q.opcoes, correta: 0 },
  }));
}

/** Texto canônico para conferir (md5) se o banco ficou igual a este arquivo. */
export function canonico(linhas = linhasQuestoes()) {
  return linhas
    .map((l) => [l.assunto, l.dificuldade, l.enunciado, l.spec.correta, ...l.spec.opcoes, l.explicacao].join('#'))
    .sort()
    .join('|');
}

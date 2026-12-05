// Banco de questões da avaliação "Comercial" (resposta escrita) — FONTE ÚNICA (04/12/2026).
// Daqui saem a migration 066 (gerar-comercial-seed.mjs) e o teste que confere as contas
// (src/avaliacoes/comercial.test.js).
//
// As questões 1 a 6 são da Caroline Bortoluzzi (texto dela, só com a formatação arrumada).
// As questões 7 a 12 foram escritas na mesma linha para fechar 12 e ainda precisam da revisão
// dela e do Eduardo — por isso a avaliação nasce INATIVA.
//
// `observar` é o guia de quem corrige (gabarito nas de conta, o que procurar nas abertas).
// É sugestão: a Caroline ajusta pela tela (Avaliações > Comercial > editar questão).
// O candidato NUNCA vê `titulo` nem `observar` — só o número e o enunciado.

export const NOME_AVALIACAO = 'Comercial';

export const AVALIACAO = {
  nome: NOME_AVALIACAO,
  categoria: 'Comercial',
  descricao: 'Situações do dia a dia de vendas. Você escreve as respostas com as suas palavras; nas questões de conta, pode usar calculadora.',
  duracao_min: 60,
};

export const QUESTOES = [
  // ---------------- Caroline (1 a 6) ----------------
  {
    id: 'objecao_preco', autora: 'Caroline',
    titulo: 'Contorno de Objeção de Preço e Concorrência',
    enunciado: `Você está atendendo um casal no plantão de vendas. Eles gostaram muito do projeto do bairro planejado (que conta com infraestrutura completa, áreas de lazer, paisagismo, segurança monitorada e alto potencial de valorização). Ao ver a tabela, o terreno de 300m² custa R$ 180.000,00. O marido diz:

"O lugar é lindo, mas ontem visitamos um loteamento aberto ali perto onde um terreno do mesmo tamanho está saindo por R$ 135.000,00. A diferença é muito grande. Se vocês não chegarem perto desse valor, vamos fechar lá."

Você sabe que o valor da tabela é fixo (você tem margem para negociar apenas o parcelamento da entrada, não o preço total do lote).

Pergunta: O que você responde a eles? Escreva sua fala exata.`,
    observar: 'Não baixa o preço nem fala mal do concorrente. Mostra o que justifica a diferença, comparando o que cada loteamento entrega (infraestrutura, lazer, segurança, valorização), e usa a margem que tem: o parcelamento da entrada. Termina com um próximo passo.',
  },
  {
    id: 'cliente_sumiu', autora: 'Caroline',
    titulo: 'O Cliente que "Sumiu" após a Visita',
    enunciado: `Um cliente visitou o plantão no sábado, caminhou pelo bairro planejado, escolheu dois lotes favoritos e disse: "Vou conversar com a minha esposa no fim de semana e na segunda-feira te confirmo para fazermos a reserva."

Já é sexta-feira. Você mandou duas mensagens no WhatsApp perguntando "Oi, conseguiu conversar com sua esposa?" e ele visualizou, mas não respondeu.

Pergunta: Qual estratégia você usaria agora e qual mensagem exata enviaria para reativar essa negociação?`,
    observar: 'Muda a abordagem em vez de repetir a mesma pergunta. Traz algo novo e útil (a situação dos lotes escolhidos, uma condição, um convite), sem inventar urgência, e facilita a resposta com uma pergunta simples. Tom leve, sem cobrança.',
  },
  {
    id: 'qualificacao_lead', autora: 'Caroline',
    titulo: 'Qualificação de Lead no WhatsApp',
    enunciado: `Um lead clicou em um anúncio do bairro planejado no Instagram e enviou a seguinte mensagem no seu WhatsApp:

"Olá, qual o valor dos terrenos e das parcelas?"

Pergunta: Liste de 3 a 4 perguntas que você faria (e como conduziria essa primeira resposta) para qualificar esse cliente antes de simplesmente jogar a tabela de preços e encerrar o assunto.`,
    observar: 'Responde ao que foi perguntado sem despejar a tabela (dá uma faixa de valor ou diz que vai mostrar as opções) e pergunta para entender o cliente: se é para morar ou investir, prazo, tamanho, entrada e parcela que cabem, se já conhece a região. Termina puxando para a visita.',
  },
  {
    id: 'abordagem_whatsapp', autora: 'Caroline',
    titulo: 'Exercício Prático de Abordagem Comercial',
    enunciado: `Você recebeu uma lista de contatos de clientes que demonstraram interesse em investir em imóveis na região nos últimos meses, mas ainda não conhecem o novo bairro planejado.

Diferenciais do empreendimento: Localização estratégica (a 5 minutos do centro), ruas pavimentadas, parque linear com pista de caminhada, financiamento direto com a loteadora sem burocracia bancária e condições especiais de pré-lançamento.

Tarefa: Redija uma mensagem de WhatsApp (curta, persuasiva e fácil de ler no celular — máximo de 120 palavras) convidando o cliente (Carlos) para conhecer o projeto e tomar um café no plantão de vendas neste fim de semana.`,
    observar: 'Mensagem curta (até 120 palavras) e fácil de ler no celular. Chama o Carlos pelo nome, cita 2 ou 3 diferenciais em vez de todos e fecha com um convite claro: café no plantão neste fim de semana, de preferência sugerindo dia e horário.',
  },
  {
    id: 'conta_entrada', autora: 'Caroline',
    titulo: 'Matemática Comercial e Gestão de Funil',
    enunciado: `Um terreno tem o valor de tabela de R$ 200.000,00. A condição de pagamento escolhida pelo cliente é:

• Entrada: 10% do valor total (sendo 50% no ato da assinatura e o restante dividido em 5 parcelas mensais).
• Saldo Devedor: O restante será financiado direto com a loteadora em 120x.

Responda:
a) Qual é o valor total da entrada e qual o valor pago no ato da assinatura?
b) Qual será o saldo devedor a ser financiado?
c) Se a sua comissão (corretagem) for de 0,5% sobre o valor total do terreno, quanto você receberá por essa venda?`,
    observar: 'Gabarito: a) entrada de R$ 20.000,00, com R$ 10.000,00 no ato da assinatura (os outros R$ 10.000,00 em 5 parcelas de R$ 2.000,00); b) saldo de R$ 180.000,00; c) comissão de R$ 1.000,00.',
  },
  {
    id: 'meta_vgv', autora: 'Caroline',
    titulo: 'Engenharia Reversa de Meta — VGV',
    enunciado: `Sua meta mensal de VGV (Valor Geral de Vendas) é de R$ 500.000,00.

Analisando o histórico da equipe comercial no CRM, você tem os seguintes indicadores:
• Ticket médio dos terrenos vendidos: R$ 75.000,00.
• Taxa de conversão de visitas ao plantão para vendas fechadas: 50%.

Com base nesses dados, calcule:
a) Quantos terrenos você precisa vender no mês para bater a meta?
b) Quantas visitas ao plantão precisa realizar no mês?`,
    observar: 'Gabarito: a) 7 terrenos (R$ 500.000,00 ÷ R$ 75.000,00 = 6,67; com 6 vendas chega a R$ 450.000,00 e não bate a meta); b) 14 visitas (7 ÷ 50%).',
  },

  // ---------------- novas, na mesma linha (7 a 12) ----------------
  {
    id: 'dois_lotes', autora: 'nova',
    titulo: 'Fechamento: Indecisão entre Dois Lotes',
    enunciado: `Um casal já visitou o bairro planejado duas vezes. Hoje voltaram e estão em dúvida entre dois lotes: um de esquina, por R$ 195.000,00, e outro no meio da quadra, de frente para o parque linear, por R$ 178.000,00. A entrada cabe no orçamento deles nos dois casos. Depois de 40 minutos de conversa, a esposa diz: "A gente gostou dos dois. Vamos pensar mais um pouco e voltamos na semana que vem."

Você sabe que o lote de frente para o parque tem outra visita agendada para amanhã.

Pergunta: Como você conduz a conversa para ajudá-los a decidir hoje, sem inventar pressão que não existe? Escreva sua fala exata.`,
    observar: 'Ajuda o casal a comparar os dois lotes pelos critérios deles (posição, vista, diferença de R$ 17.000,00), em vez de só insistir. Propõe a reserva como forma de decidir com calma. Cita a visita de amanhã como fato, sem ameaça e sem inventar outros interessados.',
  },
  {
    id: 'dois_perfis', autora: 'nova',
    titulo: 'Mesmo Lote, Dois Perfis de Cliente',
    enunciado: `No mesmo dia, você atende duas pessoas interessadas no mesmo lote:
• Marina, 32 anos, casada, quer construir a primeira casa da família nos próximos dois anos.
• Sr. Jorge, 58 anos, já tem casa própria e quer investir para revender no futuro.

Pergunta: Que 2 perguntas você faria a cada um antes de apresentar o lote? E quais 3 pontos do empreendimento você destacaria para a Marina e quais 3 para o Sr. Jorge?`,
    observar: 'Pergunta antes de apresentar e muda o discurso conforme o cliente. Para a Marina: prazo para construir, orçamento, rotina da família; destaca morar (segurança, lazer, infraestrutura pronta, parcela). Para o Sr. Jorge: prazo e objetivo do investimento; destaca valorização, localização, facilidade de revenda e condições de pagamento.',
  },
  {
    id: 'promessa', autora: 'nova',
    titulo: 'A Promessa que Você Não Pode Fazer',
    enunciado: `O cliente está pronto para fechar e diz: "Só me garante uma coisa: o asfalto e a rede de esgoto da minha rua ficam prontos até março, né? Se você me garantir isso, eu assino hoje."

O cronograma oficial da obra prevê a conclusão dessa etapa em agosto. Sua meta do mês depende dessa venda.

Pergunta: O que você responde? Escreva sua fala exata.`,
    observar: 'Não promete março. Informa com clareza o prazo do cronograma (agosto) e mantém a venda viva com o que pode garantir (cronograma oficial, o que está previsto em contrato, acompanhamento da obra). Quem promete para fechar perde ponto, mesmo com uma boa fala.',
  },
  {
    id: 'prioridade_crm', autora: 'nova',
    titulo: 'Segunda-feira de Manhã no CRM',
    enunciado: `São 8h30 de segunda-feira. Você tem a manhã livre e plantão à tarde. No CRM estão:
• 12 leads novos do Instagram, que chegaram no fim de semana e ainda não foram respondidos.
• 3 clientes que visitaram o plantão no sábado e ficaram de dar retorno.
• 1 cliente com reserva feita, que precisa enviar os documentos até amanhã para assinar o contrato.
• 20 contatos antigos, sem nenhuma interação há mais de 60 dias.

Pergunta: Em que ordem você trabalha esses quatro grupos e por quê? O que você registra no CRM depois de cada contato?`,
    observar: 'Tem critério para a ordem e sabe explicar. Uma ordem defensável: primeiro a reserva com documentos para amanhã (venda quase fechada e com prazo), depois os 3 visitantes de sábado, depois os 12 leads novos e, por último, os 20 antigos. Vale também leads novos antes dos visitantes, se a justificativa for o tempo de resposta. No CRM: o que foi conversado, o estágio e o próximo passo com data.',
  },
  {
    id: 'conta_parcela', autora: 'nova',
    titulo: 'Matemática Comercial: A Parcela Cabe no Bolso?',
    enunciado: `Um lote custa R$ 150.000,00. A condição padrão é entrada de 10% e saldo em 120 parcelas fixas (para simplificar, desconsidere juros e correção).

O casal tem renda familiar de R$ 4.200,00 e não quer comprometer mais de 25% da renda com a parcela.

Responda:
a) Qual é o valor da parcela na condição padrão?
b) Essa parcela cabe no limite do casal?
c) Se a entrada subir para 20%, qual passa a ser o valor da parcela? Ela cabe no limite?
d) Em uma ou duas frases, como você apresentaria essa alternativa ao casal?`,
    observar: 'Gabarito: a) R$ 1.125,00 (saldo de R$ 135.000,00 ÷ 120); b) não cabe: o limite do casal é R$ 1.050,00 (25% de R$ 4.200,00); c) R$ 1.000,00 (saldo de R$ 120.000,00 ÷ 120), e cabe; d) apresenta a entrada maior (R$ 30.000,00 em vez de R$ 15.000,00) como o caminho para a parcela caber, sem empurrar.',
  },
  {
    id: 'funil', autora: 'nova',
    titulo: 'Diagnóstico de Funil',
    enunciado: `Veja os números de dois consultores no mês passado:
• Consultor A: 120 leads recebidos, 24 visitas ao plantão, 6 vendas.
• Consultor B: 80 leads recebidos, 32 visitas ao plantão, 4 vendas.

Responda:
a) Qual é a taxa de conversão de lead para visita de cada um?
b) Qual é a taxa de conversão de visita para venda de cada um?
c) Em que etapa cada consultor precisa melhorar? Dê uma sugestão prática para cada um.
d) Se o Consultor A levar 40% dos leads ao plantão, mantendo os 120 leads e a mesma taxa de fechamento, quantas vendas ele faria?`,
    observar: 'Gabarito: a) A 20% (24 ÷ 120) e B 40% (32 ÷ 80); b) A 25% (6 ÷ 24) e B 12,5% (4 ÷ 32); c) A precisa levar mais leads ao plantão (abordagem, rapidez na resposta, convite) e B precisa fechar melhor na visita (qualificar antes, conduzir o fechamento, retorno depois da visita); d) 12 vendas (48 visitas × 25%).',
  },
];

/** Linhas prontas para talents_aval_questoes (resposta escrita: spec.formato = 'escrita'). */
export function linhasQuestoes() {
  return QUESTOES.map((q, i) => ({
    ordem: i + 1,
    assunto: q.titulo,
    dificuldade: 1,
    enunciado: q.enunciado,
    explicacao: q.observar,
    spec: { formato: 'escrita', ordem: i + 1 },
  }));
}

/** Texto canônico para conferir (md5) se o banco ficou igual a este arquivo. */
export function canonico(linhas = linhasQuestoes()) {
  return linhas
    .map((l) => [l.spec.ordem, l.assunto, l.enunciado, l.explicacao].join('#'))
    .sort()
    .join('|');
}

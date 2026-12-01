-- ============================================================================
-- Avaliações: o perfil comportamental deixa de ser escala 1 a 5 (Likert) e vira
-- ESCOLHA FORÇADA em pares ("Perfil de trabalho"). Pedido do Eduardo (01/12/2026):
-- o candidato não pode conseguir "maquiar" o resultado com facilidade.
--
-- 36 pares: 30 pontuados (5 fatores, 12 pares cada) + 6 de sinceridade.
-- Gerado por scripts/avaliacoes/gerar-perfil-seed.mjs a partir de perfil-itens.mjs
-- (NÃO editar à mão). md5 do conteúdo canônico: 6f8e859a91ceb3a391ffc888b9664e55
-- A pontuação roda na edge function talents-perfil. A avaliação não tinha convite
-- nem tentativa; as 20 afirmações antigas ficaram em
-- docs/avaliacoes/provas-removidas-2026-12-01.md.
-- ============================================================================
do $mig$
declare
  v_id uuid;
  n int;
  v_fat jsonb := '{"AB":"Abertura","OR":"Organização","EX":"Extroversão","AM":"Amabilidade","ES":"Estabilidade emocional"}';
  v_enunciado text := 'Qual das duas frases tem mais a ver com você no trabalho?';
begin
  select id into strict v_id
  from rh.talents_aval_avaliacoes
  where tipo = 'personalidade' and nome = 'Perfil comportamental (Big Five)';

  if exists (select 1 from rh.talents_aval_convites where avaliacao_id = v_id) then
    raise exception 'O perfil já tem convite enviado — nada foi alterado.';
  end if;

  delete from rh.talents_aval_questoes where avaliacao_id = v_id;

  update rh.talents_aval_avaliacoes
  set nome = 'Perfil de trabalho',
      descricao = 'Queremos conhecer o seu jeito de trabalhar. Não existe resposta certa ou errada.',
      num_questoes = 36,
      duracao_min = null,
      updated_at = now()
  where id = v_id;

  -- cada linha: [ordem, polo, fatorA, textoA, fatorB, textoB]; na sinceridade, A é a frase "ideal"
  insert into rh.talents_aval_questoes (avaliacao_id, assunto, dificuldade, tipo, enunciado, spec, ativo)
  select v_id,
         case when e->>1 = 'sinceridade' then 'Sinceridade'
              else (v_fat->>(e->>2)) || ' × ' || (v_fat->>(e->>4)) end,
         1, 'fixa', v_enunciado,
         case when e->>1 = 'sinceridade'
           then jsonb_build_object('formato', 'par', 'ordem', (e->>0)::int, 'polo', e->>1,
                  'a', jsonb_build_object('texto', e->>3, 'ideal', true),
                  'b', jsonb_build_object('texto', e->>5))
           else jsonb_build_object('formato', 'par', 'ordem', (e->>0)::int, 'polo', e->>1,
                  'a', jsonb_build_object('texto', e->>3, 'fator', v_fat->>(e->>2)),
                  'b', jsonb_build_object('texto', e->>5, 'fator', v_fat->>(e->>4)))
         end,
         true
  from jsonb_array_elements($itens$[
[1,"positivo","AB","Gosto de testar um jeito novo de fazer a tarefa, mesmo quando o atual funciona.","OR","Sigo o procedimento combinado, mesmo quando dá mais trabalho."],
[2,"positivo","AB","Gosto quando o trabalho muda bastante de um dia para o outro.","OR","Planejo o dia antes de começar a trabalhar."],
[3,"negativo","AB","Resisto quando mudam um processo que já funciona.","OR","Às vezes começo uma tarefa nova antes de terminar a anterior."],
[4,"positivo","AB","Aprendo ferramentas novas por conta própria.","EX","Trabalhar em contato com pessoas me dá energia."],
[5,"positivo","AB","Me interesso por assuntos fora da minha área.","EX","Faço contatos novos com facilidade."],
[6,"negativo","AB","Tenho pouca paciência para discutir ideias sem uso imediato.","EX","Fico quieto em reunião mesmo tendo algo a dizer."],
[7,"positivo","AB","Costumo trazer ideias diferentes das que já estão na mesa.","AM","Abro mão da minha preferência para o grupo chegar a um acordo."],
[8,"positivo","AB","Procuro entender o porquê das coisas, não só como fazer.","AM","Percebo quando alguém da equipe não está bem."],
[9,"negativo","AB","Prefiro tarefas que já sei fazer a ter que aprender do zero.","AM","Em uma discussão, tenho dificuldade de ceder."],
[10,"positivo","AB","Penso em mais de uma saída antes de resolver um problema.","ES","Mantenho a calma quando algo dá errado em cima da hora."],
[11,"positivo","AB","Prefiro um desafio que nunca fiz a uma tarefa que já domino.","ES","Trabalho bem mesmo com prazo apertado."],
[12,"negativo","AB","Raramente busco aprender algo que o trabalho não exige.","ES","Fico ansioso quando tenho muita coisa pendente."],
[13,"positivo","OR","Reviso meu trabalho antes de entregar.","EX","Tomo a frente quando o grupo está parado."],
[14,"positivo","OR","Mantenho meus arquivos e anotações em ordem.","EX","Fico à vontade para conversar com quem não conheço."],
[15,"negativo","OR","Minha mesa e meus arquivos costumam ficar bagunçados.","EX","Demoro para me entrosar com uma equipe nova."],
[16,"positivo","OR","Cumpro o prazo mesmo quando ninguém está cobrando.","AM","Paro o que estou fazendo para ajudar um colega em dificuldade."],
[17,"positivo","OR","Confiro os detalhes mesmo nas tarefas simples.","AM","Tenho paciência para explicar a mesma coisa mais de uma vez."],
[18,"negativo","OR","Às vezes deixo uma tarefa para a última hora.","AM","Tenho pouca paciência com quem demora para entender."],
[19,"positivo","OR","Termino uma tarefa antes de começar outra.","ES","Mudanças de última hora não me tiram do eixo."],
[20,"positivo","OR","Anoto o que foi combinado para não depender da memória.","ES","Recebo uma crítica sem levar para o lado pessoal."],
[21,"negativo","OR","Às vezes esqueço de anotar o que foi combinado.","ES","Me irrito quando mudam os planos em cima da hora."],
[22,"positivo","EX","Dou minha opinião nas reuniões sem esperar ser chamado.","AM","Procuro entender o lado do outro antes de discordar."],
[23,"positivo","EX","Gosto de ser o ponto de contato com clientes ou outras áreas.","AM","Faço questão de reconhecer o trabalho dos colegas."],
[24,"negativo","EX","Evito tarefas que exigem falar com muita gente.","AM","Às vezes sou duro demais ao dizer o que penso."],
[25,"positivo","EX","Gosto de apresentar ideias para um grupo.","ES","Depois de corrigir um erro, sigo em frente sem ficar remoendo."],
[26,"positivo","EX","Prefiro resolver falando com a pessoa a mandar mensagem.","ES","Consigo me concentrar mesmo com um problema em aberto."],
[27,"negativo","EX","Evito ligar para alguém quando posso mandar mensagem.","ES","Fico pensando em uma crítica por mais tempo do que gostaria."],
[28,"positivo","AM","Procuro acalmar os ânimos quando uma discussão esquenta.","ES","Lido com um cliente ou colega nervoso sem me abalar."],
[29,"positivo","AM","Parto do princípio de que as pessoas agem de boa-fé.","ES","Depois de um dia ruim, começo o seguinte sem carregar o problema."],
[30,"negativo","AM","Demoro para confiar em quem não conheço bem.","ES","Um erro meu me abala mais do que deveria."],
[31,"sinceridade",null,"Nunca perdi um prazo na vida.",null,"Já perdi um prazo e precisei avisar que ia atrasar."],
[32,"sinceridade",null,"Gostei de todos os colegas com quem já trabalhei.",null,"Já tive um colega com quem foi difícil trabalhar."],
[33,"sinceridade",null,"Nunca me irritei com um cliente ou colega.",null,"Já precisei respirar fundo para não responder mal a alguém."],
[34,"sinceridade",null,"Nunca cometi o mesmo erro duas vezes.",null,"Já repeti um erro antes de aprender de vez."],
[35,"sinceridade",null,"Nunca deixei uma mensagem de trabalho sem resposta.",null,"Já esqueci de responder uma mensagem de trabalho."],
[36,"sinceridade",null,"Nunca falei de um colega sem ele estar presente.",null,"Já comentei com alguém sobre a atitude de um colega."]
]$itens$::jsonb) e;
  get diagnostics n = row_count;

  if n <> 36 then
    raise exception 'Esperava inserir 36 pares, inseriu %.', n;
  end if;
end $mig$;

-- ============================================================================
-- Avaliações: refaz as 12 questões de "Raciocínio Lógico" (pedido da Elen, 01/12/2026).
-- As antigas eram 6 modelos repetidos, metade conta, nenhuma difícil. As novas são
-- 12 tipos diferentes de raciocínio, em escada (4 fáceis, 5 médias, 3 difíceis).
-- Gerado por scripts/avaliacoes/gerar-raciocinio-seed.mjs a partir de raciocinio-itens.mjs
-- (NÃO editar à mão). md5 do conteúdo canônico: 3d0acf01494bd9ebb2f3b832da335159
-- No banco a opção correta é sempre a primeira (spec.correta = 0); a edge function
-- talents-avaliacao embaralha as opções para cada candidato. Gabarito conferido por
-- cálculo em src/avaliacoes/raciocinio.test.js.
-- ============================================================================
do $mig$
declare
  v_id uuid;
  n int;
begin
  select id into strict v_id
  from rh.talents_aval_avaliacoes
  where tipo = 'objetiva' and nome = 'Raciocínio Lógico';

  delete from rh.talents_aval_questoes where avaliacao_id = v_id;

  -- cada linha: [assunto, dificuldade, enunciado, explicacao, [opções]]
  insert into rh.talents_aval_questoes (avaliacao_id, assunto, dificuldade, tipo, enunciado, explicacao, spec, ativo)
  select v_id, e->>0, (e->>1)::int, 'fixa', e->>2, e->>3,
         jsonb_build_object('opcoes', e->4, 'correta', 0), true
  from jsonb_array_elements($itens$[
["Ordenação",1,"Carla chegou antes de Bruno. Diego chegou depois de Bruno. Ana chegou antes de Carla. Quem chegou por último?","A ordem de chegada é Ana, Carla, Bruno, Diego.",["Diego","Bruno","Carla","Ana","Não é possível saber"]],
["Relações",1,"Marta é irmã de Paulo. Paulo é pai de Lia. O que Marta é de Lia?","A irmã do pai é tia.",["Tia","Avó","Prima","Irmã","Mãe"]],
["Raciocínio temporal",1,"Anteontem foi quinta-feira. Que dia da semana será depois de amanhã?","Se anteontem foi quinta, hoje é sábado; depois de amanhã é segunda.",["Segunda-feira","Domingo","Terça-feira","Sábado","Sexta-feira"]],
["Analogia",1,"Capítulo está para livro assim como andar está para:","O capítulo é uma parte do livro; o andar é uma parte do prédio.",["Prédio","Escada","Elevador","Apartamento","Telhado"]],
["Dedução",2,"Todos os gerentes participaram da reunião. Nenhum estagiário participou da reunião. O que se pode concluir com certeza?","Todo gerente participou e nenhum estagiário participou; logo ninguém é as duas coisas.",["Nenhum gerente é estagiário.","Todos os que participaram da reunião são gerentes.","Alguns estagiários são gerentes.","Quem não participou da reunião é estagiário.","Todo estagiário trabalha com um gerente."]],
["Condicional",2,"Sempre que chove, a obra para. Hoje a obra parou. O que se pode concluir com certeza?","A chuva faz a obra parar, mas a obra pode parar por outros motivos.",["Não é possível saber se choveu.","Hoje choveu.","Hoje não choveu.","A obra só para quando chove.","Amanhã a obra vai parar de novo."]],
["Negação lógica",2,"Qual frase é a negação de \"Todos os contratos foram assinados\"?","Basta um contrato sem assinatura para a frase \"todos foram assinados\" ser falsa.",["Pelo menos um contrato não foi assinado.","Nenhum contrato foi assinado.","Pelo menos um contrato foi assinado.","Todos os contratos foram cancelados.","Poucos contratos foram assinados."]],
["Conjuntos",2,"Numa equipe de 30 pessoas, 18 usam Excel, 15 usam AutoCAD e 5 não usam nenhum dos dois. Quantas pessoas usam os dois?","25 pessoas usam pelo menos um. 18 + 15 = 33; as 8 que sobram foram contadas duas vezes.",["8","3","5","10","13"]],
["Sequências",2,"Qual é o próximo número da sequência: 2, 3, 5, 8, 12, 17, ... ?","A diferença aumenta de um em um: +1, +2, +3, +4, +5 e agora +6.",["23","22","24","21","25"]],
["Arranjo lógico",3,"Ana, Beto, Caio e Duda ocupam quatro cadeiras numeradas de 1 a 4, uma pessoa por cadeira. Duda está na cadeira 1. Ana não está na cadeira 1 nem na 4. O número da cadeira de Beto é o de Caio mais 1. Quem está na cadeira 3?","Com Duda na 1, Caio e Beto precisam de duas cadeiras seguidas e Ana não pode ir para a 4: Ana 2, Caio 3, Beto 4.",["Caio","Ana","Beto","Duda","Não é possível saber"]],
["Verdade e mentira",3,"Um dos três esqueceu a porta aberta. André disse: \"Foi o Bruno.\" Bruno disse: \"Não fui eu.\" Carlos disse: \"Não fui eu.\" Sabe-se que apenas um dos três disse a verdade. Quem esqueceu a porta aberta?","Só com Carlos como responsável sobra uma única frase verdadeira (a de Bruno). Nos outros casos, duas frases seriam verdadeiras.",["Carlos","André","Bruno","Não é possível saber","Nenhum dos três"]],
["Sequências",3,"Qual é o próximo número da sequência: 3, 10, 6, 20, 12, 40, 24, ... ?","São duas sequências intercaladas, cada uma dobrando: 3, 6, 12, 24 e 10, 20, 40, 80.",["80","48","60","44","36"]]
]$itens$::jsonb) e;
  get diagnostics n = row_count;

  if n <> 12 then
    raise exception 'Esperava inserir 12 questões, inseriu %.', n;
  end if;

  update rh.talents_aval_avaliacoes set num_questoes = 12, updated_at = now() where id = v_id;
end $mig$;

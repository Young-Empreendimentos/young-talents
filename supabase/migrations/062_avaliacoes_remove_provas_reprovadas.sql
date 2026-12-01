-- ============================================================================
-- Avaliações: remove as 9 provas de "Conhecimentos" que o Eduardo reprovou
-- (01/12/2026: "as perguntas não servem" / Contábil "excluir" / Cobrança "pode
-- deixar sem"). Ficam: Raciocínio Lógico, Matemática Básica, Matemática
-- Financeira Avançada, Administrativo, TI e a prova PRÁTICA de Arquitetura
-- (arquivo DWG/DXF).
--
-- Nenhuma das 9 tinha convite nem tentativa (a FK de convites/tentativas é
-- RESTRICT: se houvesse, o delete falharia). As questões saem em cascata.
-- O conteúdo ficou guardado em docs/avaliacoes/provas-removidas-2026-12-01.md.
-- Aplicada em produção em 2026-12-01.
-- ============================================================================
do $$
declare
  v_nomes text[] := array[
    'Arquitetura — Conhecimentos',
    'Cobrança — Conhecimentos',
    'Comercial — Conhecimentos',
    'Contábil — Conhecimentos',
    'Engenharia de obra — Conhecimentos',
    'Financeiro — Conhecimentos',
    'Marketing — Conhecimentos',
    'Pós-venda / Atendimento — Conhecimentos',
    'RH — Conhecimentos'
  ];
  n int;
begin
  if exists (
    select 1 from rh.talents_aval_convites c
    join rh.talents_aval_avaliacoes a on a.id = c.avaliacao_id
    where a.nome = any(v_nomes)
  ) then
    raise exception 'Há convite ligado a uma das provas — nada foi apagado.';
  end if;

  delete from rh.talents_aval_avaliacoes
  where nome = any(v_nomes) and tipo = 'objetiva';
  get diagnostics n = row_count;

  if n <> 9 then
    raise exception 'Esperava apagar 9 provas, apagaria % — nada foi apagado.', n;
  end if;
end $$;

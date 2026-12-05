-- ============================================================================
-- Avaliações: novo tipo "escrita" (pedido da Elen, 04/12/2026).
-- O candidato digita as respostas na própria página e alguém da equipe dá a nota depois, na
-- ficha. Primeira a usar: a avaliação Comercial montada com a Caroline (migration 066).
--
-- O que muda no banco:
--  1. rh.talents_aval_avaliacoes.tipo passa a aceitar 'escrita';
--  2. rh.talents_aval_tentativas ganha correcao / corrigido_em / corrigido_por
--     (a tabela já tem RLS por talents_has_staff_access(); nenhuma policy muda);
--  3. RPC public.talents_aval_corrigir_escrita: único caminho que grava a correção e calcula a nota;
--  4. public.talents_aval_resumo ganha a coluna a_corrigir (respostas esperando nota).
--
-- A página pública fala com a edge function talents-escrita (supabase/functions/talents-escrita).
-- Questão escrita: talents_aval_questoes com spec = {"formato":"escrita","ordem":N};
-- `assunto` = título (só o RH vê) e `explicacao` = o que observar na correção (só o RH vê).
-- ============================================================================

-- 1) tipo 'escrita'
alter table rh.talents_aval_avaliacoes drop constraint talents_aval_tipo_chk;
alter table rh.talents_aval_avaliacoes add constraint talents_aval_tipo_chk
  check (tipo = any (array['objetiva'::text, 'pratica'::text, 'personalidade'::text, 'escrita'::text]));

-- 2) correção feita por uma pessoa
alter table rh.talents_aval_tentativas
  add column if not exists correcao jsonb,
  add column if not exists corrigido_em timestamptz,
  add column if not exists corrigido_por text;

comment on column rh.talents_aval_tentativas.correcao is
  'Só nas avaliações escritas: {"itens": {"<slot>": {"nota": 0-10, "comentario": "..."}}, "parecer": "...", "corrigidas": n, "total": n}. Gravado pela RPC talents_aval_corrigir_escrita.';
comment on column rh.talents_aval_tentativas.corrigido_em is
  'Só nas avaliações escritas: quando a correção ficou completa (todas as questões com nota). Nulo = falta corrigir.';
comment on column rh.talents_aval_tentativas.corrigido_por is
  'E-mail de quem salvou a correção por último.';

-- 3) grava a correção e calcula a nota (0 a 100, como nas avaliações objetivas)
create or replace function public.talents_aval_corrigir_escrita(
  p_tentativa_id uuid,
  p_itens jsonb,
  p_parecer text default null
) returns jsonb
language plpgsql
security definer
set search_path = rh, public
as $fn$
declare
  v_t rh.talents_aval_tentativas%rowtype;
  v_tipo text;
  v_expira timestamptz;
  v_status text;
  v_email text := nullif(lower(btrim(coalesce(auth.jwt() ->> 'email', ''))), '');
  v_entrada jsonb := case when jsonb_typeof(p_itens) = 'object' then p_itens else '{}'::jsonb end;
  v_parecer text := nullif(btrim(left(coalesce(p_parecer, ''), 4000)), '');
  v_itens jsonb := '{}'::jsonb;
  v_q jsonb;
  v_slot text;
  v_item jsonb;
  v_nota numeric;
  v_coment text;
  v_total int := 0;
  v_corrigidas int := 0;
  v_soma numeric := 0;
  v_completa boolean;
  v_final numeric;
begin
  if not public.talents_has_staff_access() then
    raise exception 'Sem acesso' using errcode = '42501';
  end if;

  select t.* into v_t from rh.talents_aval_tentativas t where t.id = p_tentativa_id for update;
  if not found then
    raise exception 'Tentativa não encontrada.';
  end if;

  select a.tipo into v_tipo from rh.talents_aval_avaliacoes a where a.id = v_t.avaliacao_id;
  if v_tipo is distinct from 'escrita' or jsonb_typeof(v_t.prova) is distinct from 'array' then
    raise exception 'Esta avaliação não é de resposta escrita.';
  end if;

  -- Só corrige o que o candidato já entregou ou o que ficou salvo de um convite vencido.
  select c.expira_em, c.status into v_expira, v_status from rh.talents_aval_convites c where c.id = v_t.convite_id;
  if v_t.concluido_em is null
     and coalesce(v_status, '') not in ('expirado', 'cancelado')
     and (v_expira is null or v_expira > now()) then
    raise exception 'O candidato ainda está respondendo. A correção abre quando ele enviar ou quando o prazo acabar.';
  end if;

  for v_q in select x.value from jsonb_array_elements(v_t.prova) as x(value) loop
    v_total := v_total + 1;
    v_slot := v_q ->> 'slot';
    v_item := case when jsonb_typeof(v_entrada -> v_slot) = 'object' then v_entrada -> v_slot else '{}'::jsonb end;
    v_coment := nullif(btrim(left(coalesce(v_item ->> 'comentario', ''), 2000)), '');
    v_nota := null;
    if btrim(coalesce(v_t.respostas ->> v_slot, '')) = '' then
      v_nota := 0; -- em branco vale zero, sem precisar de nota
    elsif jsonb_typeof(v_item -> 'nota') = 'number' then
      v_nota := (v_item ->> 'nota')::numeric;
      if v_nota < 0 or v_nota > 10 then
        raise exception 'Nota fora de 0 a 10 na questão %.', (v_slot::int + 1);
      end if;
    end if;
    if v_nota is not null then
      v_corrigidas := v_corrigidas + 1;
      v_soma := v_soma + v_nota;
    end if;
    if v_nota is not null or v_coment is not null then
      v_itens := v_itens || jsonb_build_object(v_slot, jsonb_strip_nulls(jsonb_build_object('nota', v_nota, 'comentario', v_coment)));
    end if;
  end loop;

  if v_total = 0 then
    raise exception 'Esta tentativa não tem questões.';
  end if;

  v_completa := (v_corrigidas = v_total);
  v_final := case when v_completa then round(v_soma / v_total * 10, 1) end;

  update rh.talents_aval_tentativas t set
    correcao = jsonb_build_object('itens', v_itens, 'parecer', v_parecer, 'corrigidas', v_corrigidas, 'total', v_total),
    nota = v_final,
    corrigido_em = case when v_completa then now() end,
    corrigido_por = v_email
  where t.id = p_tentativa_id;

  return jsonb_build_object('corrigidas', v_corrigidas, 'total', v_total, 'completa', v_completa, 'nota', v_final);
end;
$fn$;

revoke all on function public.talents_aval_corrigir_escrita(uuid, jsonb, text) from public, anon;
grant execute on function public.talents_aval_corrigir_escrita(uuid, jsonb, text) to authenticated, service_role;

-- 4) resumo da página Avaliações: mais a_corrigir (o tipo de retorno muda, por isso drop + create).
--    Os privilégios ficam como eram (os padrões do schema public); quem não é da equipe recebe zero linhas.
drop function public.talents_aval_resumo();
create function public.talents_aval_resumo()
returns table(
  id uuid, nome text, categoria text, descricao text, duracao_min integer, num_questoes integer,
  ativo boolean, tipo text, arquivo_teste_nome text, qtd_questoes bigint, enviadas bigint,
  concluidas bigint, devolvidas bigint, media_nota numeric, a_corrigir bigint
)
language sql
stable
security definer
set search_path = rh, public
as $fn$
  select a.id, a.nome, a.categoria, a.descricao, a.duracao_min, a.num_questoes, a.ativo, a.tipo, a.arquivo_teste_nome,
    (select count(*) from rh.talents_aval_questoes q where q.avaliacao_id = a.id and q.ativo),
    (select count(*) from rh.talents_aval_convites c where c.avaliacao_id = a.id),
    (select count(*) from rh.talents_aval_tentativas t where t.avaliacao_id = a.id and t.concluido_em is not null),
    (select count(*) from rh.talents_aval_convites c where c.avaliacao_id = a.id and c.retorno_path is not null),
    (select round(avg(t.nota), 1) from rh.talents_aval_tentativas t where t.avaliacao_id = a.id and t.concluido_em is not null),
    (select count(*) from rh.talents_aval_tentativas t
      where t.avaliacao_id = a.id and a.tipo = 'escrita' and t.concluido_em is not null and t.corrigido_em is null)
  from rh.talents_aval_avaliacoes a
  where public.talents_has_staff_access()
  order by a.nome;
$fn$;

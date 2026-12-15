-- 071 — Recria public.public_candidate_email_exists, perdida na migração de schema.
--
-- A migration 039 criou esta função lendo de young_talents.candidates. Quando o schema
-- young_talents foi renomeado para rh, a função se perdeu (deixou de existir). O formulário
-- público (/apply, PublicCandidateForm.jsx:173) continua chamando-a para avisar "e-mail já
-- cadastrado" sem listar a base; sem ela, a checagem caía no catch e deixava enviar e-mail
-- repetido.
--
-- SECURITY DEFINER (bypassa RLS só para o EXISTS), search_path vazio + tabela qualificada
-- (seguro), EXECUTE só para anon (o formulário) e authenticated.
create or replace function public.public_candidate_email_exists(p_email text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $func$
  select exists (
    select 1
    from rh.talents_candidates c
    where p_email is not null
      and length(trim(p_email)) > 0
      and lower(trim(c.email)) = lower(trim(p_email))
      and c.deleted_at is null
  );
$func$;

comment on function public.public_candidate_email_exists(text) is
  'Usado pelo /apply: retorna se já existe candidato ativo com o e-mail, sem listar dados. Recriada em 15/12/2026 (perdida na migração young_talents->rh).';

revoke all on function public.public_candidate_email_exists(text) from public;
grant execute on function public.public_candidate_email_exists(text) to anon, authenticated;

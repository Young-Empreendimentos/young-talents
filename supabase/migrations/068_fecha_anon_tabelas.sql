-- 068 — Fecha o anon nas tabelas rh.talents_* (defesa em profundidade).
--
-- Contexto: o papel anon tinha GRANT ALL (SELECT/INSERT/UPDATE/DELETE/...) em quase todas as
-- tabelas rh.talents_* (padrão do schema no Supabase). O RLS já bloqueava o anon na prática
-- (nenhuma policy de leitura/escrita o alcança, exceto o INSERT do formulário público em
-- talents_candidates), mas o GRANT largo é desnecessário e perigoso: bastaria uma policy ampla
-- criada por engano para o anon passar a ler/escrever.
--
-- O formulário público (/apply, role anon) envia o candidato pela RPC SECURITY DEFINER
-- public.public_submit_candidate (roda como dono, não depende destes GRANTs) e, ao tentar ler
-- talents_cities, trata o erro e usa a lista de cidades do RS embutida no front. Logo, remover
-- todos os GRANTs do anon não muda nada visível. Mantém-se apenas o INSERT em talents_candidates
-- (a policy "Formulário público pode inserir candidatos" continua existindo; é cinto e suspensório).
--
-- Conferido em 15/12/2026 nos logs HTTP (24 h): nenhuma escrita anônima direta; só o app logado
-- (authenticated) e as sondagens de teste.

do $$
declare r record;
begin
  for r in
    select c.relname
    from pg_class c join pg_namespace n on n.oid = c.relnamespace
    where n.nspname = 'rh' and c.relkind in ('r','p') and c.relname like 'talents%'
  loop
    execute format('revoke all on table rh.%I from anon', r.relname);
  end loop;
end $$;

grant insert on table rh.talents_candidates to anon;

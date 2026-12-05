-- A 065 recriou public.talents_aval_resumo() (drop + create) e a função voltou com o
-- EXECUTE padrão do schema, que inclui anon. Ela já devolvia vazio para quem não é da
-- equipe (where talents_has_staff_access()), mas não há por que ficar chamável sem login.
-- Só a tela Avaliações (usuário logado) chama esta função.
revoke execute on function public.talents_aval_resumo() from public, anon;
grant execute on function public.talents_aval_resumo() to authenticated, service_role;

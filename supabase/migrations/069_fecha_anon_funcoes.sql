-- 069 — Revoga do anon o EXECUTE nas funções SECURITY DEFINER do Talents que o anon não usa.
--
-- Todas são chamadas pelo app logado (authenticated) via RPC, ou de dentro de policies TO
-- authenticated, ou têm guarda interna (talents_whatsapp_candidato já respondia "Sem acesso" ao
-- anon). O formulário público usa só public.public_submit_candidate, que NÃO está nesta lista.
--
-- Não se tocam as trigger functions (talents_update_updated_at_column, talents_notify_*,
-- talents_set_job_requested_by, talents_mappings_funcao_*, talents_sync_user_role_on_login,
-- talents_registrar_solicitacao_acesso): elas rodam no contexto do trigger e revogar o anon
-- poderia afetar o INSERT direto do formulário em talents_candidates (que tem 3 triggers).
--
-- OBS: várias destas também têm EXECUTE para PUBLIC, que o anon herda; por isso a 070 complementa
-- revogando de PUBLIC. Revogar só do anon aqui não basta para essas.

revoke execute on function public.talents_whatsapp_candidato(uuid, integer) from anon;
revoke execute on function public.talents_has_staff_access() from anon;
revoke execute on function public.talents_is_admin() from anon;
revoke execute on function public.talents_is_developer() from anon;
revoke execute on function public.talents_is_editor_or_admin() from anon;
revoke execute on function public.talents_has_privileged_role(text) from anon;
revoke execute on function public.talents_aprovar_solicitacao(uuid, text) from anon;
revoke execute on function public.talents_authorize_user(text, text) from anon;
revoke execute on function public.talents_recusar_solicitacao(uuid) from anon;
revoke execute on function public._talents_fone_key(text) from anon;

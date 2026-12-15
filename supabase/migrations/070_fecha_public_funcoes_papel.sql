-- 070 — Revoga de PUBLIC o EXECUTE nas funções SECURITY DEFINER de papel/gestão do Talents.
--
-- Estas funções tinham EXECUTE para PUBLIC, então o anon as alcançava por herança (revogar só
-- do anon na 069 não bastou). Fecha de PUBLIC e reconcede a authenticated e service_role, que já
-- tinham grant próprio — o app logado e os serviços seguem iguais.
--
-- São as funções de papel usadas nas policies TO authenticated (has_staff_access, is_admin,
-- is_developer, is_editor_or_admin) e as RPCs de gestão de acesso chamadas pelo admin logado
-- (aprovar/authorize/recusar solicitação). O authenticated mantém o EXECUTE próprio, então as
-- policies continuam funcionando (conferido: staff lê tudo, usuário sem papel vê 0).
--
-- As trigger functions ficam intactas de propósito (ver 069).

revoke execute on function public.talents_has_staff_access() from public;
revoke execute on function public.talents_is_admin() from public;
revoke execute on function public.talents_is_developer() from public;
revoke execute on function public.talents_is_editor_or_admin() from public;
revoke execute on function public.talents_aprovar_solicitacao(uuid, text) from public;
revoke execute on function public.talents_authorize_user(text, text) from public;
revoke execute on function public.talents_recusar_solicitacao(uuid) from public;

grant execute on function public.talents_has_staff_access() to authenticated, service_role;
grant execute on function public.talents_is_admin() to authenticated, service_role;
grant execute on function public.talents_is_developer() to authenticated, service_role;
grant execute on function public.talents_is_editor_or_admin() to authenticated, service_role;
grant execute on function public.talents_aprovar_solicitacao(uuid, text) to authenticated, service_role;
grant execute on function public.talents_authorize_user(text, text) to authenticated, service_role;
grant execute on function public.talents_recusar_solicitacao(uuid) to authenticated, service_role;

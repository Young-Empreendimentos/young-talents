-- ============================================================================
-- Prazo da vaga: só o Eduardo altera ou retira (não mais todos os admins).
--
-- Decisão do Eduardo Tebaldi em 2026-12-24: "Só eu". A migration 073 liberava
-- para qualquer admin do Talents; como a dona da meta "Vagas preenchidas no
-- prazo solicitado" também é admin, a trava passa a valer para todos menos ele.
--
-- O critério fica em UM lugar: public.talents_can_change_job_deadline().
-- O gatilho de rh.talents_jobs e a tela (JobModal, via supabase.rpc) perguntam
-- a essa função. Para mudar quem pode, troque só o corpo dela.
--
-- Nada muda em rh.talents_user_roles: ninguém é rebaixado e as outras
-- permissões de admin continuam iguais. Não muda RLS, GRANT de tabela nem policy.
-- Preencher o prazo de vaga antiga que está sem prazo continua liberado para
-- quem já pode editar a vaga. Manutenção pelo servidor (sem login de usuário)
-- continua passando.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.talents_can_change_job_deadline()
RETURNS boolean
LANGUAGE sql
STABLE
SET search_path TO 'rh', 'public'
AS $$
  -- Decisão do Eduardo em 2026-12-24: só o login dele altera ou retira o prazo
  -- de uma vaga (e ele precisa continuar admin ativo no Talents).
  SELECT lower(trim(coalesce(auth.jwt() ->> 'email', ''))) = 'eduardo@youngempreendimentos.com.br'
     AND public.talents_has_privileged_role('admin');
$$;

COMMENT ON FUNCTION public.talents_can_change_job_deadline() IS
  'Talents · quem chama pode alterar ou retirar o prazo de uma vaga? Hoje: só o Eduardo (decisão dele em 2026-12-24). Único lugar do critério; usada pelo gatilho de rh.talents_jobs e pela tela.';

-- Função nova nasce fechada para anon, como as demais do Talents (migrations 069/070).
REVOKE EXECUTE ON FUNCTION public.talents_can_change_job_deadline() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.talents_can_change_job_deadline() TO authenticated, service_role;

CREATE OR REPLACE FUNCTION public.talents_jobs_guard_deadline()
RETURNS trigger
LANGUAGE plpgsql
SET search_path TO 'rh', 'public'
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    IF NEW.deadline IS NULL THEN
      RAISE EXCEPTION 'Informe o prazo para preenchimento da vaga.';
    END IF;
    RETURN NEW;
  END IF;

  -- UPDATE: prazo já gravado só muda (ou some) por quem
  -- talents_can_change_job_deadline() autoriza. Sem login de usuário
  -- (SQL Editor, service_role) a trava não se aplica.
  IF OLD.deadline IS NOT NULL AND NEW.deadline IS DISTINCT FROM OLD.deadline THEN
    IF auth.uid() IS NOT NULL THEN
      IF NOT public.talents_can_change_job_deadline() THEN
        RAISE EXCEPTION 'Só o Eduardo pode alterar ou retirar o prazo da vaga.';
      END IF;
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.talents_jobs_guard_deadline() IS
  'Talents · gatilho de rh.talents_jobs: vaga nova exige prazo; prazo já gravado só é alterado ou retirado por quem talents_can_change_job_deadline() autoriza.';

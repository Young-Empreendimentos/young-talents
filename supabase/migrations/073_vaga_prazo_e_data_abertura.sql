-- ============================================================================
-- Vaga: prazo e data de abertura obrigatórios; só admin altera ou retira o prazo.
-- Pedido do Eduardo em 2026-12-24 (meta "Vagas preenchidas no prazo solicitado").
--
-- O que muda em rh.talents_jobs:
--   1. Coluna nova opening_date (data de abertura). Vagas antigas recebem a data
--      de created_at (fuso de Brasília). Não aceita vazio; se quem grava não
--      mandar o campo, vale a data de hoje.
--   2. Vaga nova só entra com prazo (deadline) preenchido.
--   3. Depois de gravado, o prazo só é alterado ou retirado por admin
--      (talents_has_privileged_role('admin'), o mesmo critério das policies).
--      Preencher o prazo de uma vaga antiga que está sem prazo NÃO é alterar:
--      quem pode editar a vaga pode preencher uma vez.
--
-- Não muda RLS, GRANT nem policy. Não muda nome nem tipo de deadline e
-- filled_start_date (lidos por metas.recalcular_autos).
--
-- A trava de alteração só vale para pedidos de usuário logado (auth.uid()).
-- Manutenção pelo servidor (SQL Editor, service_role) continua passando.
-- ============================================================================

-- 1) Data de abertura --------------------------------------------------------
ALTER TABLE rh.talents_jobs ADD COLUMN IF NOT EXISTS opening_date date;

-- Preenche as vagas antigas sem mexer em updated_at.
ALTER TABLE rh.talents_jobs DISABLE TRIGGER talents_update_jobs_updated_at;
UPDATE rh.talents_jobs
   SET opening_date = (COALESCE(created_at, now()) AT TIME ZONE 'America/Sao_Paulo')::date
 WHERE opening_date IS NULL;
ALTER TABLE rh.talents_jobs ENABLE TRIGGER talents_update_jobs_updated_at;

ALTER TABLE rh.talents_jobs
  ALTER COLUMN opening_date SET DEFAULT ((now() AT TIME ZONE 'America/Sao_Paulo')::date),
  ALTER COLUMN opening_date SET NOT NULL;

COMMENT ON COLUMN rh.talents_jobs.opening_date IS
  'Data de abertura da vaga. Obrigatória. Vagas anteriores a 2026-12-24 receberam a data de created_at.';

-- 2) e 3) Prazo obrigatório na vaga nova + só admin altera/retira ------------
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

  -- UPDATE: prazo já gravado só muda (ou some) pela mão de um admin.
  IF OLD.deadline IS NOT NULL
     AND NEW.deadline IS DISTINCT FROM OLD.deadline
     AND auth.uid() IS NOT NULL
     AND NOT public.talents_has_privileged_role('admin') THEN
    RAISE EXCEPTION 'Só o administrador pode alterar ou retirar o prazo da vaga.';
  END IF;

  RETURN NEW;
END;
$$;

COMMENT ON FUNCTION public.talents_jobs_guard_deadline() IS
  'Talents · gatilho de rh.talents_jobs: vaga nova exige prazo; prazo já gravado só é alterado ou retirado por admin.';

DROP TRIGGER IF EXISTS talents_jobs_guard_deadline_trigger ON rh.talents_jobs;
CREATE TRIGGER talents_jobs_guard_deadline_trigger
  BEFORE INSERT OR UPDATE ON rh.talents_jobs
  FOR EACH ROW EXECUTE FUNCTION public.talents_jobs_guard_deadline();

-- 072 — Remove a última escrita anônima direta: o INSERT do anon em rh.talents_candidates.
--
-- Era um vetor de spam (inseria candidato sem passar pela validação do formulário). O envio
-- real do /apply vai pela RPC SECURITY DEFINER public.public_submit_candidate, que roda como
-- dono (postgres) e NÃO depende desta policy nem deste grant. Confirmado que o front só envia
-- pela RPC (PublicCandidateForm.jsx:701; não há insert direto).
--
-- Provado por simulação como anon após aplicar: envio pela RPC retorna id; INSERT direto do
-- anon é barrado (insufficient_privilege); o anon fica sem nenhum grant em talents_candidates.
drop policy if exists "Formulário público pode inserir candidatos" on rh.talents_candidates;
revoke insert on table rh.talents_candidates from anon;

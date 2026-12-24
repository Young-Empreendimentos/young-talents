/**
 * Regras de data da vaga (prazo e data de abertura).
 *
 * A trava de verdade fica no banco (migrations 073 e 074, gatilho
 * talents_jobs_guard_deadline). Aqui é só a tela: avisar antes de gravar e
 * mostrar o campo travado para quem não pode alterar o prazo.
 */

/** Data de hoje no fuso do navegador, no formato do <input type="date"> (AAAA-MM-DD). */
export function todayISO(now = new Date()) {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Quem pode alterar ou retirar o prazo já gravado, para os textos da tela.
 * O critério em si mora no banco, em public.talents_can_change_job_deadline()
 * (decisão do Eduardo em 24/12/2026: só ele). Se o critério mudar lá, troque o nome aqui.
 */
export const DEADLINE_OWNER = 'o Eduardo';

/**
 * Prazo travado: a vaga já existe, já tem prazo gravado e quem está editando não pode alterar.
 * Vaga antiga sem prazo fica livre para o prazo ser preenchido uma vez.
 * @param {{ id?: string, deadline?: string|null }|null} savedJob - a vaga como está gravada
 * @param {boolean} canChangeDeadline - resposta de talents_can_change_job_deadline() para quem está logado
 */
export function isDeadlineLocked(savedJob, canChangeDeadline) {
  return Boolean(savedJob?.id && savedJob.deadline && !canChangeDeadline);
}

/**
 * Confere as datas antes de gravar. Devolve a mensagem de erro ou null.
 * @param {object} d - dados do formulário
 * @param {object|null} savedJob - a vaga como está gravada (null/sem id = vaga nova)
 */
export function validateJobDates(d, savedJob = null) {
  const isNew = !savedJob?.id;
  if (!d?.openingDate) return 'Informe a data de abertura da vaga.';
  if (isNew && !d.deadline) return 'Informe o prazo para preenchimento da vaga.';
  const datesChanged = isNew
    || (d.deadline || null) !== (savedJob.deadline || null)
    || d.openingDate !== (savedJob.openingDate || null);
  if (datesChanged && d.deadline && d.deadline < d.openingDate) {
    return 'O prazo não pode ser anterior à data de abertura.';
  }
  return null;
}

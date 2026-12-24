import { describe, expect, it } from 'vitest';
import { todayISO, isDeadlineLocked, validateJobDates } from '../utils/jobRules';
import { mapJobFromSupabase, jobToSupabase, jobStatusPatch } from '../utils/fromSupabase';

describe('todayISO', () => {
  it('devolve a data local no formato AAAA-MM-DD', () => {
    expect(todayISO(new Date(2026, 11, 24, 23, 30))).toBe('2026-12-24');
    expect(todayISO(new Date(2027, 0, 5, 0, 10))).toBe('2027-01-05');
  });
});

describe('isDeadlineLocked', () => {
  const comPrazo = { id: 'j1', deadline: '2027-02-01' };
  const antigaSemPrazo = { id: 'j2', deadline: null };

  it('trava o prazo já gravado para quem o banco não autoriza', () => {
    expect(isDeadlineLocked(comPrazo, false)).toBe(true);
  });
  it('quem o banco autoriza sempre pode alterar', () => {
    expect(isDeadlineLocked(comPrazo, true)).toBe(false);
  });
  it('vaga antiga sem prazo fica livre para preencher uma vez', () => {
    expect(isDeadlineLocked(antigaSemPrazo, false)).toBe(false);
  });
  it('vaga nova não tem trava', () => {
    expect(isDeadlineLocked(null, false)).toBe(false);
    expect(isDeadlineLocked({}, false)).toBe(false);
  });
});

describe('validateJobDates', () => {
  it('vaga nova exige data de abertura e prazo', () => {
    expect(validateJobDates({ openingDate: '', deadline: '2027-02-01' })).toBe('Informe a data de abertura da vaga.');
    expect(validateJobDates({ openingDate: '2026-12-24', deadline: '' })).toBe('Informe o prazo para preenchimento da vaga.');
    expect(validateJobDates({ openingDate: '2026-12-24', deadline: '2027-02-01' })).toBeNull();
  });
  it('prazo não pode ser anterior à abertura', () => {
    expect(validateJobDates({ openingDate: '2026-12-24', deadline: '2026-12-01' })).toBe('O prazo não pode ser anterior à data de abertura.');
  });
  it('vaga antiga sem prazo continua podendo ser editada sem prazo', () => {
    const antiga = { id: 'j2', deadline: null, openingDate: '2026-02-25' };
    expect(validateJobDates({ ...antiga, description: 'novo texto' }, antiga)).toBeNull();
  });
  it('vaga antiga pode ter o prazo preenchido', () => {
    const antiga = { id: 'j2', deadline: null, openingDate: '2026-02-25' };
    expect(validateJobDates({ ...antiga, deadline: '2026-04-30' }, antiga)).toBeNull();
    expect(validateJobDates({ ...antiga, deadline: '2026-01-10' }, antiga)).toBe('O prazo não pode ser anterior à data de abertura.');
  });
  it('edição nunca aceita data de abertura vazia', () => {
    const vaga = { id: 'j1', deadline: '2027-02-01', openingDate: '2026-12-24' };
    expect(validateJobDates({ ...vaga, openingDate: '' }, vaga)).toBe('Informe a data de abertura da vaga.');
  });
  it('não reclama de datas que já estavam gravadas e não mudaram', () => {
    const estranha = { id: 'j3', deadline: '2026-01-01', openingDate: '2026-02-01' };
    expect(validateJobDates({ ...estranha, title: 'outro título' }, estranha)).toBeNull();
  });
});

describe('vaga ↔ Supabase', () => {
  it('lê a data de abertura do banco', () => {
    const job = mapJobFromSupabase({ id: 'j1', title: 'Vaga', deadline: '2027-02-01', opening_date: '2026-12-24' });
    expect(job.openingDate).toBe('2026-12-24');
    expect(job.deadline).toBe('2027-02-01');
  });
  it('grava prazo e data de abertura', () => {
    const row = jobToSupabase({ title: 'Vaga', company: 'Young', deadline: '2027-02-01', openingDate: '2026-12-24' });
    expect(row.deadline).toBe('2027-02-01');
    expect(row.opening_date).toBe('2026-12-24');
  });
  it('data vazia vira null (e não string vazia) e abertura vazia não vai no payload', () => {
    const row = jobToSupabase({ id: 'j2', title: 'Vaga', company: 'Young', deadline: '', openingDate: '', filledStartDate: '' });
    expect(row.deadline).toBeNull();
    expect(row.filled_start_date).toBeNull();
    expect('opening_date' in row).toBe(false);
  });
});

describe('jobStatusPatch', () => {
  it('manda só o status e limpa o preenchimento, sem tocar em prazo nem nos outros campos', () => {
    const patch = jobStatusPatch('Fechada');
    expect(patch).toEqual({ status: 'Fechada', filled_by_candidate_id: null, filled_start_date: null, filled_at: null });
    expect('deadline' in patch).toBe(false);
    expect('opening_date' in patch).toBe(false);
    expect('city' in patch).toBe(false);
  });
  it('em "Preenchida" não limpa os dados de preenchimento', () => {
    expect(jobStatusPatch('Preenchida')).toEqual({ status: 'Preenchida' });
  });
});

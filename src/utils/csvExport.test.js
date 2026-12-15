import { describe, it, expect } from 'vitest';
import { formatCellValue, buildCsvFromCandidates, getExportData, montarPdf, CAMPOS_SEM_DADO } from './csvExport';
import { CANDIDATE_FIELDS } from '../constants';
import { mapCandidateFromSupabase } from './candidateFromSupabase';

const tipos = Object.fromEntries(CANDIDATE_FIELDS.map((f) => [f.key, f.type]));
const rotulos = Object.fromEntries(CANDIDATE_FIELDS.map((f) => [f.key, f.displayName]));
const celula = (c, key) => formatCellValue(c, key, tipos[key]);

// Uma linha como vem do banco, com todos os campos preenchidos.
const linha = {
  id: 'c1', full_name: 'Maria Souza', email: 'maria@exemplo.com', email_secondary: 'maria2@exemplo.com', phone: '51999990000',
  birth_date: '1995-03-10', age: null, marital_status: 'Solteira', children_count: '2', has_license: 'Sim', city: 'Guaíba',
  photo_url: 'a/foto.jpg', education: 'Administração', schooling_level: 'Superior', institution: 'UFRGS', graduation_date: '2018-12-15',
  is_studying: 'Sou formado', experience: 'Vendas', courses: 'Excel', certifications: 'CRECI', interest_areas: 'Comercial',
  cv_url: 'https://exemplo.com/cv.pdf', portfolio_url: 'https://exemplo.com/p', source: 'Instagram', referral: 'João',
  salary_expectation: '3000', can_relocate: 'Talvez', professional_references: 'Ana, gerente', type_of_app: 'Vaga específica',
  free_field: 'Gosto de gente', status: 'Entrevista I', tags: ['comercial', 'guaíba'],
  interview1_date: '2026-11-02T13:00:00Z', interview1_notes: 'Boa', interview2_date: '2026-11-09T13:00:00Z', interview2_notes: 'Ótima',
  test_results: 'Aprovada', return_sent: 'false', return_date: '2026-11-20', return_notes: 'Avisada',
  original_timestamp: '2026-10-01T12:00:00Z', created_at: '2026-10-01T12:00:05Z',
};
const candidato = mapCandidateFromSupabase(linha);

describe('exportação da lista — valor de cada coluna', () => {
  it('colunas que saíam em branco por causa do nome do campo', () => {
    expect(celula(candidato, 'email_secondary')).toBe('maria2@exemplo.com');
    expect(celula(candidato, 'references')).toBe('Ana, gerente');
  });

  it('campos de sim/não guardados como texto', () => {
    expect(celula(candidato, 'hasLicense')).toBe('Sim');
    expect(celula(candidato, 'isStudying')).toBe('Sou formado');
    expect(celula(candidato, 'canRelocate')).toBe('Talvez');
    expect(celula(candidato, 'returnSent')).toBe('Não'); // "false"
    expect(celula({ returnSent: true }, 'returnSent')).toBe('Sim');
    expect(celula({ returnSent: 'Pendente' }, 'returnSent')).toBe('Pendente');
    expect(celula({ returnSent: null }, 'returnSent')).toBe('');
  });

  it('filhos e idade', () => {
    expect(celula(candidato, 'childrenCount')).toBe('2');
    expect(celula({ childrenCount: '0' }, 'childrenCount')).toBe('Não tenho filhos');
    expect(celula({ childrenCount: 7 }, 'childrenCount')).toBe('5 ou mais');
    // Idade de hoje pela data de nascimento, mesmo com a idade antiga gravada na ficha.
    const hoje = new Date();
    const nasc = `${hoje.getFullYear() - 30}-01-01`;
    expect(celula({ birthDate: nasc, age: 27 }, 'age')).toBe('30');
    expect(celula({ age: 41 }, 'age')).toBe('41'); // sem data de nascimento, vale a que está gravada
    expect(celula({}, 'age')).toBe('');
  });

  it('datas e tags', () => {
    expect(celula(candidato, 'birthDate')).toBe('10/03/1995');
    expect(celula(candidato, 'returnDate')).toBe('20/11/2026');
    expect(celula(candidato, 'interview1Date')).toMatch(/^02\/11\/2026/);
    expect(celula(candidato, 'tags')).toBe('comercial, guaíba');
  });

  it('com a ficha toda preenchida, nenhuma coluna oferecida sai em branco', () => {
    const oferecidas = CANDIDATE_FIELDS.filter((f) => !CAMPOS_SEM_DADO.has(f.key));
    const vazias = oferecidas.filter((f) => celula(candidato, f.key) === '').map((f) => f.key);
    expect(vazias).toEqual([]);
  });

  it('as colunas retiradas são só as que o banco não tem', () => {
    expect([...CAMPOS_SEM_DADO].sort()).toEqual(['external_id', 'jobId', 'testNotes']);
    [...CAMPOS_SEM_DADO].forEach((k) => expect(celula(candidato, k)).toBe(''));
  });
});

describe('exportação da lista — arquivos', () => {
  const chaves = ['fullName', 'email_secondary', 'hasLicense', 'references'];
  const opts = { headerLabels: rotulos, fieldTypes: tipos };

  it('CSV com cabeçalho e valores', () => {
    const csv = buildCsvFromCandidates([candidato], chaves, opts);
    expect(csv.split('\r\n')).toEqual(['Nome,Email Secundário,CNH,Referências', 'Maria Souza,maria2@exemplo.com,Sim,"Ana, gerente"']);
  });

  it('Excel e PDF usam os mesmos valores', () => {
    expect(getExportData([candidato], chaves, opts)).toEqual({
      headers: ['Nome', 'Email Secundário', 'CNH', 'Referências'],
      rows: [['Maria Souza', 'maria2@exemplo.com', 'Sim', 'Ana, gerente']],
    });
  });

  it('PDF com poucas colunas cabe numa folha', async () => {
    const doc = await montarPdf([candidato], ['fullName', 'email', 'phone', 'city', 'status'], opts);
    expect(doc.internal.getNumberOfPages()).toBe(1);
  });

  it('PDF com todas as colunas continua em outras folhas em vez de espremer', async () => {
    const todas = CANDIDATE_FIELDS.filter((f) => !CAMPOS_SEM_DADO.has(f.key)).map((f) => f.key);
    const longo = { ...candidato, experience: 'Trabalhei com vendas de loteamentos. '.repeat(40) };
    const doc = await montarPdf([candidato, longo], todas, opts);
    expect(doc.internal.getNumberOfPages()).toBeGreaterThan(3);
  });
});

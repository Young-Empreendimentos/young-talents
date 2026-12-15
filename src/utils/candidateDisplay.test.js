import { describe, it, expect } from 'vitest';
import { getCandidateAge, prepareCandidateForDisplay } from './candidateDisplay';

const hoje = new Date();
const nascidoHa = (anos, deslocDias = 0) => {
  const d = new Date(hoje.getFullYear() - anos, hoje.getMonth(), hoje.getDate() + deslocDias);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

describe('idade do candidato', () => {
  it('vale a data de nascimento, não a idade gravada no dia da inscrição', () => {
    expect(getCandidateAge({ birthDate: nascidoHa(30), age: 27 })).toBe(30);
    expect(getCandidateAge({ birthDate: nascidoHa(30, 1), age: 27 })).toBe(29); // aniversário é amanhã
    expect(getCandidateAge({ birthDate: nascidoHa(30, -1), age: 27 })).toBe(30);
  });

  it('sem data de nascimento (ou com data absurda), usa a idade gravada', () => {
    expect(getCandidateAge({ age: 41 })).toBe(41);
    expect(getCandidateAge({ age: '41' })).toBe(41);
    expect(getCandidateAge({ birthDate: '1800-01-01', age: 35 })).toBe(35);
    expect(getCandidateAge({ birthDate: 'abc', age: 35 })).toBe(35);
  });

  it('sem nenhuma das duas, não inventa', () => {
    expect(getCandidateAge({})).toBeNull();
    expect(getCandidateAge({ age: '' })).toBeNull();
    expect(getCandidateAge({ age: 300 })).toBeNull();
    expect(getCandidateAge(null)).toBeNull();
  });

  it('a ficha preparada para as telas já sai com a idade de hoje', () => {
    const c = prepareCandidateForDisplay({ fullName: 'Maria', birthDate: nascidoHa(30), age: 27 });
    expect(c.age).toBe(30);
    expect(c._display.age).toBe(30);
    expect(prepareCandidateForDisplay({ fullName: 'João', age: 41 }).age).toBe(41);
    expect(prepareCandidateForDisplay({ fullName: 'Ana' }).age).toBeUndefined();
  });
});

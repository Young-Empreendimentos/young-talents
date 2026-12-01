import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import PerfilEscolhaForcada, { AvisoSinceridade, ehEscolhaForcada, fatoresDoPerfil } from '../components/avaliacoes/PerfilEscolhaForcada';
import { montarPares, pontuarPares } from '../../supabase/functions/talents-perfil/perfil.js';
import { linhasQuestoes } from '../../scripts/avaliacoes/perfil-itens.mjs';

// Monta uma tentativa de verdade: prova + respostas + perfil calculado pela mesma lógica do servidor.
const questoes = linhasQuestoes().map((l, i) => ({ id: `q${i + 1}`, ...l }));
const prova = montarPares(questoes, 777);
const tentativa = (escolher) => {
  const respostas = Object.fromEntries(prova.map((q) => [q.slot, escolher(q)]));
  const eventos = { tempo_por_questao: Object.fromEntries(prova.map((q) => [q.slot, 6])) };
  return { respostas, eventos, perfil: pontuarPares(prova, respostas, eventos) };
};
// puxa sempre para Extroversão; `ideal` decide os pares de sinceridade
const vendedor = (ideal) => (q) => {
  if (q.polo === 'sinceridade') return q.opcoes.findIndex((o) => !!o.ideal === ideal);
  const i = q.opcoes.findIndex((o) => o.fator === 'Extroversão');
  if (i < 0) return 0;
  return q.polo === 'negativo' ? 1 - i : i;
};

describe('tela de resultado do teste de personalidade', () => {
  it('mostra pontos por traço, tipos de trabalho indicados com a fonte, perguntas de entrevista e os 36 pares', () => {
    const t = tentativa(vendedor(false));
    render(<PerfilEscolhaForcada perfil={t.perfil} prova={prova} respostas={t.respostas} eventos={t.eventos} />);

    expect(screen.getByText('12 de 12')).toBeInTheDocument(); // Extroversão no máximo
    expect(screen.getByText('Tipos de trabalho que mais combinam')).toBeInTheDocument();
    expect(screen.getByText('Extroversão em destaque (12 de 12)')).toBeInTheDocument();
    expect(screen.getAllByText('Vendas').length).toBeGreaterThan(0);
    expect(screen.getByRole('link', { name: /Wilmot & Ones \(2021\)/ })).toHaveAttribute('href', 'https://doi.org/10.1016/j.jvb.2021.103655');
    expect(screen.getByText('Para confirmar na entrevista')).toBeInTheDocument();
    expect(screen.getByText('Respostas por par')).toBeInTheDocument();
    expect(screen.getByText(/Sinceridade ok/)).toBeInTheDocument();
    expect(screen.queryByText(/pode estar maquiado/i)).not.toBeInTheDocument();
    // todas as 72 frases aparecem na lista de respostas
    for (const q of prova) for (const o of q.opcoes) expect(screen.getByText(o.texto)).toBeInTheDocument();
  });

  it('alerta quando o candidato escolhe as frases "boas demais"', () => {
    const t = tentativa(vendedor(true));
    expect(t.perfil._meta.sinceridade.nivel).toBe('alto');
    render(<PerfilEscolhaForcada perfil={t.perfil} prova={prova} respostas={t.respostas} eventos={t.eventos} />);
    expect(screen.getByText('Resultado pode estar maquiado.')).toBeInTheDocument();
    expect(screen.getByText(/não use esta indicação sem confirmar na entrevista/)).toBeInTheDocument();
  });

  it('helpers distinguem o formato novo do antigo e ignoram chaves internas', () => {
    const t = tentativa(vendedor(false));
    expect(ehEscolhaForcada(t.perfil)).toBe(true);
    expect(ehEscolhaForcada({ Abertura: { media: 4, pct: 75, n: 4 } })).toBe(false);
    expect(fatoresDoPerfil(t.perfil)).toEqual(['Abertura', 'Organização', 'Extroversão', 'Amabilidade', 'Estabilidade emocional']);
    const { container } = render(<AvisoSinceridade meta={t.perfil._meta} compacto />);
    expect(container).toBeEmptyDOMElement(); // sinceridade ok não ocupa espaço na linha da ficha
  });
});

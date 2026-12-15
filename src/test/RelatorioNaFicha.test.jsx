import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen, fireEvent, cleanup } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';

// Banco de mentira: qualquer consulta devolve lista vazia.
vi.mock('../supabase', () => {
  const vazio = { data: [], error: null };
  const consulta = () => {
    const q = new Proxy(function () {}, {
      get: (_, prop) => (prop === 'then' ? (ok, falha) => Promise.resolve(vazio).then(ok, falha) : () => q),
      apply: () => q,
    });
    return q;
  };
  return {
    supabase: {
      schema: () => ({ from: consulta }),
      from: consulta,
      rpc: consulta,
      auth: { getUser: async () => ({ data: { user: null } }) },
      storage: { from: () => ({ getPublicUrl: () => ({ data: { publicUrl: null } }), createSignedUrl: async () => ({ data: null, error: null }) }) },
    },
  };
});

const carregarRelatorio = vi.fn(async () => ({
  candidato: { id: 'c1', full_name: 'Maria Conceição', status: 'Inscrito' },
  interacoes: [], candidaturas: [], mapeamentos: [], testes: [], tiposTeste: [], antecedentes: null, convites: [],
  whatsapp: [], whatsappCortado: false, historico: [], historicoVisivel: true, falhas: [],
}));
vi.mock('../relatorio/carregarRelatorio', () => ({ carregarRelatorio: (...a) => carregarRelatorio(...a) }));

import CandidateModal from '../components/CandidateModal';

afterEach(() => { cleanup(); vi.clearAllMocks(); });

describe('botão "Relatório" na ficha do candidato (modal)', () => {
  const candidate = { id: 'c1', fullName: 'Maria Conceição', email: 'maria@exemplo.com', status: 'Inscrito' };
  const abrir = () => {
    const onClose = vi.fn();
    render(
      <MemoryRouter>
        <CandidateModal candidate={candidate} onClose={onClose} onSave={() => {}} loadInteractions={() => {}} showToast={() => {}} />
      </MemoryRouter>,
    );
    return onClose;
  };

  it('abre o relatório do candidato que está na tela', async () => {
    abrir();
    expect(screen.queryByRole('dialog', { name: 'Relatório do candidato' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: /Relatório/ }));
    expect(await screen.findByRole('dialog', { name: 'Relatório do candidato' })).toBeInTheDocument();
    expect(carregarRelatorio).toHaveBeenCalledWith('c1');
    expect(await screen.findByRole('heading', { level: 1, name: 'Maria Conceição' })).toBeInTheDocument();
  });

  it('Esc fecha só o relatório; a ficha continua aberta', async () => {
    const onClose = abrir();
    fireEvent.click(screen.getByRole('button', { name: /Relatório/ }));
    await screen.findByRole('heading', { level: 1, name: 'Maria Conceição' });

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Relatório do candidato' })).toBeNull();
    expect(onClose).not.toHaveBeenCalled();

    fireEvent.keyDown(window, { key: 'Escape' }); // agora a ficha é a camada de cima
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

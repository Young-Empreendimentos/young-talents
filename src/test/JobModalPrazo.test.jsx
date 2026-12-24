import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import JobModal from '../components/JobModal';

const options = { companies: [{ id: 'c1', name: 'Young - Matriz', city: 'Santa Maria' }], cities: [{ id: 'ci1', name: 'Santa Maria' }], roles: [], sectors: [], userRoles: [] };

const vagaComPrazo = {
    id: 'j1', title: 'Consultor de Vendas', company: 'Young - Matriz', city: 'Santa Maria',
    status: 'Aberta', deadline: '2027-02-01', openingDate: '2026-12-24', postingChannels: null,
};
const vagaAntigaSemPrazo = {
    id: 'j2', title: 'Auxiliar', company: 'Young - Matriz', city: 'Santa Maria',
    status: 'Fechada', deadline: null, openingDate: '2026-02-25', postingChannels: null,
};

const renderModal = (props) => {
    const onSave = vi.fn();
    render(<JobModal isOpen onClose={() => {}} onSave={onSave} options={options} isSaving={false} candidates={[]} {...props} />);
    return onSave;
};

describe('JobModal — prazo e data de abertura', () => {
    let alertSpy;
    beforeEach(() => { alertSpy = vi.spyOn(window, 'alert').mockImplementation(() => {}); });
    afterEach(() => { alertSpy.mockRestore(); });

    it('quem não é admin vê o prazo travado, com a frase explicando', () => {
        renderModal({ job: vagaComPrazo, isAdmin: false });
        expect(screen.getByLabelText(/Prazo para Preenchimento/i)).toBeDisabled();
        expect(screen.getByText('Só o administrador pode alterar ou retirar o prazo.')).toBeInTheDocument();
        expect(screen.getByLabelText(/Data de Abertura/i)).not.toBeDisabled();
    });

    it('admin edita o prazo', () => {
        const onSave = renderModal({ job: vagaComPrazo, isAdmin: true });
        const prazo = screen.getByLabelText(/Prazo para Preenchimento/i);
        expect(prazo).not.toBeDisabled();
        fireEvent.change(prazo, { target: { value: '2027-03-15' } });
        fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave.mock.calls[0][0].deadline).toBe('2027-03-15');
    });

    it('quem não é admin salva os outros campos e o prazo gravado segue igual', () => {
        const onSave = renderModal({ job: vagaComPrazo, isAdmin: false });
        fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
        expect(onSave).toHaveBeenCalledTimes(1);
        expect(onSave.mock.calls[0][0].deadline).toBe('2027-02-01');
    });

    it('vaga antiga sem prazo: quem não é admin pode preencher o prazo', () => {
        const onSave = renderModal({ job: vagaAntigaSemPrazo, isAdmin: false });
        const prazo = screen.getByLabelText(/Prazo para Preenchimento/i);
        expect(prazo).not.toBeDisabled();
        fireEvent.change(prazo, { target: { value: '2026-04-30' } });
        fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
        expect(onSave.mock.calls[0][0].deadline).toBe('2026-04-30');
    });

    it('vaga antiga sem prazo continua salvando sem prazo', () => {
        const onSave = renderModal({ job: vagaAntigaSemPrazo, isAdmin: false });
        fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
        expect(alertSpy).not.toHaveBeenCalled();
        expect(onSave).toHaveBeenCalledTimes(1);
    });

    it('vaga nova nasce com a data de abertura de hoje e não salva sem prazo', () => {
        const onSave = renderModal({ job: null, isAdmin: false });
        expect(screen.getByLabelText(/Data de Abertura/i).value).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'Young - Matriz' } });
        fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
        expect(onSave).not.toHaveBeenCalled();
        expect(alertSpy).toHaveBeenCalledWith('Informe o prazo para preenchimento da vaga.');
    });

    it('vaga nova não salva sem data de abertura', () => {
        const onSave = renderModal({ job: null, isAdmin: true });
        fireEvent.change(screen.getAllByRole('combobox')[0], { target: { value: 'Young - Matriz' } });
        fireEvent.change(screen.getByLabelText(/Data de Abertura/i), { target: { value: '' } });
        fireEvent.change(screen.getByLabelText(/Prazo para Preenchimento/i), { target: { value: '2027-02-01' } });
        fireEvent.click(screen.getByRole('button', { name: 'Salvar' }));
        expect(onSave).not.toHaveBeenCalled();
        expect(alertSpy).toHaveBeenCalledWith('Informe a data de abertura da vaga.');
    });
});

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { mareInfo } from '@/test/mare-fixtures';
import { MareHome } from './mare-home';

const push = vi.fn();
const profile = { isGuest: false };
const create = vi.fn();
let list: { worlds: unknown; error: string | null } = { worlds: [], error: null };
vi.mock('next/navigation', () => ({ useRouter: () => ({ push }) }));
vi.mock('@/features/profile/profile-context', () => ({ useProfile: () => ({ profile }) }));
vi.mock('@/features/profile/profile-pill', () => ({ ProfilePill: () => null }));
vi.mock('./connection', () => ({ useMareWorlds: () => list, createMareWorld: (...a: unknown[]) => create(...a) }));

beforeEach(() => {
  vi.clearAllMocks();
  profile.isGuest = false;
  list = { worlds: [mareInfo(), mareInfo({ code: 'BBBBBB', name: 'Lotada', official: false, owner: 'Bia', pvp: false, wipeAt: null, online: 30 })], error: null };
});

describe('MareHome', () => {
  it('lists the islands and blocks the full one', () => {
    render(<MareHome />);
    expect(screen.getByRole('link', { name: 'Entrar em Ilha Oficial' })).toHaveAttribute('href', '/mare/MAREAA');
    expect(screen.queryByRole('link', { name: 'Entrar em Lotada' })).not.toBeInTheDocument();
    expect(screen.getByText('Cheia')).toBeInTheDocument();
    expect(screen.getByText('mundo permanente')).toBeInTheDocument();
  });

  it('tells apart loading, empty and error', () => {
    list = { worlds: null, error: null };
    const { rerender } = render(<MareHome />);
    expect(screen.getByRole('status')).toHaveTextContent('Procurando ilhas');
    list = { worlds: [], error: 'Fora do ar' };
    rerender(<MareHome />);
    expect(screen.getByText(/Nenhuma ilha pública/)).toBeInTheDocument();
    expect(screen.getByRole('alert')).toHaveTextContent('Fora do ar');
  });

  it('joins by code only when it is valid', () => {
    render(<MareHome />);
    const field = screen.getByLabelText('Tenho um código');
    fireEvent.change(field, { target: { value: 'ab' } });
    fireEvent.submit(field.closest('form')!);
    expect(screen.getByRole('alert')).toHaveTextContent('6 letras e números');
    fireEvent.change(field, { target: { value: 'abc234' } });
    fireEvent.submit(field.closest('form')!);
    expect(push).toHaveBeenCalledWith('/mare/ABC234');
  });

  it('creates an island with the chosen rules', async () => {
    create.mockResolvedValueOnce({ ok: false, error: { code: 'X', message: 'Você já tem uma ilha' } }).mockResolvedValueOnce({ ok: true, data: { code: 'ZZZ234' } });
    render(<MareHome />);
    const submit = screen.getByRole('button', { name: 'Criar e entrar' });
    fireEvent.click(submit);
    expect(screen.getByRole('alert')).toHaveTextContent('no mínimo 3 letras');
    fireEvent.change(screen.getByLabelText('Nome da ilha'), { target: { value: 'Ilha da Bia' } });
    for (const name of [/PvE/, /5x/, /Nunca/, /Privada/]) fireEvent.click(screen.getByRole('radio', { name }));
    fireEvent.click(submit);
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Você já tem uma ilha'));
    fireEvent.click(screen.getByRole('button', { name: 'Criar e entrar' }));
    await waitFor(() => expect(push).toHaveBeenCalledWith('/mare/ZZZ234'));
    expect(create).toHaveBeenLastCalledWith({ name: 'Ilha da Bia', pvp: false, rate: 5, wipeDays: 0, isPublic: false });
  });

  it('explains to guests that they can play but not host', () => {
    profile.isGuest = true;
    render(<MareHome />);
    expect(screen.queryByLabelText('Nome da ilha')).not.toBeInTheDocument();
    expect(screen.getByText(/Convidados podem jogar/)).toBeInTheDocument();
  });
});

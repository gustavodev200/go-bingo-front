import '@testing-library/jest-dom/vitest';

// next/font só existe no compilador do Next.
vi.mock('next/font/google', () => ({ Alfa_Slab_One: () => ({ className: 'slab' }) }));

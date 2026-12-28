import '@testing-library/jest-dom/vitest';

// next/font só existe no compilador do Next.
vi.mock('next/font/google', () => ({ Cinzel: () => ({ className: 'royal' }) }));

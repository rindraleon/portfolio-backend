import { buildPaginatedData, slugify } from './helpers.util';

describe('helpers.util', () => {
  it('génère un slug propre à partir de caractères accentués', () => {
    expect(slugify('Plateforme ESSG — Université & Résultats 2026!')).toBe(
      'plateforme-essg-universite-resultats-2026',
    );
  });

  it('construit des métadonnées de pagination cohérentes', () => {
    const result = buildPaginatedData(['a', 'b'], 25, 2, 10);
    expect(result.items).toEqual(['a', 'b']);
    expect(result.meta).toEqual({
      total: 25,
      page: 2,
      limit: 10,
      totalPages: 3,
    });
  });
});

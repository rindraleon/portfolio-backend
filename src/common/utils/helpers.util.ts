import { PaginatedData } from '../interfaces/api-response.interface';

export function slugify(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function buildPaginatedData<T>(
  items: T[],
  total: number,
  page = 1,
  limit = 20,
): PaginatedData<T> {
  const safeLimit = Math.max(1, limit);
  const safePage = Math.max(1, page);
  return {
    items,
    meta: {
      total,
      page: safePage,
      limit: safeLimit,
      totalPages: Math.max(1, Math.ceil(total / safeLimit)),
    },
  };
}

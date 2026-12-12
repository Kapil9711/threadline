export type PageQuery = { page?: number; pageSize?: number; q?: string };
export type Page<T> = {
  items: T[];
  pagination: { page: number; pageSize: number; totalItems: number; totalPages: number };
};

export function pageOptions(query: PageQuery) {
  const page = query.page ?? 1;
  const pageSize = query.pageSize ?? 20;
  return { page, pageSize, offset: (page - 1) * pageSize, q: query.q?.trim() ?? '' };
}

export function pageResult<T>(items: T[], totalItems: number, { page, pageSize }: { page: number; pageSize: number }): Page<T> {
  return { items, pagination: { page, pageSize, totalItems, totalPages: Math.ceil(totalItems / pageSize) } };
}

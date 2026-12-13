import type { Pagination } from '../api/types';

export function tablePageNumbers(page: number, totalPages: number, visible: number) {
  const count = Math.min(totalPages, visible);
  if (count <= 0) return [];
  const start = Math.max(1, Math.min(page - Math.floor(count / 2), totalPages - count + 1));
  return Array.from({ length: count }, (_, index) => start + index);
}

export function tableRowNumber({ page, pageSize }: Pick<Pagination, 'page' | 'pageSize'>, index: number) {
  return (page - 1) * pageSize + index + 1;
}

export function tablePageRange(pagination: Pagination, rowCount: number) {
  const { totalItems } = pagination;
  const first = tableRowNumber(pagination, 0);
  return rowCount > 0 && first <= totalItems
    ? { first, last: Math.min(totalItems, first + rowCount - 1) }
    : undefined;
}

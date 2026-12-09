/** Read `sortBy` / `order` query params. Unknown columns fall back so clients cannot inject Prisma orderBy keys. */
export function parseSort(query: Record<string, unknown>, allowed: string[], fallback: string) {
  const sortBy = typeof query.sortBy === "string" && allowed.includes(query.sortBy) ? query.sortBy : fallback;
  const order = query.order === "desc" ? "desc" : "asc";
  return { sortBy, order: order as "asc" | "desc" };
}

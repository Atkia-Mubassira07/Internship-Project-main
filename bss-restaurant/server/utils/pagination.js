export function parsePagination(query = {}, defaults = { page: 1, limit: 20 }) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || defaults.page);
  const limit = Math.min(
    200,
    Math.max(1, Number.parseInt(query.limit, 10) || defaults.limit)
  );
  const skip = (page - 1) * limit;
  return { page, limit, skip };
}

export function buildPaginatedResponse(items, total, { page, limit }) {
  const totalPages = Math.max(1, Math.ceil(total / limit));
  return {
    items,
    pagination: {
      total,
      page,
      limit,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
}

// Utility function to calculate pagination metadata based on the current page, limit, and total records.
export const getPaginationMetadata = (
  page: number,
  limit: number,
  totalRecords: number,
) => {
  // Empty result sets intentionally report zero pages; page/limit still reflect the request.
  const totalPages = Math.ceil(totalRecords / limit);
  return {
    page,
    limit,
    totalRecords,
    totalPages,
    hasNextPage: page < totalPages,
    hasPreviousPage: page > 1,
  };
};

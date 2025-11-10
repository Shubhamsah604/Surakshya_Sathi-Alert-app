const db = require('./db');

const findNearbyAuthorities = async (lat, lng, type, limit = 5) => {
  const queryText = `
    SELECT *,
      (
        6371000 * acos(
          cos(radians($1)) * cos(radians(latitude)) *
          cos(radians(longitude) - radians($2)) +
          sin(radians($1)) * sin(radians(latitude))
        )
      ) AS distance_m
    FROM authorities
    WHERE type = $3
    ORDER BY distance_m ASC
    LIMIT $4
  `;

  const result = await db.query(queryText, [lat, lng, type, limit]);
  return result.rows;
};

const findNearbyAuthoritiesInRadius = async (lat, lng, type, limit = 10) => {
  const queryText = `
    SELECT *,
      (
        6371000 * acos(
          cos(radians($1)) * cos(radians(latitude)) *
          cos(radians(longitude) - radians($2)) +
          sin(radians($1)) * sin(radians(latitude))
        )
      ) AS distance_m
    FROM authorities
    WHERE type = $3
      AND (
        6371000 * acos(
          cos(radians($1)) * cos(radians(latitude)) *
          cos(radians(longitude) - radians($2)) +
          sin(radians($1)) * sin(radians(latitude))
        )
      ) <= coverage_radius_meters
    ORDER BY distance_m ASC
    LIMIT $4
  `;

  const result = await db.query(queryText, [lat, lng, type, limit]);
  return result.rows;
};

const getAuthorityById = async (authorityId) => {
  const queryText = `
    SELECT * FROM authorities
    WHERE id = $1
  `;
  const result = await db.query(queryText, [authorityId]);
  return result.rows[0];
};

module.exports = {
  findNearbyAuthorities,
  findNearbyAuthoritiesInRadius,
  getAuthorityById,
};


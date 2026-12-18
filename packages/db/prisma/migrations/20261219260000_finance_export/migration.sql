-- 7.1d (P-59): the new sensitive permission finance.export joins the two built-in profiles that already hold the
-- rest of finance. Profiles made in the admin panel are not touched; the Super Admin grants it there.
UPDATE "permission_profiles"
SET "permissions" = array_append("permissions", 'finance.export'), "updatedAt" = now()
WHERE "key" IN ('full_admin', 'financial_admin') AND NOT ('finance.export' = ANY("permissions"));

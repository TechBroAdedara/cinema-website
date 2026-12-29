ALTER TABLE "Location" ADD COLUMN "concessionOrderingEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "ConcessionPickup" ADD COLUMN "collectedById" UUID;
INSERT INTO "Permission" ("id", "key", "description")
VALUES (gen_random_uuid(), 'concessions.fulfill', 'Collect concession orders')
ON CONFLICT ("key") DO NOTHING;
INSERT INTO "RolePermission" ("roleId", "permissionId")
SELECT r."id", p."id" FROM "Role" r CROSS JOIN "Permission" p
WHERE r."name" IN ('SUPER_ADMIN', 'LOCATION_MANAGER', 'LOCATION_STAFF', 'CASHIER')
  AND p."key" = 'concessions.fulfill'
ON CONFLICT DO NOTHING;

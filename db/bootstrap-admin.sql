-- Run once after creating the initial account in the app.
-- Replace the address with that account's email.
UPDATE "user"
SET role = 'admin', "updatedAt" = now()
WHERE email = 'replace-with-admin-email@example.com';

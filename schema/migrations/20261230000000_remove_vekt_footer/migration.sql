-- Remove the "Propulsé par Vekt" credit from the stored e-mail templates.
UPDATE "EmailTemplate" SET "body" = regexp_replace("body", '\s*·\s*Propulsé par Vekt', '', 'g') WHERE "body" LIKE '%Propulsé par Vekt%';

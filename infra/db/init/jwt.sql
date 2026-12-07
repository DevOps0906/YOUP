-- 출처: supabase/supabase docker/volumes/db/jwt.sql (Apache-2.0, 커밋 9140cc7) — 수정 없이 사용
\set jwt_exp `echo "$JWT_EXP"`

ALTER DATABASE postgres SET "app.settings.jwt_exp" TO :'jwt_exp';

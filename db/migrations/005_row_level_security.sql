-- Supabase expose le schéma public via son API REST (clé « anon »). Illusive n'utilise pas
-- cette API : on active la sécurité par ligne sans aucune règle, ce qui la ferme entièrement.
-- Le rôle propriétaire des tables (celui de l'application) n'est pas concerné.
do $$
declare t record;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', t.tablename);
  end loop;
end $$;

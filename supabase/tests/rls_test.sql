-- Tests de sécurité RLS, sur un Postgres local jetable (jamais sur la production) :
--   createdb nova_test
--   psql -d nova_test -f supabase/tests/supabase_stub.sql      -- rôles, auth.uid(), storage simulés
--   psql -d nova_test -f supabase/migrations/0001_studio_schema.sql
--   psql -d nova_test -f supabase/migrations/0002_materials_seed.sql
--   psql -d nova_test -f supabase/tests/rls_test.sql            -- affiche « RLS OK » si tout passe
-- Scénario : admin A, collaborateur C (accès view au projet P1), intrus I (compte Auth sans adhésion),
-- collaborateur révoqué R.
\set ON_ERROR_STOP 1
insert into auth.users values
 ('00000000-0000-0000-0000-00000000000a','a@x'),('00000000-0000-0000-0000-00000000000c','c@x'),
 ('00000000-0000-0000-0000-0000000000ff','i@x'),('00000000-0000-0000-0000-00000000000d','r@x');
insert into studio_members(user_id,email,role,status) values
 ('00000000-0000-0000-0000-00000000000a','a@x','admin','active'),
 ('00000000-0000-0000-0000-00000000000c','c@x','collaborator','active'),
 ('00000000-0000-0000-0000-00000000000d','r@x','collaborator','revoked');
insert into studio_projects(id,owner_id,name) values
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000a','P1'),
 ('22222222-2222-2222-2222-222222222222','00000000-0000-0000-0000-00000000000a','P2');
insert into studio_project_access values
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000c','view',null,now()),
 ('11111111-1111-1111-1111-111111111111','00000000-0000-0000-0000-00000000000d','edit',null,now());

create or replace function t_as(uid text) returns void language plpgsql as $$
begin perform set_config('request.jwt.claim.sub', uid, false); end $$;

set role authenticated;
-- Admin voit tout
select t_as('00000000-0000-0000-0000-00000000000a');
do $$ begin assert (select count(*) from studio_projects) = 2, 'admin should see 2'; end $$;
-- Collaborateur : voit P1 seulement, ne peut pas le modifier
select t_as('00000000-0000-0000-0000-00000000000c');
do $$ begin assert (select count(*) from studio_projects) = 1, 'collab should see 1'; end $$;
update studio_projects set name='hack' where id='11111111-1111-1111-1111-111111111111';
do $$ begin assert (select name from studio_projects where id='11111111-1111-1111-1111-111111111111')='P1', 'collab view-only must not update'; end $$;
-- Collaborateur crée son propre projet
insert into studio_projects(owner_id,name) values ('00000000-0000-0000-0000-00000000000c','Mine');
do $$ begin assert (select count(*) from studio_projects) = 2, 'collab sees own + shared'; end $$;
-- Ne peut pas usurper le propriétaire
do $$ begin
  begin insert into studio_projects(owner_id,name) values ('00000000-0000-0000-0000-00000000000a','Spoof');
        raise exception 'spoof allowed';
  exception when insufficient_privilege then null; end;
end $$;
-- Ne peut pas se promouvoir admin
update studio_members set role='admin' where user_id='00000000-0000-0000-0000-00000000000c';
do $$ begin assert (select role from studio_members where user_id='00000000-0000-0000-0000-00000000000c')='collaborator','no self promotion'; end $$;
-- Matières visibles
do $$ begin assert (select count(*) from studio_materials) > 15, 'materials visible to member'; end $$;
-- Stockage : lecture autorisée sur P1, refusée sur P2
reset role; insert into storage.objects(bucket_id,name) values ('studio','11111111-1111-1111-1111-111111111111/a.png'),('studio','22222222-2222-2222-2222-222222222222/b.png'),('studio','garbage/c.png'); set role authenticated;
select t_as('00000000-0000-0000-0000-00000000000c');
do $$ begin assert (select count(*) from storage.objects) = 1, 'collab storage sees 1'; end $$;
-- Intrus : rien
select t_as('00000000-0000-0000-0000-0000000000ff');
do $$ begin
  assert (select count(*) from studio_projects) = 0, 'intruder sees no project';
  assert (select count(*) from studio_materials) = 0, 'intruder sees no material';
  assert (select count(*) from studio_members) = 0, 'intruder sees no member';
  assert (select count(*) from storage.objects) = 0, 'intruder sees no file';
end $$;
do $$ begin
  begin insert into studio_projects(owner_id,name) values ('00000000-0000-0000-0000-0000000000ff','x');
        raise exception 'intruder insert allowed';
  exception when insufficient_privilege then null; end;
end $$;
-- Révoqué : rien, même avec un accès edit résiduel
select t_as('00000000-0000-0000-0000-00000000000d');
do $$ begin assert (select count(*) from studio_projects) = 0, 'revoked sees nothing'; end $$;
-- Anonyme : refusé
reset role; set role anon;
do $$ begin
  begin perform count(*) from studio_projects; raise exception 'anon allowed';
  exception when insufficient_privilege then null; end;
end $$;
reset role;
select 'RLS OK' as result;

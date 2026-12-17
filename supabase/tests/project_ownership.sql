-- Run as a database administrator against a local database with the migration applied.
begin;

insert into auth.users (id) values
  ('10000000-0000-4000-8000-000000000001'),
  ('10000000-0000-4000-8000-000000000002');

set local role authenticated;
select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000001', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000001"}', true);

insert into public.projects (user_id, id, brief, kit, metadata)
values (auth.uid(), '20000000-0000-4000-8000-000000000001', '{}', '{}', '{}');
insert into public.projects (user_id, id, brief, kit, metadata)
values (auth.uid(), '20000000-0000-4000-8000-000000000001', '{}', '{}', '{"fav":true}')
on conflict (user_id, id) do update set metadata = excluded.metadata;

do $$
begin
  if (select metadata from public.projects) <> '{"fav":true}'::jsonb then
    raise exception 'Owner upsert failed';
  end if;
  begin
    update public.projects set user_id = '10000000-0000-4000-8000-000000000002';
    raise exception 'Ownership transfer succeeded';
  exception when insufficient_privilege then null;
  end;
end;
$$;

select set_config('request.jwt.claim.sub', '10000000-0000-4000-8000-000000000002', true);
select set_config('request.jwt.claims', '{"sub":"10000000-0000-4000-8000-000000000002"}', true);

do $$
begin
  if exists (select 1 from public.projects) then
    raise exception 'Other account could read a project';
  end if;
  update public.projects set metadata = '{}';
  if found then raise exception 'Other account could update a project'; end if;
  delete from public.projects;
  if found then raise exception 'Other account could delete a project'; end if;
  begin
    insert into public.projects (user_id, brief, kit)
    values ('10000000-0000-4000-8000-000000000001', '{}', '{}');
    raise exception 'Other account could insert for a different owner';
  exception when insufficient_privilege then null;
  end;
end;
$$;

-- The same local project ID can be imported by two different owners.
insert into public.projects (user_id,id,brief,kit)
values (auth.uid(), '20000000-0000-4000-8000-000000000001', '{}', '{}');
insert into public.projects (user_id,id,brief,kit,metadata)
values (auth.uid(), '20000000-0000-4000-8000-000000000001', '{}', '{}', '{"fav":true}')
on conflict (user_id,id) do nothing;

do $$
begin
  if (select count(*) from public.projects) <> 1 or
     (select metadata from public.projects) <> '{}'::jsonb then
    raise exception 'Duplicate import changed existing account data';
  end if;
  delete from public.projects;
  if not found then raise exception 'Owner delete failed'; end if;
end;
$$;

set local role anon;
do $$
begin
  perform 1 from public.projects;
  raise exception 'Anonymous project read succeeded';
exception when insufficient_privilege then null;
end;
$$;
rollback;

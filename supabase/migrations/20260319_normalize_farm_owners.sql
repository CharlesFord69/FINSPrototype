begin;

create table public.fins_owners (
  id bigint primary key,
  name text not null,
  phone text,
  created_at timestamptz not null default now()
);

alter table public.fins_owners enable row level security;

alter table public.fins_farms
  add column ownership_type text not null default 'Private'
  check (ownership_type in ('Private', 'Government'));

alter table public.fins_farms
  rename column owner_id to legacy_owner_id;

alter table public.fins_farms
  add column owner_id bigint;

create temporary table fins_owner_migration as
select
  id as farm_id,
  case
    when trim(coalesce(legacy_owner_id::text, '')) ~ '^[0-9]+$'
      then trim(legacy_owner_id::text)::bigint
    else 900000000000000000 + row_number() over (order by id)
  end as normalized_owner_id,
  coalesce(nullif(trim(manager), ''), 'Unknown Owner') as owner_name,
  nullif(trim(owner_phone), '') as owner_phone
from public.fins_farms;

insert into public.fins_owners (id, name, phone)
select distinct on (normalized_owner_id)
  normalized_owner_id,
  owner_name,
  owner_phone
from fins_owner_migration
order by normalized_owner_id, farm_id;

update public.fins_farms as farm
set owner_id = migration.normalized_owner_id
from fins_owner_migration as migration
where migration.farm_id = farm.id;

alter table public.fins_farms
  alter column owner_id set not null,
  add constraint fins_farms_owner_id_fkey
    foreign key (owner_id)
    references public.fins_owners(id)
    on update cascade
    on delete restrict;

create index fins_farms_owner_id_idx
  on public.fins_farms(owner_id);

alter table public.fins_farms
  drop column manager,
  drop column owner_phone,
  drop column legacy_owner_id;

commit;

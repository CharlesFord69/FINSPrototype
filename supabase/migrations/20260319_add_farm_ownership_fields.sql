begin;

alter table public.fins_farms
  add column ownership_type text not null default 'Private'
  check (ownership_type in ('Private', 'Government'));

alter table public.fins_farms
  add column owner_id_integer bigint;

with normalized_owner_ids as (
  select
    id,
    case
      when trim(coalesce(owner_id::text, '')) ~ '^[0-9]+$'
        then trim(owner_id::text)::bigint
      else 900000000000000000 + row_number() over (order by id)
    end as normalized_owner_id
  from public.fins_farms
)
update public.fins_farms as farm
set owner_id_integer = normalized.normalized_owner_id
from normalized_owner_ids as normalized
where normalized.id = farm.id;

alter table public.fins_farms
  drop column owner_id;

alter table public.fins_farms
  rename column owner_id_integer to owner_id;

commit;

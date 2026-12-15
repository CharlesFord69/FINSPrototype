alter table public.fins_farms
  add column if not exists ownership_type text not null default 'private';

alter table public.fins_farms
  drop constraint if exists fins_farms_ownership_type_check;

alter table public.fins_farms
  add constraint fins_farms_ownership_type_check
  check (ownership_type in ('private', 'government'));

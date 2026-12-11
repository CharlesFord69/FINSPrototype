alter table public.fins_farms
  add column if not exists ownership_type text
  not null
  default 'private'
  check (ownership_type in ('private', 'government'));

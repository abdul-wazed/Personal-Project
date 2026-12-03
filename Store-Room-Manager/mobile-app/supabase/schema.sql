-- =====================================================================
-- Store Room app – database setup for Supabase
-- Paste this whole file into Supabase > SQL Editor > New query > Run.
-- Safe to run once on a new project.
-- =====================================================================

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table public.profiles (
  id            uuid primary key references auth.users on delete cascade,
  name          text not null default '',
  email         text,
  role          text not null default 'pending'
                check (role in ('pending','employee','supervisor','admin')),
  supervisor_id uuid references public.profiles(id) on delete set null,
  photo         text,
  status        text,
  status_at     timestamptz,
  active        boolean not null default true,
  created_at    timestamptz not null default now()
);

create table public.locations (
  id    uuid primary key default gen_random_uuid(),
  name  text not null,
  sort  int  not null default 0
);

create table public.items (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  barcode    text unique,
  sku        text,
  category   text not null default 'Other',
  unit       text not null default 'pcs',
  min_qty    numeric not null default 0,
  supplier   text,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.tx (
  id          uuid primary key default gen_random_uuid(),
  type        text not null check (type in ('in','out','adjust')),
  at          timestamptz not null default now(),
  by          uuid references public.profiles(id) on delete set null,
  location_id uuid references public.locations(id) on delete restrict,
  note        text
);
create index tx_at_idx on public.tx (at desc);

create table public.tx_lines (
  id      bigserial primary key,
  tx_id   uuid not null references public.tx(id) on delete cascade,
  item_id uuid not null references public.items(id) on delete restrict,
  qty     numeric not null
);
create index tx_lines_tx_idx on public.tx_lines (tx_id);

create table public.tasks (
  id          uuid primary key default gen_random_uuid(),
  title       text not null,
  area        text,
  assignee_id uuid references public.profiles(id) on delete cascade,
  created_by  uuid references public.profiles(id) on delete set null,
  status      text not null default 'todo' check (status in ('todo','doing','done')),
  due         timestamptz,
  note        text,
  started_at  timestamptz,
  done_at     timestamptz,
  rating      int check (rating between 1 and 5),
  created_at  timestamptz not null default now()
);

create table public.settings (
  id         int primary key default 1 check (id = 1),
  store_name text  not null default 'Office Store Room',
  features   jsonb not null default '{}'::jsonb,
  links      jsonb not null default '[]'::jsonb
);
insert into public.settings default values;

-- ---------- current stock per item and location ----------
create view public.stock with (security_invoker = true) as
  select l.item_id, t.location_id,
         sum(case when t.type = 'out' then -l.qty else l.qty end) as qty
  from public.tx_lines l join public.tx t on t.id = l.tx_id
  group by l.item_id, t.location_id;

-- ---------- helpers ----------
create or replace function public.my_role() returns text
language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.is_staff() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('employee','supervisor','admin'), false)
$$;

create or replace function public.is_manager() returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.my_role() in ('supervisor','admin'), false)
$$;

-- New sign-ups get a profile. The very first person becomes admin,
-- everyone after that waits for the admin to approve them.
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, name, email, role)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'name', ''),
          new.email,
          case when not exists (select 1 from public.profiles) then 'admin' else 'pending' end);
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- actions the app calls ----------
-- Record stock out / in / count correction in one safe step.
create or replace function public.record_tx(p_type text, p_location uuid, p_note text, p_lines jsonb)
returns uuid language plpgsql security definer set search_path = public as $$
declare
  r text := public.my_role();
  f jsonb;
  v uuid;
begin
  if r is null or r = 'pending' then raise exception 'Your account is not approved yet'; end if;
  if p_type not in ('in','out','adjust') then raise exception 'Unknown movement type'; end if;
  select features into f from public.settings where id = 1;
  if p_type = 'in' and r = 'employee'
     and coalesce((f->>'employeeStockIn')::boolean, false) = false then
    raise exception 'Only supervisors can record stock in';
  end if;
  if p_type = 'adjust' and r = 'employee' then raise exception 'Only supervisors can correct stock'; end if;
  if p_lines is null or jsonb_array_length(p_lines) = 0 then raise exception 'No items'; end if;
  if p_type <> 'adjust' and exists (
       select 1 from jsonb_array_elements(p_lines) l where (l->>'qty')::numeric <= 0) then
    raise exception 'Quantities must be above zero';
  end if;

  insert into public.tx (type, by, location_id, note)
  values (p_type, auth.uid(), p_location, nullif(trim(coalesce(p_note, '')), ''))
  returning id into v;

  insert into public.tx_lines (tx_id, item_id, qty)
  select v, (l->>'item_id')::uuid, (l->>'qty')::numeric
  from jsonb_array_elements(p_lines) l
  where (l->>'qty')::numeric <> 0;

  return v;
end $$;

-- Set "what I am doing now" (yourself, or a supervisor for their staff).
create or replace function public.set_status(p_user uuid, p_status text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.is_staff() then raise exception 'Not allowed'; end if;
  if p_user <> auth.uid() and not public.is_manager() then raise exception 'Not allowed'; end if;
  update public.profiles set status = p_status, status_at = now() where id = p_user;
end $$;

-- Employee starts or finishes a job; also updates their status.
create or replace function public.task_progress(p_id uuid, p_action text)
returns void language plpgsql security definer set search_path = public as $$
declare t public.tasks;
begin
  select * into t from public.tasks where id = p_id;
  if t.id is null then raise exception 'Job not found'; end if;
  if t.assignee_id <> auth.uid() and not public.is_manager() then raise exception 'Not allowed'; end if;
  if p_action = 'start' then
    update public.tasks set status = 'doing', started_at = now() where id = p_id;
    update public.profiles
       set status = t.title || coalesce(' – ' || nullif(t.area, ''), ''), status_at = now()
     where id = t.assignee_id;
  elsif p_action = 'done' then
    update public.tasks set status = 'done', done_at = now(), started_at = coalesce(started_at, now())
     where id = p_id;
    update public.profiles set status = 'Available', status_at = now() where id = t.assignee_id;
  else
    raise exception 'Unknown action';
  end if;
end $$;

-- Change your own name and photo.
create or replace function public.update_my_profile(p_name text, p_photo text)
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.profiles set name = p_name, photo = p_photo where id = auth.uid();
end $$;

-- ---------- security rules (row level security) ----------
alter table public.profiles  enable row level security;
alter table public.locations enable row level security;
alter table public.items     enable row level security;
alter table public.tx        enable row level security;
alter table public.tx_lines  enable row level security;
alter table public.tasks     enable row level security;
alter table public.settings  enable row level security;

create policy "staff read profiles" on public.profiles for select
  using (public.is_staff() or id = auth.uid());
create policy "admin edits profiles" on public.profiles for update
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

create policy "staff read locations" on public.locations for select using (public.is_staff());
create policy "admin writes locations" on public.locations for all
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

create policy "staff read items" on public.items for select using (public.is_staff());
create policy "managers write items" on public.items for all
  using (public.is_manager()) with check (public.is_manager());

create policy "staff read tx" on public.tx for select using (public.is_staff());
create policy "staff read tx lines" on public.tx_lines for select using (public.is_staff());
-- (no insert policy: movements are only written through record_tx)

create policy "staff read tasks" on public.tasks for select using (public.is_staff());
create policy "managers write tasks" on public.tasks for all
  using (public.is_manager()) with check (public.is_manager());

create policy "signed-in read settings" on public.settings for select using (auth.uid() is not null);
create policy "admin writes settings" on public.settings for update
  using (public.my_role() = 'admin') with check (public.my_role() = 'admin');

grant select on public.stock to authenticated;
grant execute on function public.record_tx(text, uuid, text, jsonb) to authenticated;
grant execute on function public.set_status(uuid, text) to authenticated;
grant execute on function public.task_progress(uuid, text) to authenticated;
grant execute on function public.update_my_profile(text, text) to authenticated;

-- ---------- live updates ----------
alter publication supabase_realtime add table
  public.profiles, public.locations, public.items, public.tx, public.tx_lines, public.tasks, public.settings;

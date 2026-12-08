-- Adviento: base de datos completa.
-- Ejecuta este archivo entero, una sola vez, en el SQL Editor de un proyecto nuevo de Supabase.

-- ───────── init ─────────

-- Adviento: esquema inicial
-- Un "creador" arma un calendario con un regalo por día.
-- Un "destinatario" se une con un código y solo puede leer los regalos
-- cuyo día ya llegó (lo hace cumplir la base de datos, no la app).

create type gift_kind as enum ('text', 'photo', 'video', 'audio', 'coupon', 'physical');

create table calendars (
  id            uuid primary key default gen_random_uuid(),
  owner_id      uuid not null references auth.users(id) on delete cascade default auth.uid(),
  title         text not null,
  recipient_name text,
  start_date    date not null,
  days          int  not null default 24 check (days between 1 and 31),
  timezone      text not null default 'America/Bogota',
  share_code    text not null unique default upper(substr(md5(random()::text), 1, 6)),
  created_at    timestamptz not null default now()
);

create table gifts (
  id           uuid primary key default gen_random_uuid(),
  calendar_id  uuid not null references calendars(id) on delete cascade,
  day          int  not null check (day >= 1),
  kind         gift_kind not null default 'text',
  title        text,
  message      text,
  media_path   text,           -- ruta en el bucket "gifts"
  coupon_code  text,           -- p. ej. "Vale por una cena"
  created_at   timestamptz not null default now(),
  unique (calendar_id, day)
);

create table calendar_members (
  calendar_id uuid not null references calendars(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  joined_at   timestamptz not null default now(),
  primary key (calendar_id, user_id)
);

create table gift_opens (
  gift_id   uuid not null references gifts(id) on delete cascade,
  user_id   uuid not null references auth.users(id) on delete cascade default auth.uid(),
  opened_at timestamptz not null default now(),
  primary key (gift_id, user_id)
);

-- ¿Ya llegó el día N de este calendario? (medianoche en la zona horaria del calendario)
create or replace function day_unlocked(cal calendars, d int) returns boolean
language sql stable as $$
  select (now() at time zone cal.timezone) >= (cal.start_date + (d - 1))::timestamp;
$$;

create or replace function is_owner(cal_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from calendars where id = cal_id and owner_id = auth.uid());
$$;

create or replace function is_member(cal_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from calendar_members where calendar_id = cal_id and user_id = auth.uid());
$$;

create or replace function gift_visible(g_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from gifts g join calendars c on c.id = g.calendar_id
    where g.id = g_id
      and (c.owner_id = auth.uid()
           or (is_member(c.id) and day_unlocked(c, g.day)))
  );
$$;

alter table calendars        enable row level security;
alter table gifts            enable row level security;
alter table calendar_members enable row level security;
alter table gift_opens       enable row level security;

create policy "dueño gestiona sus calendarios" on calendars
  for all using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "miembros ven el calendario" on calendars
  for select using (is_member(id));

create policy "dueño gestiona regalos" on gifts
  for all using (is_owner(calendar_id)) with check (is_owner(calendar_id));
create policy "miembros ven regalos desbloqueados" on gifts
  for select using (gift_visible(id));

create policy "ver membresías propias o de mis calendarios" on calendar_members
  for select using (user_id = auth.uid() or is_owner(calendar_id));
create policy "dueño quita miembros" on calendar_members
  for delete using (is_owner(calendar_id));

create policy "registrar apertura" on gift_opens
  for insert with check (user_id = auth.uid() and gift_visible(gift_id));
create policy "ver aperturas" on gift_opens
  for select using (
    user_id = auth.uid()
    or exists (select 1 from gifts g where g.id = gift_id and is_owner(g.calendar_id))
  );

-- Unirse a un calendario con su código
create or replace function join_calendar(code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare cal_id uuid;
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  select id into cal_id from calendars where share_code = upper(trim(code));
  if cal_id is null then raise exception 'invalid_code'; end if;
  insert into calendar_members (calendar_id, user_id) values (cal_id, auth.uid())
    on conflict do nothing;
  return cal_id;
end $$;

-- Las casillas del calendario: qué días tienen regalo, cuáles se pueden abrir
-- y cuáles ya se abrieron, sin revelar el contenido de los bloqueados.
create or replace function calendar_days(cal_id uuid)
returns table (day int, unlocked boolean, has_gift boolean, opened boolean, unlocks_at timestamptz)
language sql stable security definer set search_path = public as $$
  select d,
         day_unlocked(c, d),
         exists (select 1 from gifts g where g.calendar_id = c.id and g.day = d),
         exists (select 1 from gifts g join gift_opens o on o.gift_id = g.id
                 where g.calendar_id = c.id and g.day = d and o.user_id = auth.uid()),
         ((c.start_date + (d - 1))::timestamp at time zone c.timezone)
  from calendars c, generate_series(1, c.days) d
  where c.id = cal_id and (c.owner_id = auth.uid() or is_member(c.id))
  order by d;
$$;

-- Almacenamiento privado: el archivo solo se puede descargar si el regalo es visible.
insert into storage.buckets (id, name, public) values ('gifts', 'gifts', false)
  on conflict do nothing;

create policy "dueño sube archivos" on storage.objects
  for insert with check (bucket_id = 'gifts' and is_owner(((storage.foldername(name))[1])::uuid));
create policy "dueño borra archivos" on storage.objects
  for delete using (bucket_id = 'gifts' and is_owner(((storage.foldername(name))[1])::uuid));
create policy "leer archivos visibles" on storage.objects
  for select using (
    bucket_id = 'gifts' and (
      is_owner(((storage.foldername(name))[1])::uuid)
      or exists (select 1 from gifts g where g.media_path = name and gift_visible(g.id))
    )
  );

-- ───────── mosaico ─────────

-- Diseño del mosaico: modo aleatorio (con semilla) o manual (lista guardada)
alter table calendars
  add column if not exists layout_mode text not null default 'random' check (layout_mode in ('random', 'manual')),
  add column if not exists layout_seed int  not null default floor(random() * 1000000)::int,
  add column if not exists layout      jsonb;  -- [{ "day": 1, "w": 2, "h": 1, "paper": 3 }, ...] en orden

-- ───────── logo ─────────

-- Logo o imagen opcional que aparece encima del título del calendario
alter table calendars add column if not exists logo_path text;

-- Los miembros pueden ver la imagen de portada de su calendario (carpeta <calendario>/cover/),
-- aunque ningún regalo esté desbloqueado todavía.
create policy "miembros ven la portada" on storage.objects
  for select using (
    bucket_id = 'gifts'
    and (storage.foldername(name))[2] = 'cover'
    and is_member(((storage.foldername(name))[1])::uuid)
  );

-- ───────── regalo_fisico ─────────

-- Regalos físicos como tipo propio (separado de los cupones)
-- Dónde encontrar el regalo físico o cómo se entrega
alter table gifts add column if not exists hint text;

-- ───────── temas ─────────

-- Tema visual de cada calendario (fondo, acento y papeles de regalo)
alter table calendars add column if not exists theme text not null default 'noche';


-- Compatibilidad con la app de las tiendas (Servidor → Servidor propio):
-- calendarios de hasta 62 días y el botón «Eliminar mi cuenta».
alter table calendars drop constraint if exists calendars_days_check;
alter table calendars add constraint calendars_days_check check (days between 1 and 62);

create or replace function delete_my_account() returns void
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then raise exception 'not_authenticated'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function delete_my_account() from public, anon;
grant execute on function delete_my_account() to authenticated;

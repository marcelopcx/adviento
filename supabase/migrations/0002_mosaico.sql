-- Diseño del mosaico: modo aleatorio (con semilla) o manual (lista guardada)
alter table calendars
  add column if not exists layout_mode text not null default 'random' check (layout_mode in ('random', 'manual')),
  add column if not exists layout_seed int  not null default floor(random() * 1000000)::int,
  add column if not exists layout      jsonb;  -- [{ "day": 1, "w": 2, "h": 1, "paper": 3 }, ...] en orden

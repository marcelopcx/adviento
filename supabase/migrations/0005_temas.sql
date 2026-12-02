-- Tema visual de cada calendario (fondo, acento y papeles de regalo)
alter table calendars add column if not exists theme text not null default 'noche';

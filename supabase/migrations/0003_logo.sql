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

-- Añadir etiqueta legible de periodo (ej. "Diciembre 2026" o "Semana 2 · Diciembre 2026")
alter table public.allowance_periods
  add column if not exists period_label text;

-- Permitir al padre propietario o tutor insertar su propia fila en family_members al crear la familia
drop policy if exists "members_insert_owner" on public.family_members;
create policy "members_insert_owner" on public.family_members
  for insert with check (
    user_id = auth.uid()
    and exists (
      select 1 from public.families f
      where f.id = family_id and f.owner_user_id = auth.uid()
    )
  );

-- =================================================================
-- Profil pausieren (selbst gewählt)
-- Pausierte sind für niemanden sichtbar (galt schon) und sehen selbst
-- niemanden: keine Vorschläge, kein Interesse, keine Fotos aus Vorschlägen.
-- Bestehende Chats bleiben (Chat prüft visible_pair nicht).
-- is_paused darf die Person selbst ändern (Recht seit der Grundlage).
-- =================================================================

create or replace function private.visible_pair(p_v uuid, p_c uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1
      from public.profiles v
      join public.profiles c on c.id = p_c
      join auth.users u on u.id = c.id
     where v.id = p_v
       and c.id <> v.id
       and c.gender <> v.gender                                      -- Frauen sehen Männer, Männer Frauen
       and c.account_status = 'active'                               -- keine gesperrten Konten
       and not c.is_paused                                           -- keine pausierten Konten
       and c.review_paused_at is null                                -- nicht wegen Meldungen in Prüfung
       and v.review_paused_at is null                                -- wer in Prüfung ist, sieht niemanden
       and not v.is_paused                                           -- wer selbst pausiert, sieht niemanden (und zeigt kein Interesse)
       and u.phone_confirmed_at is not null                          -- Telefon bestätigt
       and public.is_adult(c.birthdate)                              -- ab 18
       and public.profile_is_complete(c)                             -- vollständig, mind. 1 Foto
       and exists (                                                  -- Hauptfoto hat die Bildprüfung bestanden
             select 1 from public.photos ph
              where ph.user_id = c.id and ph.position = 0 and ph.moderation_status = 'approved')
       and (not c.is_demo or v.is_tester)                            -- Testprofile nur für Testkonten
       and (not c.is_ghost or exists (                               -- Ghost: nur wer Interesse von ihr/ihm bekam
             select 1 from public.likes l
              where l.from_id = c.id and l.to_id = v.id and l.action = 'interest'))
       and not exists (                                              -- Blockierung in beide Richtungen
             select 1 from public.blocks b
              where (b.blocker_id = v.id and b.blocked_id = c.id)
                 or (b.blocker_id = c.id and b.blocked_id = v.id))
       and not coalesce((select m.excluded from public.value_match(v.id, c.id) m), false)  -- Dealbreaker
  );
$$;

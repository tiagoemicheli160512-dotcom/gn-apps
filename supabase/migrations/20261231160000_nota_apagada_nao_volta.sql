-- Nota apagada nas Entradas não volta (31/12/2026, pedido do dono).
-- Um celular com o Lojas aberto há horas regravava a linha com a cópia antiga e a nota apagada reaparecia.
-- O app marca o que apagou em all_data.entradasApagadas = { "<id>": { k: "LOJA|semana", em, por } }; aqui, em toda
-- gravação da linha (também a de app em versão velha), o lançamento marcado é tirado daquela semana.
-- Só mexe no que está marcado. Nunca impede a gravação: erro vira aviso. O estoque não é mexido (o app já desconta).
create or replace function public._gn_entradas_apagadas_trg() returns trigger
language plpgsql set search_path to 'public' as $$
declare marcas jsonb; ent jsonb; r record; nova jsonb; mudou boolean := false;
begin
  begin
    marcas := new.all_data->'entradasApagadas';
    if marcas is null and tg_op = 'UPDATE' then marcas := old.all_data->'entradasApagadas';
      if marcas is not null and jsonb_typeof(new.all_data) = 'object' then new.all_data := jsonb_set(new.all_data, '{entradasApagadas}', marcas); end if;
    end if;
    if marcas is null or jsonb_typeof(marcas) <> 'object' or marcas = '{}'::jsonb then return new; end if;
    ent := new.all_data->'entradasAll';
    if ent is null or jsonb_typeof(ent) <> 'object' then return new; end if;
    for r in select m.value->>'k' k, array_agg(m.key) ids from jsonb_each(marcas) m where jsonb_typeof(m.value) = 'object' group by 1 loop
      if r.k is null or jsonb_typeof(ent->r.k) is distinct from 'array' then continue; end if;
      select jsonb_agg(x.e order by x.i) into nova from jsonb_array_elements(ent->r.k) with ordinality x(e, i)
        where (x.e->>'id') is null or not ((x.e->>'id') = any (r.ids));
      nova := coalesce(nova, '[]'::jsonb);
      if jsonb_array_length(nova) <> jsonb_array_length(ent->r.k) then ent := jsonb_set(ent, array[r.k], nova); mudou := true; end if;
    end loop;
    if mudou then new.all_data := jsonb_set(new.all_data, '{entradasAll}', ent); end if;
  exception when others then
    raise warning 'gn_entradas_apagadas: %', sqlerrm;
  end;
  return new;
end $$;
revoke all on function public._gn_entradas_apagadas_trg() from public, anon, authenticated;
drop trigger if exists gn_entradas_apagadas on public.gn_lojas;
create trigger gn_entradas_apagadas before insert or update on public.gn_lojas for each row execute function public._gn_entradas_apagadas_trg();

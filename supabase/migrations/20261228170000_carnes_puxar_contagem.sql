-- Contagem de segunda entra sozinha nas Carnes (pedido do dono, 28/12/2026).
-- A loja conta no Lojas (gn_contagens_pedido), mas quem copiava para checklist_carnes era a TELA do
-- Check-list: sem ninguém abrir a aba, o Painel › Carnes ficava em branco. Agora o banco copia na hora
-- em que a contagem chega. Mesma regra da tela (_carregarCarnesAutoLojas):
--   · as 4 carnes (207, 209, 392, 237 ou a cópia de SP), sem a Maglia;
--   · vale a segunda; sem ela, a terça ou a quarta (feriado);
--   · abre a semana (inicial, inicialDe) e fecha a anterior (contagem_final), só em campo VAZIO. Semana
--     anterior sem linha não é criada;
--   · contagem corrigida no Lojas troca o número só se ele ainda é o da contagem de antes e o mestre
--     não o corrigiu no Painel.
-- NUNCA impede a contagem: qualquer erro ou espera acima de 1 s é ignorado, e a tela continua puxando.
-- Desfazer: drop trigger gn_carnes_puxar on public.gn_contagens_pedido;
create or replace function public._gn_carnes_campo(cd jsonb, p_campo text, p_novo numeric, p_antigo numeric)
returns boolean language sql immutable set search_path = public as $$
  select coalesce(cd->>p_campo, '') = ''
      or (p_antigo is not null and p_antigo <> p_novo and coalesce(cd->>(p_campo || 'MestreEm'), '') = ''
          and cd->>p_campo ~ '^\d+(\.\d+)?$' and (cd->>p_campo)::numeric = p_antigo)
$$;

create or replace function public._gn_carnes_puxar(p_slug text, p_cat uuid, p_dia date, p_novo numeric, p_antigo numeric)
returns void language plpgsql security definer set search_path = public set lock_timeout = '1s' as $$
declare v_loja text; v_corte text; v_seg date := date_trunc('week', p_dia)::date; r record; cd jsonb;
begin
  if p_novo is null or p_dia - v_seg > 2 then return; end if;
  select case coalesce(origem_item_id, item_id)::int when 207 then 'carne_sol' when 209 then 'carne_seca'
              when 392 then 'picanha' when 237 then 'camarao' end into v_corte from gn_catalogo where id = p_cat;
  if v_corte is null then return; end if;
  v_loja := case p_slug when 'bangu' then 'Bangu' when 'caxias' then 'Caxias' when 'sao_goncalo' then 'São Gonçalo'
    when 'norte_shopping' then 'Norte Shopping' when 'boulevard' then 'Boulevard' when 'nova_iguacu' then 'Rancho'
    when 'pedreira' then 'Pedreira' when 'nova_america' then 'Nova América' when 'campo_grande' then 'Campo Grande'
    when 'itaquera' then 'Itaquera' when 'guarulhos' then 'Guarulhos' end;
  if v_loja is null then return; end if;
  if exists (select 1 from gn_contagens_pedido where loja_slug = p_slug and catalogo_id = p_cat
                and data_contagem >= v_seg and data_contagem < p_dia) then return; end if;

  insert into checklist_carnes (semana_inicio, semana_fim, loja, carnes) values (v_seg, v_seg + 6, v_loja, '{}')
  on conflict (semana_inicio, loja) do nothing;
  for r in select id, semana_inicio, coalesce(carnes, '{}') c from checklist_carnes
            where loja = v_loja and semana_inicio in (v_seg - 7, v_seg) order by semana_inicio for update loop
    cd := coalesce(r.c->v_corte, '{}');
    if r.semana_inicio = v_seg and _gn_carnes_campo(cd, 'inicial', p_novo, p_antigo) then
      cd := cd || jsonb_build_object('inicial', p_novo, 'inicialDe', p_dia::text);
    elsif r.semana_inicio < v_seg and _gn_carnes_campo(cd, 'contagem_final', p_novo, p_antigo) then
      cd := cd || jsonb_build_object('contagem_final', p_novo);
    else continue; end if;
    update checklist_carnes set carnes = r.c || jsonb_build_object(v_corte, cd) where id = r.id;
  end loop;
end $$;

create or replace function public._gn_carnes_puxar_trg() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  begin
    perform _gn_carnes_puxar(new.loja_slug, new.catalogo_id, new.data_contagem, new.atual,
                             case when tg_op = 'UPDATE' then old.atual end);
  exception when others then
    raise warning 'carnes nao puxadas (%): %', new.loja_slug, sqlerrm;
  end;
  return null;
end $$;
revoke all on function public._gn_carnes_puxar(text, uuid, date, numeric, numeric), public._gn_carnes_puxar_trg() from public;
do $$ begin
  revoke all on function public._gn_carnes_puxar(text, uuid, date, numeric, numeric), public._gn_carnes_puxar_trg() from anon, authenticated;
exception when undefined_object then null; end $$;

drop trigger if exists gn_carnes_puxar on public.gn_contagens_pedido;
create trigger gn_carnes_puxar after insert or update of atual on public.gn_contagens_pedido
  for each row execute function public._gn_carnes_puxar_trg();

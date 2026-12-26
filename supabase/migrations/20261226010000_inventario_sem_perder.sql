-- Inventário (26/12/2026): dois aparelhos não se apagam mais. `rev` sobe 1 a cada gravação
-- (mesmo trigger de gn_lojas); o app só grava se a linha ainda for a que ele leu.
alter table public.gn_inventario_cloud add column if not exists rev bigint not null default 0;
drop trigger if exists gn_rev on public.gn_inventario_cloud;
create trigger gn_rev before update on public.gn_inventario_cloud for each row execute function public.gn_rev_mais_um();

-- Catálogo de patrimônio: mesmo nome (maiúscula e espaço não contam) vira um só. Fica o mais
-- usado; empate, o mais antigo. Quantidade nenhuma muda.
do $$
declare v_mapa jsonb;
begin
  create temp table _m on commit drop as
  with c as (
    select id, nome, criado_em, lower(regexp_replace(btrim(nome), '\s+', ' ', 'g')) k,
      (select count(*) from gn_inventario_cloud i, jsonb_array_elements(coalesce(i.dados->'patrimonio', '[]')) z where z->>'catalogo_id' = p.id::text) usos
    from gn_patrimonio_catalogo p),
  o as (select *, first_value(id) over w fica, first_value(btrim(nome)) over w nome_fica from c window w as (partition by k order by usos desc, criado_em, id))
  select id, nome, fica, nome_fica from o where id <> fica;
  if not exists (select 1 from _m) then return; end if;
  select jsonb_agg(to_jsonb(m)) into v_mapa from _m m;
  insert into gn_backup_ajustes (motivo, dados) values ('Catálogo de patrimônio: nomes repetidos unidos (26/12/2026)',
    jsonb_build_object('mapa', v_mapa, 'catalogo', (select jsonb_agg(to_jsonb(p)) from gn_patrimonio_catalogo p where p.id in (select id from _m)),
      'inventario', (select jsonb_agg(to_jsonb(i)) from gn_inventario_cloud i)));
  update gn_inventario_cloud i set dados = jsonb_set(i.dados, '{patrimonio}', (
    select jsonb_agg(case when m.id is null then z.v else z.v || jsonb_build_object('catalogo_id', m.fica, 'nome', m.nome_fica) end order by z.n)
    from jsonb_array_elements(i.dados->'patrimonio') with ordinality z(v, n) left join _m m on m.id::text = z.v->>'catalogo_id'))
  where exists (select 1 from jsonb_array_elements(coalesce(i.dados->'patrimonio', '[]')) z join _m m on m.id::text = z->>'catalogo_id');
  delete from gn_patrimonio_catalogo where id in (select id from _m);
  insert into gn_chk_auditoria (loja, usuario, acao, detalhes) values ('GERAL', 'Tiago (via Claude)', 'CATALOGO_PATRIMONIO_UNIDO',
    jsonb_build_object('nomes', (select count(*) from _m), 'mapa', v_mapa));
end $$;
create unique index if not exists gn_patrimonio_catalogo_nome_unico
  on public.gn_patrimonio_catalogo (lower(regexp_replace(btrim(nome), '\s+', ' ', 'g')));

-- Fechar tabelas abertas (19/12/2026): Gastos da Manutenção passam a ler e gravar por funções
-- que conferem o crachá de sessão (_gn_sessao_usuario), como o RH. Pedido do Tiago (18/12):
-- "pode fechar", uma por vez, com o ok dele antes de cada uma.
--
-- PARTE 1 (esta migração): só ACRESCENTA as funções. A tabela gn_manut_gastos continua como está,
-- então o app de hoje segue funcionando até o app novo ser publicado.
-- PARTE 2 (outra migração, depois do app novo no ar): fecha a tabela para a chave pública.
--
-- As regras são as mesmas que o app já aplica na tela (gn-manutencao.html):
--   • entra no app quem tem a permissão "manutencao" (mestre/supervisor/compras: a não ser que
--     esteja desligada; demais cargos: só se estiver ligada);
--   • "master" no app (cargo mestre/supervisor/administrador/compras, loja GERAL ou permissão
--     master): vê e lança para qualquer loja e pode excluir;
--   • os outros: só veem e lançam gastos da própria loja, e não excluem.

create or replace function public._gn_manut_usuario(p_token uuid)
 returns public.gn_usuarios
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_cargo text; v_m jsonb;
begin
  v_u := _gn_sessao_usuario(p_token);
  v_cargo := lower(coalesce(v_u.cargo, ''));
  v_m := coalesce(v_u.permissoes, '{}'::jsonb) -> 'manutencao';
  if v_cargo in ('mestre', 'supervisor', 'compras') then
    if v_m is not null and v_m = 'false'::jsonb then
      raise exception 'Sem permissão para acessar GN Manutenção.' using errcode = '42501';
    end if;
  elsif v_m is null or v_m in ('false'::jsonb, 'null'::jsonb, '0'::jsonb, '""'::jsonb) then
    raise exception 'Sem permissão para acessar GN Manutenção.' using errcode = '42501';
  end if;
  return v_u;
end $function$;
revoke all on function public._gn_manut_usuario(uuid) from public, anon, authenticated;

create or replace function public._gn_manut_master(p_u public.gn_usuarios)
 returns boolean
 language sql
 immutable
 set search_path to 'public'
as $function$
  -- coalesce: sem a chave "master", a comparação dá nulo, e "not nulo" deixaria passar.
  select coalesce(lower(coalesce(p_u.cargo, '')) in ('mestre', 'supervisor', 'administrador', 'compras')
      or upper(btrim(coalesce(p_u.loja, ''))) = 'GERAL'
      or (coalesce(p_u.permissoes, '{}'::jsonb) -> 'master') = 'true'::jsonb, false);
$function$;
revoke all on function public._gn_manut_master(public.gn_usuarios) from public, anon, authenticated;

create or replace function public.gn_manut_gastos_listar(p_token uuid, p_de date, p_ate date, p_loja text)
 returns setof public.gn_manut_gastos
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_loja text;
begin
  v_u := _gn_manut_usuario(p_token);
  if _gn_manut_master(v_u) then
    v_loja := nullif(nullif(btrim(coalesce(p_loja, '')), ''), 'Todas');
  else
    v_loja := btrim(coalesce(v_u.loja, ''));
  end if;
  return query
    select g.* from gn_manut_gastos g
     where g.data >= coalesce(p_de, current_date - 31) and g.data <= coalesce(p_ate, current_date + 1)
       and (v_loja is null or upper(btrim(g.loja)) = upper(v_loja))
     order by g.data desc, g.criado_em desc nulls last
     limit 2000;
end $function$;

create or replace function public.gn_manut_gasto_gravar(p_token uuid, p_loja text, p_data date,
  p_categoria text, p_descricao text, p_valor numeric, p_foto text, p_obs text)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_loja text; v_id uuid;
begin
  v_u := _gn_manut_usuario(p_token);
  if _gn_manut_master(v_u) then
    v_loja := btrim(coalesce(p_loja, ''));
  else
    v_loja := btrim(coalesce(v_u.loja, ''));   -- quem não é master só lança para a própria loja
  end if;
  if v_loja = '' then raise exception 'Selecione a loja'; end if;
  if p_valor is null or p_valor <= 0 then raise exception 'Informe o valor'; end if;
  insert into gn_manut_gastos (loja, data, categoria, descricao, valor, foto, obs, criado_por, criado_em)
  values (v_loja, coalesce(p_data, current_date), coalesce(nullif(btrim(p_categoria), ''), 'Outro'),
          nullif(btrim(coalesce(p_descricao, '')), ''), p_valor, nullif(p_foto, ''),
          nullif(btrim(coalesce(p_obs, '')), ''), v_u.nome, now())
  returning id into v_id;
  return v_id;
end $function$;

create or replace function public.gn_manut_gasto_excluir(p_token uuid, p_id uuid)
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios;
begin
  v_u := _gn_manut_usuario(p_token);
  if not _gn_manut_master(v_u) then
    raise exception 'Só a supervisão pode excluir gastos.' using errcode = '42501';
  end if;
  delete from gn_manut_gastos where id = p_id;
  return found;
end $function$;

revoke all on function public.gn_manut_gastos_listar(uuid, date, date, text) from public;
revoke all on function public.gn_manut_gasto_gravar(uuid, text, date, text, text, numeric, text, text) from public;
revoke all on function public.gn_manut_gasto_excluir(uuid, uuid) from public;
grant execute on function public.gn_manut_gastos_listar(uuid, date, date, text) to anon, authenticated;
grant execute on function public.gn_manut_gasto_gravar(uuid, text, date, text, text, numeric, text, text) to anon, authenticated;
grant execute on function public.gn_manut_gasto_excluir(uuid, uuid) to anon, authenticated;

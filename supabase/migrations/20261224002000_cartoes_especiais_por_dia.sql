-- Cartão aparece uma vez POR DIA para cada pessoa (véspera e dia, pedido do Tiago em 24/12/2026).
alter table public.gn_cartoes_vistos add column if not exists dia date not null default ((now() at time zone 'America/Sao_Paulo')::date);
alter table public.gn_cartoes_vistos drop constraint gn_cartoes_vistos_pkey;
alter table public.gn_cartoes_vistos add primary key (cartao_id, usuario_id, dia);

create or replace function public.gn_cartoes_meus_vistos(p_token uuid)
 returns setof bigint language plpgsql security definer set search_path to 'public' as $function$
declare v_u gn_usuarios;
begin
  v_u := _gn_sessao_usuario(p_token);
  return query select v.cartao_id from gn_cartoes_vistos v
    where v.usuario_id = v_u.id::text and v.dia = (now() at time zone 'America/Sao_Paulo')::date;
end $function$;

create or replace function public.gn_cartoes_listar(p_token uuid)
 returns jsonb language plpgsql security definer set search_path to 'public' as $function$
begin
  perform _gn_cartao_mestre(p_token);
  return coalesce((select jsonb_agg(x order by (x->>'id')::bigint desc) from (
    select to_jsonb(c) || jsonb_build_object(
      'viram', coalesce((select jsonb_agg(jsonb_build_object('nome', v.usuario, 'loja', v.loja) order by v.loja, v.usuario)
         from (select distinct on (usuario_id) usuario, loja from gn_cartoes_vistos where cartao_id = c.id order by usuario_id, dia) v), '[]'),
      'faltam', coalesce((select jsonb_agg(jsonb_build_object('nome', u.nome, 'loja', u.loja) order by u.loja, u.nome) from gn_usuarios u
         where u.ativo and u.loja = any (c.lojas) and not exists (select 1 from gn_cartoes_vistos v where v.cartao_id = c.id and v.usuario_id = u.id::text)), '[]')) x
      from (select * from gn_cartoes order by id desc limit 20) c) s), '[]'::jsonb);
end $function$;
notify pgrst, 'reload schema';

-- gn_entrega_forn_nota(p_dias): por fornecedor, em quantas entregas (loja × dia) a loja digitou o
-- número da nota nos últimos p_dias (12/12/2026). Serve pro aviso da Entrega quando a loja marca
-- "Chegou sem nota" num fornecedor que manda nota quase sempre (Itaquera: Coca e Casa Nordestina
-- sem número na semana 07/12; na rede a Coca veio com nota em 81 de 82 entregas em 60 dias).
-- Só leitura. O corte (quantas entregas, que %) fica no app.
create or replace function public.gn_entrega_forn_nota(p_dias integer default 60)
returns table(fornecedor text, entregas integer, com_nota integer)
language sql stable
as $$
  with g as (
    select coalesce(nullif(trim(p.fornecedor_entregue), ''), p.fornecedor) as f, p.loja_slug,
           (r.validado_em at time zone 'America/Sao_Paulo')::date as d,
           bool_or(coalesce(trim(r.nota_numero), '') <> '') as tem
      from gn_recebimentos r join gn_provisoes p on p.id = r.provisao_id
     where r.validado_em > now() - make_interval(days => greatest(coalesce(p_dias, 60), 1))
       and coalesce(r.qtd_recebida, 0) > 0
       and p.loja_slug <> 'maglia'
     group by 1, 2, 3
  )
  select f, count(*)::int, count(*) filter (where tem)::int from g where f is not null group by f;
$$;
grant execute on function public.gn_entrega_forn_nota(integer) to anon, authenticated;

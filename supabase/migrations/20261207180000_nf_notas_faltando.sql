-- Nota por nota: o que a loja recebeu COM número de nota na Entrega e não lançou nas Entradas
-- (07/12/2026). "Norte Shopping tá travado porque as NF estão menores que as entradas
-- confirmadas. Vou precisar liberar e ver uma forma diferente."
--
-- A regra por VALOR da semana (gn_nf_semana) é frouxa: uma nota lançada com valor inflado
-- cobre as que faltam. Nova Iguaçu passava com 3 de 41 notas lançadas (a Coca 317026 entrou
-- com R$ 8.822 pra R$ 655 recebidos). Aqui não há soma: cada número digitado pelo estoquista
-- na Entrega (gn_recebimentos.nota_numero) tem que aparecer no campo `nf` de alguma nota das
-- Entradas da loja (gn_lojas.all_data.entradasAll, qualquer semana).
--
-- Comparação só por dígitos, sem zero à esquerda ("000.035.525" = "35525": ponto, vírgula
-- e espaço são do número; traço e barra separam notas). Um campo com
-- duas notas ("3687953-1241005") vira duas. Número com menos de 3 dígitos significativos
-- ("000001", "1") não é nota — é placeholder de quem não usou "Chegou sem nota" — e fica fora
-- (a Entrega passa a recusar esse número). Recebimento marcado SEM NOTA grava número nulo e
-- também fica fora: é cobrado como "pendente de documento", não aqui.
--
-- Por enquanto é só AVISO (Lojas › Entradas e Painel › Atenção). Não trava nada.
-- p_lojas: {"<chave de gn_lojas.loja>": "<loja_slug>"} — o mapa vem de GN_LOJAS no app,
-- assim o banco não precisa de uma cópia da lista de lojas.
create or replace function public.gn_nf_notas_faltando(p_lojas jsonb, p_desde date default '2026-11-23')
returns table(loja text, loja_slug text, fornecedor text, numero text, nota_digitada text,
              nota_valor numeric, recebido numeric, itens integer, recebido_em date)
language sql stable
as $$
  with mapa as (
    select key as loja, value as slug from jsonb_each_text(coalesce(p_lojas, '{}'::jsonb))
  ),
  lancadas as (
    select distinct m.slug, ltrim(t, '0') as num
      from mapa m
      join gn_lojas l on l.loja = m.loja
      cross join lateral jsonb_each(coalesce(l.all_data->'entradasAll', '{}'::jsonb)) b(k, v)
      cross join lateral jsonb_array_elements(case when jsonb_typeof(b.v) = 'array' then b.v else '[]'::jsonb end) e
      cross join lateral regexp_split_to_table(regexp_replace(coalesce(e->>'nf', ''), '[.,[:space:]]', '', 'g'), '\D+') t
     where length(ltrim(t, '0')) >= 3
  ),
  rec as (
    select m.loja, p.loja_slug,
           coalesce(nullif(trim(p.fornecedor_entregue), ''), p.fornecedor) as fornecedor,
           trim(r.nota_numero) as nota_digitada,
           max(r.nota_valor) as nota_valor,
           round(sum(coalesce(r.valor_recebido, p.valor_previsto, 0))::numeric, 2) as recebido,
           count(*)::int as itens,
           min((r.validado_em at time zone 'America/Sao_Paulo')::date) as recebido_em
      from gn_recebimentos r
      join gn_provisoes p on p.id = r.provisao_id
      join mapa m on m.slug = p.loja_slug
     where r.validado_em >= (p_desde::timestamp at time zone 'America/Sao_Paulo')
       and coalesce(r.qtd_recebida, 0) > 0
       and coalesce(trim(r.nota_numero), '') <> ''
     group by 1, 2, 3, 4
  )
  select rec.loja, rec.loja_slug, rec.fornecedor, ltrim(t, '0'), rec.nota_digitada,
         rec.nota_valor, rec.recebido, rec.itens, rec.recebido_em
    from rec
    cross join lateral regexp_split_to_table(regexp_replace(rec.nota_digitada, '[.,[:space:]]', '', 'g'), '\D+') t
   where length(ltrim(t, '0')) >= 3
     and not exists (select 1 from lancadas la where la.slug = rec.loja_slug and la.num = ltrim(t, '0'))
   order by rec.loja, rec.recebido_em, rec.fornecedor;
$$;
grant execute on function public.gn_nf_notas_faltando(jsonb, date) to anon, authenticated;

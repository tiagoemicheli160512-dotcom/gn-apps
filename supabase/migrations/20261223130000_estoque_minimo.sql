-- 📉 Estoque mínimo por loja (23/12/2026, pedido do dono; prévia aprovada por ele no mesmo dia).
-- SÓ LEITURA: devolve, por loja, as 7 últimas contagens oficiais (1ª de seg a qua com 100+ itens,
-- mesma regra do gnEstoque.contagemOficial) e o que entrou entre elas (Entrega − devolução ao
-- fornecedor ± transferência), já na unidade-base da conversão. A conta do mínimo é pura, no app
-- (public/gn-estoque-minimo.js). Nada é gravado. Desfazer: drop function gn_estoque_minimo_dados.
create or replace function public.gn_estoque_minimo_dados(p_lojas jsonb, p_hoje date default (now() at time zone 'America/Sao_Paulo')::date)
returns jsonb language sql stable set search_path = public as $$
  with lj as materialized (
    select key as uk, value as slug from jsonb_each_text(p_lojas) where value <> 'maglia'
  ), of0 as (
    select r.loja_slug as slug, date_trunc('week', r.data_contagem)::date as sem, min(r.data_contagem) as dt
      from gn_contagens_resumo r join lj on lj.slug = r.loja_slug
     where r.itens >= 100 and r.data_contagem between p_hoje - 63 and p_hoje
       and extract(isodow from r.data_contagem) <= 3
     group by 1, 2
  ), ult as (select slug, max(sem) as u from of0 group by 1),
  oficial as materialized (
    select o.slug, o.sem, o.dt, 6 - ((u.u - o.sem) / 7) as ix from of0 o join ult u using (slug) where o.sem >= u.u - 42
  ), cat as materialized (
    select c.id, coalesce(c.origem_item_id, c.item_id) as item, upper(trim(c.produto)) as nome, upper(trim(c.und)) as und from gn_catalogo c
  ), cv as materialized (
    select item_id, base, por_und_catalogo as fc, por_und_contagem as fn, coalesce(entrada_lojas, false) as fora
      from gn_estoque_conversao where status in ('auto', 'confirmado') and por_und_catalogo > 0 and por_und_contagem > 0
  ), nm as materialized (
    select distinct on (coalesce(c.origem_item_id, c.item_id)) coalesce(c.origem_item_id, c.item_id) as item, trim(c.produto) as produto, c.fornecedor, c.grupo
      from gn_catalogo c order by 1, (c.regiao = 'RJ') desc, c.ativo desc
  ), k as materialized (
    select o.slug, o.ix, o.dt, cat.item, k.atual * cv.fn as q, k.criado_em
      from oficial o join gn_contagens_pedido k on k.loja_slug = o.slug and k.data_contagem = o.dt
      join cat on cat.id = k.catalogo_id join cv on cv.item_id = cat.item
     where k.atual is not null
  ), kq as (select slug, item, ix, sum(q) as q from k group by 1, 2, 3),
  kh as (select slug, dt, item, min(criado_em) as h from k group by 1, 2, 3),
  kf as (select slug, dt, max(criado_em) as h from k group by 1, 2),
  rec as (
    -- Confirmada no dia da contagem, antes de o item ser contado: já está na contagem.
    select x.slug, x.item, case when x.ch is not null then x.ch when x.ts < coalesce(kh.h, kf.h) then x.d - 1 else x.d end as d, x.q
      from (select p.loja_slug as slug, cat.item, r.chegou_em as ch, r.validado_em as ts,
                   (r.validado_em at time zone 'America/Sao_Paulo')::date as d, r.qtd_recebida * cv.fc as q
              from gn_recebimentos r join gn_provisoes p on p.id = r.provisao_id join lj on lj.slug = p.loja_slug
              join cat on cat.id = p.catalogo_id join cv on cv.item_id = cat.item
             where r.validado_em >= p_hoje - 64 and r.qtd_recebida > 0) x
      left join kh on kh.slug = x.slug and kh.dt = x.d and kh.item = x.item
      left join kf on kf.slug = x.slug and kf.dt = x.d
  ), chave as (select uk, slug, translate(upper(uk), 'ÁÃÇÉÊÍÓÚ_', 'AACEEIOU ') as n from lj),
  tr0 as materialized (
    select distinct on (t->>'id') upper(trim(t->>'insumo')) as nome, upper(coalesce(t->>'unidade', '')) as und,
           case when t->>'qtd' ~ '^\d+(\.\d+)?$' then (t->>'qtd')::numeric end as q,
           case when t->>'fator' ~ '^\d+(\.\d+)?$' then (t->>'fator')::numeric else 1 end as fator,
           ((t->>'data')::timestamptz at time zone 'America/Sao_Paulo')::date as d,
           translate(upper(t->>'origem'), 'ÁÃÇÉÊÍÓÚ_', 'AACEEIOU ') as de, translate(upper(t->>'destino'), 'ÁÃÇÉÊÍÓÚ_', 'AACEEIOU ') as para
      from gn_lojas g, jsonb_each(case when jsonb_typeof(g.all_data->'transferAll') = 'object' then g.all_data->'transferAll' else '{}' end) s,
           jsonb_array_elements(case when jsonb_typeof(s.value) = 'array' then s.value else '[]' end) t
     where t->>'data' ~ '^\d{4}-\d\d-\d\d' and left(t->>'data', 10) >= to_char(p_hoje - 64, 'YYYY-MM-DD')
     order by t->>'id'
  ), porn as (select distinct on (nome) nome, item, und from cat order by nome, item),
  tr as (
    select t.de, t.para, t.d, coalesce(n.item, v.item_id) as item,
           case when n.item is not null then (case when n.und = 'CX' and t.fator > 1 then t.q / t.fator else t.q end) * cv.fc
                else t.q * coalesce(v.fator, 1) end as q
      from tr0 t left join porn n on n.nome = t.nome
      left join gn_fichas_vinculos v on n.item is null and upper(trim(v.insumo)) = t.nome and v.tipo = 'catalogo' and v.status <> 'sem_vinculo'
      join cv on cv.item_id = coalesce(n.item, v.item_id)
     where t.q > 0
  ), dev as (
    select lj.slug, cat.item, ((x->>'ts')::timestamptz at time zone 'America/Sao_Paulo')::date as d, (x->>'qtd')::numeric * cv.fc as q
      from (select distinct on (x->>'id') s.key as uk, x
              from gn_lojas g, jsonb_each(case when jsonb_typeof(g.all_data->'devolucoesAll') = 'object' then g.all_data->'devolucoesAll' else '{}' end) s,
                   jsonb_array_elements(case when jsonb_typeof(s.value) = 'array' then s.value else '[]' end) x
             where x->>'recebida' = 'true' and coalesce(x->>'status', '') <> 'cancelado' and x->>'catalogo_id' is not null
               and x->>'ts' ~ '^\d{4}-' and x->>'qtd' ~ '^\d+(\.\d+)?$' order by x->>'id') y
      join lj on upper(lj.uk) = upper(y.uk) join cat on cat.id::text = y.x->>'catalogo_id' join cv on cv.item_id = cat.item
  ), mov as (
    select slug, item, d, q from rec
    union all select c.slug, tr.item, tr.d, tr.q from tr join chave c on c.n = tr.para
    union all select c.slug, tr.item, tr.d, -tr.q from tr join chave c on c.n = tr.de
    union all select slug, item, d, -q from dev
  ), jan as (select slug, ix, dt, lead(dt) over (partition by slug order by ix) as prox, lead(ix) over (partition by slug order by ix) as pix from oficial),
  me as (
    select m.slug, m.item, j.ix, sum(m.q) as q from mov m join jan j on j.slug = m.slug and m.d >= j.dt and (j.prox is null or m.d < j.prox) group by 1, 2, 3
  ), pend as (
    select p.loja_slug as slug, cat.item, sum(p.qtd_prevista * cv.fc) as q, min(p.data_entrega) as d
      from gn_provisoes p join ult on ult.slug = p.loja_slug join cat on cat.id = p.catalogo_id join cv on cv.item_id = cat.item
     where p.status in ('AGUARDANDO', 'SEM_CONFIRMACAO') and p.exclusao_solicitada_em is null and p.data_entrega >= ult.u group by 1, 2
  ), kv as (
    select slug, item, jsonb_build_array(round(max(q) filter (where ix = 0)::numeric, 4), round(max(q) filter (where ix = 1)::numeric, 4), round(max(q) filter (where ix = 2)::numeric, 4), round(max(q) filter (where ix = 3)::numeric, 4), round(max(q) filter (where ix = 4)::numeric, 4), round(max(q) filter (where ix = 5)::numeric, 4), round(max(q) filter (where ix = 6)::numeric, 4)) as a from kq group by 1, 2
  ), mv as (
    select slug, item, jsonb_build_array(round(coalesce(max(q) filter (where ix = 0), 0)::numeric, 4), round(coalesce(max(q) filter (where ix = 1), 0)::numeric, 4), round(coalesce(max(q) filter (where ix = 2), 0)::numeric, 4), round(coalesce(max(q) filter (where ix = 3), 0)::numeric, 4), round(coalesce(max(q) filter (where ix = 4), 0)::numeric, 4), round(coalesce(max(q) filter (where ix = 5), 0)::numeric, 4), round(coalesce(max(q) filter (where ix = 6), 0)::numeric, 4)) as a from me group by 1, 2
  ), linhas as (
    select kv.slug, jsonb_agg(jsonb_build_array(kv.item, kv.a, coalesce(mv.a, '[0,0,0,0,0,0,0]'::jsonb), round(p.q::numeric, 4), p.d) order by kv.item) as it
      from kv left join mv on mv.slug = kv.slug and mv.item = kv.item left join pend p on p.slug = kv.slug and p.item = kv.item group by 1
  ), ritmo as (
    select extract(isodow from v.data)::int as dow, avg(x.q) as m
      from gn_vendidos_diario v join lj on lj.uk = v.loja
      cross join lateral (select sum((e.value->>'q')::numeric) as q from jsonb_each(case when jsonb_typeof(v.itens) = 'object' then v.itens else '{}' end) e
                           where e.value->>'q' ~ '^\d+(\.\d+)?$') x
     where v.data between date_trunc('week', p_hoje)::date - 28 and date_trunc('week', p_hoje)::date - 1 and x.q > 0 group by 1
  ), forn as (
    select p.fornecedor, percentile_disc(0.8) within group (order by p.data_entrega - e.semana_inicio) as k, count(*) as n
      from gn_provisoes p join gn_pedidos e on e.id = p.pedido_id
     where e.regiao = 'RJ' and p.data_entrega between p_hoje - 49 and p_hoje + 7 and p.data_entrega - e.semana_inicio between 0 and 20 and p.fornecedor is not null group by 1
  )
  select jsonb_build_object('hoje', p_hoje,
    'ritmo', (select jsonb_agg(m order by dow) from ritmo),
    'forn', coalesce((select jsonb_object_agg(fornecedor, jsonb_build_array(k, n)) from forn), '{}'::jsonb),
    'cat', coalesce((select jsonb_object_agg(nm.item, jsonb_build_array(nm.produto, nm.fornecedor, nm.grupo, cv.base, cv.fn, cv.fora)) from nm join cv on cv.item_id = nm.item
                      where nm.item in (select item from kq)), '{}'::jsonb),
    'lojas', coalesce((select jsonb_object_agg(lj.uk, jsonb_build_object('dts',
        (select jsonb_agg(o.dt order by g) from generate_series(0, 6) g left join oficial o on o.slug = lj.slug and o.ix = g), 'it', l.it))
        from lj join linhas l on l.slug = lj.slug), '{}'::jsonb));
$$;
grant execute on function public.gn_estoque_minimo_dados(jsonb, date) to anon, authenticated;

-- Compra por fora no Estoque inteligente (06/12/2026: o flocão "é comprado por fora mesmo,
-- tem que dar entrada manual").
--
-- O motor do Estoque só conhecia entrada pela aba Entrega do Lojas (gn_recebimentos, o que
-- veio do Pedido). Item comprado fora do Pedido não tinha entrada nenhuma e ficava negativo
-- toda semana. A loja já lança essas compras em Lojas › Entradas (gn_lojas.all_data.entradasAll),
-- então o motor passa a ler de lá — mas SÓ dos itens marcados aqui: o resto das notas do
-- Entradas é a NF do que já entrou pela Entrega, e somar tudo dobraria a entrada.

alter table public.gn_estoque_conversao add column if not exists entrada_lojas boolean not null default false;
comment on column public.gn_estoque_conversao.entrada_lojas is
  'Compra por fora: a entrada deste item no Estoque vem da nota lançada no Lojas › Entradas (não do Pedido/Entrega). Só marcar item que NUNCA vem pelo Pedido, senão a entrada conta duas vezes.';

-- Entradas do Lojas de uma loja entre duas datas (pela data da nota), sem foto nem anexo.
-- entradasAll é guardado por "LOJA|segunda" (segunda da semana da dataNF); lê só as chaves
-- da loja cuja segunda cai na janela. STABLE pra poder ser chamada por GET (/rpc/...?p_loja=).
create or replace function public.gn_estoque_entradas_lojas(p_loja text, p_de date, p_ate date)
returns table (id text, insumo text, qtd numeric, fator numeric, data_nf date, nf text)
language sql stable security definer set search_path to 'public' as $function$
  select e->>'id', upper(trim(e->>'insumo')),
         case when (e->>'qtd') ~ '^-?[0-9]+(\.[0-9]+)?$' then (e->>'qtd')::numeric end,
         case when (e->>'fator') ~ '^[0-9]+(\.[0-9]+)?$' then (e->>'fator')::numeric end,
         (e->>'dataNF')::date, e->>'nf'
  from gn_lojas l,
       jsonb_each(coalesce(l.all_data->'entradasAll', '{}'::jsonb)) as kv(k, v),
       jsonb_array_elements(case when jsonb_typeof(kv.v) = 'array' then kv.v else '[]'::jsonb end) as e
  where upper(l.loja) = upper(p_loja)
    and split_part(kv.k, '|', 1) = l.loja
    and split_part(kv.k, '|', 2) ~ '^\d{4}-\d{2}-\d{2}$'
    and split_part(kv.k, '|', 2)::date between p_de - 6 and p_ate
    and (e->>'dataNF') ~ '^\d{4}-\d{2}-\d{2}$'
    and (e->>'dataNF')::date between p_de and p_ate
$function$;

grant execute on function public.gn_estoque_entradas_lojas(text, date, date) to anon, authenticated;

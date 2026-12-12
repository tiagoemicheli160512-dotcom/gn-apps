-- gn_nf_semana_notas: o que compõe o "recebido" de UMA loja numa semana do gn_nf_semana, nota a
-- nota (12/12/2026). A trava de NF por semana mostrava só "recebido R$ X · NF lançada R$ 0" e a loja
-- não sabia o que lançar (Itaquera: "lançamos as notas e não aparece" — as 9 notas estavam na semana
-- atual, a cobrada tinha só petiscos sem número de nota). Com isto a trava do Lojas mostra cada
-- número digitado na Entrega e onde ele está nas Entradas: na semana certa, lançado com data de outra
-- semana, ou não lançado; e quanto chegou sem número de nota. Mesma semana e mesmas liberações do
-- gn_nf_semana (manter os dois iguais). Só leitura.
create or replace function public.gn_nf_semana_notas(p_slug text, p_semana date)
returns table(fornecedor text, nota_digitada text, valor numeric, itens integer, recebido_em date)
language sql stable
as $$
  select coalesce(nullif(trim(p.fornecedor_entregue), ''), p.fornecedor),
         nullif(trim(coalesce(r.nota_numero, '')), ''),
         round(sum(coalesce(r.valor_recebido, p.valor_previsto, 0))::numeric, 2),
         count(*)::int,
         min(coalesce(r.chegou_em,
                      least((r.validado_em at time zone 'America/Sao_Paulo')::date,
                            coalesce(p.data_entrega, (r.validado_em at time zone 'America/Sao_Paulo')::date))))
    from gn_recebimentos r join gn_provisoes p on p.id = r.provisao_id
   where p.loja_slug = p_slug
     and r.validado_em >= (p_semana::timestamp at time zone 'America/Sao_Paulo')
     and coalesce(r.chegou_em,
                  least((r.validado_em at time zone 'America/Sao_Paulo')::date,
                        coalesce(p.data_entrega, (r.validado_em at time zone 'America/Sao_Paulo')::date)))
         between p_semana and p_semana + 6
     and coalesce(r.qtd_recebida, 0) > 0
     and not exists (select 1 from gn_nf_liberacoes lb where lb.loja_slug = p.loja_slug and lb.semana = p_semana)
   group by 1, 2
   order by 5, 1;
$$;
grant execute on function public.gn_nf_semana_notas(text, date) to anon, authenticated;

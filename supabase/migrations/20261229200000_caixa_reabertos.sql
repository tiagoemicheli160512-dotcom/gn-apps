-- Caixa reaberto com vários lançamentos apagados (29/12/2026, pedido do Tiago). Só lê o gn_historico.
-- Conta o que já estava no caixa ANTES de reabrir e foi apagado depois: o que a loja relança e apaga de novo não entra.
-- Só com crachá de mestre. VOLATILE porque conferir o crachá renova o uso dele (como STABLE a API devolve 405).
create or replace function public.gn_caixa_reabertos(p_token uuid, p_dias int default 7, p_minimo int default 5)
returns table (id uuid, loja text, data date, turno text, status text, reaberto_em timestamptz, reaberto_por text, apagado_por text,
               n int, comprovantes numeric, despesas numeric, agora numeric, sistema numeric, ultimo timestamptz)
language plpgsql volatile security definer set search_path to 'public' as $f$
#variable_conflict use_column
begin
  if lower((_gn_sessao_usuario(p_token)).cargo) is distinct from 'mestre' then raise exception 'Só mestre vê os caixas reabertos.' using errcode = '42501'; end if;
  return query
  with r as (
    select distinct on (h.chave) h.chave, h.em, h.quem from gn_historico h
     where h.tabela = 'gn_caixa_fechamento' and h.op = 'U' and h.em >= now() - make_interval(days => least(greatest(p_dias, 1), 31))
       and h.mudou @> '[{"p":"status","a":"FECHADO","d":"ABERTO"}]'
     order by h.chave, h.em),
  d as (
    select r.chave, count(*)::int n, max(h.em) ultimo, string_agg(distinct nullif(btrim(h.quem), ''), ', ') quem,
           coalesce(sum((m->'a'->>'valor')::numeric) filter (where h.tabela = 'gn_caixa_comprovante'), 0) comp,
           coalesce(sum((m->'a'->>'valor')::numeric) filter (where h.tabela = 'gn_caixa_despesa'), 0) desp
      from r join gn_historico h on h.op = 'D' and h.tabela in ('gn_caixa_comprovante', 'gn_caixa_despesa') and h.em >= r.em and h.ctx->>'fechamento_id' = r.chave
             cross join lateral (select h.mudou->0) x(m)
     where (m->'a'->>'criado_em')::timestamptz < r.em group by r.chave)
  select f.id, f.loja, f.data::date, f.turno::text, f.status::text, r.em, r.quem, d.quem, d.n, d.comp, d.desp,
         coalesce((select sum(c.valor) from gn_caixa_comprovante c where c.fechamento_id = f.id), 0), f.total_sistema::numeric, d.ultimo
    from d join r on r.chave = d.chave join gn_caixa_fechamento f on f.id::text = d.chave
   where d.n >= greatest(p_minimo, 1) order by d.ultimo desc;
end $f$;
revoke all on function public.gn_caixa_reabertos(uuid, int, int) from public;
grant execute on function public.gn_caixa_reabertos(uuid, int, int) to anon, authenticated;
notify pgrst, 'reload schema';

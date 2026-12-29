-- Conferência do hortifruti pela loja (29/12/2026, pedido do dono): o que veio, item a item, sem depender de o Pedido ser confirmado.
-- Uma linha por pedido × loja. itens = [{c: catalogo_id, p: pedido na hora, q: veio, v: 's' certo | 'd' diferente | 'n' não veio, m: motivo}].
create table if not exists public.gn_horti_conferencia (
  id uuid primary key default gen_random_uuid(),
  pedido_id uuid not null references public.gn_pedidos(id) on delete cascade,
  loja_slug text not null,
  itens jsonb not null check (jsonb_typeof(itens) = 'array' and jsonb_array_length(itens) between 1 and 80),
  por text,
  conferido_em timestamptz not null,
  criado_em timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  unique (pedido_id, loja_slug)
);
alter table public.gn_horti_conferencia enable row level security;
drop policy if exists gn_horti_conferencia_ler on public.gn_horti_conferencia;
create policy gn_horti_conferencia_ler on public.gn_horti_conferencia for select to anon, authenticated using (true);
revoke all on public.gn_horti_conferencia from anon, authenticated;
grant select on public.gn_horti_conferencia to anon, authenticated;

alter table public.gn_alertas_compras drop constraint if exists gn_alertas_compras_tipo_check;
alter table public.gn_alertas_compras add constraint gn_alertas_compras_tipo_check check (tipo in ('urgencia', 'finalizado', 'hortifruti', 'horti_conf'));

-- Só grava item que está no pedido daquela loja. O envio pode chegar depois (fila sem internet): conferência mais nova não é coberta por
-- uma mais velha, e repetir o mesmo envio não muda nada nem avisa de novo.
create or replace function public.gn_horti_conferir(p_pedido uuid, p_slug text, p_loja text, p_itens jsonb, p_por text, p_em timestamptz)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_dia date; v_itens jsonb; v_ant record; v_n int; v_det text; v_em timestamptz := least(coalesce(p_em, now()), now());
begin
  select data_pedido into v_dia from gn_pedidos where id = p_pedido and regiao in ('HORTIFRUTI', 'HORTIFRUTI_SP');
  if v_dia is null then return jsonb_build_object('erro', 'Pedido de hortifruti não encontrado.'); end if;
  if p_slug = 'maglia' or v_dia < (now() at time zone 'America/Sao_Paulo')::date - 21 then return jsonb_build_object('erro', 'Pedido fora do prazo de conferência.'); end if;
  if jsonb_typeof(p_itens) is distinct from 'array' then return jsonb_build_object('erro', 'Conferência vazia.'); end if;
  if exists (select 1 from jsonb_to_recordset(p_itens) x(c uuid, q numeric, v text)
              where x.v is null or x.v not in ('s', 'd', 'n') or x.q is null or x.q < 0 or x.q >= 100000 or (x.v = 'n' and x.q <> 0)) then
    return jsonb_build_object('erro', 'Confira as quantidades.');
  end if;
  select jsonb_agg(jsonb_strip_nulls(jsonb_build_object('c', x.c, 'p', x.p, 'q', x.q, 'v', x.v, 'm', nullif(left(btrim(coalesce(x.m, '')), 60), ''))) order by k.produto),
         count(*) filter (where x.v <> 's'),
         string_agg(k.produto || case when x.v = 'n' then ': não veio' else ': veio ' || trim_scale(x.q) || ' de ' || coalesce(trim_scale(x.p)::text, '?') || ' ' || coalesce(k.und, '') || coalesce(' (' || lower(x.m) || ')', '') end, '; ' order by k.produto) filter (where x.v <> 's')
    into v_itens, v_n, v_det
    from (select distinct on (c) * from jsonb_to_recordset(p_itens) y(c uuid, p numeric, q numeric, v text, m text)) x
    join gn_pedido_itens i on i.pedido_id = p_pedido and i.loja_slug = p_slug and i.catalogo_id = x.c
    join gn_catalogo k on k.id = x.c;
  if v_itens is null then return jsonb_build_object('erro', 'Nenhum destes itens está no pedido da loja.'); end if;
  perform pg_advisory_xact_lock(hashtext('horti_conf'), hashtext(p_pedido::text || p_slug));
  select itens, conferido_em into v_ant from gn_horti_conferencia where pedido_id = p_pedido and loja_slug = p_slug;
  if found and (v_ant.conferido_em > v_em or v_ant.itens = v_itens) then return jsonb_build_object('ok', true, 'mudou', false); end if;
  insert into gn_horti_conferencia (pedido_id, loja_slug, itens, por, conferido_em) values (p_pedido, p_slug, v_itens, left(btrim(p_por), 80), v_em)
  on conflict (pedido_id, loja_slug) do update set itens = excluded.itens, por = excluded.por, conferido_em = excluded.conferido_em, atualizado_em = now();
  if v_n > 0 then
    insert into gn_alertas_compras (loja, tipo, qtd_itens, detalhes, criado_por)
    values (left(p_loja, 60), 'horti_conf', v_n, left('Hortifruti ' || to_char(v_dia, 'DD/MM') || ': ' || v_det, 600), left(btrim(p_por), 80));
  end if;
  return jsonb_build_object('ok', true, 'mudou', true, 'diferentes', v_n);
end $$;
revoke all on function public.gn_horti_conferir(uuid, text, text, jsonb, text, timestamptz) from public;
grant execute on function public.gn_horti_conferir(uuid, text, text, jsonb, text, timestamptz) to anon, authenticated;

-- Histórico: correção de conferência fica anotada.
do $$
declare d text := pg_get_functiondef('public._gn_hist_ligar(boolean)'::regprocedure);
begin
  if position('gn_horti_conferencia' in d) = 0 then
    if position('''gn_recebimentos'', ' in d) = 0 then raise exception 'lista não encontrada em _gn_hist_ligar'; end if;
    execute replace(d, '''gn_recebimentos'', ', '''gn_recebimentos'', ''gn_horti_conferencia'', ');
  end if;
end $$;
drop trigger if exists gn_historico on public.gn_horti_conferencia;
create trigger gn_historico after update or delete on public.gn_horti_conferencia for each row execute function public._gn_hist_trg();
notify pgrst, 'reload schema';

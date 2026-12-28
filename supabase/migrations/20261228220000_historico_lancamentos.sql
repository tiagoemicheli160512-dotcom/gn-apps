-- Histórico de lançamentos (pedido do dono, 28/12/2026: "não correr o risco de ficar apagando informação").
-- O banco anota sozinho o que MUDOU ou foi APAGADO em caixa, entrega, contagem, pedido, vendidos, notas,
-- gorjetas, check-list e carnes: o que era, o que virou, quando e, quando dá para saber, quem.
--   · linha nova não é anotada (ela mesma é a prova); se for apagada depois, a cópia inteira fica aqui;
--   · nas linhas grandes (gn_lojas etc.) só vão os pedaços que mudaram, com o caminho;
--   · NUNCA impede a gravação: erro no histórico vira aviso e o lançamento segue.
-- Guarda 90 dias (limpeza diária). Fechada para a chave pública; o mestre lê por gn_historico_listar.
-- Desfazer: select public._gn_hist_ligar(false);
create table if not exists public.gn_historico (
  id bigint generated always as identity primary key,
  em timestamptz not null default clock_timestamp(),
  tabela text not null, chave text not null, loja text, op text not null check (op in ('U', 'D')),
  quem text, aparelho text, ctx jsonb, mudou jsonb not null, perda boolean not null default false
);
create index if not exists gn_historico_loja on public.gn_historico (loja, em desc);
create index if not exists gn_historico_chave on public.gn_historico (tabela, chave, em desc);
create index if not exists gn_historico_perda on public.gn_historico (id desc) where perda;
create index if not exists gn_historico_em on public.gn_historico using brin (em);
alter table public.gn_historico enable row level security;
revoke all on public.gn_historico from public;

-- Foto guardada como texto não entra: ocuparia megabytes a cada gravação.
create or replace function public._gn_hist_valor(v jsonb) returns jsonb language sql immutable set search_path = public as $$
  select case when jsonb_typeof(v) = 'string' and length(v #>> '{}') > 3000 then to_jsonb('(texto longo ou foto: ' || length(v #>> '{}') / 1024 || ' KB)') else v end
$$;

-- Nome do item de uma lista, para o histórico dizer QUAL nota ou funcionário mudou.
create or replace function public._gn_hist_nome(e jsonb) returns text language sql immutable set search_path = public as $$
  select left(coalesce(nullif(e->>'insumo', ''), nullif(e->>'nome', ''), nullif(e->>'desc', ''), nullif(e->>'descricao', ''), ''), 60)
         || coalesce(' · nota ' || nullif(e->>'nf', ''), '') || ' '
$$;

-- "Pode ser perda": apagado, texto que ficou vazio, número que virou zero ou caiu pela metade.
-- Campo de controle (começa com _) e estoque calculado que só baixou não contam.
create or replace function public._gn_hist_perda(p_tabela text, m jsonb) returns boolean language sql immutable set search_path = public as $$
  select exists (select 1 from jsonb_array_elements(m) x cross join lateral (select x->>'a' a, coalesce(x->>'d', '') d, x->>'p' p) v
    where coalesce(v.a, '') not in ('', '0', 'false', '[]', '{}') and jsonb_typeof(x->'a') <> 'boolean' and v.a !~ '^0+([.]0+)?$' and v.p !~ ' › _[^›]*$' and v.p !~ '(rev5x2|autoEntEm|_em|_ts|Base64)$'
      and (v.d in ('', '0', '[]', '{}') or v.d ~ '^0+([.]0+)?$'
           or (p_tabela <> 'gn_pedido_itens' and v.p !~ 'estIniAll|pedidoAll' and v.a ~ '^[0-9]+([.][0-9]+)?$' and v.d ~ '^[0-9]+([.][0-9]+)?$'
               and length(v.a) < 13 and v.d::numeric <= v.a::numeric / 2)))
$$;

-- Diferença entre dois JSON: [{"p": caminho, "a": antes, "d": depois}]. Lista com `id` casa pelo id;
-- sem id e do mesmo tamanho, pela posição (dias da semana); senão, pelo conteúdo.
create or replace function public._gn_hist_dif(a jsonb, b jsonb, p text default '', nivel int default 0)
returns jsonb language plpgsql immutable set search_path = public as $$
declare r record; o jsonb := '[]'; ta text := jsonb_typeof(a); tb text := jsonb_typeof(b); ids boolean := false;
begin
  if a is not distinct from b then return o; end if;
  if ta = 'object' and tb = 'object' and nivel < 8 then
    for r in select coalesce(x.key, y.key) k, x.value va, y.value vb from jsonb_each(a) x full join jsonb_each(b) y on x.key = y.key
              where x.value is distinct from y.value loop
      o := o || _gn_hist_dif(r.va, r.vb, case when p = '' then r.k else p || ' › ' || r.k end, nivel + 1);
    end loop;
    return o;
  end if;
  if ta = 'array' and tb = 'array' and nivel < 8 then
    select coalesce(bool_and(jsonb_typeof(e) = 'object' and e ? 'id'), true) and count(*) > 0 into ids
      from (select jsonb_array_elements(a) e union all select jsonb_array_elements(b)) t;
    if ids then
      select count(*) = count(distinct e->>'id') into ids from jsonb_array_elements(a) e;
      if ids then select count(*) = count(distinct e->>'id') into ids from jsonb_array_elements(b) e; end if;
    end if;
    if ids then
      for r in select coalesce(x.e->>'id', y.e->>'id') k, x.e va, y.e vb
                 from jsonb_array_elements(a) x(e) full join jsonb_array_elements(b) y(e) on x.e->>'id' = y.e->>'id'
                where x.e is distinct from y.e loop
        o := o || _gn_hist_dif(r.va, r.vb, p || ' › ' || _gn_hist_nome(coalesce(r.vb, r.va)) || '#' || r.k, nivel + 1);
      end loop;
    elsif jsonb_array_length(a) = jsonb_array_length(b) then
      for r in select x.n k, x.e va, y.e vb from jsonb_array_elements(a) with ordinality x(e, n) join jsonb_array_elements(b) with ordinality y(e, n) using (n) where x.e is distinct from y.e loop
        o := o || _gn_hist_dif(r.va, r.vb, p || ' › ' || r.k || 'º', nivel + 1);
      end loop;
    else
      for r in select e from (select jsonb_array_elements(a) e except all select jsonb_array_elements(b)) t loop
        o := o || jsonb_build_array(jsonb_build_object('p', p, 'a', _gn_hist_valor(r.e), 'd', null));
      end loop;
      for r in select e from (select jsonb_array_elements(b) e except all select jsonb_array_elements(a)) t loop
        o := o || jsonb_build_array(jsonb_build_object('p', p, 'a', null, 'd', _gn_hist_valor(r.e)));
      end loop;
    end if;
    return o;
  end if;
  return jsonb_build_array(jsonb_build_object('p', p, 'a', _gn_hist_valor(a), 'd', _gn_hist_valor(b)));
end $$;

create or replace function public._gn_hist_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare a jsonb; b jsonb; j jsonb; m jsonb; h jsonb; c jsonb; v_loja text; v_ap text;
begin
  begin
    a := to_jsonb(old) - '{rev,updated_at,atualizado_em,log}'::text[];
    if tg_op = 'UPDATE' then
      b := to_jsonb(new) - '{rev,updated_at,atualizado_em,log}'::text[];
      if a - 'updated_by' = b - 'updated_by' then return null; end if;
      m := _gn_hist_dif(a - 'updated_by', b - 'updated_by');
      if m = '[]' then return null; end if;
    else
      select jsonb_build_array(jsonb_build_object('p', '', 'a', jsonb_object_agg(key, _gn_hist_valor(value)), 'd', null)) into m from jsonb_each(a);
    end if;
    j := coalesce(b, a);
    select jsonb_object_agg(key, value) into c from jsonb_each(j)
     where key in ('data', 'turno', 'fechamento_id', 'pedido_id', 'provisao_id', 'catalogo_id', 'fornecedor', 'data_operacao', 'semana_inicio', 'data_contagem', 'data_entrega') and value <> 'null';
    v_loja := coalesce(j->>'loja', j->>'loja_slug');
    if v_loja is null and j->>'fechamento_id' is not null then
      select f.loja, coalesce(c, '{}') || jsonb_build_object('data', f.data, 'turno', f.turno) into v_loja, c from gn_caixa_fechamento f where f.id = (j->>'fechamento_id')::uuid;
    elsif v_loja is null and j->>'provisao_id' is not null then
      select p.loja_slug, coalesce(c, '{}') || jsonb_build_object('catalogo_id', p.catalogo_id, 'fornecedor', p.fornecedor) into v_loja, c from gn_provisoes p where p.id = (j->>'provisao_id')::uuid;
    end if;
    -- Aparelho = código curto do endereço + navegador: serve para dizer "foi o mesmo aparelho", sem guardar o endereço.
    begin
      h := nullif(current_setting('request.headers', true), '')::jsonb;
      v_ap := left(md5(coalesce(h->>'cf-connecting-ip', h->>'x-forwarded-for', '') || coalesce(h->>'user-agent', '')), 6)
              || case when h->>'user-agent' ~* 'iphone|ipad' then ' iPhone' when h->>'user-agent' ~* 'android' then ' Android' else ' Computador' end;
    exception when others then v_ap := null; end;
    insert into gn_historico (tabela, chave, loja, op, quem, aparelho, ctx, mudou, perda)
    values (tg_table_name, coalesce(j->>'id', concat_ws('|', j->>'loja', j->>'data')), v_loja, left(tg_op, 1),
            case when tg_op = 'UPDATE' then j->>'updated_by' end, case when h is not null then v_ap end, c, m, tg_op = 'DELETE' or _gn_hist_perda(tg_table_name, m));
  exception when others then
    raise warning 'historico (%): %', tg_table_name, sqlerrm;
  end;
  return null;
end $$;

create or replace function public._gn_hist_ligar(p_ligar boolean) returns int
language plpgsql set search_path = public as $$
declare t text; n int := 0;
begin
  foreach t in array array['gn_lojas', 'gn_comissoes', 'checklist_diario', 'checklist_carnes', 'gn_contagens_pedido', 'gn_pedido_itens',
      'gn_provisoes', 'gn_recebimentos', 'gn_vendidos_diario', 'gn_caixa_fechamento', 'gn_caixa_comprovante', 'gn_caixa_despesa',
      'gn_caixa_suprimento', 'gn_caixa_cancelamento', 'gn_caixa_transferencia', 'gn_caixa_gorjeta'] loop
    if to_regclass('public.' || t) is null then continue; end if;
    execute format('drop trigger if exists gn_historico on public.%I', t);
    if p_ligar then execute format('create trigger gn_historico after update or delete on public.%I for each row execute function public._gn_hist_trg()', t); end if;
    n := n + 1;
  end loop;
  return n;
end $$;

create or replace function public._gn_hist_limpar() returns int language sql set search_path = public as $$
  with x as (delete from gn_historico where em < now() - interval '90 days' returning 1) select count(*)::int from x
$$;

-- p_lojas = todos os nomes da loja (BANGU, bangu, Bangu); nulo = rede. p_antes = id da última linha já mostrada.
create or replace function public.gn_historico_listar(p_token uuid, p_de timestamptz, p_ate timestamptz, p_lojas text[] default null,
    p_tabelas text[] default null, p_texto text default null, p_antes bigint default null, p_so_perda boolean default false)
returns table (id bigint, em timestamptz, tabela text, loja text, op text, quem text, aparelho text, ctx jsonb, produto text, mudou jsonb, perda boolean)
language plpgsql stable security definer set search_path = public as $$
#variable_conflict use_column
begin
  if lower((_gn_sessao_usuario(p_token)).cargo) <> 'mestre' then raise exception 'Só mestre vê o histórico.' using errcode = '42501'; end if;
  return query
    select h.id, h.em, h.tabela, h.loja, h.op, h.quem, h.aparelho, h.ctx, k.produto, h.mudou, h.perda
      from gn_historico h left join gn_catalogo k on k.id = (h.ctx->>'catalogo_id')::uuid
     where h.em >= p_de and h.em < p_ate and (p_lojas is null or h.loja = any (p_lojas)) and (p_tabelas is null or h.tabela = any (p_tabelas))
       and (p_antes is null or h.id < p_antes) and (not p_so_perda or h.perda)
       and (coalesce(btrim(p_texto), '') = '' or strpos(lower(concat_ws(' ', k.produto, h.quem, h.ctx::text, h.mudou::text)), lower(btrim(p_texto))) > 0)
     order by h.id desc limit 100;
end $$;
revoke all on function public._gn_hist_trg(), public._gn_hist_ligar(boolean), public._gn_hist_limpar(),
  public.gn_historico_listar(uuid, timestamptz, timestamptz, text[], text[], text, bigint, boolean) from public;
do $$ begin
  revoke all on public.gn_historico from anon, authenticated;
  revoke all on function public._gn_hist_trg(), public._gn_hist_ligar(boolean), public._gn_hist_limpar() from anon, authenticated;
  grant execute on function public.gn_historico_listar(uuid, timestamptz, timestamptz, text[], text[], text, bigint, boolean) to anon, authenticated;
exception when undefined_object then null; end $$;

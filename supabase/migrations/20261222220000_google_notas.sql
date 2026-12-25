-- ⭐ Notas do Google coladas pelo mestre no Painel (22/12/2026). Pedido do dono; ele viu a prévia e
-- escolheu "Montar assim". Vai ao banco só com o "Aplicar e publicar" dele, ANTES do app novo.
-- Só ACRESCENTA: três tabelas novas e três funções; nada existente muda. Tabelas fechadas para a
-- chave pública (RLS sem política + revoke), como gn_foco_registros: só pelas funções, que conferem
-- o crachá (_gn_sessao_usuario). Grava só cargo mestre. Lê: gerente e sub a própria loja; mestre e
-- supervisor todas. Ponto marcado "só mestre" (so = true) e o recado geral não saem do banco para
-- mais ninguém: a loja recebe apenas quantos ficaram de fora (ocultas).
-- O texto colado não é guardado; só nota, total, novas e os pontos conferidos.
-- Desfazer tudo: drop das 3 funções e das 3 tabelas (o app volta a mostrar só o link do Maps).
-- Teste num Postgres descartável: tests/sql/foco_base.sql, esta migração, tests/sql/google_notas_teste.sql.
create table if not exists public.gn_google_notas (
  loja text not null, data date not null,
  nota numeric(2,1) not null check (nota between 1 and 5),
  total integer check (total >= 0), novas integer check (novas >= 0),
  pontos jsonb not null default '[]'::jsonb check (jsonb_typeof(pontos) = 'array'),
  gravado_por integer not null, gravado_nome text not null, gravado_em timestamptz not null default now(),
  primary key (loja, data));
create table if not exists public.gn_google_resumos (
  data date primary key, geral text not null check (char_length(geral) <= 1000),
  gravado_nome text not null, gravado_em timestamptz not null default now());
-- Cada gravação é um lote; guarda como a linha estava ANTES (null = não existia).
create table if not exists public.gn_google_notas_hist (
  id bigint generated always as identity primary key, lote uuid not null, tipo text not null check (tipo in ('nota','geral')),
  loja text, data date not null, antes jsonb, por integer not null, nome text not null,
  em timestamptz not null default now(), desfeito_em timestamptz);
create index if not exists gn_google_notas_hist_lote_idx on public.gn_google_notas_hist (lote);
alter table public.gn_google_notas enable row level security;
alter table public.gn_google_resumos enable row level security;
alter table public.gn_google_notas_hist enable row level security;
revoke all on public.gn_google_notas, public.gn_google_resumos, public.gn_google_notas_hist from public, anon, authenticated;

-- p_itens: [{loja, nota, total, novas, pontos:[{e, data, texto, so}]}]. Tudo ou nada.
-- Loja que não veio não é tocada. Correção de uma loja = a mesma função com um item.
create or replace function public.gn_google_notas_salvar(p_token uuid, p_data date, p_itens jsonb, p_geral text default null)
 returns uuid language plpgsql security definer set search_path to 'public' as $f$
declare v_u gn_usuarios; v_lote uuid := gen_random_uuid(); x jsonb; v_loja text; v_pontos jsonb; v_g text := nullif(btrim(coalesce(p_geral, '')), '');
begin
  v_u := _gn_sessao_usuario(p_token);
  if lower(coalesce(v_u.cargo, '')) <> 'mestre' then raise exception 'Só mestre grava as notas do Google.' using errcode = '42501'; end if;
  if p_data is null or p_data > (now() at time zone 'America/Sao_Paulo')::date or p_data < date '2026-12-01' then raise exception 'Dia inválido.'; end if;
  if p_itens is null or jsonb_typeof(p_itens) <> 'array' or jsonb_array_length(p_itens) not between 1 and 30 then raise exception 'Nenhuma loja para salvar.'; end if;
  if (select count(*) <> count(distinct upper(btrim(i->>'loja'))) from jsonb_array_elements(p_itens) i) then raise exception 'Loja repetida.'; end if;
  for x in select * from jsonb_array_elements(p_itens) loop
    v_loja := upper(btrim(coalesce(x->>'loja', '')));
    -- Lista fixa (as chaves de gn-google-nota.js). Não dá para conferir em gn_usuarios: a Maglia não tem usuário ativo.
    if v_loja <> all (array['BANGU','CAXIAS','SÃO GONÇALO','NORTE SHOPPING','BOULEVARD','RANCHO','PEDREIRA','NOVA AMERICA','ITAQUERA','GUARULHOS','MAGLIA']) then raise exception 'Loja desconhecida: %', left(v_loja, 40); end if;
    if (x->>'nota') is null then raise exception 'Falta a nota de %.', v_loja; end if;
    if jsonb_typeof(coalesce(x->'pontos', '[]')) <> 'array' or jsonb_array_length(coalesce(x->'pontos', '[]')) > 20 then raise exception 'Avaliações demais em %.', v_loja; end if;
    select coalesce(jsonb_agg(jsonb_build_object('e', case when (p->>'e') ~ '^[1-5]$' then (p->>'e')::int end, 'data', (p->>'data')::date,
             'texto', left(btrim(coalesce(p->>'texto', '')), 400), 'so', coalesce((p->>'so')::boolean, true), 'ref', coalesce((p->>'ref')::boolean, false)) order by o), '[]')
      into v_pontos from jsonb_array_elements(coalesce(x->'pontos', '[]')) with ordinality t(p, o);
    insert into gn_google_notas_hist (lote, tipo, loja, data, antes, por, nome)
      values (v_lote, 'nota', v_loja, p_data, (select to_jsonb(n) from gn_google_notas n where n.loja = v_loja and n.data = p_data), v_u.id, v_u.nome);
    insert into gn_google_notas (loja, data, nota, total, novas, pontos, gravado_por, gravado_nome)
      values (v_loja, p_data, (x->>'nota')::numeric, (x->>'total')::int, (x->>'novas')::int, v_pontos, v_u.id, v_u.nome)
      on conflict (loja, data) do update set nota = excluded.nota, total = excluded.total, novas = excluded.novas, pontos = excluded.pontos,
        gravado_por = excluded.gravado_por, gravado_nome = excluded.gravado_nome, gravado_em = now();
  end loop;
  if v_g is not null then
    insert into gn_google_notas_hist (lote, tipo, data, antes, por, nome) values (v_lote, 'geral', p_data, (select to_jsonb(r) from gn_google_resumos r where r.data = p_data), v_u.id, v_u.nome);
    insert into gn_google_resumos (data, geral, gravado_nome) values (p_data, left(v_g, 1000), v_u.nome)
      on conflict (data) do update set geral = excluded.geral, gravado_nome = excluded.gravado_nome, gravado_em = now();
  end if;
  return v_lote;
end $f$;

-- Volta como estava antes do lote. Recusa se alguma linha já mudou de novo depois dele.
create or replace function public.gn_google_notas_desfazer(p_token uuid, p_lote uuid)
 returns integer language plpgsql security definer set search_path to 'public' as $f$
declare v_u gn_usuarios; h gn_google_notas_hist; v_n integer := 0;
begin
  v_u := _gn_sessao_usuario(p_token);
  if lower(coalesce(v_u.cargo, '')) <> 'mestre' then raise exception 'Só mestre desfaz.' using errcode = '42501'; end if;
  if exists (select 1 from gn_google_notas_hist a join gn_google_notas_hist b on b.tipo = a.tipo and b.data = a.data and b.loja is not distinct from a.loja and b.id > a.id and b.desfeito_em is null and b.lote <> a.lote
              where a.lote = p_lote) then raise exception 'Já houve outra gravação depois desta. Corrija a loja direto.'; end if;
  for h in select * from gn_google_notas_hist where lote = p_lote and desfeito_em is null order by id desc for update loop
    if h.tipo = 'nota' then
      delete from gn_google_notas where loja = h.loja and data = h.data;
      if h.antes is not null then insert into gn_google_notas select * from jsonb_populate_record(null::gn_google_notas, h.antes); end if;
    else
      delete from gn_google_resumos where data = h.data;
      if h.antes is not null then insert into gn_google_resumos select * from jsonb_populate_record(null::gn_google_resumos, h.antes); end if;
    end if;
    update gn_google_notas_hist set desfeito_em = now() where id = h.id;
    v_n := v_n + 1;
  end loop;
  return v_n;
end $f$;

create or replace function public.gn_google_notas_listar(p_token uuid, p_de date, p_ate date)
 returns jsonb language plpgsql security definer set search_path to 'public' as $f$
declare v_u gn_usuarios; v_c text; v_loja text; v_m boolean;
begin
  v_u := _gn_sessao_usuario(p_token);
  v_c := lower(coalesce(v_u.cargo, '')); v_m := v_c = 'mestre'; v_loja := upper(btrim(coalesce(v_u.loja, '')));
  if p_de is null or p_ate is null or p_ate < p_de or p_ate - p_de > 62 then raise exception 'Período inválido (até 62 dias).'; end if;
  if not (v_c in ('mestre', 'supervisor') or (v_c in ('gerente', 'sub_gerente') and v_loja not in ('', 'GERAL'))) then
    raise exception 'Sem acesso às notas do Google.' using errcode = '42501'; end if;
  return jsonb_build_object(
    'notas', (select coalesce(jsonb_agg(jsonb_build_object('loja', n.loja, 'data', n.data, 'nota', n.nota, 'total', n.total, 'novas', n.novas, 'em', n.gravado_em,
        'pontos', (select coalesce(jsonb_agg(case when v_m then p else p - 'so' end order by o), '[]') from jsonb_array_elements(n.pontos) with ordinality t(p, o) where v_m or not (p->>'so')::boolean),
        'ocultas', case when v_m then 0 else (select count(*) from jsonb_array_elements(n.pontos) p where (p->>'so')::boolean) end) order by n.data desc, n.loja), '[]')
      from gn_google_notas n where n.data between p_de and p_ate and (v_c in ('mestre', 'supervisor') or n.loja = v_loja)),
    'gerais', case when v_m then (select coalesce(jsonb_agg(jsonb_build_object('data', r.data, 'geral', r.geral) order by r.data desc), '[]') from gn_google_resumos r where r.data between p_de and p_ate) else '[]'::jsonb end);
end $f$;
revoke all on function public.gn_google_notas_salvar(uuid, date, jsonb, text), public.gn_google_notas_desfazer(uuid, uuid), public.gn_google_notas_listar(uuid, date, date) from public;
grant execute on function public.gn_google_notas_salvar(uuid, date, jsonb, text), public.gn_google_notas_desfazer(uuid, uuid), public.gn_google_notas_listar(uuid, date, date) to anon, authenticated;

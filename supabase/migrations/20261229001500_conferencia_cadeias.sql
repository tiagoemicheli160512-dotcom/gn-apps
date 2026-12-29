-- Conferência automática das cadeias (pedido do dono, 28/12/2026: "o número tem que estar exato em todas as cadeias").
-- Toda noite compara as pontas e guarda SÓ o que não bate. Não trava, não corrige e não mexe em nenhum lançamento.
--   caixa:      comprovantes × Check-list × Gorjetas (centavo) e × total do sistema (mais de R$ 50);
--   mercadoria: confirmado na Entrega × valor da nota (em dobro, ou 30% + R$ 50 acima do lançado);
--   carnes:     aba Carnes × Entrega, só semana fechada (mais de 0,5 kg).
-- Resolveu, some sozinha (resolvido_em). "Está certo" (ok_*) esconde até o valor mudar.
create table if not exists public.gn_conferencia (
  id text primary key, loja text not null, cadeia text not null, tipo text not null, ref text not null, dia date not null,
  peso numeric not null default 0, dados jsonb not null default '{}', achado_em timestamptz not null default now(), visto_em timestamptz not null default now(),
  resolvido_em timestamptz, ok_por text, ok_em timestamptz, ok_peso numeric
);
create table if not exists public.gn_conferencia_rodadas (em timestamptz primary key default now(), resumo jsonb not null);
alter table public.gn_conferencia enable row level security;
alter table public.gn_conferencia_rodadas enable row level security;

-- As lojas que operam. Maglia fica fora (não usa Caixa nem Entrega pelo app).
create or replace function public._gn_conf_lojas() returns table (uk text, slug text, chk text, com text) language sql stable set search_path = public as $$
  select v.* from (values ('BANGU','bangu','Bangu','BANGU'),('CAXIAS','caxias','Caxias','CAXIAS'),('SÃO GONÇALO','sao_goncalo','São Gonçalo','SAO_GONCALO'),
    ('NORTE SHOPPING','norte_shopping','Norte Shopping','NORTE'),('BOULEVARD','boulevard','Boulevard','BOULEVARD'),('RANCHO','nova_iguacu','Rancho','RANCHO'),
    ('PEDREIRA','pedreira','Pedreira','PEDREIRA'),('NOVA AMERICA','nova_america','Nova América','NOVA_AMERICA'),('CAMPO GRANDE','campo_grande','Campo Grande','CAMPO_GRANDE'),
    ('ITAQUERA','itaquera','Itaquera','ITAQUERA'),('GUARULHOS','guarulhos','Guarulhos','GUARULHOS')) v(uk, slug, chk, com)
   where not exists (select 1 from gn_lojas_status s where s.loja_slug = v.slug and not s.ativa)
$$;
create or replace function public._gn_conf_num(p text) returns numeric language sql immutable set search_path = public as $$
  select case when replace(btrim(p), ',', '.') ~ '^-?[0-9]+([.][0-9]+)?$' then replace(btrim(p), ',', '.')::numeric end
$$;
create or replace function public._gn_conf_nf(p text) returns text language sql immutable set search_path = public as $$
  select nullif(ltrim(regexp_replace(coalesce(p, ''), '\D', '', 'g'), '0'), '')
$$;

create or replace function public._gn_conf_casos(p_de date, p_hoje date)
returns table (id text, loja text, cadeia text, tipo text, ref text, dia date, peso numeric, dados jsonb)
language sql stable set search_path = public as $$
with l as (select * from _gn_conf_lojas()),
-- ── Caixa: o dia inteiro, com todos os caixas fechados ──
f as (select l.uk, l.chk, l.com, c.data, sum(coalesce(c.repique, 0)) rep, sum(c.total_sistema) sis, bool_or(c.total_sistema is null) semsis, array_agg(c.id) ids
        from gn_caixa_fechamento c join l on l.uk = c.loja where c.data >= p_de and c.data < p_hoje
       group by 1, 2, 3, 4 having bool_and(upper(coalesce(c.status, '')) = 'FECHADO')),
cx as (select f.*, coalesce(p.tot, 0) tot, coalesce(p.del, 0) del, k.id kid, coalesce(k.venda_salao, 0) + coalesce(k.venda_delivery, 0) kvenda,
              greatest(0, coalesce(p.tot, 0) - f.rep - coalesce(p.del, 0)) + coalesce(p.del, 0) venda, coalesce(k.repique, 0) krep,
              abs(coalesce(k.venda_delivery, 0) - coalesce(p.del, 0)) ddel,
              coalesce(_gn_conf_num(g.all_data->cal.sem_idx::text->'brutos'->>cal.dia_idx::int), 0) grep, cal.sem_idx
         from f left join lateral (select sum(valor) tot, sum(valor) filter (where bandeira in ('IFOOD', 'Online')) del from gn_caixa_comprovante where fechamento_id = any (f.ids)) p on true
         left join checklist_diario k on k.loja = f.chk and k.data_operacao = f.data
         left join gn_comissoes g on g.loja = f.com
         left join gn_repique_calendario cal on cal.ano = extract(year from f.data)::int and cal.mes = extract(month from f.data)::int and cal.dia = extract(day from f.data)::int),
caixa as (
  select uk, 'caixa'::text cad, 'sistema'::text tipo, data::text ref, data dia, abs(tot - sis) peso, jsonb_build_object('app', tot, 'outro', sis) dados from cx where not semsis and abs(tot - sis) > 50
  union all select uk, 'caixa', 'checklist', data::text, data, greatest(abs(venda - kvenda), ddel), jsonb_build_object('app', venda, 'outro', kvenda) from cx where abs(venda - kvenda) > 0.05 or ddel > 0.05 or kid is null
  union all select uk, 'caixa', 'gorjetas', data::text, data, abs(rep - grep), jsonb_build_object('app', rep, 'outro', grep) from cx where sem_idx is not null and abs(rep - grep) > 0.05),
-- ── Mercadoria ──
ent as (select l.uk, l.slug, e.value x from l join gn_lojas g on g.loja = l.uk cross join lateral jsonb_each(case when jsonb_typeof(g.all_data->'entradasAll') = 'object' then g.all_data->'entradasAll' else '{}' end) b
         cross join lateral jsonb_array_elements(case when jsonb_typeof(b.value) = 'array' then b.value else '[]' end) e
        where b.key like l.uk || '|%' and right(b.key, 10) >= (p_de - 42)::text),
lanc as (select uk, _gn_conf_nf(x->>'nf') nf, sum(_gn_conf_num(x->>'qtd') * _gn_conf_num(x->>'custoUnit')) v from ent group by 1, 2),
rec0 as (select l.uk, l.slug, _gn_conf_nf(r.nota_numero) nf, p.catalogo_id, k.produto, coalesce(k.origem_item_id, k.item_id) item, r.qtd_recebida q, coalesce(r.valor_recebido, 0) v, r.nota_valor nv,
                r.validado_em, coalesce(r.chegou_em, (r.validado_em at time zone 'America/Sao_Paulo')::date) chegou
           from gn_recebimentos r join gn_provisoes p on p.id = r.provisao_id join gn_catalogo k on k.id = p.catalogo_id join l on l.slug = p.loja_slug
          where r.qtd_recebida > 0 and p.status in ('RECEBIDO_OK', 'DIVERGENCIA') and r.validado_em >= p_de - 14),
rec as (select *, row_number() over (partition by uk, nf, catalogo_id, q order by validado_em) rn from rec0 where length(nf) >= 3),
nota as (select uk, slug, nf, sum(v) tot, coalesce(sum(v) filter (where rn > 1), 0) rep, max(nv) nv, max(chegou) dia,
                jsonb_agg(jsonb_build_object('p', produto, 'q', q) order by v desc) filter (where rn > 1) itens
           from rec group by 1, 2, 3),
nj as (select n.*, a.v lanc, case when a.v > 0 then a.v when n.nf !~ '^(1234[0-9]*|([0-9])\2+)$' then n.nv end valor
         from nota n left join lanc a on a.uk = n.uk and a.nf = n.nf
        where n.dia >= p_de and not exists (select 1 from gn_nf_liberacoes_nota b where b.loja_slug = n.slug and _gn_conf_nf(b.numero) = n.nf)),
merc as (
  select uk, 'mercadoria'::text cad, 'dobro'::text tipo, nf ref, dia, rep peso, jsonb_build_object('app', tot, 'outro', valor, 'lancada', coalesce(lanc, 0) > 0, 'itens', itens) dados
    from nj where rep > 0 and valor > 0 and tot > valor * 1.1 and abs(tot - rep - valor) <= valor * 0.1
  union all select uk, 'mercadoria', 'maior', nf, dia, tot - lanc, jsonb_build_object('app', tot, 'outro', lanc)
    from nj where lanc > 0 and tot > lanc * 1.3 + 50 and not (rep > 0 and abs(tot - rep - lanc) <= lanc * 0.1)),
-- ── Carnes: a mesma nota com o mesmo peso quebrado conta uma vez, como na aba ──
ct(item, corte, inc, exc) as (values (207, 'carne_sol', 'CARNE\s*DE\s*SOL', null), (209, 'carne_seca', 'CARNE\s*SECA', null), (392, 'picanha', 'PICANHA', 'SU[IÍ]NA'), (237, 'camarao', 'CAMAR[AÃ]O', 'XIQUE')),
sem as (select l.uk, l.chk, c.semana_inicio s, t.corte, t.item, t.inc, t.exc,
               (select coalesce(sum(_gn_conf_num(z.value)), 0) from jsonb_each_text(case when jsonb_typeof(c.carnes->t.corte) = 'object' then c.carnes->t.corte else '{}' end) z where z.key ~ '^ent_(seg|ter|qua|qui|sex|sab|dom)$') aba
          from l join checklist_carnes c on c.loja = l.chk cross join ct t where c.semana_inicio >= date_trunc('week', p_de)::date and c.semana_inicio + 7 <= p_hoje),
carn as (select sem.*, coalesce((select sum(q) from (select q, row_number() over (partition by case when length(nf) >= 3 and q % 1 <> 0 then nf || '|' || q else validado_em::text || catalogo_id || random() end) n
                 from rec0 r where r.uk = sem.uk and r.item = sem.item and r.chegou between sem.s and sem.s + 6) y where n = 1), 0) entrega,
               coalesce((select sum(_gn_conf_num(x->>'qtd')) from ent e where e.uk = sem.uk and left(x->>'dataNF', 10) between sem.s::text and (sem.s + 6)::text
                 and upper(x->>'insumo') ~ sem.inc and (sem.exc is null or upper(x->>'insumo') !~ sem.exc)), 0) nota from sem),
carnes as (select uk, 'carnes'::text cad, 'carnes'::text tipo, s || ' ' || corte ref, s + 6 dia, round(abs(aba - entrega) * 45, 2) peso,
                  jsonb_build_object('app', aba, 'outro', entrega, 'nota', nota, 'corte', corte, 'semana', s) dados from carn where abs(aba - entrega) > 0.5)
select concat_ws('|', uk, cad, case when cad = 'mercadoria' then 'nota' else tipo end, ref), uk, cad, tipo, ref, dia, round(peso, 2), dados
  from (select * from caixa union all select * from merc union all select * from carnes) t
$$;

-- p_de anda para trás enquanto houver caso aberto, para ele continuar sendo conferido até resolver (no máximo 90 dias).
create or replace function public._gn_conf_rodar(p_hoje date default (now() at time zone 'America/Sao_Paulo')::date) returns jsonb
language plpgsql set search_path = public as $$
declare v_de date; v_ini timestamptz := clock_timestamp(); r jsonb;
begin
  perform pg_advisory_xact_lock(hashtext('gn_conferencia'));
  select greatest(p_hoje - 90, least(p_hoje - 14, min(c.dia) - 7)) into v_de from gn_conferencia c where c.resolvido_em is null;
  v_de := greatest(coalesce(v_de, p_hoje - 14), date '2026-12-14');
  create temp table if not exists _conf_novos (like gn_conferencia including defaults) on commit drop;
  truncate _conf_novos;
  insert into _conf_novos (id, loja, cadeia, tipo, ref, dia, peso, dados) select * from _gn_conf_casos(v_de, p_hoje);
  update gn_conferencia c set resolvido_em = v_ini where c.resolvido_em is null and c.dia >= v_de and not exists (select 1 from _conf_novos n where n.id = c.id);
  insert into gn_conferencia as c (id, loja, cadeia, tipo, ref, dia, peso, dados, achado_em, visto_em)
    select id, loja, cadeia, tipo, ref, dia, peso, dados, v_ini, v_ini from _conf_novos
    on conflict (id) do update set tipo = excluded.tipo, dia = excluded.dia, peso = excluded.peso, dados = excluded.dados, visto_em = excluded.visto_em,
      achado_em = case when c.resolvido_em is null then c.achado_em else excluded.achado_em end, resolvido_em = null,
      ok_por = case when c.ok_peso = excluded.peso then c.ok_por end, ok_em = case when c.ok_peso = excluded.peso then c.ok_em end, ok_peso = case when c.ok_peso = excluded.peso then c.ok_peso end;
  select jsonb_build_object('de', p_hoje - 14, 'dias_caixa', count(*), 'lojas', (select count(*) from _gn_conf_lojas())) into r
    from (select f.loja, f.data from gn_caixa_fechamento f join _gn_conf_lojas() l on l.uk = f.loja where f.data >= greatest(p_hoje - 14, date '2026-12-14') and f.data < p_hoje
          group by 1, 2 having bool_and(upper(coalesce(f.status, '')) = 'FECHADO')) x;
  r := r || jsonb_build_object('ms', round(extract(epoch from clock_timestamp() - v_ini) * 1000));
  insert into gn_conferencia_rodadas (em, resumo) values (v_ini, r) on conflict (em) do nothing;
  delete from gn_conferencia_rodadas where em < now() - interval '90 days';
  delete from gn_conferencia where resolvido_em < now() - interval '180 days';
  return r;
end $$;

create or replace function public._gn_conf_mestre(p_token uuid) returns text language plpgsql stable security definer set search_path = public as $$
declare u gn_usuarios;
begin
  u := _gn_sessao_usuario(p_token);
  if lower(coalesce(u.cargo, '')) <> 'mestre' then raise exception 'Só mestre usa a Conferência.' using errcode = '42501'; end if;
  return u.nome;
end $$;
create or replace function public.gn_conferencia_listar(p_token uuid) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform _gn_conf_mestre(p_token);
  return jsonb_build_object('rodada', (select jsonb_build_object('em', em) || resumo from gn_conferencia_rodadas order by em desc limit 1),
    'casos', coalesce((select jsonb_agg(to_jsonb(c) - 'visto_em' - 'ok_peso' order by c.peso desc) from gn_conferencia c join _gn_conf_lojas() l on l.uk = c.loja where c.resolvido_em is null), '[]'),
    'resolvidos', (select count(*) from gn_conferencia where resolvido_em > now() - interval '7 days'));
end $$;
create or replace function public.gn_conferencia_agora(p_token uuid) returns jsonb language plpgsql security definer set search_path = public as $$
begin
  perform _gn_conf_mestre(p_token);
  if not exists (select 1 from gn_conferencia_rodadas where em > now() - interval '30 seconds') then perform _gn_conf_rodar(); end if;
  return gn_conferencia_listar(p_token);
end $$;
create or replace function public.gn_conferencia_ok(p_token uuid, p_id text, p_ok boolean) returns boolean language plpgsql security definer set search_path = public as $$
declare v_nome text := _gn_conf_mestre(p_token); c gn_conferencia;
begin
  update gn_conferencia set ok_por = case when p_ok then v_nome end, ok_em = case when p_ok then now() end, ok_peso = case when p_ok then peso end
   where id = p_id and resolvido_em is null returning * into c;
  if not found then return false; end if;
  insert into gn_chk_auditoria (loja, usuario, acao, detalhes) values (c.loja, v_nome, case when p_ok then 'CONFERENCIA_ESTA_CERTO' else 'CONFERENCIA_REABERTA' end,
    jsonb_build_object('id', c.id, 'tipo', c.tipo, 'dados', c.dados));
  return true;
end $$;

revoke all on public.gn_conferencia, public.gn_conferencia_rodadas from public;
revoke all on function public._gn_conf_lojas(), public._gn_conf_casos(date, date), public._gn_conf_rodar(date), public._gn_conf_mestre(uuid),
  public.gn_conferencia_listar(uuid), public.gn_conferencia_agora(uuid), public.gn_conferencia_ok(uuid, text, boolean) from public;
do $$ begin
  revoke all on public.gn_conferencia, public.gn_conferencia_rodadas from anon, authenticated;
  revoke all on function public._gn_conf_lojas(), public._gn_conf_casos(date, date), public._gn_conf_rodar(date), public._gn_conf_mestre(uuid) from anon, authenticated;
  grant execute on function public.gn_conferencia_listar(uuid), public.gn_conferencia_agora(uuid), public.gn_conferencia_ok(uuid, text, boolean) to anon, authenticated;
exception when undefined_object then null; end $$;

-- Toda noite às 4h50 de Brasília (com as lojas fechadas). Desligar: select cron.unschedule('gn-conferencia-noite').
do $$ begin
  if exists (select 1 from pg_extension where extname = 'pg_cron') then
    perform cron.schedule('gn-conferencia-noite', '50 7 * * *', 'select public._gn_conf_rodar()');
  end if;
end $$;

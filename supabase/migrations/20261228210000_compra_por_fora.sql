-- Lojas › Entrega › "Comprei por fora" (pedido do dono, 28/12/2026). Só acrescenta.
-- Nova América, 28/12: comprou Coca por fora, só dava para lançar em Notas e o estoque mostrou sobra.
-- A compra vira pedido (regiao POR_FORA, sem semana_inicio: não entra no "Prov.ant" nem no pedido da semana),
-- provisão já RECEBIDA e recebimento: estoque, mínimo, teto da contagem, carnes, preços e nota da semana já leem dali.
-- A parte de Notas (entradasAll) é gravada pelo app, com porFora = id da compra.
-- Assina gerente ou sub da loja (ou mestre, supervisor, administrador, compras). O id nasce no aparelho: repetir
-- depois de a internet cair devolve 'ja_gravada'.
-- Desfazer: drop das funções gn_compra*_fora*, da tabela, e recriar gn_estoque_entradas_lojas sem a última linha.
create table if not exists public.gn_compras_fora (
  id uuid primary key,               -- = gn_pedidos.id e id da foto da nota
  loja_slug text not null,
  onde text not null,
  nota_numero text,                  -- nulo = compra sem nota
  sem_nota_motivo text,
  sem_foto_motivo text,
  motivo text not null,
  chegou_em date not null,
  total numeric not null,
  normal numeric,                    -- quanto custaria no preço do Catálogo naquele dia
  por text not null,
  criado_em timestamptz not null default now(),
  removida_em timestamptz, removida_por text, removida_motivo text
);
create index if not exists gn_compras_fora_criado on public.gn_compras_fora (criado_em);
alter table public.gn_compras_fora enable row level security;
revoke all on public.gn_compras_fora from public, anon, authenticated;

-- p_itens: [{ catalogo_id, qtd, valor }] na unidade do Catálogo; valor = total do item.
create or replace function public.gn_compra_fora_lancar(p_nome text, p_senha text, p_id uuid, p_loja text, p_slug text,
  p_onde text, p_nota text, p_sem_nota text, p_sem_foto text, p_motivo text, p_chegou date, p_itens jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare
  v_quem text; v_n int; v_ok int; v_total numeric; v_normal numeric; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_nota text := nullif(btrim(coalesce(p_nota, '')), ''); v_dig text; v_ja record; v_obs text; it jsonb; v_prov uuid; v_old text;
begin
  if p_id is null or coalesce(p_slug, '') !~ '^[a-z_]{3,30}$' or p_slug = 'maglia' then raise exception 'Loja inválida.'; end if;
  -- verificar_login guarda a senha errada e aplica o limite; por isso a recusa volta em jsonb (raise desfaria o registro).
  select u.nome into v_quem from verificar_login(btrim(p_nome), p_senha, 'gn-lojas:compra-fora') u
   where lower(u.cargo) in ('mestre', 'supervisor', 'administrador', 'compras')
      or (lower(u.cargo) in ('gerente', 'sub_gerente') and upper(btrim(u.loja)) = upper(btrim(p_loja))) limit 1;
  if v_quem is null then return jsonb_build_object('erro', 'Nome ou senha não confere. Quem assina é gerente ou sub desta loja.'); end if;
  perform pg_advisory_xact_lock(hashtext('compra_fora'), hashtext(p_slug));
  select loja_slug into v_old from gn_compras_fora where id = p_id;
  if v_old is not null then
    if v_old <> p_slug then raise exception 'Compra de outra loja.'; end if;
    return jsonb_build_object('ok', true, 'ja_gravada', true, 'por', v_quem, 'provs', (select jsonb_object_agg(p.catalogo_id, p.id) from gn_provisoes p where p.pedido_id = p_id));
  end if;
  if length(btrim(coalesce(p_onde, ''))) < 2 then return jsonb_build_object('erro', 'Escreva onde comprou.'); end if;
  if length(btrim(coalesce(p_motivo, ''))) < 3 then return jsonb_build_object('erro', 'Escolha o motivo da compra.'); end if;
  if p_chegou is null or p_chegou > v_hoje or p_chegou < v_hoje - 21 then return jsonb_build_object('erro', 'Confira o dia em que chegou.'); end if;
  v_dig := ltrim(regexp_replace(coalesce(v_nota, ''), '\D', '', 'g'), '0');
  if v_nota is not null and length(v_dig) < 3 then return jsonb_build_object('erro', 'Confira o número da nota.'); end if;
  if v_nota is null and length(btrim(coalesce(p_sem_nota, ''))) < 5 then return jsonb_build_object('erro', 'Escreva por que não tem nota.'); end if;
  if jsonb_typeof(p_itens) is distinct from 'array' or jsonb_array_length(p_itens) not between 1 and 40 then return jsonb_build_object('erro', 'Coloque pelo menos um item.'); end if;

  select count(*), count(c.id) filter (where x.qtd > 0 and x.valor > 0 and x.qtd < 100000 and x.valor < 1000000), sum(x.valor),
         case when count(*) = count(c.custo) filter (where c.custo > 0) then sum(x.qtd * c.custo) end
    into v_n, v_ok, v_total, v_normal
    from jsonb_to_recordset(p_itens) as x(catalogo_id uuid, qtd numeric, valor numeric)
    left join gn_catalogo c on c.id = x.catalogo_id and c.ativo and c.regiao = case when p_slug in ('itaquera', 'guarulhos') then 'SP' else 'RJ' end;
  if v_n <> v_ok then return jsonb_build_object('erro', 'Confira a quantidade e o preço de cada item.'); end if;
  if v_n <> (select count(distinct y->>'catalogo_id') from jsonb_array_elements(p_itens) y) then return jsonb_build_object('erro', 'O mesmo item está duas vezes. Junte numa linha só.'); end if;

  if v_nota is not null then
    select k.produto, coalesce(r.chegou_em, (r.validado_em at time zone 'America/Sao_Paulo')::date) dia into v_ja
      from gn_recebimentos r join gn_provisoes p on p.id = r.provisao_id join gn_catalogo k on k.id = p.catalogo_id
     where p.loja_slug = p_slug and r.qtd_recebida > 0 and r.validado_em > now() - interval '120 days'
       and p.catalogo_id in (select (y->>'catalogo_id')::uuid from jsonb_array_elements(p_itens) y)
       and v_dig in (select ltrim(regexp_replace(t, '\D', '', 'g'), '0') from regexp_split_to_table(coalesce(r.nota_numero, ''), '[,;/\-\s]+') t)
     limit 1;
    if found then return jsonb_build_object('erro', v_ja.produto || ' já entrou no estoque com esta nota, em ' || to_char(v_ja.dia, 'DD/MM') || '.'); end if;
  end if;

  insert into gn_compras_fora (id, loja_slug, onde, nota_numero, sem_nota_motivo, sem_foto_motivo, motivo, chegou_em, total, normal, por)
  values (p_id, p_slug, left(upper(btrim(p_onde)), 60), left(v_nota, 40), case when v_nota is null then left(btrim(p_sem_nota), 200) end,
          nullif(left(btrim(coalesce(p_sem_foto, '')), 200), ''), left(btrim(p_motivo), 120), p_chegou, v_total, v_normal, v_quem);
  insert into gn_pedidos (id, data_pedido, comprador, regiao, status, observacao)
  values (p_id, p_chegou, left(v_quem, 60), 'POR_FORA', 'CONFIRMADO', 'Compra por fora da loja ' || p_slug);
  v_obs := case when v_nota is null then 'SEM NOTA: ' || left(btrim(p_sem_nota), 200) || ' · ' else '' end || 'COMPRA POR FORA: ' || left(btrim(p_motivo), 120);
  for it in select * from jsonb_array_elements(p_itens) loop
    insert into gn_provisoes (pedido_id, catalogo_id, loja_slug, fornecedor, fornecedor_entregue, data_entrega, qtd_prevista, valor_previsto, status)
    values (p_id, (it->>'catalogo_id')::uuid, p_slug, 'COMPRA POR FORA', left(upper(btrim(p_onde)), 60), p_chegou, (it->>'qtd')::numeric, (it->>'valor')::numeric, 'RECEBIDO_OK')
    returning id into v_prov;
    insert into gn_recebimentos (provisao_id, qtd_recebida, valor_recebido, diferenca_qtd, validado_por, validado_em, nota_numero, nota_valor, observacao, chegou_em)
    values (v_prov, (it->>'qtd')::numeric, (it->>'valor')::numeric, 0, v_quem, now(), v_nota, case when v_nota is not null then v_total end, v_obs, p_chegou);
  end loop;
  insert into gn_chk_auditoria (loja, usuario, acao, detalhes)
  values (p_loja, v_quem, 'COMPRA_POR_FORA', jsonb_build_object('id', p_id, 'onde', p_onde, 'nota', v_nota, 'sem_nota', p_sem_nota, 'motivo', p_motivo, 'chegou_em', p_chegou, 'total', v_total, 'itens', p_itens));
  return jsonb_build_object('ok', true, 'ja_gravada', false, 'por', v_quem, 'provs', (select jsonb_object_agg(p.catalogo_id, p.id) from gn_provisoes p where p.pedido_id = p_id));
end $function$;

-- Lançada errada: só mestre. Tira do estoque; a nota se apaga em Notas.
create or replace function public.gn_compra_fora_remover(p_nome text, p_senha text, p_id uuid, p_motivo text)
 returns jsonb language plpgsql security definer set search_path to 'public'
as $function$
declare v_quem text; c gn_compras_fora;
begin
  v_quem := _gn_estoque_autorizador(p_nome, p_senha);
  if length(btrim(coalesce(p_motivo, ''))) < 5 then raise exception 'Escreva o motivo.'; end if;
  select * into c from gn_compras_fora where id = p_id for update;
  if not found or c.removida_em is not null then raise exception 'Esta compra não existe mais.'; end if;
  insert into gn_backup_ajustes (motivo, dados) values ('COMPRA_POR_FORA_REMOVER ' || c.loja_slug, jsonb_build_object('compra', to_jsonb(c),
    'provisoes', (select jsonb_agg(to_jsonb(p)) from gn_provisoes p where p.pedido_id = p_id),
    'recebimentos', (select jsonb_agg(to_jsonb(r)) from gn_recebimentos r join gn_provisoes p on p.id = r.provisao_id where p.pedido_id = p_id)));
  delete from gn_pedidos where id = p_id and regiao = 'POR_FORA';
  update gn_compras_fora set removida_em = now(), removida_por = v_quem, removida_motivo = left(btrim(p_motivo), 200) where id = p_id;
  insert into gn_chk_auditoria (loja, usuario, acao, detalhes)
  values (c.loja_slug, v_quem, 'COMPRA_POR_FORA_REMOVER', jsonb_build_object('id', p_id, 'motivo', btrim(p_motivo), 'total', c.total));
  return jsonb_build_object('ok', true, 'nota', c.nota_numero);
end $function$;

create or replace function public.gn_compras_fora_listar(p_dias integer default 7)
 returns table (id uuid, loja_slug text, onde text, nota_numero text, sem_nota_motivo text, sem_foto_motivo text, motivo text, chegou_em date,
   total numeric, normal numeric, por text, criado_em timestamptz, itens jsonb)
 language sql stable security definer set search_path to 'public'
as $function$
  select c.id, c.loja_slug, c.onde, c.nota_numero, c.sem_nota_motivo, c.sem_foto_motivo, c.motivo, c.chegou_em, c.total, c.normal, c.por, c.criado_em,
    (select jsonb_agg(jsonb_build_object('produto', k.produto, 'und', k.und, 'qtd', p.qtd_prevista, 'valor', p.valor_previsto, 'custo', k.custo) order by p.valor_previsto desc)
       from gn_provisoes p join gn_catalogo k on k.id = p.catalogo_id where p.pedido_id = c.id)
    from gn_compras_fora c
   where c.removida_em is null and c.criado_em > now() - make_interval(days => least(greatest(p_dias, 1), 92))
   order by c.criado_em desc limit 500;
$function$;

revoke all on function public.gn_compra_fora_lancar(text, text, uuid, text, text, text, text, text, text, text, date, jsonb),
  public.gn_compra_fora_remover(text, text, uuid, text), public.gn_compras_fora_listar(integer) from public;
grant execute on function public.gn_compra_fora_lancar(text, text, uuid, text, text, text, text, text, text, text, date, jsonb),
  public.gn_compra_fora_remover(text, text, uuid, text), public.gn_compras_fora_listar(integer) to anon, authenticated;

-- Item de "entrada_lojas" (flocão…) entra no estoque pelas Notas; o que veio deste botão já entrou pelo recebimento.
create or replace function public.gn_estoque_entradas_lojas(p_loja text, p_de date, p_ate date)
 returns table(id text, insumo text, qtd numeric, fator numeric, data_nf date, nf text)
 language sql stable security definer set search_path to 'public'
as $function$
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
    and coalesce(e->>'porFora', '') = ''
$function$;
notify pgrst, 'reload schema';

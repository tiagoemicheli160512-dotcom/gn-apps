-- Cardápio novo LOJA POR LOJA (23/12/2026): "não vão virar todas as lojas ao mesmo tempo".
-- Antes o botão trocava o preço e os pratos da rede inteira de uma vez.
--
-- gn_vendidos_itens.por_loja = { "BANGU": {versao, acao, inicio, preco?, fim?} } (chave = userKey,
-- a mesma de gn_vendidos_diario.loja). A linha do item continua sendo o cardápio ANTIGO enquanto
-- faltar loja; só a loja que tem a entrada enxerga o novo, a partir do `inicio` dela.
-- Quando a ÚLTIMA loja que opera vira, a base da linha passa a ser o cardápio novo (preço, ativo,
-- fichas) e as entradas ganham `fim` = véspera da última virada: daí em diante vale a base, e
-- mudar um preço depois volta a valer pra todas. Regra de leitura: gnFichas.precoEm(c, dia, loja) e
-- gnVendidos.itensDoDia(cad, dia, loja).
alter table public.gn_vendidos_itens add column if not exists por_loja jsonb not null default '{}'::jsonb;
alter table public.gn_cardapio_versoes add column if not exists lojas jsonb not null default '{}'::jsonb;  -- { "BANGU": {inicio, por, em} }
alter table public.gn_cardapio_versoes drop constraint if exists gn_cardapio_versoes_status_check;
alter table public.gn_cardapio_versoes add constraint gn_cardapio_versoes_status_check check (status in ('rascunho', 'parcial', 'ativa', 'desfeita'));

-- As versões "rede inteira" saem: um Painel aberto há dias não pode virar todas as lojas.
drop function if exists public.gn_cardapio_ativar(bigint, text, text, date);
drop function if exists public.gn_cardapio_desfazer(bigint, text, text);

-- As 11 lojas (Maglia só entra quando for pedida pelo nome), menos as inativas.
create or replace function public._gn_cardapio_lojas() returns text[] language sql stable security definer set search_path to 'public' as $$
  select array_agg(l.k order by l.o) from (values
    (1,'BANGU','bangu'),(2,'CAXIAS','caxias'),(3,'SÃO GONÇALO','sao_goncalo'),(4,'NORTE SHOPPING','norte_shopping'),
    (5,'BOULEVARD','boulevard'),(6,'RANCHO','nova_iguacu'),(7,'PEDREIRA','pedreira'),(8,'NOVA AMERICA','nova_america'),
    (9,'CAMPO GRANDE','campo_grande'),(10,'ITAQUERA','itaquera'),(11,'GUARULHOS','guarulhos')) l(o, k, slug)
   where not exists (select 1 from gn_lojas_status s where s.loja_slug = l.slug and s.ativa = false)
$$;
revoke execute on function public._gn_cardapio_lojas() from public, anon, authenticated;

create or replace function public.gn_cardapio_ativar(p_id bigint, p_nome text, p_senha text, p_inicio date, p_loja text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_nome text; v gn_cardapio_versoes; it jsonb; e jsonb; bk jsonb; v_lojas text[]; v_faltam text[]; v_ids text[]; v_fichas int[];
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date; v_ult date; v_prim date; v_fim date;
  n_preco int := 0; n_novo int := 0; n_sai int := 0;
begin
  v_nome := _gn_estoque_autorizador(p_nome, p_senha);
  select * into v from gn_cardapio_versoes where id = p_id for update;
  if not found then raise exception 'Cardápio % não existe.', p_id; end if;
  v_lojas := _gn_cardapio_lojas();
  if p_loja is null or not (p_loja = any(v_lojas)) then raise exception 'Escolha uma loja da lista.'; end if;
  if v.status = 'ativa' then raise exception 'Este cardápio já está em vigor em todas as lojas.'; end if;
  if v.lojas ? p_loja then raise exception 'Esta loja já está com o cardápio novo desde %.', to_char((v.lojas->p_loja->>'inicio')::date, 'DD/MM/YYYY'); end if;
  if p_inicio is null or p_inicio > v_hoje or p_inicio < v_hoje - 7 then
    raise exception 'O início tem que ser entre % e hoje (%). Aperte no dia em que o cardápio começar na loja.', to_char(v_hoje - 7, 'DD/MM'), to_char(v_hoje, 'DD/MM');
  end if;
  if exists (select 1 from gn_cardapio_versoes where id <> p_id and status = 'parcial') then
    raise exception 'Outro cardápio ainda está virando loja por loja. Termine ou desfaça aquele antes.';
  end if;
  if exists (select 1 from gn_cardapio_versoes where id <> p_id and status = 'ativa' and inicio >= p_inicio) then
    raise exception 'Já tem um cardápio em vigor com início depois de %.', to_char(p_inicio, 'DD/MM');
  end if;

  select array_agg(distinct x->>'id'), array_agg(distinct (x->>'ficha_num')::int) filter (where x->>'ficha_num' is not null)
    into v_ids, v_fichas from jsonb_array_elements(v.itens) x;
  bk := jsonb_build_object(
    'vendidos', coalesce((select jsonb_agg(to_jsonb(i)) from gn_vendidos_itens i where i.id = any(v_ids)), '[]'::jsonb),
    'fichas', coalesce((select jsonb_agg(jsonb_build_object('num', f.num, 'cardapio', f.cardapio, 'motivos', f.motivos)) from gn_fichas_tecnicas f where f.num = any(v_fichas)), '[]'::jsonb));
  insert into gn_backup_ajustes (motivo, dados) values ('CARDAPIO_NOVO_ATIVAR versão ' || p_id || ' · ' || p_loja, bk);

  for it in select * from jsonb_array_elements(v.itens) loop
    e := jsonb_build_object('versao', p_id, 'acao', it->>'acao', 'inicio', p_inicio);
    if it->>'acao' = 'preco' then
      update gn_vendidos_itens set por_loja = jsonb_set(por_loja, array[p_loja], e || jsonb_build_object('preco', (it->>'para')::numeric)),
        atualizado_por = v_nome, atualizado_em = now() where id = it->>'id';
      if found then n_preco := n_preco + 1; end if;
    elsif it->>'acao' = 'novo' then
      -- Nasce ativo=false: Painel/app antigo aberto não mostra o prato pra loja que ainda não virou.
      insert into gn_vendidos_itens (id, grupo, nome, categoria, ficha_num, custo_fator, preco, gramas, ativo, ordem, por_loja, atualizado_por, atualizado_em)
      values (it->>'id', coalesce(it->>'grupo', 'cardapio'), it->>'nome', it->>'categoria', (it->>'ficha_num')::int, 1, (it->>'para')::numeric,
              coalesce(it->'gramas', '{}'::jsonb), false, coalesce((it->>'ordem')::int, 300), jsonb_build_object(p_loja, e), v_nome, now())
      on conflict (id) do update set por_loja = jsonb_set(gn_vendidos_itens.por_loja, array[p_loja], e), atualizado_por = v_nome, atualizado_em = now();
      n_novo := n_novo + 1;
    elsif it->>'acao' = 'sai' then
      update gn_vendidos_itens set por_loja = jsonb_set(por_loja, array[p_loja], e), atualizado_por = v_nome, atualizado_em = now() where id = it->>'id';
      if found then n_sai := n_sai + 1; end if;
    end if;
  end loop;

  v.lojas := v.lojas || jsonb_build_object(p_loja, jsonb_build_object('inicio', p_inicio, 'por', v_nome, 'em', now()));
  select array_agg(k) into v_faltam from unnest(v_lojas) k where not (v.lojas ? k);
  select max((value->>'inicio')::date), min((value->>'inicio')::date) into v_ult, v_prim from jsonb_each(v.lojas);
  v_fim := v_ult - 1;

  if v_faltam is null then   -- a última virou: a base passa a ser o cardápio novo
    bk := jsonb_set(bk, '{vendidos}', coalesce((select jsonb_agg(to_jsonb(i)) from gn_vendidos_itens i where i.id = any(v_ids)), '[]'::jsonb));
    for it in select * from jsonb_array_elements(v.itens) loop
      if it->>'acao' = 'preco' then
        update gn_vendidos_itens set preco_hist = coalesce(preco_hist, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('ate', v_fim, 'preco', preco)),
          preco = (it->>'para')::numeric where id = it->>'id';
        update gn_fichas_tecnicas f set cardapio = case
            when jsonb_array_length(f.cardapio) = 0 then jsonb_build_array(jsonb_build_object('cat', null, 'item', it->>'nome', 'preco', (it->>'para')::numeric))
            else (select jsonb_agg(case when jsonb_array_length(f.cardapio) = 1 or (x->>'preco')::numeric = (it->>'de')::numeric
                                        then jsonb_set(x, '{preco}', to_jsonb((it->>'para')::numeric)) else x end order by o)
                    from jsonb_array_elements(f.cardapio) with ordinality as t(x, o)) end
         where f.num = (it->>'ficha_num')::int;
      elsif it->>'acao' = 'novo' then
        update gn_vendidos_itens set ativo = true, desde = v_prim, ate = null where id = it->>'id';
        update gn_fichas_tecnicas set cardapio = jsonb_build_array(jsonb_build_object('cat', it->>'categoria', 'item', it->>'nome', 'preco', (it->>'para')::numeric))
         where num = (it->>'ficha_num')::int;
      elsif it->>'acao' = 'sai' then
        update gn_vendidos_itens set ativo = false, ate = v_fim where id = it->>'id';
        update gn_fichas_tecnicas set cardapio = '[]'::jsonb,
          motivos = coalesce(motivos, '[]'::jsonb) || to_jsonb('Saiu do cardápio em ' || to_char(v_ult, 'DD/MM/YYYY') || '.')
         where num = (it->>'ficha_num')::int;
      end if;
    end loop;
    update gn_vendidos_itens i set por_loja = (select jsonb_object_agg(k, case when (x->>'versao')::bigint = p_id then x || jsonb_build_object('fim', v_fim) else x end) from jsonb_each(i.por_loja) t(k, x))
     where i.id = any(v_ids) and i.por_loja <> '{}'::jsonb;
  end if;

  update gn_cardapio_versoes set lojas = v.lojas, status = case when v_faltam is null then 'ativa' else 'parcial' end,
    inicio = case when v_faltam is null then v_ult end, backup = case when v_faltam is null then bk end,
    ativado_por = v_nome, ativado_em = now(), desfeito_por = null, desfeito_em = null where id = p_id;
  insert into gn_chk_auditoria (loja, usuario, acao, detalhes) values (p_loja, v_nome, 'CARDAPIO_NOVO_ATIVAR',
    jsonb_build_object('versao', p_id, 'nome', v.nome, 'inicio', p_inicio, 'precos', n_preco, 'novos', n_novo, 'saem', n_sai, 'todas', v_faltam is null));
  return jsonb_build_object('ok', true, 'loja', p_loja, 'inicio', p_inicio, 'por', v_nome, 'precos', n_preco, 'novos', n_novo, 'saem', n_sai,
    'faltam', coalesce(array_length(v_faltam, 1), 0), 'todas', v_faltam is null);
end $$;

-- Volta UMA loja pro cardápio antigo. Se todas já tinham virado, a base volta a ser a antiga e as
-- outras lojas continuam no novo pela entrada delas.
create or replace function public.gn_cardapio_desfazer(p_id bigint, p_nome text, p_senha text, p_loja text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_nome text; v gn_cardapio_versoes; r jsonb; v_ids text[]; n int := 0; v_resta jsonb;
begin
  v_nome := _gn_estoque_autorizador(p_nome, p_senha);
  select * into v from gn_cardapio_versoes where id = p_id for update;
  if not found then raise exception 'Cardápio % não existe.', p_id; end if;
  if p_loja is null or not (v.lojas ? p_loja) then raise exception 'Esta loja não está com o cardápio novo.'; end if;
  if exists (select 1 from gn_cardapio_versoes where id <> p_id and status in ('parcial', 'ativa') and ativado_em > v.ativado_em) then
    raise exception 'Só dá pra desfazer o último cardápio.';
  end if;
  select array_agg(distinct x->>'id') into v_ids from jsonb_array_elements(v.itens) x;
  insert into gn_backup_ajustes (motivo, dados) values ('CARDAPIO_NOVO_DESFAZER versão ' || p_id || ' · ' || p_loja, jsonb_build_object('lojas', v.lojas,
    'vendidos', coalesce((select jsonb_agg(to_jsonb(i)) from gn_vendidos_itens i where i.id = any(v_ids)), '[]'::jsonb)));

  if v.status = 'ativa' then
    for r in select * from jsonb_array_elements(v.backup->'vendidos') loop
      update gn_vendidos_itens set preco = (r->>'preco')::numeric, preco_hist = coalesce(r->'preco_hist', '[]'::jsonb),
        ativo = (r->>'ativo')::boolean, ate = (r->>'ate')::date, desde = (r->>'desde')::date where id = r->>'id';
    end loop;
    update gn_fichas_tecnicas f set cardapio = b->'cardapio', motivos = b->'motivos'
      from jsonb_array_elements(v.backup->'fichas') b where f.num = (b->>'num')::int;
    update gn_vendidos_itens i set por_loja = (select jsonb_object_agg(k, case when (x->>'versao')::bigint = p_id then x - 'fim' else x end) from jsonb_each(i.por_loja) t(k, x))
     where i.id = any(v_ids) and i.por_loja <> '{}'::jsonb;
  end if;
  update gn_vendidos_itens set por_loja = por_loja - p_loja, atualizado_por = v_nome, atualizado_em = now()
   where id = any(v_ids) and (por_loja->p_loja->>'versao')::bigint = p_id;
  get diagnostics n = row_count;

  v_resta := v.lojas - p_loja;
  update gn_cardapio_versoes set lojas = v_resta, status = case when v_resta = '{}'::jsonb then 'desfeita' else 'parcial' end,
    inicio = null, backup = null, desfeito_por = v_nome, desfeito_em = now() where id = p_id;
  insert into gn_chk_auditoria (loja, usuario, acao, detalhes) values (p_loja, v_nome, 'CARDAPIO_NOVO_DESFAZER',
    jsonb_build_object('versao', p_id, 'nome', v.nome, 'inicio', v.lojas->p_loja->>'inicio', 'itens_devolvidos', n));
  return jsonb_build_object('ok', true, 'loja', p_loja, 'por', v_nome, 'devolvidos', n);
end $$;
grant execute on function public.gn_cardapio_ativar(bigint, text, text, date, text), public.gn_cardapio_desfazer(bigint, text, text, text) to anon, authenticated;

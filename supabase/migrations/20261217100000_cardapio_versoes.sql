-- Cardápio novo (17/12/2026): rascunho → conferência → "✅ Começar cardápio novo" (mestre).
-- O rascunho (preços novos, pratos que entram e que saem) mora em gn_cardapio_versoes e não mexe
-- em nada das lojas. O botão aplica tudo de uma vez em gn_vendidos_itens (Check-list › Vendidos,
-- CMV teórico, Custo e CMV, Carnes) e no `cardapio` das fichas, com backup e auditoria; ↩ Desfazer
-- devolve o de antes. O custo dos insumos NÃO vem daqui: continua o do catálogo do Pedido.
--
-- preco_hist: o preço que valia ATÉ (inclusive) cada data — [{ate: 'AAAA-MM-DD', preco}]. Quem
-- calcula venda de semanas passadas usa o preço daquela data (gnFichas.precoEm).
-- ate: último dia em que o item ainda era vendido (o Check-list mostra o item pra dias até ela).

alter table public.gn_vendidos_itens add column if not exists preco_hist jsonb not null default '[]'::jsonb;
alter table public.gn_vendidos_itens add column if not exists ate date;

create table if not exists public.gn_cardapio_versoes (
  id bigserial primary key,
  nome text not null,
  status text not null default 'rascunho' check (status in ('rascunho', 'ativa', 'desfeita')),
  inicio date,
  itens jsonb not null default '[]'::jsonb,   -- [{acao: preco|novo|sai, id, nome, ficha_num, de, para, categoria, grupo, gramas}]
  obs text,
  backup jsonb,
  criado_por text,
  criado_em timestamptz not null default now(),
  ativado_por text,
  ativado_em timestamptz,
  desfeito_por text,
  desfeito_em timestamptz
);
alter table public.gn_cardapio_versoes enable row level security;
drop policy if exists gn_cardapio_versoes_ler on public.gn_cardapio_versoes;
create policy gn_cardapio_versoes_ler on public.gn_cardapio_versoes for select using (true);

create or replace function public.gn_cardapio_ativar(p_id bigint, p_nome text, p_senha text, p_inicio date)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare
  v_nome text; v gn_cardapio_versoes; it jsonb; bk jsonb;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_ids text[]; v_fichas int[]; n_preco int := 0; n_novo int := 0; n_sai int := 0;
begin
  v_nome := _gn_estoque_autorizador(p_nome, p_senha);
  select * into v from gn_cardapio_versoes where id = p_id for update;
  if not found then raise exception 'Cardápio % não existe.', p_id; end if;
  if v.status = 'ativa' then raise exception 'Este cardápio já está em vigor desde %.', to_char(v.inicio, 'DD/MM/YYYY'); end if;
  if p_inicio is null or p_inicio > v_hoje or p_inicio < v_hoje - 7 then
    raise exception 'O início tem que ser entre % e hoje (%). Aperte no dia em que o cardápio começar nas lojas.', to_char(v_hoje - 7, 'DD/MM'), to_char(v_hoje, 'DD/MM');
  end if;
  if exists (select 1 from gn_cardapio_versoes where status = 'ativa' and inicio > p_inicio) then
    raise exception 'Já tem um cardápio em vigor com início depois de %.', to_char(p_inicio, 'DD/MM');
  end if;

  select array_agg(distinct x->>'id'), array_agg(distinct (x->>'ficha_num')::int) filter (where x->>'ficha_num' is not null)
    into v_ids, v_fichas from jsonb_array_elements(v.itens) x;
  bk := jsonb_build_object(
    'vendidos', coalesce((select jsonb_agg(to_jsonb(i)) from gn_vendidos_itens i where i.id = any(v_ids)), '[]'::jsonb),
    'fichas', coalesce((select jsonb_agg(jsonb_build_object('num', f.num, 'cardapio', f.cardapio, 'motivos', f.motivos)) from gn_fichas_tecnicas f where f.num = any(v_fichas)), '[]'::jsonb));
  insert into gn_backup_ajustes (motivo, dados) values ('CARDAPIO_NOVO_ATIVAR versão ' || p_id, bk);

  for it in select * from jsonb_array_elements(v.itens) loop
    if it->>'acao' = 'preco' then
      update gn_vendidos_itens set
        preco_hist = coalesce(preco_hist, '[]'::jsonb) || jsonb_build_array(jsonb_build_object('ate', p_inicio - 1, 'preco', preco)),
        preco = (it->>'para')::numeric, atualizado_por = v_nome, atualizado_em = now()
       where id = it->>'id';
      if found then n_preco := n_preco + 1; end if;
      update gn_fichas_tecnicas f set cardapio = case
          when jsonb_array_length(f.cardapio) = 0 then jsonb_build_array(jsonb_build_object('cat', null, 'item', it->>'nome', 'preco', (it->>'para')::numeric))
          else (select jsonb_agg(case when jsonb_array_length(f.cardapio) = 1 or (e->>'preco')::numeric = (it->>'de')::numeric
                                      then jsonb_set(e, '{preco}', to_jsonb((it->>'para')::numeric)) else e end order by o)
                  from jsonb_array_elements(f.cardapio) with ordinality as t(e, o)) end
       where f.num = (it->>'ficha_num')::int;
    elsif it->>'acao' = 'novo' then
      insert into gn_vendidos_itens (id, grupo, nome, categoria, ficha_num, custo_fator, preco, gramas, ativo, ordem, desde, ate, atualizado_por, atualizado_em)
      values (it->>'id', coalesce(it->>'grupo', 'cardapio'), it->>'nome', it->>'categoria', (it->>'ficha_num')::int, 1, (it->>'para')::numeric,
              coalesce(it->'gramas', '{}'::jsonb), true, coalesce((it->>'ordem')::int, 300), p_inicio, null, v_nome, now())
      on conflict (id) do update set ativo = true, nome = excluded.nome, categoria = excluded.categoria, ficha_num = excluded.ficha_num,
        custo_fator = excluded.custo_fator, preco = excluded.preco, gramas = excluded.gramas, desde = excluded.desde, ate = null,
        atualizado_por = excluded.atualizado_por, atualizado_em = now();
      n_novo := n_novo + 1;
      update gn_fichas_tecnicas set cardapio = jsonb_build_array(jsonb_build_object('cat', it->>'categoria', 'item', it->>'nome', 'preco', (it->>'para')::numeric))
       where num = (it->>'ficha_num')::int;
    elsif it->>'acao' = 'sai' then
      update gn_vendidos_itens set ativo = false, ate = p_inicio - 1, atualizado_por = v_nome, atualizado_em = now() where id = it->>'id';
      if found then n_sai := n_sai + 1; end if;
      update gn_fichas_tecnicas set cardapio = '[]'::jsonb,
        motivos = coalesce(motivos, '[]'::jsonb) || to_jsonb('Saiu do cardápio em ' || to_char(p_inicio, 'DD/MM/YYYY') || '.')
       where num = (it->>'ficha_num')::int;
    end if;
  end loop;

  update gn_cardapio_versoes set status = 'ativa', inicio = p_inicio, backup = bk, ativado_por = v_nome, ativado_em = now(),
    desfeito_por = null, desfeito_em = null where id = p_id;
  insert into gn_chk_auditoria (loja, usuario, acao, detalhes) values ('GERAL', v_nome, 'CARDAPIO_NOVO_ATIVAR',
    jsonb_build_object('versao', p_id, 'nome', v.nome, 'inicio', p_inicio, 'precos', n_preco, 'novos', n_novo, 'saem', n_sai));
  return jsonb_build_object('ok', true, 'inicio', p_inicio, 'por', v_nome, 'precos', n_preco, 'novos', n_novo, 'saem', n_sai);
end $$;

create or replace function public.gn_cardapio_desfazer(p_id bigint, p_nome text, p_senha text)
returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare v_nome text; v gn_cardapio_versoes; r jsonb; v_bk_ids text[]; n int := 0;
begin
  v_nome := _gn_estoque_autorizador(p_nome, p_senha);
  select * into v from gn_cardapio_versoes where id = p_id for update;
  if not found then raise exception 'Cardápio % não existe.', p_id; end if;
  if v.status <> 'ativa' or v.backup is null then raise exception 'Este cardápio não está em vigor.'; end if;
  if exists (select 1 from gn_cardapio_versoes where status = 'ativa' and ativado_em > v.ativado_em) then
    raise exception 'Só dá pra desfazer o último cardápio ativado.';
  end if;
  insert into gn_backup_ajustes (motivo, dados) values ('CARDAPIO_NOVO_DESFAZER versão ' || p_id, jsonb_build_object(
    'vendidos', coalesce((select jsonb_agg(to_jsonb(i)) from gn_vendidos_itens i where i.id in (select x->>'id' from jsonb_array_elements(v.itens) x)), '[]'::jsonb)));

  select coalesce(array_agg(x->>'id'), '{}') into v_bk_ids from jsonb_array_elements(v.backup->'vendidos') x;
  for r in select * from jsonb_array_elements(v.backup->'vendidos') loop
    update gn_vendidos_itens t set preco = (r->>'preco')::numeric, preco_hist = coalesce(r->'preco_hist', '[]'::jsonb),
      ativo = (r->>'ativo')::boolean, ate = (r->>'ate')::date, desde = (r->>'desde')::date, nome = r->>'nome',
      categoria = r->>'categoria', ficha_num = (r->>'ficha_num')::int, gramas = coalesce(r->'gramas', '{}'::jsonb),
      custo_fator = (r->>'custo_fator')::numeric, atualizado_por = v_nome, atualizado_em = now()
     where t.id = r->>'id';
    n := n + 1;
  end loop;
  -- Prato que não existia antes: não apaga (as vendas lançadas apontam pro id), só desativa.
  update gn_vendidos_itens set ativo = false, atualizado_por = v_nome, atualizado_em = now()
   where id in (select x->>'id' from jsonb_array_elements(v.itens) x where x->>'acao' = 'novo') and not (id = any(v_bk_ids));
  update gn_fichas_tecnicas f set cardapio = b->'cardapio', motivos = b->'motivos'
    from jsonb_array_elements(v.backup->'fichas') b where f.num = (b->>'num')::int;

  update gn_cardapio_versoes set status = 'desfeita', desfeito_por = v_nome, desfeito_em = now() where id = p_id;
  insert into gn_chk_auditoria (loja, usuario, acao, detalhes) values ('GERAL', v_nome, 'CARDAPIO_NOVO_DESFAZER',
    jsonb_build_object('versao', p_id, 'nome', v.nome, 'inicio', v.inicio, 'itens_devolvidos', n));
  return jsonb_build_object('ok', true, 'por', v_nome, 'devolvidos', n);
end $$;

grant execute on function public.gn_cardapio_ativar(bigint, text, text, date) to anon, authenticated;
grant execute on function public.gn_cardapio_desfazer(bigint, text, text) to anon, authenticated;

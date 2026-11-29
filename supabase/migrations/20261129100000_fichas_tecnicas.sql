-- Fichas técnicas oficiais (29/11/2026). "Iniciar com essa base, deixar os itens com a
-- observação de confirmar se está certo, pra eu poder corrigir. Sobre o valor, o ideal seria
-- buscar do catálogo do app Pedido, que é atualizado toda semana."
-- Base: Caderno Oficial de Fichas Técnicas (184 fichas, custos de 09/04/2026), casado com o
-- cardápio de 19/11/2026. O custo de cada ingrediente vem do catálogo (gn_catalogo) pelo
-- vínculo; sem vínculo, fica o custo do caderno, marcado como antigo.
create table if not exists public.gn_fichas_tecnicas (
  num integer primary key,              -- número no caderno
  nome text not null,
  aba text,                             -- aba da planilha de origem
  tipo text not null default 'prato',   -- prato | producao | funcionario
  rendimento numeric,                   -- produção: kg/L que a receita rende
  ingredientes jsonb not null default '[]'::jsonb,  -- [{insumo, qtd, und, custo_caderno}]
  cardapio jsonb not null default '[]'::jsonb,      -- [{item, preco, cat}] itens do cardápio ligados
  status text not null default 'confirmar',         -- confirmar | confirmada
  motivos jsonb not null default '[]'::jsonb,       -- por que está "a confirmar"
  obs text,
  atualizado_por text,
  atualizado_em timestamptz not null default now(),
  historico jsonb not null default '[]'::jsonb      -- [{em, por, o_que}]
);
-- Vínculo GLOBAL de cada ingrediente (pelo nome): corrigir uma vez vale pra todas as fichas.
create table if not exists public.gn_fichas_vinculos (
  insumo text primary key,              -- nome do ingrediente em MAIÚSCULAS
  tipo text not null default 'nenhum',  -- catalogo | subficha | nenhum
  item_id integer,                      -- gn_catalogo.item_id (RJ)
  ficha integer,                        -- gn_fichas_tecnicas.num (sub-ficha de produção)
  fator numeric not null default 1,     -- 1 unidade da ficha = fator × unidade do preço do catálogo
  status text not null default 'auto',  -- auto | conferir | confirmado | sem_vinculo
  obs text,
  atualizado_por text,
  atualizado_em timestamptz not null default now()
);
alter table public.gn_fichas_tecnicas enable row level security;
alter table public.gn_fichas_vinculos enable row level security;
drop policy if exists gn_fichas_tecnicas_ler on public.gn_fichas_tecnicas;
create policy gn_fichas_tecnicas_ler on public.gn_fichas_tecnicas for select using (true);
drop policy if exists gn_fichas_vinculos_ler on public.gn_fichas_vinculos;
create policy gn_fichas_vinculos_ler on public.gn_fichas_vinculos for select using (true);
grant select on public.gn_fichas_tecnicas, public.gn_fichas_vinculos to anon, authenticated;

-- Gravação só por aqui (o Painel, tela do mestre). Guarda quem e quando no histórico.
create or replace function public.gn_ficha_salvar(p_num integer, p_dados jsonb, p_por text, p_o_que text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r gn_fichas_tecnicas;
begin
  if coalesce(trim(p_por), '') = '' then raise exception 'informe quem alterou'; end if;
  update gn_fichas_tecnicas set
    nome = coalesce(p_dados->>'nome', nome),
    ingredientes = coalesce(p_dados->'ingredientes', ingredientes),
    rendimento = coalesce((p_dados->>'rendimento')::numeric, rendimento),
    status = coalesce(p_dados->>'status', status),
    motivos = coalesce(p_dados->'motivos', motivos),
    obs = case when p_dados ? 'obs' then p_dados->>'obs' else obs end,
    atualizado_por = p_por, atualizado_em = now(),
    historico = historico || jsonb_build_array(jsonb_build_object('em', now(), 'por', p_por, 'o_que', left(coalesce(p_o_que, 'alterou'), 200)))
  where num = p_num returning * into r;
  if not found then raise exception 'ficha % não existe', p_num; end if;
  return to_jsonb(r);
end $$;
create or replace function public.gn_ficha_vinculo_salvar(p_insumo text, p_dados jsonb, p_por text)
returns jsonb language plpgsql security definer set search_path = public as $$
declare r gn_fichas_vinculos;
begin
  if coalesce(trim(p_por), '') = '' then raise exception 'informe quem alterou'; end if;
  insert into gn_fichas_vinculos (insumo, tipo, item_id, ficha, fator, status, obs, atualizado_por, atualizado_em)
  values (upper(trim(p_insumo)), coalesce(p_dados->>'tipo', 'nenhum'), (p_dados->>'item_id')::int, (p_dados->>'ficha')::int,
          coalesce((p_dados->>'fator')::numeric, 1), coalesce(p_dados->>'status', 'confirmado'), p_dados->>'obs', p_por, now())
  on conflict (insumo) do update set tipo = excluded.tipo, item_id = excluded.item_id, ficha = excluded.ficha,
    fator = excluded.fator, status = excluded.status, obs = excluded.obs, atualizado_por = p_por, atualizado_em = now()
  returning * into r;
  return to_jsonb(r);
end $$;
grant execute on function public.gn_ficha_salvar(integer, jsonb, text, text) to anon, authenticated;
grant execute on function public.gn_ficha_vinculo_salvar(text, jsonb, text) to anon, authenticated;

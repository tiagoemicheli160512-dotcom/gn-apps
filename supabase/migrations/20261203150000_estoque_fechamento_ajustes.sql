-- Estoque inteligente — Etapa E/F (03/12/2026): fechamento da semana congelado + ajuste
-- autorizado com senha.
--
-- O teórico continua CALCULADO das fontes (contagem, entradas, vendas × ficha, transferências,
-- avarias): nada disso é gravado de novo. Só duas coisas novas ficam gravadas:
--   1) gn_estoque_fechamentos — a foto da semana de UMA loja no momento em que o mestre fecha
--      (itens, quantidades, custo do catálogo daquela semana, R$). Uma por loja/semana
--      (unique): não dá pra fechar duas vezes nem sobrescrever. Corrigir um lançamento
--      depois NÃO muda a semana fechada — é isso que mantém o histórico.
--   2) gn_estoque_ajustes — ajuste de quantidade num item, ANTES de fechar, com motivo e com
--      quem autorizou (nome + senha conferidos aqui dentro). Nunca mexe na contagem nem em
--      outra tabela: entra no teórico como uma linha à parte, visível ("ajuste autorizado").
--      Só inserção: ajuste errado se desfaz com outro ajuste, e os dois ficam registrados.
-- Quem pode: cargo mestre (o mesmo que corrige conversões e fichas no Painel).
-- Leitura livre (o Painel lê com a chave pública, como as outras tabelas); escrita só pelas
-- funções abaixo.

create table if not exists public.gn_estoque_fechamentos (
  id bigserial primary key,
  loja_slug text not null,
  semana_ini date not null,                  -- segunda da semana
  contagem_abre date not null,
  contagem_fecha date not null,
  fechado_em timestamptz not null default now(),
  fechado_por text not null,
  resumo jsonb not null,                     -- totais (R$ e contagens de itens)
  itens jsonb not null,                      -- [{item_id, produto, base, ini, ent, trIn, trOut, av, aj, cons, teo, fim, dif, custo}]
  pendencias jsonb not null default '{}'::jsonb,
  versao text not null default 'E1',
  constraint gn_estoque_fechamentos_un unique (loja_slug, semana_ini)
);

create table if not exists public.gn_estoque_ajustes (
  id bigserial primary key,
  loja_slug text not null,
  semana_ini date not null,
  item_id integer not null,
  qtd numeric not null,                      -- na unidade-base do item (kg, l ou un); + entra, − sai
  motivo text not null,
  autorizado_por text not null,
  criado_em timestamptz not null default now(),
  constraint gn_estoque_ajustes_qtd check (qtd <> 0),
  constraint gn_estoque_ajustes_motivo check (length(btrim(motivo)) >= 5)
);
create index if not exists gn_estoque_ajustes_semana on public.gn_estoque_ajustes (semana_ini, loja_slug);

alter table public.gn_estoque_fechamentos enable row level security;
alter table public.gn_estoque_ajustes enable row level security;
drop policy if exists gn_estoque_fechamentos_ler on public.gn_estoque_fechamentos;
create policy gn_estoque_fechamentos_ler on public.gn_estoque_fechamentos for select using (true);
drop policy if exists gn_estoque_ajustes_ler on public.gn_estoque_ajustes;
create policy gn_estoque_ajustes_ler on public.gn_estoque_ajustes for select using (true);
revoke insert, update, delete on public.gn_estoque_fechamentos, public.gn_estoque_ajustes from anon, authenticated;
grant select on public.gn_estoque_fechamentos, public.gn_estoque_ajustes to anon, authenticated;

-- Confere nome + senha de um usuário ativo com cargo mestre. Devolve o nome como está no
-- cadastro, ou levanta erro (sem dizer se foi o nome ou a senha).
create or replace function public._gn_estoque_autorizador(p_nome text, p_senha text)
returns text language plpgsql security definer set search_path = public as $$
declare v_nome text;
begin
  select u.nome into v_nome from gn_usuarios u
   where u.nome ilike btrim(p_nome) and u.senha = p_senha and u.ativo = true and lower(u.cargo) = 'mestre'
   limit 1;
  if v_nome is null then raise exception 'Nome ou senha inválidos, ou sem permissão (só mestre).'; end if;
  return v_nome;
end $$;
revoke all on function public._gn_estoque_autorizador(text, text) from public, anon, authenticated;

create or replace function public.gn_estoque_ajuste_registrar(p_nome text, p_senha text, p_loja text, p_semana date, p_item integer, p_qtd numeric, p_motivo text)
returns public.gn_estoque_ajustes language plpgsql security definer set search_path = public as $$
declare v_quem text; v_row public.gn_estoque_ajustes;
begin
  v_quem := public._gn_estoque_autorizador(p_nome, p_senha);
  if extract(isodow from p_semana) <> 1 then raise exception 'A semana começa na segunda.'; end if;
  if exists (select 1 from gn_estoque_fechamentos f where f.loja_slug = p_loja and f.semana_ini = p_semana) then
    raise exception 'Semana já fechada: não aceita ajuste.';
  end if;
  if coalesce(p_qtd, 0) = 0 then raise exception 'Informe a quantidade do ajuste.'; end if;
  if length(btrim(coalesce(p_motivo, ''))) < 5 then raise exception 'Escreva o motivo do ajuste.'; end if;
  insert into gn_estoque_ajustes (loja_slug, semana_ini, item_id, qtd, motivo, autorizado_por)
  values (p_loja, p_semana, p_item, p_qtd, btrim(p_motivo), v_quem) returning * into v_row;
  return v_row;
end $$;

create or replace function public.gn_estoque_fechar(p_nome text, p_senha text, p_loja text, p_semana date, p_abre date, p_fecha date, p_resumo jsonb, p_itens jsonb, p_pendencias jsonb)
returns public.gn_estoque_fechamentos language plpgsql security definer set search_path = public as $$
declare v_quem text; v_row public.gn_estoque_fechamentos;
begin
  v_quem := public._gn_estoque_autorizador(p_nome, p_senha);
  if extract(isodow from p_semana) <> 1 then raise exception 'A semana começa na segunda.'; end if;
  if p_fecha is null or p_fecha <= p_abre then raise exception 'Sem a contagem que fecha a semana.'; end if;
  if jsonb_typeof(p_itens) <> 'array' then raise exception 'Itens inválidos.'; end if;
  insert into gn_estoque_fechamentos (loja_slug, semana_ini, contagem_abre, contagem_fecha, fechado_por, resumo, itens, pendencias)
  values (p_loja, p_semana, p_abre, p_fecha, v_quem, coalesce(p_resumo, '{}'::jsonb), p_itens, coalesce(p_pendencias, '{}'::jsonb))
  on conflict (loja_slug, semana_ini) do nothing
  returning * into v_row;
  if v_row.id is null then raise exception 'Essa semana já foi fechada.'; end if;
  return v_row;
end $$;

grant execute on function public.gn_estoque_ajuste_registrar(text, text, text, date, integer, numeric, text) to anon, authenticated;
grant execute on function public.gn_estoque_fechar(text, text, text, date, date, date, jsonb, jsonb, jsonb) to anon, authenticated;

-- Base mínima para testar as migrações do Caixa num Postgres descartável (NUNCA no banco da rede):
-- papéis, gn_usuarios, gn_sessoes, _gn_sessao_usuario e as 7 tabelas como estão na produção
-- (abertas para anon), com pessoas e crachás de teste. Rodar, num banco vazio:
--   psql -v ON_ERROR_STOP=1 -f tests/sql/caixa_base.sql
--   psql -v ON_ERROR_STOP=1 -f supabase/migrations/20261222200000_caixa_cracha.sql
--   psql -v ON_ERROR_STOP=1 -f tests/sql/caixa_cracha_teste.sql                     (parte 1)
--   psql -v ON_ERROR_STOP=1 -1 -f supabase/migrations/20261222200100_fechar_caixa_gravacao.sql
--   psql -v ON_ERROR_STOP=1 -v fechado=1 -f tests/sql/caixa_cracha_teste.sql        (parte 2)
do $$ begin
  if not exists (select 1 from pg_roles where rolname = 'anon') then create role anon; end if;
  if not exists (select 1 from pg_roles where rolname = 'authenticated') then create role authenticated; end if;
end $$;
create table gn_usuarios (id integer primary key, nome text, cargo text, loja text, permissoes jsonb, ativo boolean default true);
create table gn_sessoes (token uuid primary key, usuario_id integer, app text, criado_em timestamptz default now(),
  expira_em timestamptz default now() + interval '30 days', ultimo_uso timestamptz, revogado_em timestamptz);
create or replace function public._gn_sessao_usuario(p_token uuid) returns gn_usuarios language plpgsql security definer set search_path to 'public' as $f$
declare v_u gn_usuarios;
begin
  select g.* into v_u from gn_sessoes s join gn_usuarios g on g.id = s.usuario_id
   where s.token = p_token and s.revogado_em is null and s.expira_em > now() and g.ativo = true;
  if v_u.id is null then raise exception 'Sessão expirada — entre de novo no app.' using errcode = '28000'; end if;
  update gn_sessoes set ultimo_uso = now() where token = p_token;
  return v_u;
end $f$;
create table gn_caixa_fechamento (id uuid primary key default gen_random_uuid(), loja text not null, data date not null, turno text not null,
  operador text, gerente text, status text not null default 'ABERTO', suprimento_inicial numeric default 700, total_real numeric,
  aprovado_por text, aprovado_em timestamptz, obs_gerente text, criado_em timestamptz default now(), repique numeric default 0,
  venda_ifood numeric default 0, venda_online numeric default 0, total_sistema numeric, foto_sistema text, feijoada_inteira integer,
  feijoada_meia integer, rodizio_inteira integer, rodizio_meia integer, sem_cancelamento_por text, sem_cancelamento_em timestamptz,
  conferencia_loja jsonb, sem_transferencia_por text, sem_transferencia_em timestamptz, sem_nota10_por text, sem_nota10_em timestamptz,
  sem_delivery_por text, sem_delivery_em timestamptz, fechado_por text, fechado_em timestamptz, unique (loja, data, turno),
  check (coalesce(feijoada_inteira,0) >= 0 and coalesce(feijoada_meia,0) >= 0 and coalesce(rodizio_inteira,0) >= 0 and coalesce(rodizio_meia,0) >= 0),
  check (status in ('ABERTO','FECHADO')), check (turno in ('DIA','NOITE')));
create table gn_caixa_comprovante (id uuid primary key default gen_random_uuid(), fechamento_id uuid not null references gn_caixa_fechamento(id) on delete cascade,
  bandeira text not null, valor numeric not null, criado_em timestamptz default now(), conferido_em timestamptz, conferido_por text);
create table gn_caixa_despesa (id uuid primary key default gen_random_uuid(), fechamento_id uuid not null references gn_caixa_fechamento(id) on delete cascade,
  categoria text not null, descricao text, nome text, valor numeric not null, paga_dinheiro boolean default true, criado_em timestamptz default now(), justificativa text, foto text);
create table gn_caixa_suprimento (id uuid primary key default gen_random_uuid(), fechamento_id uuid not null references gn_caixa_fechamento(id) on delete cascade,
  tipo text not null, descricao text, valor numeric not null, criado_em timestamptz default now());
create table gn_caixa_gorjeta (id uuid primary key default gen_random_uuid(), fechamento_id uuid not null references gn_caixa_fechamento(id) on delete cascade,
  mesa text, garcom text, valor numeric not null, criado_em timestamptz default now());
create table gn_caixa_cancelamento (id uuid primary key default gen_random_uuid(), fechamento_id uuid not null references gn_caixa_fechamento(id) on delete cascade,
  valor numeric, motivo text, autorizado_por text, criado_em timestamptz default now(), foto text, motivo_categoria text);
create table gn_caixa_transferencia (id uuid primary key default gen_random_uuid(), fechamento_id uuid not null references gn_caixa_fechamento(id) on delete cascade,
  mesa_origem text, mesa_destino text, motivo text, autorizado_por text, criado_em timestamptz default now(), foto text);
grant usage on schema public to anon, authenticated;
grant all on gn_caixa_fechamento, gn_caixa_comprovante, gn_caixa_despesa, gn_caixa_suprimento, gn_caixa_gorjeta, gn_caixa_cancelamento, gn_caixa_transferencia to anon, authenticated;
insert into gn_usuarios (id, nome, cargo, loja, permissoes, ativo) values
 (1,'Ana','caixa','BANGU','{"caixa":true}',true), (2,'Bia','gerente','SÃO GONÇALO','{"caixa":true}',true),
 (3,'Dono','mestre','GERAL','{"caixa":"admin","rh":"admin"}',true), (4,'Sup','supervisor','GERAL','{"caixa":true,"rh":true}',true),
 (5,'Zé','estoquista','BANGU','{"caixa":false}',true), (6,'Rita','rh','GERAL','{"caixa":false,"rh":true}',true),
 (7,'SemChave','garcom','BANGU',null,true), (8,'SemLoja','caixa',null,'{"caixa":true}',true), (9,'Saiu','caixa','BANGU','{"caixa":true}',false);
insert into gn_sessoes (token, usuario_id) select ('00000000-0000-0000-0000-00000000000'||id)::uuid, id from gn_usuarios;
insert into gn_sessoes (token, usuario_id, expira_em) values ('00000000-0000-0000-0000-0000000000aa', 1, now() - interval '1 day');

-- Base mínima para testar as migrações do Foco num Postgres descartável (NUNCA no banco da rede):
-- papéis anon/authenticated, gn_usuarios, gn_sessoes e _gn_sessao_usuario como na produção, e 5
-- pessoas de teste com crachá. Rodar: psql -f foco_base.sql; psql -f ../../supabase/migrations/20261213210000_foco_registros.sql; psql -f foco_registros_teste.sql
create role anon; create role authenticated;
create table gn_usuarios (id integer primary key, nome text, cargo text, loja text, ativo boolean default true);
create table gn_sessoes (token uuid primary key, usuario_id integer, expira_em timestamptz, revogado_em timestamptz, ultimo_uso timestamptz);
create or replace function public._gn_sessao_usuario(p_token uuid) returns gn_usuarios language plpgsql security definer set search_path to 'public' as $f$
declare v_u gn_usuarios;
begin
  select g.* into v_u from gn_sessoes s join gn_usuarios g on g.id = s.usuario_id
   where s.token = p_token and s.revogado_em is null and s.expira_em > now() and g.ativo = true;
  if v_u.id is null then raise exception 'Sessão expirada — entre de novo no app.' using errcode = '28000'; end if;
  return v_u;
end $f$;
insert into gn_usuarios values (1,'Ana','gerente','PEDREIRA',true),(2,'Bia','sub_gerente','PEDREIRA',true),(3,'Dono','mestre','GERAL',true),(4,'Cris','gerente','BANGU',true),(5,'Zé','caixa','BANGU',true);
insert into gn_sessoes values ('00000000-0000-0000-0000-000000000001',1,now()+interval '1 day',null,null),('00000000-0000-0000-0000-000000000002',2,now()+interval '1 day',null,null),
('00000000-0000-0000-0000-000000000003',3,now()+interval '1 day',null,null),('00000000-0000-0000-0000-000000000004',4,now()+interval '1 day',null,null),('00000000-0000-0000-0000-000000000005',5,now()+interval '1 day',null,null),
('00000000-0000-0000-0000-000000000009',1,now()-interval '1 day',null,null);

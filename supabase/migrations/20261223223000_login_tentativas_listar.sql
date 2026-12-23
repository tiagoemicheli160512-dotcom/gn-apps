-- Tentativas de login com falha, só pro mestre (23/12/2026). A tabela foi fechada pra chave
-- pública em 18/12 e a tela de Usuários, que ainda lia direto, passou a dar erro.
-- Junta as repetições do mesmo nome, motivo, app e dia (uma pessoa errou 73 vezes em 6 minutos e
-- sozinha ocuparia a lista inteira). `loja` só quando o nome é de uma pessoa só.
create or replace function public.gn_login_tentativas_listar(p_token uuid)
 returns table(nome text, motivo text, app text, loja text, vezes bigint, criado_em timestamptz)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
#variable_conflict use_column
begin
  if lower((_gn_sessao_usuario(p_token)).cargo) <> 'mestre' then
    raise exception 'Só mestre vê as tentativas de login.' using errcode = '42501';
  end if;
  return query
    select g.nome, g.motivo, g.app,
           (select min(u.loja) from gn_usuarios u where lower(u.nome) = g.chave having count(*) = 1),
           g.vezes, g.ultima
      from (select lower(btrim(t.nome)) as chave, (array_agg(t.nome order by t.criado_em desc))[1] as nome,
                   t.motivo, t.app, count(*) as vezes, max(t.criado_em) as ultima
              from gn_login_tentativas t
             where t.criado_em > now() - interval '30 days'
             group by lower(btrim(t.nome)), t.motivo, t.app, (t.criado_em at time zone 'America/Sao_Paulo')::date
             order by max(t.criado_em) desc
             limit 40) g
     order by g.ultima desc;
end $function$;
revoke all on function public.gn_login_tentativas_listar(uuid) from public;
grant execute on function public.gn_login_tentativas_listar(uuid) to anon, authenticated;

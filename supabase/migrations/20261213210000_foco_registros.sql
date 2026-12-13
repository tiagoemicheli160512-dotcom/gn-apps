-- 🎯 Foco de hoje — quem viu e o que a loja vai fazer (13/12/2026). Pedido do dono: "Quero que
-- seja algo que eles olhem. Como saber se abriram mesmo? E se estão agindo?" Proposta aceita em
-- 13/12 ("Montar a prévia"); esta migração só vai ao banco com o ok dele para publicar.
--
-- Só ACRESCENTA: uma tabela nova e duas funções. Nenhuma tabela existente muda.
-- A tabela é fechada para a chave pública (RLS sem política + revoke), como gn_rh_ocorrencias:
-- só se lê e grava pelas funções, que conferem o crachá de sessão (_gn_sessao_usuario,
-- migração 20261211180000).
--
-- Três registros, todos do dia (São Paulo):
--   viu       — o card do Foco apareceu na Home de um gerente ou sub. Um por pessoa por dia.
--               A Home só manda quando já tem o crachá guardado: nunca pede senha para isso.
--   aula      — a pessoa abriu uma aula (ref = id da aula); acertou = resposta da pergunta.
--               Um por pessoa, por aula, por dia.
--   vou_fazer — a loja escolheu o que vai fazer hoje sobre o assunto do Foco (ref = id da ação).
--               UM por loja por dia: quem escolher depois troca a escolha, e fica o nome dele.
-- Quem grava: só gerente e sub-gerente, sempre na própria loja (gn_usuarios.loja). Mestre e
-- supervisor olhando uma loja não contam como "a loja viu" — a função não grava e responde ok.
-- Quem lê: gerente/sub a própria loja; mestre e supervisor todas.

create table if not exists public.gn_foco_registros (
  id            bigint generated always as identity primary key,
  data          date not null,
  loja          text not null,                -- userKey da loja (BANGU, NORTE SHOPPING…)
  tipo          text not null check (tipo in ('viu', 'aula', 'vou_fazer')),
  tema          text check (tema is null or tema in ('s10', 'cancel', 'venda', 'ok', 'semdados')),
  ref           text not null default '' check (char_length(ref) <= 40),
  acertou       boolean,
  usuario_id    integer not null,
  nome          text not null,
  cargo         text not null,
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now()
);
create unique index if not exists gn_foco_registros_pessoa_uq
  on public.gn_foco_registros (data, loja, usuario_id, tipo, ref) where tipo <> 'vou_fazer';
create unique index if not exists gn_foco_registros_loja_uq
  on public.gn_foco_registros (data, loja) where tipo = 'vou_fazer';
create index if not exists gn_foco_registros_data_idx on public.gn_foco_registros (data);
alter table public.gn_foco_registros enable row level security;
revoke all on public.gn_foco_registros from anon, authenticated;

create or replace function public.gn_foco_registrar(p_token uuid, p_tipo text, p_tema text, p_ref text, p_acertou boolean)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_u    gn_usuarios;
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_loja text;
  v_ref  text := left(coalesce(btrim(p_ref), ''), 40);
begin
  v_u := _gn_sessao_usuario(p_token);
  v_loja := upper(btrim(coalesce(v_u.loja, '')));
  -- Só a gerência da loja conta. Os outros não dão erro: a Home não precisa saber o cargo.
  if lower(coalesce(v_u.cargo, '')) not in ('gerente', 'sub_gerente') or v_loja in ('', 'GERAL') then
    return jsonb_build_object('ok', true, 'gravou', false);
  end if;
  if p_tipo not in ('viu', 'aula', 'vou_fazer') then
    raise exception 'Registro do Foco inválido.';
  end if;
  if p_tema is not null and p_tema not in ('s10', 'cancel', 'venda', 'ok', 'semdados') then
    raise exception 'Assunto do Foco inválido.';
  end if;

  if p_tipo = 'vou_fazer' then
    if p_tema not in ('s10', 'cancel', 'venda') or v_ref = '' then
      raise exception 'Escolha o que a loja vai fazer.';
    end if;
    insert into gn_foco_registros (data, loja, tipo, tema, ref, usuario_id, nome, cargo)
    values (v_hoje, v_loja, 'vou_fazer', p_tema, v_ref, v_u.id, v_u.nome, v_u.cargo)
    on conflict (data, loja) where tipo = 'vou_fazer' do update
      set tema = excluded.tema, ref = excluded.ref, usuario_id = excluded.usuario_id,
          nome = excluded.nome, cargo = excluded.cargo, atualizado_em = now();
  elsif p_tipo = 'aula' then
    if v_ref = '' then raise exception 'Aula sem identificação.'; end if;
    insert into gn_foco_registros (data, loja, tipo, tema, ref, acertou, usuario_id, nome, cargo)
    values (v_hoje, v_loja, 'aula', p_tema, v_ref, p_acertou, v_u.id, v_u.nome, v_u.cargo)
    on conflict (data, loja, usuario_id, tipo, ref) where tipo <> 'vou_fazer' do update
      set acertou = coalesce(excluded.acertou, gn_foco_registros.acertou), atualizado_em = now();
  else
    insert into gn_foco_registros (data, loja, tipo, tema, ref, usuario_id, nome, cargo)
    values (v_hoje, v_loja, 'viu', p_tema, '', v_u.id, v_u.nome, v_u.cargo)
    on conflict (data, loja, usuario_id, tipo, ref) where tipo <> 'vou_fazer' do nothing;
  end if;
  return jsonb_build_object('ok', true, 'gravou', true, 'data', v_hoje, 'loja', v_loja);
end $function$;

create or replace function public.gn_foco_listar(p_token uuid, p_de date, p_ate date)
 returns table(data date, loja text, tipo text, tema text, ref text, acertou boolean,
               nome text, cargo text, criado_em timestamptz, atualizado_em timestamptz)
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_cargo text; v_loja text;
begin
  v_u := _gn_sessao_usuario(p_token);
  v_cargo := lower(coalesce(v_u.cargo, ''));
  v_loja := upper(btrim(coalesce(v_u.loja, '')));
  if p_de is null or p_ate is null or p_ate < p_de or p_ate - p_de > 62 then
    raise exception 'Período inválido (até 62 dias).';
  end if;
  if v_cargo in ('mestre', 'supervisor') then
    return query
      select r.data, r.loja, r.tipo, r.tema, r.ref, r.acertou, r.nome, r.cargo, r.criado_em, r.atualizado_em
        from gn_foco_registros r
       where r.data between p_de and p_ate
       order by r.data, r.loja, r.criado_em;
  elsif v_cargo in ('gerente', 'sub_gerente') and v_loja not in ('', 'GERAL') then
    return query
      select r.data, r.loja, r.tipo, r.tema, r.ref, r.acertou, r.nome, r.cargo, r.criado_em, r.atualizado_em
        from gn_foco_registros r
       where r.data between p_de and p_ate and r.loja = v_loja
       order by r.data, r.criado_em;
  else
    raise exception 'Sem acesso ao Foco de hoje.' using errcode = '42501';
  end if;
end $function$;

revoke all on function public.gn_foco_registrar(uuid, text, text, text, boolean) from public;
revoke all on function public.gn_foco_listar(uuid, date, date) from public;
grant execute on function public.gn_foco_registrar(uuid, text, text, text, boolean) to anon, authenticated;
grant execute on function public.gn_foco_listar(uuid, date, date) to anon, authenticated;

-- 🥩 Alerta diário (28/12/2026). Pedido do dono: aviso por dia que a loja é obrigada a responder ("dá para expandir depois para outros itens").
-- A conta esperado × contado mora no app (gn-carne-alerta.js, sobre gn-acompanhamento.js); aqui ficam quem viu, a resposta e a recontagem.
-- Uma linha por assunto × dia × loja. Só pelas funções; tabela fechada. Teste: tests/sql/alerta_diario_teste.sql.
create table if not exists public.gn_alerta_diario (
  assunto text not null, data date not null, loja text not null,       -- loja = userKey
  itens jsonb not null default '[]',                                    -- o que o alerta mostrou, com a diferença daquela hora
  visto_em timestamptz, visto_por text, opcao text, texto text,
  numeros jsonb, antes jsonb, aplicado boolean not null default false,  -- recontagem: números novos, os antigos e se já valem na contagem
  respondido_em timestamptz, respondido_por text,
  primary key (assunto, data, loja));
alter table public.gn_alerta_diario enable row level security;

-- Quem responde: gerente ou sub, sempre pela PRÓPRIA loja (a do cadastro, nunca a que o aparelho disser).
create or replace function public._gn_alerta_diario_loja(p_token uuid, p_data date) returns gn_usuarios language plpgsql stable security definer set search_path = public as $$
declare u gn_usuarios; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
begin
  u := _gn_sessao_usuario(p_token);
  if lower(coalesce(u.cargo, '')) not in ('gerente', 'sub_gerente') or not exists (select 1 from _gn_conf_lojas() where uk = u.loja) then
    raise exception 'Só gerente ou sub da loja responde este alerta.' using errcode = '42501'; end if;
  if p_data is null or p_data > v_hoje or p_data < v_hoje - 2 then raise exception 'Este alerta já passou.'; end if;
  return u;
end $$;

create or replace function public.gn_alerta_diario_visto(p_token uuid, p_assunto text, p_data date, p_itens jsonb) returns boolean language plpgsql security definer set search_path = public as $$
declare u gn_usuarios := _gn_alerta_diario_loja(p_token, p_data);
begin
  if p_assunto <> 'carnes' or jsonb_typeof(p_itens) <> 'array' or length(p_itens::text) > 4000 then return false; end if;
  insert into gn_alerta_diario (assunto, data, loja, itens, visto_em, visto_por) values (p_assunto, p_data, u.loja, p_itens, now(), u.nome) on conflict do nothing;
  return true;
end $$;

-- Só diz se já foi respondido (a tela pergunta antes de abrir, sem pedir senha).
create or replace function public.gn_alerta_diario_respondido(p_assunto text, p_data date, p_loja text) returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from gn_alerta_diario where assunto = p_assunto and data = p_data and loja = p_loja and respondido_em is not null) $$;

-- Resposta das carnes. Com números: vale na contagem do dia (checklist_carnes), guardando o antigo. Na segunda não aplica: a contagem de
-- segunda abre a semana e só o mestre mexe nela. A marca <dia>RecEm faz o Check-list aberto em outro aparelho aceitar o número novo.
create or replace function public.gn_alerta_carnes_responder(p_token uuid, p_data date, p_itens jsonb, p_opcao text, p_texto text, p_numeros jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare u gn_usuarios := _gn_alerta_diario_loja(p_token, p_data); a gn_alerta_diario; v_chk text; v_seg date := date_trunc('week', p_data)::date; v_dia text;
  v_c jsonb; v_antes jsonb := '{}'; k text; v numeric; cd jsonb; v_ref numeric; v_num jsonb := nullif(p_numeros, '{}'); v_txt text := nullif(btrim(coalesce(p_texto, '')), '');
begin
  if jsonb_typeof(p_itens) <> 'array' or length(p_itens::text) > 4000 or coalesce(btrim(p_opcao), '') = '' or length(p_opcao) > 120 or length(coalesce(v_txt, '')) > 500 then raise exception 'Resposta inválida.'; end if;
  if v_num is null and length(coalesce(v_txt, '')) < 5 then raise exception 'Explique em poucas palavras o que aconteceu.'; end if;
  perform pg_advisory_xact_lock(hashtext('gn_alerta_diario' || u.loja));
  select * into a from gn_alerta_diario where assunto = 'carnes' and data = p_data and loja = u.loja;
  if a.respondido_em is not null then return jsonb_build_object('ok', true, 'ja', true, 'por', a.respondido_por); end if;   -- reenvio ou outra pessoa: vale a primeira
  v_dia := (array['seg','ter','qua','qui','sex','sab','dom'])[extract(isodow from p_data)::int];
  if v_num is not null then
    if jsonb_typeof(v_num) <> 'object' then raise exception 'Resposta inválida.'; end if;
    select chk into v_chk from _gn_conf_lojas() where uk = u.loja;
    insert into checklist_carnes (semana_inicio, semana_fim, loja, carnes) values (v_seg, v_seg + 6, v_chk, '{}') on conflict (semana_inicio, loja) do nothing;
    select coalesce(carnes, '{}') into v_c from checklist_carnes where semana_inicio = v_seg and loja = v_chk for update;
    for k in select jsonb_object_keys(v_num) loop
      if k not in ('carne_sol', 'picanha', 'carne_seca', 'camarao') or jsonb_typeof(v_num -> k) <> 'number' then raise exception 'Resposta inválida.'; end if;
      v := (v_num ->> k)::numeric; cd := coalesce(v_c -> k, '{}');
      if v < 0 or v > 5000 then raise exception 'Confira o número: % kg não parece certo.', v; end if;
      -- Mais de 10 vezes tudo o que a semana já teve é dígito a mais.
      select sum(_gn_conf_num(e.value)) into v_ref from jsonb_each_text(cd) e where e.key = 'inicial' or e.key ~ '^ent_';
      if coalesce(v_ref, 0) >= 5 and v > 10 * v_ref then raise exception 'Confira o número: % kg é muito mais do que a loja teve na semana.', v; end if;
      v_antes := v_antes || jsonb_build_object(k, cd -> v_dia);
      if v_dia <> 'seg' then v_c := v_c || jsonb_build_object(k, cd || jsonb_build_object(v_dia, v, v_dia || 'RecEm', now(), v_dia || 'RecPor', u.nome)); end if;
    end loop;
    if v_dia <> 'seg' then update checklist_carnes set carnes = v_c where semana_inicio = v_seg and loja = v_chk; end if;
  end if;
  insert into gn_alerta_diario as t (assunto, data, loja, itens, visto_em, visto_por, opcao, texto, numeros, antes, aplicado, respondido_em, respondido_por)
  values ('carnes', p_data, u.loja, p_itens, now(), u.nome, p_opcao, v_txt, v_num, nullif(v_antes, '{}'), v_num is not null and v_dia <> 'seg', now(), u.nome)
  on conflict (assunto, data, loja) do update set opcao = excluded.opcao, texto = excluded.texto, numeros = excluded.numeros, antes = excluded.antes,
    aplicado = excluded.aplicado, respondido_em = excluded.respondido_em, respondido_por = excluded.respondido_por;
  insert into gn_chk_auditoria (loja, usuario, acao, detalhes) values (u.loja, u.nome, 'ALERTA_CARNES_RESPONDIDO',
    jsonb_build_object('data', p_data, 'opcao', p_opcao, 'texto', v_txt, 'antes', nullif(v_antes, '{}'), 'numeros', v_num, 'aplicado', v_num is not null and v_dia <> 'seg'));
  return jsonb_build_object('ok', true, 'aplicado', v_num is not null and v_dia <> 'seg');
end $$;

create or replace function public.gn_alerta_diario_listar(p_token uuid, p_assunto text, p_de date, p_ate date) returns jsonb language plpgsql stable security definer set search_path = public as $$
begin
  perform _gn_conf_mestre(p_token);
  return coalesce((select jsonb_agg(to_jsonb(a) order by a.data, a.loja) from gn_alerta_diario a where a.assunto = p_assunto and a.data between p_de and p_ate), '[]');
end $$;

revoke all on public.gn_alerta_diario from public;
revoke all on function public._gn_alerta_diario_loja(uuid, date), public.gn_alerta_diario_visto(uuid, text, date, jsonb), public.gn_alerta_diario_respondido(text, date, text),
  public.gn_alerta_carnes_responder(uuid, date, jsonb, text, text, jsonb), public.gn_alerta_diario_listar(uuid, text, date, date) from public;
do $$ begin
  revoke all on public.gn_alerta_diario from anon, authenticated;
  revoke all on function public._gn_alerta_diario_loja(uuid, date) from anon, authenticated;
  grant execute on function public.gn_alerta_diario_visto(uuid, text, date, jsonb), public.gn_alerta_diario_respondido(text, date, text),
    public.gn_alerta_carnes_responder(uuid, date, jsonb, text, text, jsonb), public.gn_alerta_diario_listar(uuid, text, date, date) to anon, authenticated;
exception when undefined_object then null; end $$;

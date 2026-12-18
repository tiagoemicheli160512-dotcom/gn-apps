-- Caixa — "dias juntos" pelo Painel (18/12/2026).
-- Quando a loja lança o movimento de dois dias num caixa só (Nova América 16+17/09;
-- Boulevard 16+17/12, erro no fechamento do período no sistema), o dia absorvido nunca
-- terá caixa próprio e a trava do Caixa/Home exigiria pra sempre um caixa que não existe.
-- A exceção mora em gn_lojas.all_data.caixa_dias_juntos (lida por _caixaDiasJuntos em
-- gn-caixa.html e pelo bloqueio de caixa de ontem da Home):
--   { "2026-12-17": { com: "2026-12-16", por, em, motivo } }
-- Até aqui só entrava por SQL. Agora o mestre marca no Painel › Trocar loja ›
-- 📎 Caixa: dias juntos, com nome + senha mestra conferidos aqui.
--
-- Regras (as mesmas do que a trava aceita, pra exceção nunca esconder falta de verdade):
--   • dia já passou (antes de hoje em Brasília) e é a partir de 01/09/2026 (início da trava);
--   • o caixa que absorveu (p_com) é outro dia, no máximo 3 dias de distância, e está
--     FECHADO, sem turno aberto;
--   • o dia absorvido não tem caixa FECHADO (se tem, não precisa de exceção);
--   • motivo com 5+ letras.
-- jsonb_set no banco: não reescreve o resto do all_data (Lojas/RH mesclam ao gravar).
create or replace function public.gn_caixa_dias_juntos_definir(
  p_nome text, p_senha text, p_loja text, p_com_key text, p_dia date,
  p_com date default null, p_motivo text default null, p_remover boolean default false)
returns jsonb language plpgsql security definer set search_path = public as $$
declare
  v_quem text; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_antes jsonb; v_depois jsonb; v_chave text := to_char(p_dia, 'YYYY-MM-DD');
  v_fech int; v_abertos int;
begin
  v_quem := public._gn_estoque_autorizador(p_nome, p_senha);
  -- p_loja = chave do caixa (userKey, pode ter espaço e acento: 'SÃO GONÇALO', 'NOVA AMERICA').
  if p_loja is null or length(p_loja) > 40 or not exists (select 1 from gn_caixa_fechamento where loja = p_loja) then raise exception 'Loja inválida.'; end if;
  if p_com_key is null or p_com_key !~ '^[A-Z_]{3,40}$' then raise exception 'Loja inválida.'; end if;
  if p_dia is null then raise exception 'Informe o dia.'; end if;

  select all_data->'caixa_dias_juntos' into v_antes from gn_lojas where loja = p_com_key for update;
  if not found then raise exception 'Loja % não encontrada.', p_com_key; end if;

  if coalesce(p_remover, false) then
    if v_antes is null or not (v_antes ? v_chave) then raise exception 'Não há exceção nesse dia.'; end if;
  else
    if p_dia >= v_hoje then raise exception 'Só dia que já passou.'; end if;
    if p_dia < date '2026-09-01' then raise exception 'Antes de 01/09/2026 o caixa não é cobrado.'; end if;
    if p_com is null then raise exception 'Informe o dia do caixa que absorveu.'; end if;
    if p_com = p_dia then raise exception 'Os dois dias são iguais.'; end if;
    if abs(p_com - p_dia) > 3 then raise exception 'O caixa que absorveu tem que ser de até 3 dias de distância.'; end if;
    if length(btrim(coalesce(p_motivo, ''))) < 5 then raise exception 'Escreva o motivo (pelo menos 5 letras).'; end if;
    select count(*) filter (where status = 'FECHADO'), count(*) filter (where status <> 'FECHADO')
      into v_fech, v_abertos from gn_caixa_fechamento where loja = p_loja and data = p_com;
    if v_fech = 0 then raise exception 'O caixa de % não está fechado — não dá pra dizer que ele absorveu outro dia.', to_char(p_com, 'DD/MM'); end if;
    if v_abertos > 0 then raise exception 'O caixa de % tem turno aberto. Feche antes.', to_char(p_com, 'DD/MM'); end if;
    if exists (select 1 from gn_caixa_fechamento where loja = p_loja and data = p_dia and status = 'FECHADO') then
      raise exception 'O dia % já tem caixa fechado — não precisa de exceção.', to_char(p_dia, 'DD/MM');
    end if;
  end if;

  insert into gn_backup_ajustes (motivo, dados)
  values ('CAIXA_DIAS_JUNTOS ' || p_loja || ' ' || v_chave || case when coalesce(p_remover, false) then ' (remover)' else '' end || ' — antes',
          jsonb_build_object('loja', p_com_key, 'caixa_dias_juntos', v_antes));

  if coalesce(p_remover, false) then
    update gn_lojas set all_data = jsonb_set(all_data, '{caixa_dias_juntos}', coalesce(all_data->'caixa_dias_juntos', '{}'::jsonb) - v_chave)
     where loja = p_com_key;
    insert into gn_chk_auditoria (loja, usuario, acao, detalhes)
    values (p_loja, v_quem, 'CAIXA_DIAS_JUNTOS_REMOVER', jsonb_build_object('dia', v_chave, 'antes', v_antes->v_chave));
  else
    update gn_lojas set all_data = jsonb_set(all_data, '{caixa_dias_juntos}',
        coalesce(all_data->'caixa_dias_juntos', '{}'::jsonb) || jsonb_build_object(v_chave, jsonb_build_object(
          'com', to_char(p_com, 'YYYY-MM-DD'), 'por', v_quem,
          'em', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'motivo', btrim(p_motivo))))
     where loja = p_com_key;
    insert into gn_chk_auditoria (loja, usuario, acao, detalhes)
    values (p_loja, v_quem, 'CAIXA_DIAS_JUNTOS', jsonb_build_object('dia', v_chave, 'com', to_char(p_com, 'YYYY-MM-DD'), 'motivo', btrim(p_motivo)));
  end if;

  select coalesce(all_data->'caixa_dias_juntos', '{}'::jsonb) into v_depois from gn_lojas where loja = p_com_key;
  return v_depois;
end $$;
revoke all on function public.gn_caixa_dias_juntos_definir(text, text, text, text, date, date, text, boolean) from public;
grant execute on function public.gn_caixa_dias_juntos_definir(text, text, text, text, date, date, text, boolean) to anon, authenticated;

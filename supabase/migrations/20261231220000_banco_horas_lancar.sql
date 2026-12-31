-- Banco de horas: um lançamento de cada vez (31/12/2026, pedido do Tiago).
-- O app regravava o mês inteiro com a cópia da tela: dois aparelhos no mesmo mês apagavam o lançamento um do outro.
-- Agora só a linha da pessoa muda, com o mês travado durante a gravação.
--   p_idade_ms: há quanto tempo a pessoa tocou em Salvar (fila sem internet). A hora é a do banco, não a do celular.
--   Lançamento guardado que chega depois de outro mais novo da mesma pessoa e mês não passa por cima ("aplicou": false).
create or replace function _gn_bh_chave(p text) returns text language sql immutable as $$
  select regexp_replace(normalize(lower(btrim(coalesce(p, ''))), NFD), E'[\u0300-\u036f\\s\\-]+', '', 'g')
$$;

create or replace function gn_banco_lancar(p_loja text, p_mes text, p_reg jsonb, p_idade_ms bigint default 0)
returns jsonb language plpgsql set search_path = public as $$
declare
  v_k text := _gn_bh_chave(p_reg->>'nome'); v_em timestamptz; v_regs jsonb; v_velho jsonb; v_novo jsonb; v_h numeric;
begin
  if coalesce(btrim(p_loja), '') = '' or v_k = '' then raise exception 'loja e nome são obrigatórios' using errcode = '22023'; end if;
  if p_mes !~ '^20[0-9]{2}-(0[1-9]|1[0-2])$' then raise exception 'mês inválido' using errcode = '22023'; end if;
  if jsonb_typeof(p_reg->'horas') is distinct from 'number' then raise exception 'horas inválidas' using errcode = '22023'; end if;
  v_h := (p_reg->>'horas')::numeric;
  if abs(v_h) > 744 then raise exception 'mais horas do que o mês tem' using errcode = '22023'; end if;
  v_em := clock_timestamp() - make_interval(secs => least(greatest(coalesce(p_idade_ms, 0), 0), 7776000000) / 1000.0);
  v_novo := jsonb_strip_nulls(jsonb_build_object('nome', btrim(p_reg->>'nome'), 'horas', v_h, 'obs', coalesce(p_reg->>'obs', ''),
    'semBanco', nullif(p_reg->>'semBanco', ''), 'em', to_char(v_em at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"')));

  insert into gn_banco_horas (loja, mes, registros) values (p_loja, p_mes, '[]') on conflict (loja, mes) do nothing;
  select registros into v_regs from gn_banco_horas where loja = p_loja and mes = p_mes for update;
  if jsonb_typeof(v_regs) is distinct from 'array' then raise exception 'mês com formato inesperado' using errcode = '22023'; end if;

  select e into v_velho from jsonb_array_elements(v_regs) e where _gn_bh_chave(e->>'nome') = v_k limit 1;
  if v_velho->>'em' is not null and (v_velho->>'em')::timestamptz > v_em then
    return jsonb_build_object('ok', true, 'aplicou', false, 'registros', v_regs);
  end if;
  if v_velho is null then v_regs := v_regs || jsonb_build_array(v_novo);
  else
    select jsonb_agg(case when _gn_bh_chave(e->>'nome') = v_k then v_novo else e end order by o) into v_regs
      from jsonb_array_elements(v_regs) with ordinality t(e, o);
  end if;
  update gn_banco_horas set registros = v_regs, updated_at = now() where loja = p_loja and mes = p_mes;
  return jsonb_build_object('ok', true, 'aplicou', true, 'registros', v_regs);
end $$;
revoke all on function gn_banco_lancar(text, text, jsonb, bigint) from public;
grant execute on function gn_banco_lancar(text, text, jsonb, bigint) to anon, authenticated;
notify pgrst, 'reload schema';

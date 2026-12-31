-- Escala: horário "desta semana em diante" (31/12/2026).
-- Com o 5x2 efetivado, as semanas seguintes já estão gravadas com o horário do plano; mudar o horário no Check-list valia
-- só na semana aberta e na segunda-feira seguinte o antigo voltava (Bangu). Aqui o horário novo vai para as semanas
-- seguintes DA MESMA PESSOA. Regras:
--   * a FOLGA nunca muda de dia: `dias` não é tocado. O horário entra só no dia em que a pessoa trabalha naquela semana;
--   * o horário de cada dia da semana fica no revezamento (rev5x2.hd), então o domingo trabalhado de uma semana que ainda vai
--     nascer, ou a folga que trocar de dia, já pega o horário novo;
--   * na semana aberta só muda o revezamento: o dia a dia dela é o que a loja digitou;
--   * férias, atestado, falta, meio turno e contrato encerrado ficam como estão.
-- p_nomes: nome de hoje e depois os anteriores. p_hd: { "0": {"entrada","saida"}, … } só com os dias que mudam (0 = segunda).
create or replace function public.gn_escala_horario_adiante(p_loja text, p_idx int, p_nomes text[], p_hd jsonb, p_base text default null, p_por text default null)
returns jsonb language plpgsql volatile security invoker set search_path to 'public' as $$
declare v jsonb; w jsonb; f jsonb; n jsonb; hd jsonb; rh jsonb; d int; q int; k text; pos int; nome text; v_sem int := 0; v_aqui boolean := false; mudou jsonb := '{}'; e jsonb; st text;
begin
  if jsonb_typeof(p_hd) is distinct from 'object' or p_hd = '{}' or p_idx is null or coalesce(array_length(p_nomes, 1), 0) = 0 then
    raise exception 'dados inválidos' using errcode = '22023'; end if;
  for k, e in select * from jsonb_each(p_hd) loop
    if k !~ '^[0-6]$' or coalesce(e->>'entrada', '') !~ '^\d\d:\d\d$' or coalesce(e->>'saida', '') !~ '^\d\d:\d\d$' or e->>'entrada' = e->>'saida' then
      raise exception 'horário inválido' using errcode = '22023'; end if;
  end loop;
  select all_data into v from gn_comissoes where loja = p_loja for update;
  if not found then return jsonb_build_object('ok', false); end if;
  for k in select key from jsonb_object_keys(v) key where key ~ '^\d{1,3}$' and key::int >= p_idx order by key::int loop
    w := v->k;
    if jsonb_typeof(w->'funcs') is distinct from 'array' then continue; end if;
    pos := null;
    foreach nome in array p_nomes loop       -- só quando o nome é único na semana: na dúvida, não mexe
      if trim(coalesce(nome, '')) = '' then continue; end if;
      select count(*), min(o) - 1 into q, pos from jsonb_array_elements(w->'funcs') with ordinality x(j, o)
       where lower(trim(j->>'nome')) = lower(trim(nome)) and coalesce(j->>'arquivado', 'false') <> 'true';
      if q = 1 then exit; end if;
      pos := null;
      if q > 1 then exit; end if;
    end loop;
    if pos is null then continue; end if;
    f := w->'funcs'->pos; n := f;
    if jsonb_typeof(f->'rev5x2'->'hd') = 'array' then
      rh := f->'rev5x2'->'hd';
      for d in 0..6 loop if p_hd ? d::text and rh->d is not null then rh := jsonb_set(rh, array[d::text], jsonb_build_object('entrada', p_hd->d::text->>'entrada', 'saida', p_hd->d::text->>'saida')); end if; end loop;
      n := jsonb_set(n, '{rev5x2,hd}', rh);
    end if;
    if k::int = p_idx then v_aqui := true;
    else
      hd := case when jsonb_typeof(f->'horario_dias') = 'array' then f->'horario_dias' else '[]' end;
      while jsonb_array_length(hd) < 7 loop hd := hd || '[{"entrada":"","saida":""}]'::jsonb; end loop;
      for d in 0..6 loop
        st := coalesce(nullif(f->'dias'->>d, ''), 'PRESENTE');
        if p_hd ? d::text and st in ('PRESENTE', 'HORISTA', 'JOVEM APRENDIZ') then
          hd := jsonb_set(hd, array[d::text], (case when jsonb_typeof(hd->d) = 'object' then hd->d else '{}' end) || jsonb_build_object('entrada', p_hd->d::text->>'entrada', 'saida', p_hd->d::text->>'saida'));
        end if;
      end loop;
      n := jsonb_set(n, '{horario_dias}', hd);
      if coalesce(p_base, '') <> '' then n := jsonb_set(n, '{horario}', to_jsonb(p_base)); end if;
    end if;
    if n is distinct from f then
      w := jsonb_set(jsonb_set(w, array['funcs', pos::text], n), '{_lastEdit}', to_jsonb((extract(epoch from clock_timestamp()) * 1000)::bigint));
      mudou := mudou || jsonb_build_object(k, w);
      if k::int > p_idx then v_sem := v_sem + 1; end if;
    end if;
  end loop;
  if mudou <> '{}' then
    update gn_comissoes set all_data = all_data || mudou, updated_at = now(), updated_by = coalesce(p_por, updated_by) where loja = p_loja;
  end if;
  return jsonb_build_object('ok', true, 'semanas', v_sem, 'aqui', v_aqui);
end $$;
grant execute on function public.gn_escala_horario_adiante(text, int, text[], jsonb, text, text) to anon, authenticated;
notify pgrst, 'reload schema';

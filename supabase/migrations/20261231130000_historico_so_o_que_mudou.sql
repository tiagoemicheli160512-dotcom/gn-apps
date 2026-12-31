-- Histórico mais leve (31/12/2026, ok do dono): a cada gravação da Escala ele montava e comparava a linha inteira da
-- loja (Bangu: 2,7 MB), várias vezes. Agora separa antes o que mudou. O que é anotado é exatamente o mesmo.
-- Só troca a função; não liga nem desliga nada.
create or replace function public._gn_hist_trg() returns trigger
language plpgsql security definer set search_path = public as $$
declare a jsonb; b jsonb; j jsonb; m jsonb; h jsonb; c jsonb; v_loja text; v_ap text; q text; oa jsonb; na jsonb;
begin
  begin
    -- Linha grande (Escala e Lojas): fica só com as semanas e campos de cima que mudaram antes de montar a linha.
    if tg_op = 'UPDATE' and tg_table_name in ('gn_comissoes', 'gn_lojas') then
      if jsonb_typeof(old.all_data) = 'object' and jsonb_typeof(new.all_data) = 'object' then
        select coalesce(jsonb_object_agg(k, va) filter (where va is not null), '{}'), coalesce(jsonb_object_agg(k, vb) filter (where vb is not null), '{}') into oa, na
          from (select coalesce(x.key, y.key) k, x.value va, y.value vb from jsonb_each(old.all_data) x full join jsonb_each(new.all_data) y on x.key = y.key
                 where x.value is distinct from y.value) z;
        old.all_data := oa; new.all_data := na;
      end if;
    end if;
    a := to_jsonb(old) - '{rev,updated_at,atualizado_em,log}'::text[];
    if tg_op = 'UPDATE' then
      b := to_jsonb(new) - '{rev,updated_at,atualizado_em,log}'::text[];
      if a - 'updated_by' = b - 'updated_by' then return null; end if;
      m := _gn_hist_dif(a - 'updated_by', b - 'updated_by');
      if m = '[]' then return null; end if;
    else
      select jsonb_build_array(jsonb_build_object('p', '', 'a', jsonb_object_agg(key, _gn_hist_valor(value)), 'd', null)) into m from jsonb_each(a);
    end if;
    j := coalesce(b, a);
    select jsonb_object_agg(key, value) into c from jsonb_each(j)
     where key in ('data', 'turno', 'fechamento_id', 'pedido_id', 'provisao_id', 'catalogo_id', 'fornecedor', 'data_operacao', 'semana_inicio', 'data_contagem', 'data_entrega') and value <> 'null';
    v_loja := coalesce(j->>'loja', j->>'loja_slug');
    if v_loja is null and j->>'fechamento_id' is not null then
      select f.loja, coalesce(c, '{}') || jsonb_build_object('data', f.data, 'turno', f.turno) into v_loja, c from gn_caixa_fechamento f where f.id = (j->>'fechamento_id')::uuid;
    elsif v_loja is null and j->>'provisao_id' is not null then
      select p.loja_slug, coalesce(c, '{}') || jsonb_build_object('catalogo_id', p.catalogo_id, 'fornecedor', p.fornecedor) into v_loja, c from gn_provisoes p where p.id = (j->>'provisao_id')::uuid;
    end if;
    -- Aparelho = código curto do endereço + navegador: serve para dizer "foi o mesmo aparelho", sem guardar o endereço.
    begin
      h := nullif(current_setting('request.headers', true), '')::jsonb;
      v_ap := left(md5(coalesce(h->>'cf-connecting-ip', h->>'x-forwarded-for', '') || coalesce(h->>'user-agent', '')), 6)
              || case when h->>'user-agent' ~* 'iphone|ipad' then ' iPhone' when h->>'user-agent' ~* 'android' then ' Android' else ' Computador' end;
    exception when others then v_ap := null; end;
    -- Quem salvou: nome|app que o app manda junto (gn-lojas-config.js). Direto no banco, ninguém: o updated_by da linha é de outra gravação.
    begin
      q := nullif(convert_from(decode(h->>'x-gn-quem', 'base64'), 'UTF8'), '');
      if split_part(q, '|', 2) <> '' then c := coalesce(c, '{}') || jsonb_build_object('app', left(split_part(q, '|', 2), 40)); end if;
      q := nullif(left(split_part(q, '|', 1), 60), '');
    exception when others then q := null; end;
    if q is null and tg_op = 'UPDATE' and h is not null then q := j->>'updated_by'; end if;
    insert into gn_historico (tabela, chave, loja, op, quem, aparelho, ctx, mudou, perda)
    values (tg_table_name, coalesce(j->>'id', concat_ws('|', j->>'loja', j->>'data')), v_loja, left(tg_op, 1),
            q, case when h is not null then v_ap end, c, m, tg_op = 'DELETE' or _gn_hist_perda(tg_table_name, m));
  exception when others then
    raise warning 'historico (%): %', tg_table_name, sqlerrm;
  end;
  return null;
end $$;

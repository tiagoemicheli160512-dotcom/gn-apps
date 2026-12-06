-- Dia em que a mercadoria CHEGOU, quando a confirmação na Entrega é feita depois da
-- contagem de segunda. O Estoque inteligente põe cada recebimento na semana do
-- validado_em (o toque em Confirmar); entrega de sábado confirmada na segunda depois
-- da contagem caía na semana nova, mas já tinha sido contada na contagem que fechou a
-- semana anterior — sobrava na semana nova e faltava na velha (22% das entregas
-- cruzavam semana em nov/2026). Agora o Lojas pergunta "chegou antes da contagem de
-- segunda?" e grava aqui a data que vale pro estoque. Nulo = vale o validado_em.

alter table public.gn_recebimentos add column if not exists chegou_em date;
comment on column public.gn_recebimentos.chegou_em is
  'Dia em que a mercadoria chegou, quando difere da semana do validado_em (resposta a "chegou antes da contagem de segunda?" no Lojas › Entrega). Nulo = vale o validado_em.';

drop function if exists public.gn_entrega_confirmar(uuid, uuid, text, numeric, numeric, date, numeric, numeric, numeric, text, text, numeric, text);

create or replace function public.gn_entrega_confirmar(
  p_prov uuid, p_rec_id uuid, p_status text,
  p_qtd_prevista numeric default null, p_valor_previsto numeric default null,
  p_data_entrega date default null, p_qtd_recebida numeric default null,
  p_valor_recebido numeric default null, p_diferenca numeric default null,
  p_validado_por text default null, p_nota_numero text default null,
  p_nota_valor numeric default null, p_obs text default null,
  p_chegou_em date default null)
returns text language plpgsql security definer set search_path to 'public' as $function$
declare v_status text;
begin
  if p_status not in ('RECEBIDO_OK', 'DIVERGENCIA') then raise exception 'status inválido: %', p_status; end if;
  select status into v_status from gn_provisoes where id = p_prov for update;
  if not found then return 'nao_existe'; end if;
  if exists (select 1 from gn_recebimentos where id = p_rec_id) then return 'ja_gravada'; end if;
  if exists (select 1 from gn_recebimentos where provisao_id = p_prov) then return 'outra_sessao'; end if;
  if v_status = 'AGUARDANDO' then
    update gn_provisoes set status = p_status, atualizado_em = now(),
      qtd_prevista = coalesce(p_qtd_prevista, qtd_prevista),
      valor_previsto = coalesce(p_valor_previsto, valor_previsto),
      data_entrega = coalesce(p_data_entrega, data_entrega)
    where id = p_prov;
  elsif v_status not in ('RECEBIDO_OK', 'DIVERGENCIA') then
    return 'status_' || v_status;
  end if;
  insert into gn_recebimentos (id, provisao_id, qtd_recebida, valor_recebido, diferenca_qtd, validado_por, nota_numero, nota_valor, observacao, chegou_em)
  values (p_rec_id, p_prov, p_qtd_recebida, p_valor_recebido, p_diferenca, p_validado_por, p_nota_numero, p_nota_valor, p_obs, p_chegou_em);
  return case when v_status = 'AGUARDANDO' then 'ok' else 'recuperada' end;
end $function$;

grant execute on function public.gn_entrega_confirmar(uuid, uuid, text, numeric, numeric, date, numeric, numeric, numeric, text, text, numeric, text, date) to anon, authenticated;

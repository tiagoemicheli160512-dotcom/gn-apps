-- Rendimento confirmado pelo mestre na tela (DRE › Fichas › Corrigir). `rendimento_und` preenchido
-- (KG, L, UNID, PCT) = o custo no prato passa a ser quantidade × custo da receita ÷ rendimento
-- (gnFichas.custoFicha). Nulo = continua a proporção do caderno de abril: nada muda sozinho.
-- O rendimento de antes da 1ª correção fica em rendimento_caderno.
alter table public.gn_fichas_tecnicas add column if not exists rendimento_und text
  check (rendimento_und in ('KG', 'L', 'UNID', 'PCT'));

create or replace function public.gn_ficha_salvar(p_num integer, p_dados jsonb, p_por text, p_o_que text)
returns jsonb language plpgsql security definer set search_path to 'public' as $function$
declare r gn_fichas_tecnicas; v_rend numeric := (p_dados->>'rendimento')::numeric;
begin
  if coalesce(trim(p_por), '') = '' then raise exception 'informe quem alterou'; end if;
  if v_rend is not null and v_rend <= 0 then raise exception 'rendimento tem que ser maior que zero'; end if;
  update gn_fichas_tecnicas set
    nome = coalesce(p_dados->>'nome', nome),
    ingredientes = coalesce(p_dados->'ingredientes', ingredientes),
    rendimento_caderno = case when v_rend is not null and v_rend is distinct from rendimento
      then coalesce(rendimento_caderno, rendimento) else rendimento_caderno end,
    rendimento = coalesce(v_rend, rendimento),
    rendimento_und = coalesce(p_dados->>'rendimento_und', rendimento_und),
    status = coalesce(p_dados->>'status', status),
    motivos = coalesce(p_dados->'motivos', motivos),
    obs = case when p_dados ? 'obs' then p_dados->>'obs' else obs end,
    atualizado_por = p_por, atualizado_em = now(),
    historico = historico || jsonb_build_array(jsonb_build_object('em', now(), 'por', p_por, 'o_que', left(coalesce(p_o_que, 'alterou'), 200)))
  where num = p_num returning * into r;
  if not found then raise exception 'ficha % não existe', p_num; end if;
  return to_jsonb(r);
end $function$;

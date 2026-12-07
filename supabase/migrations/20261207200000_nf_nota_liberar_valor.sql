-- NF nota por nota — 2ª etapa (07/12/2026, "Pode fazer assim"):
--   1. Liberação NOTA A NOTA pelo mestre (nome + senha conferidos no banco), com motivo.
--   2. Aviso de nota lançada com VALOR muito diferente do que a Entrega registrou (a Coca
--      317026 da Nova Iguaçu entrou com R$ 8.822 pra R$ 655 — esconde nota faltando na
--      regra por valor). Medido: 184 notas batem (±5%), 10 passam de 1,4× (6 delas 7× ou mais).
--   3. gn_nf_notas_faltando passa a devolver os dois casos (coluna `situacao`) só quando o app
--      pede (p_incluir_valor) — app antigo em cache continua recebendo só as que faltam.
create table if not exists public.gn_nf_liberacoes_nota (
  loja_slug    text not null,
  numero       text not null,            -- só dígitos, sem zero à esquerda (o mesmo da conferência)
  motivo       text not null,
  liberado_por text not null,
  criado_em    timestamptz not null default now(),
  primary key (loja_slug, numero)
);
alter table public.gn_nf_liberacoes_nota enable row level security;
drop policy if exists gn_nf_liberacoes_nota_ler on public.gn_nf_liberacoes_nota;
create policy gn_nf_liberacoes_nota_ler on public.gn_nf_liberacoes_nota for select to anon, authenticated using (true);

-- Só mestre (_gn_estoque_autorizador). Grava a liberação e a auditoria juntas.
create or replace function public.gn_nf_nota_liberar(p_nome text, p_senha text, p_loja_slug text, p_numero text, p_motivo text, p_loja_nome text default null)
returns public.gn_nf_liberacoes_nota
language plpgsql security definer set search_path to 'public'
as $$
declare v_quem text; v_num text; v_row public.gn_nf_liberacoes_nota;
begin
  v_quem := public._gn_estoque_autorizador(p_nome, p_senha);
  if p_loja_slug is null or p_loja_slug !~ '^[a-z_]{3,40}$' then raise exception 'Loja inválida.'; end if;
  v_num := ltrim(regexp_replace(coalesce(p_numero, ''), '\D', '', 'g'), '0');
  if length(v_num) < 3 then raise exception 'Número de nota inválido.'; end if;
  if length(btrim(coalesce(p_motivo, ''))) < 5 then raise exception 'Escreva o motivo da liberação.'; end if;
  insert into gn_nf_liberacoes_nota (loja_slug, numero, motivo, liberado_por)
  values (p_loja_slug, v_num, btrim(p_motivo), v_quem)
  on conflict (loja_slug, numero) do update set motivo = excluded.motivo, liberado_por = excluded.liberado_por, criado_em = now()
  returning * into v_row;
  insert into gn_chk_auditoria (loja, usuario, acao, detalhes)
  values (coalesce(p_loja_nome, p_loja_slug), v_quem, 'LIBERAR_NOTA_NF',
          jsonb_build_object('loja_slug', p_loja_slug, 'numero', v_num, 'motivo', btrim(p_motivo), 'tabela', 'gn_nf_liberacoes_nota'));
  return v_row;
end $$;
revoke all on function public.gn_nf_nota_liberar(text, text, text, text, text, text) from public;
grant execute on function public.gn_nf_nota_liberar(text, text, text, text, text, text) to anon, authenticated;

drop function if exists public.gn_nf_notas_faltando(jsonb, date);
create or replace function public.gn_nf_notas_faltando(p_lojas jsonb, p_desde date default '2026-11-23', p_incluir_valor boolean default false)
returns table(loja text, loja_slug text, fornecedor text, numero text, nota_digitada text,
              nota_valor numeric, recebido numeric, itens integer, recebido_em date,
              situacao text, lancado numeric)
language sql stable
as $$
  with mapa as (
    select key as loja, value as slug from jsonb_each_text(coalesce(p_lojas, '{}'::jsonb))
  ),
  -- Valor lançado por número: qtd × custoUnit de todas as linhas da(s) nota(s) com esse número.
  lancadas as (
    select m.slug, ltrim(t, '0') as num,
           sum(coalesce((e->>'qtd')::numeric, 0) * coalesce((e->>'custoUnit')::numeric, 0)) as valor
      from mapa m
      join gn_lojas l on l.loja = m.loja
      cross join lateral jsonb_each(coalesce(l.all_data->'entradasAll', '{}'::jsonb)) b(k, v)
      cross join lateral jsonb_array_elements(case when jsonb_typeof(b.v) = 'array' then b.v else '[]'::jsonb end) e
      cross join lateral regexp_split_to_table(regexp_replace(coalesce(e->>'nf', ''), '[.,[:space:]]', '', 'g'), '\D+') t
     where length(ltrim(t, '0')) >= 3
     group by 1, 2
  ),
  rec as (
    select m.loja, p.loja_slug,
           coalesce(nullif(trim(p.fornecedor_entregue), ''), p.fornecedor) as fornecedor,
           trim(r.nota_numero) as nota_digitada,
           max(r.nota_valor) as nota_valor,
           round(sum(coalesce(r.valor_recebido, p.valor_previsto, 0))::numeric, 2) as recebido,
           count(*)::int as itens,
           min((r.validado_em at time zone 'America/Sao_Paulo')::date) as recebido_em
      from gn_recebimentos r
      join gn_provisoes p on p.id = r.provisao_id
      join mapa m on m.slug = p.loja_slug
     where r.validado_em >= (p_desde::timestamp at time zone 'America/Sao_Paulo')
       and coalesce(r.qtd_recebida, 0) > 0
       and coalesce(trim(r.nota_numero), '') <> ''
     group by 1, 2, 3, 4
  ),
  por_numero as (
    select rec.*, ltrim(t, '0') as num,
           array_length(regexp_split_to_array(regexp_replace(rec.nota_digitada, '[.,[:space:]]', '', 'g'), '\D+'), 1) as partes
      from rec
      cross join lateral regexp_split_to_table(regexp_replace(rec.nota_digitada, '[.,[:space:]]', '', 'g'), '\D+') t
     where length(ltrim(t, '0')) >= 3
       and not exists (select 1 from gn_nf_liberacoes_nota lb where lb.loja_slug = rec.loja_slug and lb.numero = ltrim(t, '0'))
  )
  -- A mesma nota pode vir dividida entre dois "fornecedores" da Entrega (TOP ALTO e TOP
  -- MATHEUS com o mesmo número, cada um com a sua parte): compara com a SOMA das partes e
  -- também com a maior (quando cada parte foi digitada com o total da nota).
  , com_soma as (
    select x.*, sum(coalesce(x.nota_valor, 0)) over (partition by x.loja_slug, x.num) as nv_soma,
                max(coalesce(x.nota_valor, 0)) over (partition by x.loja_slug, x.num) as nv_max
      from por_numero x
  )
  select x.loja, x.loja_slug, x.fornecedor, x.num, x.nota_digitada, x.nota_valor, x.recebido, x.itens, x.recebido_em,
         case when la.num is null then 'falta' else 'valor' end, round(la.valor, 2)
    from com_soma x
    left join lancadas la on la.slug = x.loja_slug and la.num = x.num
   where la.num is null
      -- Valor: só campo com UMA nota (com duas, o valor digitado é a soma das duas) e com
      -- valor da nota na Entrega. Fora de 70%–130% e mais de R$ 50 de diferença. Pode ser
      -- erro na Entradas (qtd × caixa) ou na Entrega ("1.4247" em vez de 1.424,70).
      or (p_incluir_valor and x.partes = 1 and coalesce(x.nota_valor, 0) > 0
          and not (la.valor between x.nv_soma * 0.7 and x.nv_soma * 1.3)
          and not (la.valor between x.nv_max * 0.7 and x.nv_max * 1.3)
          and abs(la.valor - x.nv_soma) > 50 and abs(la.valor - x.nv_max) > 50)
   order by x.loja, x.recebido_em, x.fornecedor;
$$;
grant execute on function public.gn_nf_notas_faltando(jsonb, date, boolean) to anon, authenticated;

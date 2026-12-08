-- Feriado TRABALHADO (08/12/2026): data em que é feriado mas o estoque trabalha normalmente.
-- O estoquista não é barrado pela regra "feriado é folga" (gn-escala-acesso.js) naquele dia,
-- naquela loja. loja_slug '*' = todas. Só mestre, pelo Painel (gn_feriado_trabalhado_definir).
create table if not exists public.gn_feriados_trabalhados (
  data        date not null,
  loja_slug   text not null,
  motivo      text not null,
  criado_por  text not null,
  criado_em   timestamptz not null default now(),
  primary key (data, loja_slug)
);
alter table public.gn_feriados_trabalhados enable row level security;
drop policy if exists gn_feriados_trabalhados_ler on public.gn_feriados_trabalhados;
create policy gn_feriados_trabalhados_ler on public.gn_feriados_trabalhados for select to anon, authenticated using (true);
grant select on public.gn_feriados_trabalhados to anon, authenticated;

create or replace function public.gn_feriado_trabalhado_definir(
  p_nome text, p_senha text, p_data date, p_lojas text[] default null,
  p_motivo text default null, p_remover boolean default false)
returns setof public.gn_feriados_trabalhados
language plpgsql security definer set search_path to 'public' as $$
declare v_quem text; v_lojas text[]; v_hoje date := (now() at time zone 'America/Sao_Paulo')::date; s text;
begin
  v_quem := public._gn_estoque_autorizador(p_nome, p_senha);
  if p_data is null then raise exception 'Informe a data.'; end if;
  v_lojas := case when p_lojas is null or cardinality(p_lojas) = 0 then array['*'] else p_lojas end;
  foreach s in array v_lojas loop
    if s <> '*' and s !~ '^[a-z_]{3,40}$' then raise exception 'Loja inválida: %', s; end if;
  end loop;
  if coalesce(p_remover, false) then
    delete from gn_feriados_trabalhados where data = p_data and loja_slug = any(v_lojas);
    insert into gn_chk_auditoria (loja, usuario, acao, detalhes)
    values ('GERAL', v_quem, 'FERIADO_TRABALHADO_REMOVER',
            jsonb_build_object('data', p_data, 'lojas', to_jsonb(v_lojas), 'tabela', 'gn_feriados_trabalhados'));
  else
    if p_data < v_hoje then raise exception 'Só hoje ou data futura.'; end if;
    if length(btrim(coalesce(p_motivo, ''))) < 5 then raise exception 'Escreva o motivo (pelo menos 5 letras).'; end if;
    insert into gn_feriados_trabalhados (data, loja_slug, motivo, criado_por)
    select p_data, x, btrim(p_motivo), v_quem from unnest(v_lojas) x
    on conflict (data, loja_slug) do update set motivo = excluded.motivo, criado_por = excluded.criado_por, criado_em = now();
    insert into gn_chk_auditoria (loja, usuario, acao, detalhes)
    values ('GERAL', v_quem, 'FERIADO_TRABALHADO',
            jsonb_build_object('data', p_data, 'lojas', to_jsonb(v_lojas), 'motivo', btrim(p_motivo), 'tabela', 'gn_feriados_trabalhados'));
  end if;
  return query select * from gn_feriados_trabalhados where data >= v_hoje - 7 order by data, loja_slug;
end $$;
grant execute on function public.gn_feriado_trabalhado_definir(text, text, date, text[], text, boolean) to anon, authenticated;

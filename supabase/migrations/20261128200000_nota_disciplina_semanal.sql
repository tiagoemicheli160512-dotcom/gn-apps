-- Histórico semanal da nota de disciplina operacional (28/11/2026). "Maravilha, quero sim"
-- — gráfico de evolução da nota por loja. A nota mistura bloqueios da semana com a situação
-- do momento (divergência, manutenção, NF, empréstimo), que não dá pra reconstruir depois:
-- por isso o histórico começa agora, sem inventar o passado.
--   Uma linha por semana (segunda, Brasília) × loja. O Painel grava a da semana corrente
--   toda vez que calcula; o valor que fica é o do último cálculo da semana.
create table if not exists public.gn_nota_disciplina (
  semana_ini date not null,           -- segunda-feira da semana (Brasília)
  loja text not null,                 -- userKey (BANGU, SÃO GONÇALO…)
  nota smallint not null check (nota between 0 and 100),
  itens jsonb,                        -- {bloq:{n,pts,txt}, diverg:…, manut:…, nf:…, emp:…}
  atualizado_em timestamptz not null default now(),
  primary key (semana_ini, loja)
);
alter table public.gn_nota_disciplina enable row level security;
drop policy if exists gn_nota_disciplina_ler on public.gn_nota_disciplina;
create policy gn_nota_disciplina_ler on public.gn_nota_disciplina for select using (true);
grant select on public.gn_nota_disciplina to anon, authenticated;

-- Grava a nota da semana CORRENTE (só ela: semana fechada não se reescreve).
-- p_linhas = [{loja, nota, itens}]. Gravação só por aqui (sem insert/update direto do anon).
create or replace function public.gn_nota_gravar(p_linhas jsonb)
returns integer
language plpgsql security definer set search_path = public
as $$
declare
  hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  seg date := hoje - ((extract(isodow from hoje)::int) - 1);
  a jsonb; n integer := 0;
begin
  for a in select * from jsonb_array_elements(coalesce(p_linhas, '[]'::jsonb)) loop
    if coalesce(a->>'loja', '') = '' or upper(a->>'loja') in ('GERAL', 'MAGLIA') then continue; end if;
    if (a->>'nota') is null or (a->>'nota') !~ '^\d+$' or (a->>'nota')::int > 100 then continue; end if;
    insert into gn_nota_disciplina (semana_ini, loja, nota, itens, atualizado_em)
    values (seg, left(a->>'loja', 60), (a->>'nota')::int, a->'itens', now())
    on conflict (semana_ini, loja) do update
      set nota = excluded.nota, itens = excluded.itens, atualizado_em = now();
    n := n + 1;
  end loop;
  return n;
end $$;
grant execute on function public.gn_nota_gravar(jsonb) to anon, authenticated;

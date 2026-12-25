-- Contagem: a que horas a loja contou (24/12/2026). Pedido do Tiago: "Número, eles precisam ser cada
-- vez mais precisos". gn_contagens_pedido só sabe a hora do ENVIO (9h às 17h); a conta do estoque
-- precisa da hora da CONTAGEM para saber se uma entrega do dia já estava na prateleira.
--
-- Só ACRESCENTA: uma tabela nova e uma função. Nenhuma tabela existente muda. O app funciona sem ela
-- (a resposta fica no aparelho e o Estoque usa a hora do envio, como hoje).
-- Leitura aberta como a das contagens; gravação só pela função, que confere loja, dia e hora.
-- Desfazer: drop function public.gn_contagem_hora_salvar(text, date, timestamptz, boolean, text);
--           drop table public.gn_contagem_hora;

create table if not exists public.gn_contagem_hora (
  loja_slug     text not null check (char_length(loja_slug) between 2 and 40),
  data_contagem date not null,
  contado_em    timestamptz not null,
  ontem         boolean not null default false,
  por           text not null default '' check (char_length(por) <= 80),
  criado_em     timestamptz not null default now(),
  atualizado_em timestamptz not null default now(),
  primary key (loja_slug, data_contagem)
);
alter table public.gn_contagem_hora enable row level security;
revoke all on public.gn_contagem_hora from anon, authenticated;
grant select on public.gn_contagem_hora to anon, authenticated;
drop policy if exists gn_contagem_hora_ler on public.gn_contagem_hora;
create policy gn_contagem_hora_ler on public.gn_contagem_hora for select to anon, authenticated using (true);

create or replace function public.gn_contagem_hora_salvar(p_loja_slug text, p_data date, p_contado_em timestamptz, p_ontem boolean default false, p_por text default '')
 returns boolean
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_hoje date := (now() at time zone 'America/Sao_Paulo')::date;
  v_dia  date := (p_contado_em at time zone 'America/Sao_Paulo')::date;
begin
  if p_loja_slug is null or p_data is null or p_contado_em is null then
    raise exception 'Faltou a loja, o dia ou a hora.';
  end if;
  if not exists (select 1 from gn_contagens_pedido where loja_slug = p_loja_slug) then
    raise exception 'Loja desconhecida.';
  end if;
  -- A resposta pode subir depois, quando a internet volta: até 3 dias.
  if p_data > v_hoje or p_data < v_hoje - 3 then raise exception 'Dia fora do prazo.'; end if;
  if p_contado_em > now() + interval '5 minutes' or v_dia > p_data or v_dia < p_data - 1 then
    raise exception 'Hora da contagem inválida.';
  end if;
  insert into gn_contagem_hora (loja_slug, data_contagem, contado_em, ontem, por)
  values (p_loja_slug, p_data, p_contado_em, coalesce(p_ontem, false), left(btrim(coalesce(p_por, '')), 80))
  on conflict (loja_slug, data_contagem) do update
    set contado_em = excluded.contado_em, ontem = excluded.ontem, por = excluded.por, atualizado_em = now();
  return true;
end $function$;
revoke all on function public.gn_contagem_hora_salvar(text, date, timestamptz, boolean, text) from public;
grant execute on function public.gn_contagem_hora_salvar(text, date, timestamptz, boolean, text) to anon, authenticated;

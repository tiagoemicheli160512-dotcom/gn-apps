-- Teste da migração 20261228150000_nf_numero_repetido.sql num Postgres descartável (NUNCA no banco da
-- rede). Cria a base, aplica a migração duas vezes e termina com "TUDO OK". Dados inventados.
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<caminho da migração> -f nf_numero_repetido_teste.sql <banco vazio>
create table gn_lojas (loja text, all_data jsonb);
create table gn_provisoes (id int primary key, loja_slug text, fornecedor text, fornecedor_entregue text, valor_previsto numeric);
create table gn_recebimentos (provisao_id int, nota_numero text, nota_valor numeric, valor_recebido numeric, qtd_recebida numeric, validado_em timestamptz);
create table gn_nf_liberacoes_nota (loja_slug text, numero text, criado_em timestamptz default now(), primary key (loja_slug, numero));
create function gn_nf_tokens(t text) returns setof text language sql immutable as $$ select ltrim(x, '0') from regexp_split_to_table(regexp_replace(coalesce(t, ''), '[^0-9/-]', '', 'g'), '[/-]') x where length(ltrim(x, '0')) >= 3 $$;
create function receber(i int, f text, n text, d text) returns void language sql as $$
  insert into gn_provisoes values (i, 'a', f, null, 10); insert into gn_recebimentos values (i, n, 10, 10, 1, (d || ' 12:00-03')::timestamptz) $$;
insert into gn_lojas values ('A', '{"entradasAll":{"A|2027-01-04":[{"nf":"77777","qtd":1,"custoUnit":10}]}}');
\i :mig
\i :mig
select receber(1, 'F', '1234', '2026-11-25'), receber(2, 'F', '1234', '2026-12-28'), receber(3, 'F', '1234', '2027-01-05'), receber(4, 'F', '1234', '2027-01-12'),
       receber(5, 'F', '77777', '2027-01-05'), receber(6, 'G', '8888-9999', '2027-01-06'), receber(7, 'H', '5555', '2026-12-22');
do $$
declare r text; v constant jsonb := '{"A":"a"}';
begin
  select string_agg(numero || ':' || to_char(recebido_em, 'DD/MM') || ':' || itens, ' ' order by recebido_em, numero) into r from gn_nf_notas_faltando(v);
  if r <> '1234:25/11:2 5555:22/12:1 1234:05/01:2 8888:06/01:1 9999:06/01:1' then raise exception 'separação %', r; end if;
  raise notice 'OK: o número repetido ganha uma linha própria a partir de 04/01, e a nota lançada não aparece';
  insert into gn_nf_liberacoes_nota values ('a', '1234', '2027-01-06 10:00-03'), ('a', '5555', '2026-12-20 10:00-03'), ('a', '8888', '2027-01-06 08:00-03');
  select string_agg(numero || ':' || to_char(recebido_em, 'DD/MM') || ':' || itens, ' ' order by recebido_em, numero) into r from gn_nf_notas_faltando(v);
  if r <> '9999:06/01:1 1234:12/01:1' then raise exception 'liberação %', r; end if;
  raise notice 'OK: a liberação vale até o dia dela; antes de 04/01 continua valendo sempre';
  update gn_nf_liberacoes_nota set criado_em = '2027-01-13 10:00-03' where numero = '1234';
  if exists (select 1 from gn_nf_notas_faltando(v) where numero = '1234') then raise exception 'liberar de novo'; end if;
  raise notice 'OK: liberar de novo cobre a entrega nova';
end $$;
\echo TUDO OK

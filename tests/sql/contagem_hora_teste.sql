-- Teste da migração 20261224230000_contagem_hora.sql num Postgres descartável (não no banco da rede).
-- Precisa antes: papéis anon/authenticated e gn_contagens_pedido(loja_slug). Termina com "TUDO OK".
do $$
declare hoje date := (now() at time zone 'America/Sao_Paulo')::date; ini timestamptz := (hoje::timestamp at time zone 'America/Sao_Paulo'); n int; h timestamptz; o boolean;
  ruim text[]; q text;
begin
  perform gn_contagem_hora_salvar('bangu', hoje, ini - interval '30 minutes', true, 'Ana');
  perform gn_contagem_hora_salvar('bangu', hoje, ini, false, 'Bia');
  select count(*), max(contado_em), bool_or(ontem) into n, h, o from gn_contagem_hora where loja_slug = 'bangu';
  if n <> 1 or h <> ini or o then raise exception 'uma linha por loja e dia, vale a última: % % %', n, h, o; end if;
  raise notice 'OK: uma linha por loja e dia, vale a última resposta';
  perform gn_contagem_hora_salvar('bangu', hoje - 2, ini - interval '40 hours', false, repeat('x', 200));
  if (select char_length(por) from gn_contagem_hora where data_contagem = hoje - 2) <> 80 then raise exception 'nome comprido'; end if;
  raise notice 'OK: resposta atrasada sobe (até 3 dias)';
  ruim := array[
    format('select gn_contagem_hora_salvar(%L, %L, %L)', 'inventada', hoje, ini),
    format('select gn_contagem_hora_salvar(%L, %L, %L)', 'bangu', hoje, now() + interval '2 hours'),
    format('select gn_contagem_hora_salvar(%L, %L, %L)', 'bangu', hoje, ini - interval '30 hours'),
    format('select gn_contagem_hora_salvar(%L, %L, %L)', 'bangu', hoje + 1, ini),
    format('select gn_contagem_hora_salvar(%L, %L, %L)', 'bangu', hoje - 9, ini - interval '216 hours'),
    format('select gn_contagem_hora_salvar(null, %L, %L)', hoje, ini)];
  foreach q in array ruim loop
    begin execute q; exception when others then continue; end;
    raise exception 'devia recusar: %', q;
  end loop;
  raise notice 'OK: recusa loja inventada, hora futura, dia fora do prazo e campo vazio';
end $$;
set role anon;
do $$ begin
  perform * from gn_contagem_hora;
  perform gn_contagem_hora_salvar('bangu', (now() at time zone 'America/Sao_Paulo')::date, now() - interval '1 minute', false, 'app');
  begin insert into gn_contagem_hora (loja_slug, data_contagem, contado_em) values ('bangu', '2020-01-01', now()); raise exception 'GRAVOU'; exception when insufficient_privilege then null; end;
  begin delete from gn_contagem_hora; raise exception 'APAGOU'; exception when insufficient_privilege then null; end;
  raise notice 'OK: chave pública lê e responde pela função, mas não grava nem apaga direto';
end $$;
reset role;
do $$ begin raise notice 'TUDO OK'; end $$;

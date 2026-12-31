-- Teste da migração 20261231200000 num Postgres descartável (NUNCA no banco da rede). Termina com "TUDO OK".
-- Uso: psql -v ON_ERROR_STOP=1 -v mig=<a migração> -f escala_horario_adiante_teste.sql <banco vazio>
do $$ begin create role anon; exception when duplicate_object then null; end $$;
do $$ begin create role authenticated; exception when duplicate_object then null; end $$;
grant usage on schema public to anon;
create table gn_comissoes (loja text primary key, all_data jsonb, updated_at timestamptz, updated_by text, rev bigint default 0);
create function gn_rev_mais_um() returns trigger language plpgsql as $$ begin new.rev := coalesce(old.rev, 0) + 1; return new; end $$;
create trigger gn_rev before update on gn_comissoes for each row execute function gn_rev_mais_um();
alter table gn_comissoes enable row level security;
create policy l on gn_comissoes for select using (true);
create policy g on gn_comissoes for update using (true);
grant select, update on gn_comissoes to anon;
\i :mig
\i :mig
create function pes(n text, folgas int[], ex jsonb default '{}') returns jsonb language sql as $$
  select jsonb_build_object('nome', n, 'horario', '08:00-16:00',
    'dias', (select jsonb_agg(case when d = any(folgas) then 'FOLGA' else 'PRESENTE' end order by d) from generate_series(0, 6) d),
    'horario_dias', (select jsonb_agg(case when d = any(folgas) then '{"entrada":"","saida":""}'::jsonb else '{"entrada":"08:00","saida":"16:00"}' end order by d) from generate_series(0, 6) d),
    'rev5x2', jsonb_build_object('ini', 49, 'seq', '[[1,6],[1,3]]'::jsonb, 'hd', (select jsonb_agg('{"entrada":"08:00","saida":"16:00"}'::jsonb) from generate_series(0, 6)))) || ex $$;
insert into gn_comissoes select 'A', jsonb_build_object(
  '50', jsonb_build_object('funcs', jsonb_build_array(pes('Ana', '{1,6}'))),
  '51', jsonb_build_object('funcs', jsonb_build_array(pes('Bia', '{0,1}'), pes('Ana Lima', '{1,6}')), 'brutos', '[1]'::jsonb),
  '52', jsonb_build_object('funcs', jsonb_build_array(pes('Ana', '{1,3}'), pes('Bia', '{0,1}'))),
  '53', jsonb_build_object('funcs', jsonb_build_array(pes('Bia', '{0,1}'), pes('ana lima ', '{1,6}', '{"dias":["FÉRIAS","FOLGA","MEIO TURNO",null,"FALTA","PRESENTE","FOLGA"]}'))),
  '54', jsonb_build_object('funcs', jsonb_build_array(pes('Ana Lima', '{1,3}'), pes('Ana Lima', '{1,3}'))),
  '55', jsonb_build_object('funcs', jsonb_build_array(pes('Ana Lima', '{1,3}') - 'rev5x2' - 'horario_dias')),
  'folgas_conf', '{"51":1}'::jsonb), null, 'antes', 7;
create table antes as select * from gn_comissoes;
set role anon;
do $$
declare r jsonb; v jsonb; a jsonb; h text := '{"entrada": "08:00", "saida": "17:00"}'; velho text := '{"entrada": "08:00", "saida": "16:00"}'; vazio text := '{"entrada": "", "saida": ""}'; d int;
begin
  r := gn_escala_horario_adiante('A', 51, '{Ana Lima,Ana}', '{"0":{"entrada":"08:00","saida":"17:00"},"2":{"entrada":"08:00","saida":"17:00"},"3":{"entrada":"08:00","saida":"17:00"},"4":{"entrada":"08:00","saida":"17:00"},"6":{"entrada":"11:00","saida":"20:00"}}', '08:00-17:00', 'Gerente');
  if r <> '{"ok":true,"semanas":3,"aqui":true}' then raise exception 'retorno %', r; end if;
  select all_data into v from gn_comissoes; reset role; select all_data into a from antes;
  if v->'50' <> a->'50' or v->'54' <> a->'54' or v->'folgas_conf' <> a->'folgas_conf' then raise exception 'mexeu no passado, no nome repetido ou fora da semana'; end if;
  if v->'51'->'funcs'->0 <> a->'51'->'funcs'->0 or v->'52'->'funcs'->1 <> a->'52'->'funcs'->1 or v->'53'->'funcs'->0 <> a->'53'->'funcs'->0 or v->'51'->'brutos' <> '[1]' then raise exception 'mexeu no colega'; end if;
  -- semana aberta: só o revezamento
  if (v->'51'->'funcs'->1) - 'rev5x2' <> (a->'51'->'funcs'->1) - 'rev5x2' or v->'51'->'funcs'->1->'rev5x2'->'hd'->>6 <> '{"saida": "20:00", "entrada": "11:00"}' then raise exception 'semana aberta %', v->'51'->'funcs'->1; end if;
  -- domingo folga aqui, trabalhado na 52 (nome antigo): entra o horário do domingo; a folga (terça e quinta) não sai do lugar
  if v->'52'->'funcs'->0->'dias' <> a->'52'->'funcs'->0->'dias' or v->'52'->'funcs'->0->'horario_dias'->6 <> '{"entrada":"11:00","saida":"20:00"}'
     or v->'52'->'funcs'->0->'horario_dias'->3 <> vazio::jsonb or v->'52'->'funcs'->0->'horario_dias'->1 <> vazio::jsonb or v->'52'->'funcs'->0->'horario_dias'->0 <> h::jsonb
     or v->'52'->'funcs'->0->'horario_dias'->5 <> velho::jsonb or v->'52'->'funcs'->0->>'horario' <> '08:00-17:00' then raise exception 'semana 52 %', v->'52'->'funcs'->0; end if;
  for d in 50..55 loop if exists (select 1 from jsonb_array_elements(v->d::text->'funcs') with ordinality x(j, o) where j->'dias' is distinct from a->d::text->'funcs'->(o::int - 1)->'dias') then raise exception 'folga mudou na %', d; end if; end loop;
  -- férias, meio turno e falta ficam; dia sem status = presente
  if v->'53'->'funcs'->1->'horario_dias'->0 <> velho::jsonb or v->'53'->'funcs'->1->'horario_dias'->2 <> velho::jsonb or v->'53'->'funcs'->1->'horario_dias'->4 <> velho::jsonb or v->'53'->'funcs'->1->'horario_dias'->3 <> h::jsonb then raise exception 'semana 53 %', v->'53'->'funcs'->1; end if;
  if v->'55'->'funcs'->0->'horario_dias'->0 <> h::jsonb or jsonb_array_length(v->'55'->'funcs'->0->'horario_dias') <> 7 or v->'55'->'funcs'->0 ? 'rev5x2' then raise exception 'sem revezamento %', v->'55'; end if;
  if (select rev from gn_comissoes) <> 8 then raise exception 'rev'; end if;
  r := gn_escala_horario_adiante('A', 51, '{Ana Lima,Ana}', '{"0":{"entrada":"08:00","saida":"17:00"}}');
  if r->>'semanas' <> '0' or (select rev from gn_comissoes) <> 8 then raise exception 'repetir regravou %', r; end if;
  if gn_escala_horario_adiante('ZZ', 51, '{Ana}', '{"0":{"entrada":"08:00","saida":"17:00"}}')->>'ok' <> 'false' then raise exception 'loja que não existe'; end if;
  begin perform gn_escala_horario_adiante('A', 51, '{Ana}', '{"0":{"entrada":"08:00","saida":""}}'); raise exception 'aceitou vazio'; exception when invalid_parameter_value then null; end;
  begin perform gn_escala_horario_adiante('A', 51, '{Ana}', '{"7":{"entrada":"08:00","saida":"17:00"}}'); raise exception 'aceitou dia 7'; exception when invalid_parameter_value then null; end;
end $$;
select 'TUDO OK' as resultado;

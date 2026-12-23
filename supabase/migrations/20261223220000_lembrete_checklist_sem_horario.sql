-- Lembrete do Check-list: '00:00' a '00:00' na escala quer dizer "sem horário", não dia inteiro
-- (visto no ensaio de 23/12/2026, numa sub da Rancho). Entrada igual à saída não avisa ninguém.
-- A única mudança na fila é o `<` no lugar de `<=` na conta de quem vira a noite.

create or replace function public._gn_chk_lembrete_fila(p_agora timestamptz)
 returns uuid
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_local timestamp := p_agora at time zone 'America/Sao_Paulo';
  v_data  date := v_local::date;
  v_lote  uuid := gen_random_uuid();
  v_n     integer;
  v_min   integer := extract(hour from v_local) * 60 + extract(minute from v_local);
begin
  if v_min < 22 * 60 + 30 then return null; end if;

  create temp table if not exists _chk_abertas (loja text primary key, nome text) on commit drop;
  truncate _chk_abertas;
  insert into _chk_abertas (loja, nome)
  select distinct on (l.loja) l.loja, l.nome
    from (select upper(replace(btrim(c.loja), 'América', 'America')) loja, btrim(c.loja) nome
            from checklist_diario c
           where c.data_operacao = v_data and c.dia_fechado_em is null) l
   -- slug de gn-lojas-config.js: nome sem acento e com _, menos a Rancho, que é nova_iguacu
   cross join lateral (select case when l.loja = 'RANCHO' then 'nova_iguacu'
           else replace(translate(lower(l.loja), 'ãáâàéêíóôõúç', 'aaaaeeiooouc'), ' ', '_') end slug) s
   where l.loja <> 'MAGLIA'
     and not exists (select 1 from gn_lojas_fechadas f where f.data = v_data and f.loja_slug in ('*', s.slug))
     and not exists (select 1 from gn_lojas_status t where t.loja_slug = s.slug and t.ativa = false);

  update gn_push_fila f set lote = v_lote, status = 'pendente', atualizado_em = now()
   where f.tipo = 'chk23' and f.data = v_data and f.status <> 'enviado' and f.tentativas < 2
     and coalesce(f.codigo, 0) not in (404, 410)
     and exists (select 1 from _chk_abertas a where a.loja = f.loja);
  get diagnostics v_n = row_count;

  insert into gn_push_fila (lote, tipo, data, loja, usuario_id, nome, endpoint, titulo, corpo, url)
  select v_lote, 'chk23', v_data, a.loja, u.id, u.nome, i.endpoint,
         '📋 Check-list ainda aberto: ' || a.nome,
         'O Check-list de hoje (' || to_char(v_data, 'DD/MM') || ') não foi fechado. Toque para abrir e fechar antes de sair.',
         '/gn-checklist.html'
    from _chk_abertas a
    join gn_usuarios u on upper(btrim(u.loja)) = a.loja and u.ativo and lower(u.cargo) in ('gerente', 'sub_gerente')
    join gn_push_lembrete_aparelhos i on i.usuario_id = u.id
   where exists (select 1 from gn_presenca_loja p
                  where p.data = v_data and p.usuario_id = u.id
                    and _gn_hm(p.escala_entrada) <= v_min
                    and _gn_hm(p.escala_saida) + case when _gn_hm(p.escala_saida) < _gn_hm(p.escala_entrada) then 1440 else 0 end >= v_min)
  on conflict (tipo, data, endpoint) do nothing;
  if v_n = 0 then get diagnostics v_n = row_count; end if;

  return case when v_n > 0 then v_lote end;
end $function$;

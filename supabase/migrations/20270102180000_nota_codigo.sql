-- Número da nota lido do código de barras da foto (pedido do dono, 02/01/2027). Só acrescenta.
-- A chave de 44 algarismos fica ao lado da foto: dá para conferir o número digitado e, depois, o XML.
-- App antigo continua funcionando: p_chave tem padrão nulo e a lista só ganhou uma coluna no fim.
-- Desfazer: recriar as duas funções da 20261228130000 e tirar gn_nota_cnpj_fornecedores, _gn_nota_chave_ok e a coluna.
alter table public.gn_notas_fotos add column if not exists chave text;
create index if not exists gn_notas_fotos_cnpj on public.gn_notas_fotos (substr(chave, 7, 14)) where chave is not null;

-- O dígito confere os outros 43. Chave que não fecha a conta não é guardada.
create or replace function public._gn_nota_chave_ok(p text)
 returns boolean language sql immutable set search_path to 'public'
as $function$
  select case when p ~ '^[0-9]{44}$' then
    (select case when sum(substr(p, 44 - i, 1)::int * (2 + (i - 1) % 8)) % 11 < 2 then 0
                 else 11 - sum(substr(p, 44 - i, 1)::int * (2 + (i - 1) % 8)) % 11 end
       from generate_series(1, 43) i) = substr(p, 44, 1)::int else false end;
$function$;
revoke all on function public._gn_nota_chave_ok(text) from public, anon, authenticated;

drop function if exists public.gn_nota_foto_registrar(uuid, uuid, text, text, text, numeric, timestamptz, text, text);
create or replace function public.gn_nota_foto_registrar(p_token uuid, p_id uuid, p_loja text, p_fornecedor text,
  p_nota text, p_valor numeric, p_tirada timestamptz, p_por text, p_motivo text default null, p_chave text default null)
 returns text language plpgsql security definer set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_loja text := lower(btrim(coalesce(p_loja, ''))); v_m text := nullif(left(btrim(coalesce(p_motivo, '')), 200), ''); v_l text;
begin
  v_u := _gn_sessao_usuario(p_token);
  if v_loja !~ '^[a-z_]{3,30}$' or p_id is null then raise exception 'Loja inválida.'; end if;
  if (select count(*) from gn_notas_fotos where usuario_id = v_u.id::text and criado_em > now() - interval '1 day') >= 300 then
    raise exception 'Fotos demais hoje neste usuário.';
  end if;
  insert into gn_notas_fotos (id, loja_slug, fornecedor, nota_numero, nota_valor, motivo, por, usuario_id, tirada_em, libera_ate, chave)
  values (p_id, v_loja, left(p_fornecedor, 80), left(p_nota, 60), p_valor, v_m, left(p_por, 60), v_u.id::text,
          least(coalesce(p_tirada, now()), now()), now() + interval '1 hour', case when _gn_nota_chave_ok(p_chave) then p_chave end)
  on conflict (id) do update set libera_ate = excluded.libera_ate where gn_notas_fotos.usuario_id = excluded.usuario_id
  returning loja_slug into v_l;
  if v_l is null then raise exception 'Esta foto é de outra pessoa.'; end if;
  return case when v_m is null then v_l || '/' || p_id || '.jpg' end;
end $function$;

drop function if exists public.gn_notas_fotos_listar(uuid, date);
create or replace function public.gn_notas_fotos_listar(p_token uuid, p_desde date)
 returns table (id uuid, loja_slug text, fornecedor text, nota_numero text, motivo text, por text, tirada_em timestamptz, arquivo text, chave text)
 language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  if not _gn_nota_foto_pode_ver(p_token) then raise exception 'Sessão expirada — entre de novo no app.' using errcode = '28000'; end if;
  return query select f.id, f.loja_slug, f.fornecedor, f.nota_numero, f.motivo, f.por, f.tirada_em, o.name, f.chave
    from gn_notas_fotos f left join storage.objects o on o.bucket_id = 'gn-notas' and o.name = f.loja_slug || '/' || f.id || '.jpg'
   where f.tirada_em >= greatest(p_desde, current_date - 120)::timestamp at time zone 'America/Sao_Paulo'
   order by f.tirada_em desc, f.id limit 10000;
end $function$;

-- De que fornecedor costuma vir nota com este CNPJ (aprende com as fotos). Só nome e quantidade.
create or replace function public.gn_nota_cnpj_fornecedores(p_cnpj text)
 returns table (fornecedor text, notas bigint) language sql stable security definer set search_path to 'public'
as $function$
  select f.fornecedor, count(distinct f.chave) from gn_notas_fotos f
   where f.chave is not null and substr(f.chave, 7, 14) = p_cnpj and p_cnpj ~ '^[0-9]{14}$' and f.fornecedor is not null
   group by 1 order by 2 desc, 1 limit 10;
$function$;

revoke all on function public.gn_nota_foto_registrar(uuid, uuid, text, text, text, numeric, timestamptz, text, text, text), public.gn_notas_fotos_listar(uuid, date), public.gn_nota_cnpj_fornecedores(text) from public;
grant execute on function public.gn_nota_foto_registrar(uuid, uuid, text, text, text, numeric, timestamptz, text, text, text), public.gn_notas_fotos_listar(uuid, date), public.gn_nota_cnpj_fornecedores(text) to anon, authenticated;
notify pgrst, 'reload schema';

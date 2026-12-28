-- Foto da nota na Entrega (pedido do dono, 28/12/2026). Só acrescenta: nada do que existe muda.
-- A nota tem CNPJ e preço de compra, então o armazenamento gn-notas é FECHADO: guardar só com o nome
-- que gn_nota_foto_registrar dá (crachá, vale 1 hora) e ver só com o crachá de quem tem o Painel,
-- mandado no cabeçalho x-gn-cracha. Pelo app ninguém troca nem apaga.
-- A rede de entrega guarda cópia por endereço e NÃO olha o crachá: quem abre a foto põe ?v=<sorteado>
-- no endereço, senão a cópia ficaria aberta a quem soubesse o nome do arquivo (provado em 28/12/2026).
-- Desfazer: tirar as duas policies, as funções gn_nota*_foto*, a tabela e o bucket.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gn-notas', 'gn-notas', false, 3145728, array['image/jpeg']) on conflict (id) do nothing;

create table if not exists public.gn_notas_fotos (
  id uuid primary key,
  loja_slug text not null,
  fornecedor text,
  nota_numero text,
  nota_valor numeric,
  motivo text,               -- preenchido = confirmou sem foto
  por text,                  -- quem estava no app
  usuario_id text not null,  -- dono do crachá que enviou
  tirada_em timestamptz not null,
  criado_em timestamptz not null default now(),
  libera_ate timestamptz not null
);
create index if not exists gn_notas_fotos_tirada on public.gn_notas_fotos (tirada_em);
alter table public.gn_notas_fotos enable row level security;
revoke all on public.gn_notas_fotos from public, anon, authenticated;

-- Repetir com o mesmo id (internet caiu no meio) só renova a hora de envio.
create or replace function public.gn_nota_foto_registrar(p_token uuid, p_id uuid, p_loja text, p_fornecedor text,
  p_nota text, p_valor numeric, p_tirada timestamptz, p_por text, p_motivo text default null)
 returns text language plpgsql security definer set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_loja text := lower(btrim(coalesce(p_loja, ''))); v_m text := nullif(left(btrim(coalesce(p_motivo, '')), 200), ''); v_l text;
begin
  v_u := _gn_sessao_usuario(p_token);
  if v_loja !~ '^[a-z_]{3,30}$' or p_id is null then raise exception 'Loja inválida.'; end if;
  if (select count(*) from gn_notas_fotos where usuario_id = v_u.id::text and criado_em > now() - interval '1 day') >= 300 then
    raise exception 'Fotos demais hoje neste usuário.';
  end if;
  insert into gn_notas_fotos (id, loja_slug, fornecedor, nota_numero, nota_valor, motivo, por, usuario_id, tirada_em, libera_ate)
  values (p_id, v_loja, left(p_fornecedor, 80), left(p_nota, 60), p_valor, v_m, left(p_por, 60), v_u.id::text,
          least(coalesce(p_tirada, now()), now()), now() + interval '1 hour')
  on conflict (id) do update set libera_ate = excluded.libera_ate where gn_notas_fotos.usuario_id = excluded.usuario_id
  returning loja_slug into v_l;
  if v_l is null then raise exception 'Esta foto é de outra pessoa.'; end if;
  return case when v_m is null then v_l || '/' || p_id || '.jpg' end;
end $function$;

create or replace function public.gn_nota_foto_aceita(p_arquivo text)
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select exists (select 1 from gn_notas_fotos where loja_slug || '/' || id || '.jpg' = p_arquivo and motivo is null and libera_ate > now());
$function$;

create or replace function public._gn_nota_foto_pode_ver(p_token uuid)
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select exists (select 1 from gn_sessoes s join gn_usuarios g on g.id = s.usuario_id
    where s.token = p_token and s.revogado_em is null and s.expira_em > now() and g.ativo = true
      and lower(coalesce(g.cargo, '')) in ('mestre', 'supervisor', 'administrador', 'compras'));
$function$;
revoke all on function public._gn_nota_foto_pode_ver(uuid) from public, anon, authenticated;

create or replace function public.gn_nota_foto_ve()
 returns boolean language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  return _gn_nota_foto_pode_ver((current_setting('request.headers', true)::json ->> 'x-gn-cracha')::uuid);
exception when others then return false;
end $function$;

create or replace function public.gn_notas_fotos_listar(p_token uuid, p_desde date)
 returns table (id uuid, loja_slug text, fornecedor text, nota_numero text, motivo text, por text, tirada_em timestamptz, arquivo text)
 language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  if not _gn_nota_foto_pode_ver(p_token) then raise exception 'Sessão expirada — entre de novo no app.' using errcode = '28000'; end if;
  return query select f.id, f.loja_slug, f.fornecedor, f.nota_numero, f.motivo, f.por, f.tirada_em, o.name
    from gn_notas_fotos f left join storage.objects o on o.bucket_id = 'gn-notas' and o.name = f.loja_slug || '/' || f.id || '.jpg'
   where f.tirada_em >= greatest(p_desde, current_date - 120)::timestamp at time zone 'America/Sao_Paulo'
   order by f.tirada_em desc, f.id limit 1000;
end $function$;

revoke all on function public.gn_nota_foto_registrar(uuid, uuid, text, text, text, numeric, timestamptz, text, text), public.gn_nota_foto_aceita(text), public.gn_nota_foto_ve(), public.gn_notas_fotos_listar(uuid, date) from public;
grant execute on function public.gn_nota_foto_registrar(uuid, uuid, text, text, text, numeric, timestamptz, text, text), public.gn_nota_foto_aceita(text), public.gn_nota_foto_ve(), public.gn_notas_fotos_listar(uuid, date) to anon, authenticated;

drop policy if exists "gn-notas so com nome dado" on storage.objects;
create policy "gn-notas so com nome dado" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'gn-notas' and public.gn_nota_foto_aceita(name));
drop policy if exists "gn-notas ver com cracha" on storage.objects;
create policy "gn-notas ver com cracha" on storage.objects for select to anon, authenticated
  using (bucket_id = 'gn-notas' and public.gn_nota_foto_ve());
notify pgrst, 'reload schema';

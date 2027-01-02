-- Lançar a nota com a foto da Entrega do lado (pedido do dono, 02/01/2027). Só acrescenta.
-- Gerente, sub e estoquista passam a ver a foto das notas da PRÓPRIA loja, com o crachá. Quem já via tudo continua igual.
-- Depende de _gn_conf_lojas() (20261229001500), que liga a loja do cadastro ao nome usado nas fotos. Maglia não está lá.
-- Desfazer: drop policy "gn-notas ver a propria loja" on storage.objects; drop function gn_notas_fotos_loja, gn_nota_foto_ve_loja, _gn_nota_foto_slug.
create or replace function public._gn_nota_foto_slug(p_token uuid)
 returns text language sql stable security definer set search_path to 'public'
as $function$
  select l.slug from gn_sessoes s join gn_usuarios u on u.id = s.usuario_id join _gn_conf_lojas() l on l.uk = u.loja
   where s.token = p_token and s.revogado_em is null and s.expira_em > now() and u.ativo
     and lower(coalesce(u.cargo, '')) in ('gerente', 'sub_gerente', 'estoquista') limit 1;
$function$;
revoke all on function public._gn_nota_foto_slug(uuid) from public, anon, authenticated;

create or replace function public.gn_nota_foto_ve_loja(p_nome text)
 returns boolean language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  return coalesce(split_part(p_nome, '/', 1) = _gn_nota_foto_slug((current_setting('request.headers', true)::json ->> 'x-gn-cracha')::uuid), false);
exception when others then return false;
end $function$;

-- Sem valor e sem quem tirou: a tela só precisa achar a foto e conferir o código.
create or replace function public.gn_notas_fotos_loja(p_token uuid, p_slug text)
 returns table (nota_numero text, arquivo text, chave text, tirada_em timestamptz)
 language plpgsql stable security definer set search_path to 'public'
as $function$
begin
  if not (_gn_nota_foto_pode_ver(p_token) or coalesce(_gn_nota_foto_slug(p_token) = p_slug, false)) then
    raise exception 'Estas fotos são de outra loja.' using errcode = '42501'; end if;
  return query select f.nota_numero, o.name, f.chave, f.tirada_em
    from gn_notas_fotos f left join storage.objects o on o.bucket_id = 'gn-notas' and o.name = f.loja_slug || '/' || f.id || '.jpg'
   where f.loja_slug = p_slug and f.tirada_em >= now() - interval '75 days'
   order by f.tirada_em desc, f.id limit 1000;
end $function$;

revoke all on function public.gn_nota_foto_ve_loja(text), public.gn_notas_fotos_loja(uuid, text) from public;
grant execute on function public.gn_nota_foto_ve_loja(text), public.gn_notas_fotos_loja(uuid, text) to anon, authenticated;
drop policy if exists "gn-notas ver a propria loja" on storage.objects;
create policy "gn-notas ver a propria loja" on storage.objects for select to anon, authenticated
  using (bucket_id = 'gn-notas' and public.gn_nota_foto_ve_loja(name));
notify pgrst, 'reload schema';

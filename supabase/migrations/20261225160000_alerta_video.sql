-- Vídeo no alerta urgente da Home (pedido do dono, 25/12/2026). Só acrescenta: alerta sem vídeo grava
-- igual, e o app que já está no ar (4 argumentos) continua funcionando com a função nova.
-- Guardar o vídeo é só de quem manda alerta: a função dá um nome de arquivo (crachá de mestre ou
-- supervisor) e o armazenamento só aceita esse nome, por 1 hora. Ver o vídeo é por link público.
-- Desfazer: recriar gn_alerta_urgente_enviar com 4 argumentos (20261220110000) e remover o resto daqui.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('gn-videos', 'gn-videos', true, 31457280, array['video/mp4']) on conflict (id) do nothing;

alter table public.gn_alertas_urgentes add column if not exists video text;

create table if not exists public.gn_alertas_videos (
  arquivo text primary key,
  por text not null,
  criado_em timestamptz not null default now()
);
alter table public.gn_alertas_videos enable row level security;
revoke all on public.gn_alertas_videos from public, anon, authenticated;

create or replace function public.gn_alerta_video_novo(p_token uuid)
 returns text language plpgsql security definer set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_a text := 'alertas/' || gen_random_uuid() || '.mp4';
begin
  v_u := _gn_alerta_painel(p_token);
  insert into gn_alertas_videos (arquivo, por) values (v_a, v_u.nome);
  return v_a;
end $function$;
revoke all on function public.gn_alerta_video_novo(uuid) from public;
grant execute on function public.gn_alerta_video_novo(uuid) to anon, authenticated;

create or replace function public.gn_alerta_video_aceita(p_arquivo text)
 returns boolean language sql stable security definer set search_path to 'public'
as $function$
  select exists (select 1 from gn_alertas_videos where arquivo = p_arquivo and criado_em > now() - interval '1 hour');
$function$;
revoke all on function public.gn_alerta_video_aceita(text) from public;
grant execute on function public.gn_alerta_video_aceita(text) to anon, authenticated;

drop policy if exists "gn-videos so com nome dado" on storage.objects;
create policy "gn-videos so com nome dado" on storage.objects for insert to anon, authenticated
  with check (bucket_id = 'gn-videos' and public.gn_alerta_video_aceita(name));

drop function if exists public.gn_alerta_urgente_enviar(uuid, text[], text, text[]);
create or replace function public.gn_alerta_urgente_enviar(p_token uuid, p_lojas text[], p_motivo text, p_cargos text[], p_video text default null)
 returns integer language plpgsql security definer set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_n integer;
begin
  v_u := _gn_alerta_painel(p_token);
  if p_video is not null and not exists (select 1 from gn_alertas_videos v join storage.objects o
       on o.bucket_id = 'gn-videos' and o.name = v.arquivo where v.arquivo = p_video) then
    raise exception 'O vídeo não chegou. Envie de novo.';
  end if;
  insert into gn_alertas_urgentes (loja, criado_por, motivo, cargos, video)
  select l, v_u.nome, nullif(btrim(coalesce(p_motivo, '')), ''),
         case when coalesce(array_length(p_cargos, 1), 0) = 0 then null else p_cargos end, p_video
    from (select distinct btrim(x) l from unnest(coalesce(p_lojas, '{}'::text[])) x) s
   where l <> '';
  get diagnostics v_n = row_count;
  if v_n = 0 then raise exception 'Selecione pelo menos uma loja.'; end if;
  return v_n;
end $function$;
revoke all on function public.gn_alerta_urgente_enviar(uuid, text[], text, text[], text) from public;
grant execute on function public.gn_alerta_urgente_enviar(uuid, text[], text, text[], text) to anon, authenticated;
notify pgrst, 'reload schema';

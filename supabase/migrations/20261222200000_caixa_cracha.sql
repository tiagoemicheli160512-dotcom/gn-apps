-- Fechar tabelas abertas (22/12/2026): o Caixa passa a GRAVAR por função do banco que confere o
-- crachá de sessão (_gn_sessao_usuario). Pedido do Tiago (22/12): "Preparar o caixa".
--
-- PARTE 1 (esta migração): só ACRESCENTA funções. As 7 tabelas do caixa continuam como estão,
-- então o app de hoje segue funcionando igual até o app novo ser publicado, e depois dele também.
-- PARTE 2 (20261222200100, depois do app novo no ar e com o ok dele): tira a gravação direta.
--
-- Quem grava nas 7 tabelas: o app Caixa (gn-caixa.html, todas) e o RH (gn-rh.html, que tira o
-- link das fotos quando confirma a conferência). O resto (Home, Painel, Lojas, Check-list,
-- Pedidos, push, vídeo semanal) só lê, e a leitura não muda.
--
-- Regras do Caixa, as mesmas que a tela já aplica:
--   • entra quem tem a permissão "caixa" ou é gerente/mestre/admin (fazerLogin);
--   • quem é de uma loja só mexe no caixa da própria loja; quem é GERAL, em qualquer uma;
--   • só caixa ABERTO pode ser excluído (o botão da tela só existe nele);
--   • lançar, corrigir e apagar em caixa fechado continua valendo, como hoje.

create or replace function public._gn_caixa_loja_norm(p text)
 returns text
 language sql
 immutable
 set search_path to 'public'
as $function$
  select btrim(translate(upper(coalesce(p, '')), 'ÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ_', 'AAAAAEEEEIIIIOOOOOUUUUC '));
$function$;
revoke all on function public._gn_caixa_loja_norm(text) from public, anon, authenticated;

create or replace function public._gn_caixa_usuario(p_token uuid)
 returns public.gn_usuarios
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_p jsonb;
begin
  v_u := _gn_sessao_usuario(p_token);
  v_p := coalesce(v_u.permissoes, '{}'::jsonb) -> 'caixa';
  if lower(coalesce(v_u.cargo, '')) not in ('gerente', 'mestre', 'admin')
     and (v_p is null or v_p in ('false'::jsonb, 'null'::jsonb, '0'::jsonb, '""'::jsonb)) then
    raise exception 'Sem acesso ao GN Caixa.' using errcode = '42501';
  end if;
  return v_u;
end $function$;
revoke all on function public._gn_caixa_usuario(uuid) from public, anon, authenticated;

create or replace function public._gn_caixa_confere_loja(p_u public.gn_usuarios, p_loja text)
 returns void
 language plpgsql
 immutable
 set search_path to 'public'
as $function$
begin
  if _gn_caixa_loja_norm(p_u.loja) = 'GERAL' then return; end if;
  -- "is distinct from": loja nula nunca passa.
  if _gn_caixa_loja_norm(p_u.loja) = ''
     or _gn_caixa_loja_norm(p_u.loja) is distinct from _gn_caixa_loja_norm(p_loja) then
    raise exception 'Este caixa é de outra loja (%).', coalesce(p_loja, 'sem loja') using errcode = '42501';
  end if;
end $function$;
revoke all on function public._gn_caixa_confere_loja(public.gn_usuarios, text) from public, anon, authenticated;

-- Uma função só para as 7 tabelas, com o mesmo formato que o app já usa (tabela, ação, id, campos)
-- e a mesma resposta (lista de linhas; vazia quando a linha não existe). Assim nenhuma tela muda.
-- p_acao: POST (lançar), PATCH (corrigir) ou DELETE (apagar).
create or replace function public.gn_caixa_gravar(p_token uuid, p_tabela text, p_acao text, p_id uuid, p_dados jsonb)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare
  v_u gn_usuarios;
  v_fech boolean := p_tabela = 'gn_caixa_fechamento';
  v_pai uuid; v_loja text; v_status text;
  v_cols text; v_sets text; v_ruim text; v_id uuid; v_linha jsonb;
begin
  v_u := _gn_caixa_usuario(p_token);
  if p_tabela is null or p_tabela not in ('gn_caixa_fechamento', 'gn_caixa_comprovante', 'gn_caixa_despesa',
      'gn_caixa_suprimento', 'gn_caixa_gorjeta', 'gn_caixa_cancelamento', 'gn_caixa_transferencia') then
    raise exception 'Tabela inválida.' using errcode = '22023';
  end if;
  if p_acao is null or p_acao not in ('POST', 'PATCH', 'DELETE') then
    raise exception 'Ação inválida.' using errcode = '22023';
  end if;

  if p_acao in ('POST', 'PATCH') then
    if p_dados is null or jsonb_typeof(p_dados) <> 'object' or p_dados = '{}'::jsonb then
      raise exception 'Nada para gravar.' using errcode = '22023';
    end if;
    -- Só coluna que existe na tabela: o nome entra no comando, então nunca vem solto do app.
    select string_agg(k, ', ') into v_ruim from jsonb_object_keys(p_dados) k
     where not exists (select 1 from pg_attribute a
                        where a.attrelid = ('public.' || quote_ident(p_tabela))::regclass
                          and a.attnum > 0 and not a.attisdropped and a.attname = k);
    if v_ruim is not null then raise exception 'Campo desconhecido: %', v_ruim using errcode = '42703'; end if;
  end if;

  -- ── LANÇAR ──────────────────────────────────────────────────────────────────────────
  if p_acao = 'POST' then
    if v_fech then
      v_loja := p_dados ->> 'loja';
    else
      v_pai := (p_dados ->> 'fechamento_id')::uuid;
      select f.loja into v_loja from gn_caixa_fechamento f where f.id = v_pai;
      if not found then raise exception 'Este caixa não existe mais.' using errcode = '23503'; end if;
    end if;
    perform _gn_caixa_confere_loja(v_u, v_loja);
    v_id := (p_dados ->> 'id')::uuid;
    select string_agg(quote_ident(k), ', ') into v_cols from jsonb_object_keys(p_dados) k;
    begin
      execute format('insert into public.%1$I (%2$s) select %2$s from jsonb_populate_record(null::public.%1$I, $1)
                      on conflict (id) do nothing returning to_jsonb(%1$I.*)', p_tabela, v_cols)
        into v_linha using p_dados;
    exception when unique_violation then
      raise exception 'Este caixa já foi aberto em outro aparelho. Toque em abrir de novo.' using errcode = '23505';
    end;
    if v_linha is null then
      -- Reenvio do mesmo lançamento (a internet caiu depois de gravar e antes da resposta):
      -- devolve o que já está gravado, em vez de lançar duas vezes.
      if v_fech then
        select to_jsonb(f.*) into v_linha from gn_caixa_fechamento f where f.id = v_id
           and _gn_caixa_loja_norm(f.loja) = _gn_caixa_loja_norm(v_loja);
      else
        execute format('select to_jsonb(t.*) from public.%I t where t.id = $1 and t.fechamento_id = $2', p_tabela)
          into v_linha using v_id, v_pai;
      end if;
      if v_linha is null then raise exception 'Este lançamento já existe em outro caixa.' using errcode = '23505'; end if;
    end if;
    return jsonb_build_array(v_linha);
  end if;

  -- ── CORRIGIR / APAGAR ───────────────────────────────────────────────────────────────
  if p_id is null then raise exception 'Falta dizer qual lançamento.' using errcode = '22023'; end if;
  if v_fech then
    select f.loja, f.status into v_loja, v_status from gn_caixa_fechamento f where f.id = p_id for update;
  else
    execute format('select f.loja from public.%I t join public.gn_caixa_fechamento f on f.id = t.fechamento_id
                     where t.id = $1', p_tabela) into v_loja using p_id;
  end if;
  if v_loja is null then return '[]'::jsonb; end if;   -- já não existe: igual ao que o app recebia
  perform _gn_caixa_confere_loja(v_u, v_loja);

  if p_acao = 'DELETE' then
    if v_fech and v_status = 'FECHADO' then
      raise exception 'Este caixa já está fechado. Reabra antes de excluir.' using errcode = 'P0001';
    end if;
    execute format('delete from public.%1$I where id = $1 returning to_jsonb(%1$I.*)', p_tabela)
      into v_linha using p_id;
  else
    -- De quem é, de que dia e de que turno não muda pelo app (correção é pelo mestre, no banco).
    if p_dados ?| array['id', 'fechamento_id', 'loja', 'data', 'turno', 'criado_em'] then
      raise exception 'Este campo não pode ser trocado pelo app.' using errcode = '22023';
    end if;
    select string_agg(format('%1$I = r.%1$I', k), ', ') into v_sets from jsonb_object_keys(p_dados) k;
    execute format('update public.%1$I set %2$s from jsonb_populate_record(null::public.%1$I, $1) r
                     where %1$I.id = $2 returning to_jsonb(%1$I.*)', p_tabela, v_sets)
      into v_linha using p_dados, p_id;
  end if;
  return case when v_linha is null then '[]'::jsonb else jsonb_build_array(v_linha) end;
end $function$;
revoke all on function public.gn_caixa_gravar(uuid, text, text, uuid, jsonb) from public;
grant execute on function public.gn_caixa_gravar(uuid, text, text, uuid, jsonb) to anon, authenticated;

-- RH: ao confirmar a conferência, tira o link da foto do sistema e das fotos de despesa do
-- fechamento, tudo junto, e devolve os links que tirou. O app só apaga os arquivos que vierem aqui.
-- Entra quem entra no app RH: mestre/supervisor/administrador/compras (a não ser que esteja
-- desligado) e quem tem a permissão "rh".
create or replace function public.gn_rh_caixa_fotos_limpar(p_token uuid, p_fechamento_id uuid)
 returns jsonb
 language plpgsql
 security definer
 set search_path to 'public'
as $function$
declare v_u gn_usuarios; v_p jsonb; v_sis text; v_desp jsonb;
begin
  v_u := _gn_sessao_usuario(p_token);
  v_p := coalesce(v_u.permissoes, '{}'::jsonb) -> 'rh';
  if lower(coalesce(v_u.cargo, '')) in ('mestre', 'supervisor', 'administrador', 'compras') then
    if v_p is not null and v_p = 'false'::jsonb then
      raise exception 'Sem permissão para acessar GN RH.' using errcode = '42501';
    end if;
  elsif v_p is null or v_p in ('false'::jsonb, 'null'::jsonb, '0'::jsonb, '""'::jsonb) then
    raise exception 'Sem permissão para acessar GN RH.' using errcode = '42501';
  end if;
  select nullif(f.foto_sistema, '') into v_sis from gn_caixa_fechamento f where f.id = p_fechamento_id for update;
  if not found then raise exception 'Este caixa não existe mais.' using errcode = '23503'; end if;
  select coalesce(jsonb_agg(d.foto), '[]'::jsonb) into v_desp
    from gn_caixa_despesa d where d.fechamento_id = p_fechamento_id and coalesce(d.foto, '') <> '';
  update gn_caixa_fechamento set foto_sistema = null where id = p_fechamento_id and foto_sistema is not null;
  update gn_caixa_despesa set foto = null where fechamento_id = p_fechamento_id and foto is not null;
  return jsonb_build_object('foto_sistema', v_sis, 'despesas', v_desp);
end $function$;
revoke all on function public.gn_rh_caixa_fotos_limpar(uuid, uuid) from public;
grant execute on function public.gn_rh_caixa_fotos_limpar(uuid, uuid) to anon, authenticated;

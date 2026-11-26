-- KLACO — Guias e novidades: o estado de visualização nunca recua.
--
-- PARA REVISÃO E EXECUÇÃO MANUAL. Não foi executado na base de dados real.
-- INCREMENTAL e seguro: não altera nem apaga dados. Pode ser executado mais do que uma vez.
--
-- A app guarda em perfis.dados.guiasVisualizados um objecto {"<guia>": <versão vista>}, por exemplo
--   {"calculo-diario": 1, "reinicio-financeiro": 1}
-- Como a app grava o estado inteiro, uma gravação antiga (outro aparelho, cache antiga, versão
-- antiga da app) podia apagar guias já vistos e fazê-los reaparecer. Este trigger funde, em cada
-- gravação de "dados", o objecto existente com o novo e fica, para cada guia, com a versão MAIS ALTA.
-- Nunca remove um guia nem baixa uma versão. Quem não envia a propriedade não a perde.
-- Não afecta nenhuma outra propriedade de "dados" nem as outras colunas.

begin;

create or replace function public.proteger_guias_visualizados()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_antigo jsonb;
  v_novo jsonb;
  v_res jsonb;
  v_item record;
begin
  if tg_op <> 'UPDATE' or new.dados is not distinct from old.dados then
    return new;
  end if;
  if pg_catalog.jsonb_typeof(old.dados) is distinct from 'object' or pg_catalog.jsonb_typeof(new.dados) is distinct from 'object' then
    return new;
  end if;

  v_antigo := old.dados -> 'guiasVisualizados';
  if v_antigo is null or pg_catalog.jsonb_typeof(v_antigo) <> 'object' then
    return new;
  end if;

  v_novo := new.dados -> 'guiasVisualizados';
  if v_novo is null or pg_catalog.jsonb_typeof(v_novo) <> 'object' then
    v_novo := '{}'::jsonb;
  end if;

  v_res := v_novo;
  for v_item in select e.key, e.value from pg_catalog.jsonb_each(v_antigo) as e loop
    if pg_catalog.jsonb_typeof(v_item.value) = 'number'
       and ( not (v_novo ? v_item.key)
             or pg_catalog.jsonb_typeof(v_novo -> v_item.key) <> 'number'
             or (v_novo ->> v_item.key)::numeric < (v_item.value #>> '{}')::numeric ) then
      v_res := pg_catalog.jsonb_set(v_res, array[v_item.key], v_item.value);
    end if;
  end loop;

  if v_res is distinct from (new.dados -> 'guiasVisualizados') then
    new.dados := pg_catalog.jsonb_set(new.dados, '{guiasVisualizados}', v_res);
  end if;
  return new;
end;
$$;

drop trigger if exists proteger_guias_visualizados on public.perfis;
create trigger proteger_guias_visualizados
  before update on public.perfis
  for each row execute function public.proteger_guias_visualizados();

revoke all on function public.proteger_guias_visualizados() from PUBLIC, anon, authenticated;

-- RPC: marcar UM guia como visualizado, sem gravar o estado financeiro nem outras preferências.
-- A app chama-a ao fechar, saltar ou concluir um guia. Só mexe em dados.guiasVisualizados[<guia>] e só sobe a
-- versão (nunca recua); tudo o resto de "dados" fica exactamente como está. Identifica o utilizador por auth.uid().
create or replace function public.marcar_guia_visualizado(p_guia text, p_versao integer)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_dados jsonb;
  v_guias jsonb;
begin
  if v_uid is null then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'nao_autenticado');
  end if;
  if p_guia is null or p_guia !~ '^[a-z0-9][a-z0-9-]{0,59}$' or p_versao is null or p_versao < 1 or p_versao > 1000 then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'pedido_invalido');
  end if;

  select p.dados into v_dados from public.perfis as p where p.id = v_uid for update;
  if not found then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'perfil_nao_encontrado');
  end if;
  if v_dados is null or pg_catalog.jsonb_typeof(v_dados) <> 'object' then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'dados_invalidos');
  end if;

  v_guias := case when pg_catalog.jsonb_typeof(v_dados -> 'guiasVisualizados') = 'object'
                  then v_dados -> 'guiasVisualizados' else '{}'::jsonb end;

  if pg_catalog.jsonb_typeof(v_guias -> p_guia) = 'number' and (v_guias ->> p_guia)::numeric >= p_versao then
    return pg_catalog.jsonb_build_object('ok', true, 'resultado', 'ja_registado');
  end if;
  if not (v_guias ? p_guia) and (select pg_catalog.count(*) from pg_catalog.jsonb_object_keys(v_guias)) >= 100 then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'limite_excedido');
  end if;

  update public.perfis
     set dados = pg_catalog.jsonb_set(v_dados, '{guiasVisualizados}',
                   pg_catalog.jsonb_set(v_guias, array[p_guia], pg_catalog.to_jsonb(p_versao), true), true),
         atualizado_em = pg_catalog.now()
   where id = v_uid;

  return pg_catalog.jsonb_build_object('ok', true, 'resultado', 'marcado');
end;
$$;

revoke all on function public.marcar_guia_visualizado(text, integer) from PUBLIC, anon;
grant execute on function public.marcar_guia_visualizado(text, integer) to authenticated;

commit;

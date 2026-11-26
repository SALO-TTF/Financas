-- KLACO — ETAPA 1: protecção contra gravações financeiras antigas (revisão financeira).
--
-- PARA REVISÃO E EXECUÇÃO MANUAL. Não foi executado na base de dados real.
-- INCREMENTAL e seguro: não apaga nem altera dados de nenhum utilizador. Pode ser executado mais do
-- que uma vez. Não altera migrações anteriores nem os triggers existentes (marcar_exigencia_termos,
-- proteger_colunas_termos, proteger_trial_inicio_update).
--
-- O QUE FAZ
--   1) Acrescenta a public.perfis a coluna "revisao_financeira" (bigint, por omissão 0).
--      Só a RPC public.reiniciar_vida_financeira (etapa 2) a pode aumentar. Nenhum papel a altera
--      directamente (trigger abaixo), mesmo que tenha privilégio de UPDATE na tabela.
--   2) Trigger proteger_revisao_financeira (BEFORE INSERT OR UPDATE em public.perfis):
--      - cada gravação em "dados" tem de trazer dados.revisaoFinanceira IGUAL à revisao_financeira
--        da linha (se a propriedade não existir, conta como 0);
--      - se for diferente, a gravação é recusada com o erro KL001 / "revisao_financeira_desactualizada"
--        e NADA é gravado. Isto cobre: gravações pendentes ou já iniciadas antes do reinício, cache
--        local desactualizado, outros aparelhos com a sessão aberta, versões antigas da app e
--        gravações directas na coluna "dados".
--      - gravações que não mexem em "dados" (nome, telefone, colunas de métricas, etc.) não são
--        afectadas.
--
-- NÃO BLOQUEIA UTILIZADORES EXISTENTES
--   Todas as contas ficam com revisao_financeira = 0. Os clientes actuais não enviam
--   dados.revisaoFinanceira (conta como 0), portanto a comparação é 0 = 0 e continuam a gravar
--   normalmente. A regra só passa a "morder" numa conta depois de essa conta fazer um reinício
--   financeiro (que só fica disponível na etapa 3). Uma versão antiga da app que tenha carregado
--   os dados DEPOIS do reinício devolve dados.revisaoFinanceira tal como o servidor lho deu (a app
--   guarda o estado inteiro, incluindo propriedades que não conhece), por isso continua a gravar.
--
-- A PROTECÇÃO FICA SEMPRE ACTIVA, independentemente da activação da funcionalidade (etapa 3):
-- se o reinício for desactivado, o histórico já eliminado continua protegido.

begin;

-- 1) Coluna ------------------------------------------------------------------------------------
alter table public.perfis add column if not exists revisao_financeira bigint not null default 0;

-- Sem privilégios de escrita para os papéis da API (em produção já não têm UPDATE/INSERT nas colunas
-- novas; isto só reforça). O trigger abaixo bloqueia a alteração mesmo que algum privilégio exista.
revoke insert (revisao_financeira) on table public.perfis from PUBLIC, anon, authenticated;
revoke update (revisao_financeira) on table public.perfis from PUBLIC, anon, authenticated;

-- 2) Trigger -----------------------------------------------------------------------------------
create or replace function public.proteger_revisao_financeira()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  v_aut text := pg_catalog.current_setting('klaco.reinicio_autorizacao', true);
  v_json jsonb;
  v_rev bigint;
  v_autorizado boolean;
begin
  -- Uma linha nova começa sempre na revisão 0 (só o postgres, no SQL Editor, pode repor outro valor).
  if tg_op = 'INSERT' then
    if current_user <> 'postgres' then
      new.revisao_financeira := 0;
    end if;
    return new;
  end if;

  -- Autorização do reinício: o marcador da transacção NÃO é uma credencial de segurança (pode ser
  -- falsificado); só vale em conjunto com o papel efectivo do proprietário da RPC (postgres) e com o
  -- auth.uid() dono do perfil. Mesmo padrão de public.proteger_colunas_termos.
  v_autorizado := current_user = 'postgres'
    and current_user is not distinct from (
      select pg_catalog.pg_get_userbyid(p.proowner)
        from pg_catalog.pg_proc as p
        join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
       where n.nspname = 'public' and p.proname = 'reiniciar_vida_financeira'
       limit 1)
    and auth.uid() is not distinct from new.id
    and v_aut is not null
    and v_aut = (pg_catalog.pg_current_xact_id()::text || ':' || new.id::text);

  -- A revisão só sobe, de 1 em 1, dentro da RPC de reinício.
  if new.revisao_financeira is distinct from old.revisao_financeira then
    if not v_autorizado or new.revisao_financeira <> old.revisao_financeira + 1 then
      raise exception 'revisao_financeira só pode ser alterada por public.reiniciar_vida_financeira'
        using errcode = '42501';
    end if;
    return new;
  end if;

  -- Gravações que não mexem em "dados" não são afectadas.
  if new.dados is not distinct from old.dados then
    return new;
  end if;

  -- Gravação normal de "dados": tem de ser da revisão actual.
  v_json := case when pg_catalog.jsonb_typeof(new.dados) = 'object' then new.dados -> 'revisaoFinanceira' end;
  v_rev := case
    when v_json is null or v_json = 'null'::jsonb then 0
    when pg_catalog.jsonb_typeof(v_json) = 'number' and (v_json #>> '{}') ~ '^[0-9]{1,15}$' then (v_json #>> '{}')::bigint
    else -1
  end;
  if v_rev <> old.revisao_financeira then
    raise exception 'revisao_financeira_desactualizada'
      using errcode = 'KL001',
            detail = 'Os dados foram alterados por um reinício financeiro mais recente. Recarregar do servidor.',
            hint = 'revisao_actual=' || old.revisao_financeira::text;
  end if;

  return new;
end;
$$;

drop trigger if exists proteger_revisao_financeira on public.perfis;
create trigger proteger_revisao_financeira
  before insert or update on public.perfis
  for each row execute function public.proteger_revisao_financeira();

revoke all on function public.proteger_revisao_financeira() from PUBLIC, anon, authenticated;

commit;

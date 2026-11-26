-- KLACO — ETAPA 2: RPC "reiniciar_vida_financeira" e interruptor de activação (DESLIGADO por omissão).
--
-- PARA REVISÃO E EXECUÇÃO MANUAL. Não foi executado na base de dados real.
-- Pressupõe a ETAPA 1 (20261124100000_revisao_financeira_proteccao.sql) já executada.
-- INCREMENTAL e seguro: não apaga nem altera dados de nenhum utilizador. Pode ser executado mais do
-- que uma vez. A funcionalidade fica DESLIGADA: a RPC recusa-se a correr e a app não mostra a opção
-- até à ETAPA 3 (20261124100400_activar_reinicio_financeiro.sql).
--
-- 1) public.klaco_funcionalidades — interruptores. O cliente não lê nem escreve (RLS sem políticas).
-- 2) public.reinicio_financeiro_disponivel() — a app pergunta se pode mostrar a opção. Só responde
--    "disponivel" se o interruptor estiver ligado E as protecções da etapa 1 estiverem instaladas.
-- 3) public.reiniciar_vida_financeira(p_operacao, p_revisao_esperada, p_apagar_objectivos, p_config)
--    — SECURITY DEFINER, search_path vazio, execução só para "authenticated". Identifica o utilizador
--    por auth.uid(), bloqueia a linha, valida tudo no servidor, altera SÓ os campos financeiros
--    autorizados e preserva o resto do JSONB.
-- 4) public.activar_reinicio_financeiro() / desactivar_reinicio_financeiro() — só o postgres (SQL
--    Editor); a app e a service_role não conseguem chamar.

begin;

-- 1) Interruptores ------------------------------------------------------------------------------
create table if not exists public.klaco_funcionalidades (
  chave       text primary key,
  activa      boolean not null default false,
  alterada_em timestamptz not null default pg_catalog.now()
);
alter table public.klaco_funcionalidades enable row level security;   -- sem políticas
revoke all on table public.klaco_funcionalidades from PUBLIC, anon, authenticated;
revoke insert, update, delete, truncate on table public.klaco_funcionalidades from service_role;

insert into public.klaco_funcionalidades (chave, activa) values ('reinicio_financeiro', false)
on conflict (chave) do nothing;   -- voltar a executar não liga nem desliga

-- 2) A app pergunta se pode mostrar a opção -----------------------------------------------------
create or replace function public.reinicio_financeiro_disponivel()
returns jsonb
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_activa boolean;
  v_protegido boolean;
begin
  if auth.uid() is null then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'nao_autenticado');
  end if;
  select f.activa into v_activa from public.klaco_funcionalidades as f where f.chave = 'reinicio_financeiro';
  v_protegido :=
    exists (select 1 from pg_catalog.pg_trigger as t
             where t.tgrelid = 'public.perfis'::pg_catalog.regclass
               and t.tgname = 'proteger_revisao_financeira'
               and not t.tgisinternal and t.tgenabled in ('O', 'A'))
    and exists (select 1 from pg_catalog.pg_attribute as a
                 where a.attrelid = 'public.perfis'::pg_catalog.regclass
                   and a.attname = 'revisao_financeira' and not a.attisdropped);
  return pg_catalog.jsonb_build_object('ok', true, 'disponivel', (coalesce(v_activa, false) and v_protegido));
end;
$$;

-- 3) Reinício financeiro ------------------------------------------------------------------------
-- p_operacao           : uuid gerado pela app para esta tentativa (repetir com o mesmo uuid não repete o reinício)
-- p_revisao_esperada   : revisão financeira que a app conhece; se o servidor já estiver noutra, não faz nada
-- p_apagar_objectivos  : true só se o utilizador confirmou apagar também os objectivos
-- p_config             : {salario, dataRecebimento, proximoPagamento, pct:{necessidades,qualidade,investimento},
--                         rendimentoVariavel, semEntradaInicial}
-- Devolve sempre jsonb {ok, codigo?, dados?, revisao?}. Nunca devolve "ok" sem ter gravado.
create or replace function public.reiniciar_vida_financeira(
  p_operacao uuid,
  p_revisao_esperada bigint,
  p_apagar_objectivos boolean,
  p_config jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_hoje date := (pg_catalog.now() at time zone 'Africa/Luanda')::date;
  v_dados jsonb;
  v_rev bigint;
  v_activa boolean;
  v_pct jsonb;
  v_n int; v_q int; v_i int;
  v_salario numeric;
  v_receb date;
  v_prox date;
  v_novo jsonb;
  v_quando timestamptz;
  v_gasto_reg boolean;
  v_rend_reg boolean;
begin
  if v_uid is null then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'nao_autenticado');
  end if;
  if p_operacao is null or p_revisao_esperada is null or p_apagar_objectivos is null
     or p_config is null or pg_catalog.jsonb_typeof(p_config) <> 'object' then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'pedido_invalido');
  end if;

  -- Interruptor ligado e protecções instaladas.
  select f.activa into v_activa from public.klaco_funcionalidades as f where f.chave = 'reinicio_financeiro';
  if not coalesce(v_activa, false)
     or not exists (select 1 from pg_catalog.pg_trigger as t
                     where t.tgrelid = 'public.perfis'::pg_catalog.regclass
                       and t.tgname = 'proteger_revisao_financeira' and not t.tgisinternal and t.tgenabled in ('O', 'A')) then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'nao_disponivel');
  end if;

  -- Bloqueia o registo durante a operação e usa SEMPRE os dados mais recentes do servidor.
  select p.dados, p.revisao_financeira, (p.primeiro_gasto_em is not null), (p.primeiro_rendimento_em is not null)
    into v_dados, v_rev, v_gasto_reg, v_rend_reg
    from public.perfis as p where p.id = v_uid for update;
  if not found then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'perfil_nao_encontrado');
  end if;
  if v_dados is null or pg_catalog.jsonb_typeof(v_dados) <> 'object' then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'dados_invalidos');
  end if;

  -- Repetição da mesma operação (resposta perdida): devolve o resultado já gravado, sem repetir.
  if (v_dados -> 'ultimoReinicio' ->> 'id') = p_operacao::text then
    return pg_catalog.jsonb_build_object('ok', true, 'ja_aplicado', true, 'revisao', v_rev, 'dados', v_dados);
  end if;

  -- Outra revisão: a app tem dados antigos. Não faz nada; devolve os actuais para recarregar.
  if p_revisao_esperada <> v_rev then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'revisao_desactualizada', 'revisao', v_rev, 'dados', v_dados);
  end if;

  if v_dados -> 'setup' is distinct from 'true'::jsonb then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'sem_configuracao');
  end if;

  -- Validação dos novos dados (no servidor) -----------------------------------------------------
  if pg_catalog.jsonb_typeof(p_config -> 'salario') is distinct from 'number' then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'rendimento_invalido');
  end if;
  v_salario := (p_config ->> 'salario')::numeric;
  if v_salario <= 0 or v_salario > 1000000000000 then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'rendimento_invalido');
  end if;

  if pg_catalog.jsonb_typeof(p_config -> 'rendimentoVariavel') is distinct from 'boolean'
     or pg_catalog.jsonb_typeof(p_config -> 'semEntradaInicial') is distinct from 'boolean' then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'tipo_rendimento_invalido');
  end if;

  if pg_catalog.jsonb_typeof(p_config -> 'dataRecebimento') is distinct from 'string'
     or pg_catalog.jsonb_typeof(p_config -> 'proximoPagamento') is distinct from 'string'
     or (p_config ->> 'dataRecebimento') !~ '^\d{4}-\d{2}-\d{2}$'
     or (p_config ->> 'proximoPagamento') !~ '^\d{4}-\d{2}-\d{2}$' then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'datas_invalidas');
  end if;
  begin
    v_receb := (p_config ->> 'dataRecebimento')::date;
    v_prox := (p_config ->> 'proximoPagamento')::date;
  exception when others then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'datas_invalidas');
  end;
  -- Último pagamento: não pode ser no futuro nem ter mais de um ano. Próximo: depois de hoje e do último.
  if v_receb > v_hoje or v_receb < v_hoje - 400
     or v_prox <= v_hoje or v_prox > v_hoje + 400
     or v_prox <= v_receb then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'datas_invalidas');
  end if;

  v_pct := p_config -> 'pct';
  if pg_catalog.jsonb_typeof(v_pct) is distinct from 'object'
     or pg_catalog.jsonb_typeof(v_pct -> 'necessidades') is distinct from 'number'
     or pg_catalog.jsonb_typeof(v_pct -> 'qualidade') is distinct from 'number'
     or pg_catalog.jsonb_typeof(v_pct -> 'investimento') is distinct from 'number' then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'percentagens_invalidas');
  end if;
  if (v_pct ->> 'necessidades')::numeric <> pg_catalog.trunc((v_pct ->> 'necessidades')::numeric)
     or (v_pct ->> 'qualidade')::numeric <> pg_catalog.trunc((v_pct ->> 'qualidade')::numeric)
     or (v_pct ->> 'investimento')::numeric <> pg_catalog.trunc((v_pct ->> 'investimento')::numeric) then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'percentagens_invalidas');
  end if;
  v_n := (v_pct ->> 'necessidades')::int; v_q := (v_pct ->> 'qualidade')::int; v_i := (v_pct ->> 'investimento')::int;
  if v_n < 0 or v_q < 0 or v_i < 0 or v_n > 100 or v_q > 100 or v_i > 100 or v_n + v_q + v_i <> 100 then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'percentagens_invalidas');
  end if;

  -- Novos dados: só os campos financeiros autorizados; tudo o resto do JSONB fica como está --------
  v_novo := v_dados || pg_catalog.jsonb_build_object(
    'despesas',                '[]'::jsonb,
    'entradasExtra',           '[]'::jsonb,
    'historicoPeriodos',       '[]'::jsonb,
    'saldoTransportado',       pg_catalog.jsonb_build_object('necessidades', 0, 'qualidade', 0, 'investimento', 0),
    'salario',                 p_config -> 'salario',
    'dataRecebimento',         pg_catalog.to_jsonb(v_receb::text),
    'proximoPagamento',        pg_catalog.to_jsonb(v_prox::text),
    'diaPagamento',            pg_catalog.date_part('day', v_prox)::int,
    'pct',                     pg_catalog.jsonb_build_object('necessidades', v_n, 'qualidade', v_q, 'investimento', v_i),
    'rendimentoVariavel',      p_config -> 'rendimentoVariavel',
    'semEntradaInicial',       p_config -> 'semEntradaInicial',
    'periodoSalarioConfirmado', pg_catalog.to_jsonb(v_receb::text),
    'revisaoFinanceira',       v_rev + 1,
    'ultimoReinicio',          pg_catalog.jsonb_build_object('id', p_operacao::text, 'em', pg_catalog.now(), 'revisao', v_rev + 1,
                                                             'objectivosApagados', p_apagar_objectivos,
                                                             -- a 1.ª despesa / 1.º rendimento desta conta já aconteceram? (a app não repete
                                                             -- eventos de «primeira utilização» depois de um reinício)
                                                             'gastoJaRegistado', coalesce(v_gasto_reg, false),
                                                             'rendimentoJaRegistado', coalesce(v_rend_reg, false))
  );
  if p_apagar_objectivos then
    v_novo := v_novo || pg_catalog.jsonb_build_object('objectivos', '[]'::jsonb);
  elsif pg_catalog.jsonb_typeof(v_dados -> 'objectivos') = 'array' then
    -- Objectivos preservados: mantêm-se os valores acumulados e NÃO se soma outra vez a poupança do período
    -- que acabou de começar (ultimoPeriodoAuto = nova data de recebimento). Os ciclos seguintes acumulam
    -- normalmente, porque a data de recebimento muda quando o ciclo fecha.
    v_novo := v_novo || pg_catalog.jsonb_build_object('objectivos', coalesce((
      select pg_catalog.jsonb_agg(
               case when pg_catalog.jsonb_typeof(o.valor) = 'object' and (o.valor -> 'acumulacaoAuto') = 'true'::jsonb
                    then o.valor || pg_catalog.jsonb_build_object('ultimoPeriodoAuto', v_receb::text)
                    else o.valor end
               order by o.ordem)
        from pg_catalog.jsonb_array_elements(v_dados -> 'objectivos') with ordinality as o(valor, ordem)
    ), '[]'::jsonb));
  end if;

  -- Autoriza esta transacção no trigger proteger_revisao_financeira (marcador + papel + auth.uid()).
  perform pg_catalog.set_config('klaco.reinicio_autorizacao',
    pg_catalog.pg_current_xact_id()::text || ':' || v_uid::text, true);

  update public.perfis
     set dados = v_novo, revisao_financeira = v_rev + 1, atualizado_em = pg_catalog.now()
   where id = v_uid
  returning atualizado_em into v_quando;

  perform pg_catalog.set_config('klaco.reinicio_autorizacao', '', true);

  return pg_catalog.jsonb_build_object('ok', true, 'ja_aplicado', false, 'revisao', v_rev + 1, 'dados', v_novo,
                                       'atualizado_em', v_quando);
end;
$$;

-- 4) Activar / desactivar (só pelo SQL Editor; a app e a service_role não conseguem chamar) ---------
create or replace function public.activar_reinicio_financeiro()
returns jsonb
language plpgsql
set search_path = ''
as $$
declare
  v_ok boolean;
begin
  -- Só liga se as protecções da etapa 1 e a RPC estiverem instaladas e sob o proprietário certo.
  v_ok := exists (select 1 from pg_catalog.pg_trigger as t
                   where t.tgrelid = 'public.perfis'::pg_catalog.regclass
                     and t.tgname = 'proteger_revisao_financeira' and not t.tgisinternal and t.tgenabled in ('O', 'A'))
      and exists (select 1 from pg_catalog.pg_attribute as a
                   where a.attrelid = 'public.perfis'::pg_catalog.regclass
                     and a.attname = 'revisao_financeira' and not a.attisdropped)
      and exists (select 1 from pg_catalog.pg_proc as p
                    join pg_catalog.pg_namespace as n on n.oid = p.pronamespace
                   where n.nspname = 'public' and p.proname = 'reiniciar_vida_financeira'
                     and p.prosecdef and pg_catalog.pg_get_userbyid(p.proowner) = 'postgres');
  if not v_ok then
    return pg_catalog.jsonb_build_object('ok', false, 'codigo', 'protecoes_em_falta');
  end if;
  update public.klaco_funcionalidades set activa = true, alterada_em = pg_catalog.now() where chave = 'reinicio_financeiro';
  return pg_catalog.jsonb_build_object('ok', true, 'codigo', 'activado');
end;
$$;

create or replace function public.desactivar_reinicio_financeiro()
returns jsonb
language plpgsql
set search_path = ''
as $$
begin
  update public.klaco_funcionalidades set activa = false, alterada_em = pg_catalog.now() where chave = 'reinicio_financeiro';
  return pg_catalog.jsonb_build_object('ok', true, 'codigo', 'desactivado');
end;
$$;

-- 5) Permissões ---------------------------------------------------------------------------------
revoke all on function public.reinicio_financeiro_disponivel() from PUBLIC, anon;
revoke all on function public.reiniciar_vida_financeira(uuid, bigint, boolean, jsonb) from PUBLIC, anon;
grant execute on function public.reinicio_financeiro_disponivel() to authenticated;
grant execute on function public.reiniciar_vida_financeira(uuid, bigint, boolean, jsonb) to authenticated;
revoke all on function public.activar_reinicio_financeiro() from PUBLIC, anon, authenticated, service_role;
revoke all on function public.desactivar_reinicio_financeiro() from PUBLIC, anon, authenticated, service_role;

commit;

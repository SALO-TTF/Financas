-- KLACO — Consultas de VALIDAÇÃO (só leitura; não alteram nada). Executar no SQL Editor depois de
-- cada etapa e comparar com o resultado esperado indicado em cada linha.

-- Depois da ETAPA 1 -----------------------------------------------------------------------------
-- 1.1 A coluna existe e todas as contas estão na revisão 0.            Esperado: 1 linha, total = n.º de contas, com_revisao_maior_que_0 = 0
select count(*) as total, count(*) filter (where revisao_financeira > 0) as com_revisao_maior_que_0
  from public.perfis;

-- 1.2 Os 4 triggers de public.perfis estão activos (O = activo).        Esperado: marcar_exigencia_termos, proteger_colunas_termos,
--                                                                                  proteger_revisao_financeira, proteger_trial_inicio_update
select t.tgname, t.tgenabled
  from pg_trigger t
 where t.tgrelid = 'public.perfis'::regclass and not t.tgisinternal
 order by t.tgname;

-- 1.3 Nenhum papel da API pode escrever na coluna nova.                Esperado: pode_actualizar = false nas três linhas
select r.rolname,
       has_column_privilege(r.rolname, 'public.perfis', 'revisao_financeira', 'UPDATE') as pode_actualizar
  from pg_roles r where r.rolname in ('anon', 'authenticated');

-- Depois da ETAPA 2 -----------------------------------------------------------------------------
-- 2.1 A RPC existe, é SECURITY DEFINER, tem search_path seguro e o proprietário é postgres.
--                                                                       Esperado: secdef = true, proprietario = postgres, config contém search_path=""
select p.proname, p.prosecdef as secdef, pg_get_userbyid(p.proowner) as proprietario, p.proconfig as config
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public'
   and p.proname in ('reiniciar_vida_financeira', 'reinicio_financeiro_disponivel', 'proteger_revisao_financeira', 'proteger_guias_visualizados')
 order by p.proname;

-- 2.2 Quem pode executar.   Esperado: reiniciar/disponivel -> authenticated = true, anon = false; activar/desactivar -> tudo false
select f.nome,
       has_function_privilege('anon', f.oid, 'EXECUTE') as anon,
       has_function_privilege('authenticated', f.oid, 'EXECUTE') as authenticated,
       has_function_privilege('service_role', f.oid, 'EXECUTE') as service_role
  from (select p.oid, p.proname as nome from pg_proc p join pg_namespace n on n.oid = p.pronamespace
         where n.nspname = 'public'
           and p.proname in ('reiniciar_vida_financeira', 'reinicio_financeiro_disponivel', 'activar_reinicio_financeiro', 'desactivar_reinicio_financeiro')) f
 order by f.nome;

-- 2.2b Guias: a RPC marcar_guia_visualizado existe, é SECURITY DEFINER e só o papel authenticated a executa.
--      Esperado: secdef = true, anon = false, authenticated = true
select p.proname, p.prosecdef as secdef, pg_get_userbyid(p.proowner) as proprietario,
       has_function_privilege('anon', p.oid, 'EXECUTE') as anon,
       has_function_privilege('authenticated', p.oid, 'EXECUTE') as authenticated
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace
 where n.nspname = 'public' and p.proname = 'marcar_guia_visualizado';

-- 2.3 Interruptor.   Esperado depois da etapa 2: activa = false.  Depois da etapa 3: activa = true.
select chave, activa, alterada_em from public.klaco_funcionalidades;

-- Depois da ETAPA 3 (e em qualquer altura) ---------------------------------------------------------
-- 3.1 Contas que já fizeram um reinício (revisão > 0) e quando.
select p.id, p.revisao_financeira, p.dados -> 'ultimoReinicio' as ultimo_reinicio
  from public.perfis p where p.revisao_financeira > 0 order by p.atualizado_em desc;

-- 3.2 Coerência: a revisão guardada em "dados" tem de ser igual à da coluna.   Esperado: 0 linhas
--     (contas que nunca reiniciaram e ainda não gravaram com a nova versão da app não têm a propriedade: contam como 0)
select p.id, p.revisao_financeira, p.dados ->> 'revisaoFinanceira' as revisao_em_dados
  from public.perfis p
 where coalesce((p.dados ->> 'revisaoFinanceira') ~ '^[0-9]+$', true)
   and coalesce((p.dados ->> 'revisaoFinanceira')::bigint, 0) <> p.revisao_financeira;

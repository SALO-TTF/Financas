-- KLACO — REVERSÃO ESTRUTURAL do reinício financeiro e dos guias. NÃO executar por rotina.
--
-- Níveis, do mais leve ao mais pesado:
--   A) Desligar só a funcionalidade (recomendado; imediato; mantém as protecções):
--        select public.desactivar_reinicio_financeiro();
--   B) Este ficheiro: remove a RPC, o interruptor e o trigger dos guias. A coluna e o trigger de
--      revisão financeira SÓ são removidos se NENHUMA conta tiver feito um reinício
--      (revisao_financeira = 0 em todas). Se alguma conta já reiniciou, mantêm-se de propósito:
--      removê-los deixaria uma gravação antiga (outro aparelho, cache, versão antiga da app)
--      restaurar o histórico que o utilizador eliminou. Nesse caso, NÃO se remove a protecção;
--      desliga-se só o nível A.
--
-- Não apaga dados de utilizadores, excepto a coluna revisao_financeira quando está a zero em todas as contas.

begin;

-- B1) Funcionalidade (sem efeito sobre dados) -------------------------------------------------------
drop function if exists public.reiniciar_vida_financeira(uuid, bigint, boolean, jsonb);
drop function if exists public.reinicio_financeiro_disponivel();
drop function if exists public.activar_reinicio_financeiro();
drop function if exists public.desactivar_reinicio_financeiro();
drop table if exists public.klaco_funcionalidades;

-- B2) Guias (o estado visto em perfis.dados fica como está) -------------------------------------------
drop trigger if exists proteger_guias_visualizados on public.perfis;
drop function if exists public.proteger_guias_visualizados();
drop function if exists public.marcar_guia_visualizado(text, integer);

-- B3) Protecção de revisão: só se ninguém reiniciou -------------------------------------------------
do $$
begin
  if exists (select 1 from public.perfis where revisao_financeira > 0) then
    raise notice 'Mantidos o trigger proteger_revisao_financeira e a coluna revisao_financeira: existem contas que já reiniciaram a vida financeira.';
  else
    drop trigger if exists proteger_revisao_financeira on public.perfis;
    drop function if exists public.proteger_revisao_financeira();
    alter table public.perfis drop column if exists revisao_financeira;
    raise notice 'Protecção de revisão removida (nenhuma conta tinha reiniciado).';
  end if;
end
$$;

commit;

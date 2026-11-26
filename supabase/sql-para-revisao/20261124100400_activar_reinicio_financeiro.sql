-- KLACO — ETAPA 3: ACTIVAR o "Recomeçar vida financeira".
--
-- Executar SÓ DEPOIS de:
--   (1) a ETAPA 1 e a ETAPA 2 estarem executadas e validadas (20261124100300_validacao_reinicio_financeiro.sql);
--   (2) o novo frontend estar publicado na Vercel.
-- Enquanto este passo não for executado, a opção não aparece na app e a RPC recusa-se a correr.
-- Este ficheiro NÃO altera dados de utilizadores; só liga o interruptor.
--
--   Activar:      select public.activar_reinicio_financeiro();
--   Desactivar:   select public.desactivar_reinicio_financeiro();   -- efeito imediato; nada é apagado
--
-- Se as protecções não estiverem instaladas, a activação devolve {"ok": false, "codigo": "protecoes_em_falta"}
-- e não liga nada.

select public.activar_reinicio_financeiro();

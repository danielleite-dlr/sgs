-- Fase 16: cadastro automático do webhook na conta ZapSign do cliente.
--
-- Guardar o id devolvido pela ZapSign é o que evita criar webhook duplicado toda vez que
-- a credencial for salva de novo. Quando o token muda, o id é limpo junto: pode ser outra
-- conta, e o webhook de lá não vale mais aqui.
ALTER TABLE contract_settings
  ADD COLUMN zapsign_webhook_id    text,
  ADD COLUMN zapsign_webhook_error text;

COMMENT ON COLUMN contract_settings.zapsign_webhook_id IS
  'Id do webhook criado por nós na conta ZapSign do cliente; NULL = ainda não cadastrado.';
COMMENT ON COLUMN contract_settings.zapsign_webhook_error IS
  'Por que o cadastro automático falhou, para a tela ensinar o passo manual.';

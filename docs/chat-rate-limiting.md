# api/chat.js — variáveis de ambiente e limite de pedidos por utilizador

## Variáveis de ambiente (Vercel → Settings → Environment Variables)

| Variável | Onde é usada | Obrigatória | Notas |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | `api/chat.js` (servidor) | Sim | Nova. Sem ela o endpoint responde 503. Nunca com prefixo `REACT_APP_`. |
| `ANTHROPIC_MODEL` | `api/chat.js` (servidor) | Sim | Nova. Identificador do modelo a usar. Sem ela, 503. |
| `REACT_APP_SUPABASE_URL` | app (browser) e `api/chat.js` | Sim | Já existente. O servidor usa-a para validar o token em `/auth/v1/user`. |
| `REACT_APP_SUPABASE_ANON_KEY` | app (browser) e `api/chat.js` | Sim | Já existente (chave pública anon). |
| `REACT_APP_ANTHROPIC_KEY` | — | Não | Já não é usada. Se existir na Vercel, apagar e rodar a chave (era visível no browser). |

Nenhuma chave `service_role` é necessária nem usada.

## Limites já aplicados em `api/chat.js`
- Só POST, `Content-Type: application/json`, sessão Supabase válida (Bearer token).
- Corpo máximo 64 KB (também quando a Vercel já interpretou o corpo; `Content-Length` declarado também é verificado → 413).
- Máx. 20 mensagens, 2000 caracteres por mensagem, 12000 no total; só papéis `user`/`assistant`; a última tem de ser `user`.
- Contexto opcional (`contexto`, até 3000 caracteres) entra no prompt como dados delimitados, nunca como instruções. O prompt de sistema, o modelo e `max_tokens` são fixos no servidor.
- Erros do fornecedor não são devolvidos ao cliente (resposta genérica 502).

## Limite de pedidos por utilizador (NÃO implementado)
Não existe hoje nenhum serviço de armazenamento configurado para isto, por isso **o limite por utilizador não está activo**. Um contador em memória da função **não serve**: cada instância serverless tem a sua memória, reinicia-se e não é partilhada, logo não limita de forma fiável. Não deve ser tratado como solução.

Duas opções reais (proposta — nada disto existe ainda):

**A) Vercel KV / Upstash Redis** (mais simples). Criar a base na Vercel (Storage), que injecta as variáveis de ligação. Em `api/chat.js`, depois de validar o utilizador: `INCR chat:{user_id}:{AAAAMMDDHH}` com `EXPIRE` de 1 h; se passar do limite (ex.: 30/hora e 100/dia), responder 429 antes de chamar o fornecedor.

**B) Supabase** (sem novo serviço). Tabela de contagem + função SQL atómica `chat_registar_uso()` (`security definer`, usa `auth.uid()`, incrementa a janela e devolve se ainda há quota). O `api/chat.js` chamaria-a com o token do próprio utilizador. Exige SQL novo, a rever e executar manualmente por quem gere o Supabase; este pacote não o inclui nem o executa.

Em qualquer das opções: decidir os limites (por hora/dia), a mensagem ao utilizador (429) e, enquanto não existir, vigiar o consumo no painel do fornecedor e definir um tecto de gastos lá.

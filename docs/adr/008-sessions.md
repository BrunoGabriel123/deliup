# ADR 008 — Access JWT e refresh opaco

O access token dura 15 minutos e carrega o id da sessão. Cada request confere se a sessão segue válida. O refresh é opaco, rotaciona e, se a família for reutilizada, revoga a família inteira. O cookie é HttpOnly em `/api/v1/auth`. O corpo também devolve o refresh porque os aplicativos Next guardam o próprio cookie.

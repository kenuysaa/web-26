# ADA — Descrição Técnica do Código

---

## 1. Estrutura de pastas

```text
web-26/
├── README.md                     # Instruções de execução (manual do avaliador)
├── .gitignore                    # node_modules, .env, uploads e dist fora do versionamento
│
├── backend/                      # Servidor Node.js + Express (API e entrega das páginas)
│   ├── package.json              # Dependências e scripts (dev, start, test, db:setup)
│   ├── .env.example              # Modelo das variáveis de ambiente
│   ├── vitest.config.js          # Configuração do executor de testes
│   ├── seed-assets/              # Capas SVG usadas pelos artigos de demonstração
│   ├── src/
│   │   ├── server.js             # Ponto de entrada: sobe o app na porta configurada
│   │   ├── app.js                # Monta o Express e a ordem dos middlewares
│   │   ├── config.js             # Lê o .env e valida o que é obrigatório
│   │   ├── errors.js             # AppError (status HTTP + mensagem)
│   │   ├── routes/
│   │   │   ├── index.js          # Mapa de rotas da API (/api/...)
│   │   │   └── front.js          # Entrega das páginas HTML e dos estáticos
│   │   ├── middlewares/          # Sessão, autorização, upload e tratamento de erros
│   │   ├── controllers/          # Camada HTTP: lê a requisição, devolve a resposta
│   │   ├── services/             # Regras de negócio e validações
│   │   ├── repositories/         # SQL parametrizado (único lugar que fala com o banco)
│   │   ├── db/
│   │   │   ├── schema.sql        # Esquema do PostgreSQL (tabelas, CHECKs e índices)
│   │   │   ├── pool.js           # Pool de conexões e helper de transação
│   │   │   ├── seed.js           # Dados de demonstração
│   │   │   └── setup.js          # `npm run db:setup`: aplica o schema e o seed
│   │   └── utils/                # Normalização de e-mail e gravação de imagens
│   └── tests/                    # 11 arquivos · 162 testes (Vitest + Supertest)
│
├── frontend/                     # HTML5, CSS3 e JavaScript puros (sem framework)
│   ├── package.json              # Apenas Vitest + jsdom (testes do JS do navegador)
│   ├── paginas/*.html            # 8 páginas: index, busca, artigo, entrar, publicar,
│   │                             #            perfil, solicitar-admin, admin
│   ├── css/styles.css            # Folha única: variáveis, grid responsivo, tipografia
│   ├── fontes/                   # Inter e Plus Jakarta Sans em .woff2 (locais)
│   └── js/
│       ├── api.js                # Cliente HTTP (Fetch API) — única saída para a API
│       ├── sessao.js             # Quem está logado; proteção das páginas
│       ├── dom.js                # el() / trocar(): criação segura de elementos
│       ├── paginas/              # Um módulo por página (8)
│       ├── componentes/          # Cabeçalho, card, modal, editor, paginação… (12)
│       └── utils/                # Datas, categorias, conteúdo, e-mail, moderação (6)
│
└── docs/
    ├── ADA - DOCUMENTAÇÃO - Guilherme e Clara.pdf
    ├── prototipo.pdf
    ├── descricao-tecnica-codigo.md   # este arquivo
    └── diagramas/                    # .drawio + PNG (DER, lógico, relacional,
                                      # caso de uso, componentes, mapa de rotas)
```

Duas pastas-irmãs, **um único servidor**: o Express de `backend/` também entrega os arquivos de
`frontend/` (`config.frontendDir`). Por isso a aplicação roda numa só porta (3000), sem CORS e com o
cookie de sessão válido para páginas e API.

---

## 2. Back-end: o caminho de uma requisição

```
Navegador
   │  fetch('/api/artigos', { credentials: 'include' })
   ▼
app.js ──► express.json ──► cookieParser ──► carregarUsuario ──► routes/index.js
                                                                      │
                                              requireAuth / requireAdmin / upload
                                                                      ▼
                                                                 Controller
                                                                      ▼
                                                                  Service   ← regras de negócio
                                                                      ▼
                                                                Repository  ← SQL parametrizado
                                                                      ▼
                                                                 PostgreSQL
   ◄──────────────── errorHandler (captura qualquer erro lançado no caminho)
```

### 2.1 `app.js` — a ordem importa

| Linha | O que faz | Por que nessa posição |
|---|---|---|
| `app.disable('x-powered-by')` | Esconde a tecnologia do servidor | Reduz informação dada a um atacante |
| `express.json({ limit: '100kb' })` | Interpreta corpo JSON | Antes das rotas, que leem `req.body` |
| `cookieParser()` | Preenche `req.cookies` | O middleware de sessão depende dele |
| `express.static('/uploads')` | Serve as imagens enviadas | `fallthrough: false`: imagem ausente vira 404 em vez de cair na SPA |
| `app.use('/api', carregarUsuario, router)` | Sessão **só** nas rotas da API | Arquivo estático não consulta o banco |
| `rotasFront()` | Páginas HTML, CSS, JS e fontes | Depois da API, para `/api/...` nunca virar página |
| `errorHandler` | Converte erro em resposta JSON | Último: recebe o que os anteriores lançarem |

### 2.2 Middlewares (`src/middlewares/`)

**`auth.js`** — três funções e uma decisão de projeto importante:

- `assinarToken(usuario)` — gera o JWT (`id` + `papel`, validade de 8 h).
- `carregarUsuario` — lê o cookie `token`, valida a assinatura e **relê o usuário no banco**
  (`buscarPorId`). É o ponto em que vale a pena insistir na defesa: o papel não é confiado ao token.
  Se um admin é rebaixado ou a conta é excluída, o efeito é imediato, sem esperar o token expirar.
  Token ausente ou inválido não é erro — o visitante segue sem `req.usuario`.
- `requireAuth` / `requireAdmin` — barreiras declarativas usadas no mapa de rotas; lançam
  `AppError(401)` e `AppError(403)`.

**`upload.js`** — Multer em `memoryStorage`, com `fileFilter` por MIME (jpg/png/webp), limite de
5 MB e no máximo 1 arquivo. O arquivo fica na memória: o service só grava em disco **depois** de
validar título, descrição, conteúdo e categoria — assim uma requisição recusada não deixa lixo em
`uploads/`.

**`errorHandler.js`** — traduz cada tipo de falha em uma resposta `{ "erro": "..." }`:
`AppError` usa o status que carrega; `MulterError LIMIT_FILE_SIZE` vira 413; JSON malformado e
texto com byte inválido (código `22021` do PostgreSQL) viram 400; o resto é registrado no log e
devolvido como 500 genérico, sem vazar *stack trace*.

### 2.3 Rotas (`src/routes/`)

`index.js` é o mapa declarativo da API — dá para ler a política de acesso de todo o sistema numa
tela. Três detalhes que costumam ser perguntados:

```js
// Express 4 não captura rejeições de handler async: este wrapper encaminha ao errorHandler.
const a = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// requireAuth ANTES do multer: visitante é recusado sem o servidor ler o arquivo.
router.post('/artigos', requireAuth, upload.single('imagem'), a(artigos.criar));

// '/usuarios/me' antes de '/usuarios/:id', senão "me" seria lido como um id.
router.patch('/usuarios/me', requireAuth, upload.single('foto'), a(usuarios.atualizarMe));
router.get('/usuarios/:id', a(usuarios.perfil));
```

Ao final, um *catch-all* devolve `404 { erro: 'Rota não encontrada' }` para qualquer caminho sob
`/api` que não exista.

`front.js` entrega o site: lista explícita de páginas (`PAGINAS`) servidas em `/`, `/<nome>` e
`/<nome>.html`; `express.static` apenas para `css/`, `fontes/`, `js/` e `img/`; redirecionamentos
302 das URLs antigas (`/artigos/:id` → `/artigo.html?id=...`); bloqueio explícito de qualquer
`*.test.js` (os arquivos de teste nunca são servidos ao navegador); e uma página 404 própria.

### 2.4 Controllers, services e repositories

A separação é estrita — e é o que sustenta a resposta "onde eu mudaria isso?" na arguição.

**Controller (6 arquivos)** — só HTTP. Não há `if` de regra de negócio aqui:

```js
export async function criar(req, res) {
  const artigo = await artigosService.criar({ campos: req.body, arquivo: req.file, autorId: req.usuario.id });
  res.status(201).json(artigo);
}
```

**Service (5 arquivos)** — validação e regra de negócio. Em `artigosService`:

- `inteiroPositivo()` — toda entrada que deveria ser id passa por aqui; recusa `"abc"`, `"-1"`,
  `"1e3"` e valores acima de `2147483647` (limite do `int` do PostgreSQL), evitando erro 500 por
  dado inválido.
- `listar()` — normaliza paginação (9 por página), ordem, período (`mes`/`seis`) e múltiplas
  categorias (`"1,3,abc"` → `[1, 3]`); recorta a busca em 200 caracteres e remove o byte `NUL`.
- `validar()` — RF02/RN02: título (≤200), descrição (≤500), conteúdo obrigatórios, categoria
  existente e ativa, imagem obrigatória só na criação.
- `buscar()` — artigo arquivado pela moderação só é visível para o próprio autor; para os demais o
  sistema responde 404 (e não 403, que confirmaria a existência do artigo).

`categorias` é a exceção consciente: não tem service porque não há regra nenhuma — o controller
chama o repository direto.

**Repository (6 arquivos)** — único lugar com SQL. Todos os valores vão como parâmetro:

```js
const p = (v) => { params.push(v); return `$${params.length}`; };
if (busca) filtros.push(`a.titulo ILIKE ${p(padraoBusca(busca))} ESCAPE '\\'`);
if (categoriaIds.length) filtros.push(`a.categoria_id = ANY(${p(categoriaIds)}::int[])`);
```

O filtro é montado dinamicamente, mas **nenhum dado do usuário entra na string SQL** — só
marcadores `$1, $2…`. `padraoBusca()` escapa `%`, `_` e `\` para que a busca seja literal.
`json_build_object` devolve autor e categoria já aninhados, o que dispensa remontar o objeto em
JavaScript.

**Transações** (`db/pool.js`): `transacao(fn)` abre `BEGIN`, executa e dá `COMMIT`, com `ROLLBACK`
em qualquer falha e `client.release()` garantido no `finally`. É usada onde duas ações precisam
valer juntas — aprovar uma solicitação e promover o usuário, julgar uma denúncia e arquivar o
artigo. Combinada com `SELECT ... FOR UPDATE` nos repositories, é o que os 5 testes de
`concorrencia.test.js` exercitam (dois admins agindo ao mesmo tempo: só uma decisão vale, e nunca
se chega a zero administradores).

---

## 3. Scripts de banco de dados

| Arquivo | Papel |
|---|---|
| `src/db/schema.sql` | Esquema completo: 6 tabelas, CHECKs, chaves estrangeiras e índices |
| `src/db/pool.js` | `pg.Pool` a partir de `DATABASE_URL`; `query()` e `transacao()` |
| `src/db/seed.js` | Diretório fictício da UFAM, 3 contas de demonstração e 12 artigos |
| `src/db/setup.js` | `npm run db:setup`: lê o `schema.sql`, aplica, copia as capas e chama o seed |

Pontos do `schema.sql` que valem citar na arguição:

- **`diretorio_ufam`** simula o sistema institucional: o cadastro (RF01) só aceita e-mail que já
  exista nessa tabela, e `usuarios.email_institucional` tem chave estrangeira para ela.
- **Validação em três camadas** para o e-mail institucional: regex no navegador
  (`frontend/js/utils/email.js`), regex no servidor (`backend/src/utils/email.js`) e `CHECK` com
  expressão regular no próprio banco — a última barreira.
- **Exclusão lógica** (`excluido_em`, `excluido_por_admin_id`) em vez de `DELETE`: preserva
  histórico e autoria. Daí os índices únicos **parciais**, como
  `CREATE UNIQUE INDEX usuarios_email_ativo_uk ON usuarios (lower(email_institucional)) WHERE excluido_em IS NULL`
  — o mesmo e-mail pode reaparecer depois de uma conta ser excluída, mas nunca em duas contas ativas.
- **Índices por requisito**: GIN com `pg_trgm` em `artigos.titulo` para a busca (RF07),
  B-tree em `categoria_id` (RF08), em `publicado_em` (ordenação) e em `autor_id` (perfil).
- **CHECKs de consistência**: `(arquivado_em IS NULL) = (arquivado_por IS NULL)`,
  `excluido_por_admin_id <> id` (ninguém se exclui como admin de si mesmo) e listas fechadas de
  valores para `papel`, `vinculo`, `tipo` e `situacao` — o estado inválido é impossível de gravar.

---

## 4. Front-end: as funções JavaScript

Sem framework. São três módulos de base e um módulo por página, todos ES Modules carregados com
`<script type="module">`.

### 4.1 `api.js` — integração via Fetch API

Única porta de saída do navegador. Toda chamada passa por `requisitar()`:

```js
async function requisitar(caminho, opcoes = {}) {
  let res;
  try {
    res = await fetch(caminho, { credentials: 'include', ...opcoes });
  } catch {
    throw new ApiError(0, 'Não foi possível conectar ao servidor');
  }
  if (res.status === 204) return null;
  const corpo = await res.json().catch(() => null);
  if (!res.ok) throw new ApiError(res.status, corpo?.erro ?? 'Erro inesperado');
  return corpo;
}
```

O que isso centraliza: `credentials: 'include'` (o cookie `httpOnly` vai em toda requisição);
`204 No Content` tratado antes de tentar ler JSON; erro da API convertido em `ApiError` com
`status` e a mensagem do servidor, de modo que cada página só precisa de `try/catch`; e falha de
rede distinguida por `status: 0`.

A superfície é enxuta: `get` (monta a *query string* descartando valores vazios), `post`, `put`,
`patch`, `del` para JSON, e `postForm`/`putForm`/`patchForm` que enviam `FormData` **sem** definir
`Content-Type` — o navegador precisa escrever o `boundary` do `multipart/form-data` sozinho. É por
isso que existem os dois conjuntos.

### 4.2 `sessao.js` — estado da sessão

O navegador não lê o cookie (`httpOnly`), então a pergunta "quem está logado?" é feita à API:

- `obterUsuario()` — memoriza a promessa (`pedido ??= ...`): vários componentes da mesma página
  podem pedir o usuário, e `GET /api/auth/me` acontece **uma vez**.
- `exigirLogin({ admin })` — guarda das páginas protegidas. Sem sessão, redireciona para
  `entrar.html?voltar=<página atual>` (depois do login o usuário volta onde estava); sem papel de
  admin, manda para `index.html`. Devolve uma promessa que nunca resolve, para que o resto do
  módulo não continue montando a tela durante o redirecionamento.
- `sair()`, `definirUsuario()`, `linkEntrarDeNovo()` — logout, atualização após editar o perfil e o
  link usado quando a sessão expira no meio de um formulário.

### 4.3 `dom.js` — renderização segura (defesa contra XSS)

Nenhuma página monta HTML com `innerHTML` a partir de dado da API. Tudo passa por `el()`:

```js
export function el(tag, atributos = {}, ...filhos) { /* ... */ }
export function anexar(pai, filhos) {
  for (const filho of filhos.flat(Infinity)) {
    if (filho === null || filho === undefined || filho === false) continue;
    pai.append(filho instanceof Node ? filho : document.createTextNode(String(filho)));
  }
  return pai;
}
```

Texto entra sempre como **nó de texto**. Se um artigo tiver `<script>alert(1)</script>` no título,
aparece como texto na tela. O editor de conteúdo segue o mesmo princípio:
`utils/conteudo.js` interpreta uma marcação própria (`## `, `> `, `- `, `**negrito**`,
`*itálico*`) e cria `<p>`, `<h2>`, `<ul>`, `<strong>`, `<em>` com `textContent` — marcação
reconhecida vira elemento, qualquer outra coisa vira texto. Os dois únicos `innerHTML` do projeto
estão em `componentes/logo.js` e `componentes/icones.js`, com SVG constante escrito por nós, sem
nenhum dado externo.

### 4.4 Validações no cliente

Exemplo completo em `paginas/publicar.js` (publicar e editar usam o mesmo formulário,
`?editar=<id>`):

- `falta()` devolve a lista de campos vazios; `atualizar()` roda a cada digitação e mantém
  contadores (`200`/`500` caracteres), bordas de erro e a **prévia do card** como ele vai aparecer
  na listagem.
- A flag `tentou` evita marcar campo em vermelho antes do primeiro envio.
- A imagem é checada no cliente por tipo (`image/jpeg|png|webp`) e tamanho (5 MB) — os mesmos
  limites do `upload.js` no servidor. A validação do cliente é conveniência; a do servidor é a que
  vale.
- No envio, os campos vão em `FormData` por `api.postForm`/`api.putForm`; um `ApiError` é exibido
  no formulário com a mensagem vinda da API.

Em `paginas/busca.js`, o estado dos filtros **mora na URL** (`?busca=&categorias=1,3&periodo=mes&ordem=antigos&pagina=2`):
`irPara()` reescreve a *query string* e a página relê tudo dela. Resultado: filtro é compartilhável
por link, o botão "voltar" do navegador funciona e não existe estado duplicado em memória.

`utils/` guarda as funções puras — e por serem puras são as mais fáceis de testar:
`data.js` (datas em português), `categorias.js` (cor por categoria), `conteudo.js` (marcação →
DOM), `email.js` (regex institucional), `destino.js` (validação do parâmetro `voltar`, para que o
redirecionamento não possa apontar para fora do site) e `moderacao.js` (rótulos de denúncia).

---

## 5. Testes automatizados

| Onde | Comando | Cobertura |
|---|---|---|
| Back-end | `cd backend && npm test` | 11 arquivos · 162 testes — API via Supertest, schema, concorrência e entrega das páginas |
| Front-end | `cd frontend && npm test` | 8 arquivos · 44 testes — módulos puros e componentes em jsdom |

Os testes do servidor usam o banco `revista_test`, recriado a cada execução; o banco da aplicação
nunca é tocado.

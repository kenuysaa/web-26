# ADA

Uma plataforma web para divulgar pesquisas, projetos acadêmicos e eventos culturais realizados pela comunidade acadêmica do Instituto de Ciências Exatas e Tecnologia (ICET), divulgando e arquivando o que está sendo produzido dentro da instituição. O sistema funciona como uma revista digital acadêmica, com linguagem acessível, visual moderno e publicações organizadas por categorias.

## Escopo
1. Publicação de Artigos com Midias
2. Leitura de Publicações
3. Busca, Tags (Categorias) e Filtros

# STACK

| Camada | Tecnologia |
|--------|------------|
| Front-End | HTML5, CSS3 e JavaScript |
| Back-End | Node.js + Express, SQL |
| Banco de Dados | PostgreSQL |
| Testes | Vitest |

# Divisão de Tarefas
| Dev | Atribuição |
|---------------|----------------------------------------|
| Clara Letícia | Front-end, Protopicação e Documentação |
| Guilherme Kenuy | Back-end, Testes e Organização do Repositorio |

# Como usar o sistema

Este guia leva o ADA do zero até funcionando no seu computador (exemplos em Linux/Ubuntu). Em outros sistemas os passos são os mesmos: só muda a forma de instalar o Node.js e o PostgreSQL.

### 1. Pré-requisitos

| Software | Versão | Para quê |
|---|---|---|
| Node.js | 24 | Executa o servidor e os testes |
| npm | vem com o Node.js | Instala as dependências |
| PostgreSQL | 13 ou mais novo | Banco de dados (precisa permitir a extensão `pg_trgm`) |
| Git | qualquer recente | Obter o código |
| Navegador | Chrome, Firefox ou Edge atuais | Usar o sistema |
| draw.io (opcional) | 32 | Só para regenerar os diagramas |

### 2. Obter o código

```bash
git clone <URL-do-repositório>
cd web-26
```

### 3. Criar o banco de dados (uma vez)

Instale o PostgreSQL, crie o usuário `revista` e dois bancos: `revista` (a aplicação) e `revista_test` (usado só pelos testes).

```bash
sudo apt install -y postgresql

sudo -u postgres psql -c "CREATE USER revista WITH PASSWORD 'revista' CREATEDB;"
sudo -u postgres createdb -O revista revista
sudo -u postgres createdb -O revista revista_test
```

### 4. Configurar o servidor

Entre em `backend/` e crie o arquivo `.env` a partir do exemplo:

```bash
cd backend
cp .env.example .env
```

| Variável | Valor de exemplo | Para quê |
|---|---|---|
| `PORT` | `3000` | Porta do servidor (API e páginas) |
| `DATABASE_URL` | `postgresql://revista:revista@localhost:5432/revista` | Conexão com o banco da aplicação |
| `JWT_SECRET` | um texto qualquer | Segredo que assina o token de sessão (**troque o valor de exemplo**) |
| `UPLOAD_DIR` | `uploads` (opcional) | Pasta das imagens enviadas, relativa a `backend/` |

Para rodar os testes do servidor, crie também o arquivo `backend/.env.test`, igual ao `.env`, mas apontando para o banco de testes:

```env
PORT=3001
DATABASE_URL=postgresql://revista:revista@localhost:5432/revista_test
JWT_SECRET=segredo-de-teste
UPLOAD_DIR=tests/.uploads
```

### 5. Instalar as dependências e preparar o banco

```bash
npm install
npm run db:setup
```

O comando `npm run db:setup` apaga e recria todas as tabelas, carrega o diretório fictício da UFAM, as contas de demonstração e 12 artigos de exemplo, e copia as capas de exemplo para `backend/uploads/`. Rode-o de novo sempre que quiser voltar ao estado inicial (saia da conta no navegador antes).

### 6. Executar

```bash
npm run dev
```

O servidor mostra o endereço no terminal. Abra **http://localhost:3000** no navegador. A mesma porta serve as páginas e a API: não é preciso compilar nada nem iniciar um segundo servidor.

Para usar o servidor sem o modo de recarga automática, use `npm start`.

> ⚠️ Abra sempre pelo endereço do servidor. Abrir os arquivos `.html` direto do disco deixa a página sem estilo e sem dados.

### 7. Entrar no sistema

**Contas de demonstração**

| Perfil | E-mail | Senha | O que dá para mostrar |
|---|---|---|---|
| Administrador | `admin@ufam.edu.br` | `admin12345` | Painel com 2 denúncias e 1 solicitação pendentes |
| Usuário Institucional | `maria.souza@ufam.edu.br` | `senha12345` | Autora de 6 artigos; tem uma solicitação de administrador pendente |
| Usuário Institucional | `joao.lima@ufam.edu.br` | `senha12345` | Autor de 6 artigos; fez as 2 denúncias pendentes |

**Criar uma conta nova**

1. Na tela **Entrar**, abra a aba **Criar conta**.
2. Digite um e-mail que conste no diretório e ainda não tenha conta (por exemplo `ana.lima@ufam.edu.br` ou `rafael.tavares@ufam.edu.br`) e clique em **Verificar e-mail**.
3. O sistema mostra o nome, o vínculo e o curso vindos do diretório. Então crie uma senha com 8 ou mais caracteres.

Um e-mail `@ufam.edu.br` que não está no diretório é recusado.

**Virar administrador**

1. Entre com um usuário comum, abra **Solicitar papel de admin** no menu da conta e envie o pedido.
2. Entre com `admin@ufam.edu.br`, abra **Painel admin › Solicitações de admin** e aprove.
3. Ao recarregar a página, o usuário passa a ver o painel.

### 8. Testes automatizados

Os testes do servidor usam o banco `revista_test`, que é apagado e recriado a cada execução. O banco da aplicação não é tocado.

| O que rodar | Comando | Resultado esperado |
|---|---|---|
| Back-end completo (API, banco, concorrência, servidor de páginas) | `cd backend && npm test` | 11 arquivos · 162 testes |
| Um arquivo do back-end | `cd backend && npm test -- denuncias` | Só os arquivos com esse nome |
| Um teste pelo nome | `cd backend && npm test -- -t "procedente arquiva"` | Só os testes com esse trecho no nome |
| Front-end (JavaScript do navegador) | `cd frontend && npm install && npm test` | 8 arquivos · 44 testes |
| Verificação dos diagramas | `python3 docs/diagramas/gerador/verificar.py` | Uma linha OK por diagrama |

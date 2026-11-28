# Academia Fit

Sistema web para gestão de aulas, matrículas, planos e check-ins de uma academia. A aplicação usa Node.js, Express e SQLite, com interface em HTML, CSS e JavaScript.

## Regra principal

**O servidor bloqueia o check-in de alunos cujo plano esteja vencido ou não esteja cadastrado.**

A validade é verificada no servidor antes de cada registro de entrada.

## Usuários e funcionalidades

### Aluno

- Criar conta e entrar no sistema.
- Consultar a agenda e as vagas das aulas.
- Matricular-se e cancelar uma matrícula.
- Consultar as próprias matrículas.
- Consultar o próprio plano e histórico de check-ins.
- Registrar check-in somente enquanto o plano estiver válido.
- Editar o próprio nome e e-mail e alterar a própria senha.

### Administrador

- Criar, editar e excluir aulas.
- Consultar os alunos pelo nome e e-mail.
- Atribuir ou renovar o plano de um aluno.
- Editar os próprios dados e alterar a própria senha.

## Tecnologias

- Node.js
- Express
- SQLite com `better-sqlite3`
- HTML, CSS e JavaScript
- `bcrypt` para proteger senhas
- `jsonwebtoken` para autenticação
- Helmet para cabeçalhos de segurança
- `express-rate-limit` para limitar tentativas de login

## Como executar localmente

Requisitos: Node.js e npm instalados.

1. Clone o repositório e entre na pasta do projeto:

   ```powershell
   git clone https://github.com/IARA-2026/Academia.git
   cd Academia
   ```

2. Instale as dependências:

   ```powershell
   npm install
   ```

3. Crie o arquivo local `.env` a partir do exemplo:

   ```powershell
   Copy-Item .env.example .env
   ```

4. Abra `.env` e configure a porta e uma chave JWT aleatória com pelo menos 32 caracteres:

   ```env
   PORT=3000
   JWT_SECRET=adicione_aqui_uma_chave_aleatoria_com_pelo_menos_32_caracteres
   ```

   Para gerar uma chave aleatória no terminal, execute:

   ```powershell
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

   Copie o resultado para `JWT_SECRET` no arquivo `.env`. Esse arquivo é local e não deve ser enviado ao GitHub.

5. Carregue os dados de demonstração:

   ```powershell
   npm run seed
   ```

6. Inicie o servidor:

   ```powershell
   npm start
   ```

7. Acesse a aplicação em <http://localhost:3000>.

O banco SQLite é criado automaticamente em `data/academia.sqlite`. O arquivo do banco e o `.env` são ignorados pelo Git.

## Contas de demonstração

| Papel | E-mail | Senha |
|---|---|---|
| Administrador | `admin@academiafit.local` | `Admin@2026` |
| Aluno | `aluno@academiafit.local` | `Aluno@2026` |

Essas contas são apenas para avaliação local. Não use essas senhas em produção. O comando `npm run seed` cria as contas de demonstração que ainda não existirem.

## API

Todas as rotas usam JSON quando recebem ou retornam dados. Rotas protegidas precisam do cabeçalho:

```http
Authorization: Bearer <token>
```

| Método | Rota | Status possíveis | Papel exigido |
|---|---|---|---|
| `GET` | `/api/aulas` | `200` | Público |
| `GET` | `/api/aulas/:id` | `200`, `400`, `404` | Público |
| `POST` | `/api/aulas` | `201`, `400`, `401`, `403` | Administrador |
| `PUT` | `/api/aulas/:id` | `200`, `400`, `401`, `403`, `404`, `409` | Administrador |
| `DELETE` | `/api/aulas/:id` | `204`, `401`, `403`, `404`, `409` | Administrador |
| `POST` | `/api/usuarios/cadastro` | `201`, `400`, `409` | Público |
| `POST` | `/api/usuarios/login` | `200`, `400`, `401`, `429` | Público |
| `PATCH` | `/api/usuarios/meu` | `200`, `400`, `401`, `409` | Usuário autenticado |
| `PATCH` | `/api/usuarios/meu/senha` | `200`, `400`, `401` | Usuário autenticado |
| `GET` | `/api/usuarios/alunos` | `200`, `401`, `403` | Administrador |
| `POST` | `/api/matriculas` | `201`, `400`, `401`, `403`, `404`, `409` | Aluno |
| `GET` | `/api/matriculas/minhas` | `200`, `401`, `403` | Aluno |
| `DELETE` | `/api/matriculas/:id` | `204`, `401`, `403`, `404` | Aluno, somente a própria matrícula |
| `GET` | `/api/planos/meu` | `200`, `401`, `403` | Aluno |
| `PUT` | `/api/planos/:usuarioId` | `200`, `400`, `401`, `403`, `404` | Administrador |
| `POST` | `/api/checkins` | `201`, `401`, `403` | Aluno |
| `GET` | `/api/checkins/minhas` | `200`, `401`, `403` | Aluno |

Todas as rotas podem retornar `500` se ocorrer um erro inesperado no servidor.
O status `401` indica falta de autenticação ou credenciais inválidas; `403` indica falta de permissão ou bloqueio pela regra do plano; `409` indica conflito com uma regra de negócio; `429` indica excesso de tentativas de login.

## Modelo de dados

As chaves estrangeiras usam `ON DELETE RESTRICT` para preservar registros relacionados.

| Tabela | Relações e restrições | Regra protegida |
|---|---|---|
| `usuarios` | `email` é `UNIQUE` com `COLLATE NOCASE`; `papel` aceita somente `aluno` ou `admin`; nome tem limite de tamanho. | Evita contas duplicadas por diferença de maiúsculas/minúsculas e papéis inválidos. |
| `aulas` | `capacidade` deve ser maior que zero; `matriculados` não pode ser negativo. | Impede capacidade e contagem inválidas. |
| `matriculas` | Chaves estrangeiras para aluno e aula; estado limitado a `ativa` ou `cancelada`; índice único parcial para matrícula ativa por aluno e aula. | Preserva o histórico e impede matrícula ativa duplicada. |
| `planos` | Chave estrangeira para usuário; `usuario_id` é `UNIQUE`; validade precisa ser uma data reconhecida pelo SQLite. | Mantém um plano atual por aluno e uma data de validade válida. |
| `checkins` | Chaves estrangeiras para usuário e plano. | Mantém cada entrada relacionada ao aluno e ao plano correspondente. |

Relações: um aluno possui um plano atual e pode ter várias matrículas e check-ins. Uma aula pode ter várias matrículas. A contagem de vagas considera as matrículas ativas.

O schema e as restrições estão em `src/database/db.js`. A validade do plano também é verificada no momento do check-in pelo comando condicional em `src/database/checkins.repository.js`.

## Regras de negócio

| Regra | Onde é aplicada |
|---|---|
| Plano vencido ou ausente bloqueia check-in. | `src/services/checkins.service.js` valida e retorna `403`; `src/database/checkins.repository.js` só insere o check-in se o plano estiver válido. |
| A matrícula não pode ultrapassar as vagas disponíveis. | `src/services/matriculas.service.js` verifica a capacidade dentro de uma transação preparada em `src/database/matriculas.repository.js`. |
| O aluno não pode ter duas matrículas ativas na mesma aula. | `src/services/matriculas.service.js` e índice único parcial criado em `src/database/db.js`. |
| A capacidade não pode ficar abaixo das matrículas ativas. | `src/services/aulas.service.js`, função `atualizar`. |
| A aula não pode ser excluída se tiver matrícula ativa ou histórica. | `src/services/aulas.service.js`, `src/database/aulas.repository.js` e chaves estrangeiras em `src/database/db.js`. |
| O aluno só consulta ou cancela as próprias matrículas e check-ins. | Rotas usam `req.usuario.id`; repositórios filtram pelo usuário autenticado. |

A regra principal do projeto é: **o servidor bloqueia o check-in de alunos cujo plano esteja vencido ou não cadastrado.**

## Organização do código

- `app.js`: configuração do Express, proteções e montagem das rotas.
- `src/routes/`: rotas HTTP e controle de acesso.
- `src/services/`: validações e regras de negócio.
- `src/database/`: conexão SQLite, schema, repositórios e seed.
- `src/middlewares/`: autenticação JWT e autorização por papel.
- `public/`: interface HTML, CSS e JavaScript.

As consultas SQL usam parâmetros; as rotas delegam as regras aos serviços, que acessam os dados por meio dos repositórios.

## Segurança

| Medida | Onde é aplicada |
|---|---|
| Senhas protegidas com bcrypt; o hash nunca é enviado à interface. | `src/services/usuarios.service.js` e `src/database/seed.js`. |
| JWT assinado com HS256, validade de uma hora e segredo de ambiente. | Emissão em `src/services/usuarios.service.js`; verificação em `src/middlewares/auth.middleware.js`. |
| Autorização por papel (`aluno` ou `admin`). | `src/middlewares/auth.middleware.js` e rotas de `src/routes/`. |
| ID do usuário obtido do token para limitar o acesso aos próprios dados. | `src/routes/matriculas.routes.js`, `src/routes/checkins.routes.js`, `src/routes/usuarios.routes.js` e repositórios relacionados. |
| Consultas SQL parametrizadas para evitar interpolar dados recebidos nas instruções. | Repositórios em `src/database/` e consultas do `src/database/seed.js`. |
| Campos recebidos da API são exibidos com `textContent`, sem interpretar HTML. | `public/app.js`. |
| Cabeçalhos HTTP de segurança adicionados pelo Helmet. | `app.js`. |
| Limite de cinco falhas de login por IP em 15 minutos; acessos bem-sucedidos não contam. | `app.js`. |
| Segredos, banco local e dependências ficam fora do Git. | `.gitignore`; configurações de exemplo em `.env.example`. |

O HSTS está desativado para permitir o uso local por HTTP em `localhost`. Em uma implantação com HTTPS, essa configuração deve ser revista.

## Verificações manuais realizadas

- Cadastro, login e separação de permissões entre aluno e administrador.
- Cadastro, edição, matrícula e cancelamento de aulas.
- Tentativa de matrícula duplicada e bloqueio de operações sem permissão.
- Check-in aceito com plano válido e bloqueado com resposta `403` para plano vencido.
- Cabeçalho `SAMEORIGIN` do Helmet.
- Respostas `401` para credenciais incorretas e `429` após atingir o limite de login.

## Limitações conhecidas

- A recuperação automática de senha por e-mail não está implementada.
- Planos não incluem cobrança ou integração com pagamentos.
- O banco SQLite e o contador de tentativas são locais; o limitador reinicia quando o servidor é reiniciado.
- As verificações descritas são manuais; o projeto não possui uma suíte automatizada de testes.
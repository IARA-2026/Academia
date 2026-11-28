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

| Método | Rota | Acesso | Respostas principais |
|---|---|---|---|
| `GET` | `/api/aulas` | Público | `200` |
| `GET` | `/api/aulas/:id` | Público | `200`, `400`, `404` |
| `POST` | `/api/aulas` | Administrador | `201`, `400`, `401`, `403` |
| `PUT` | `/api/aulas/:id` | Administrador | `200`, `400`, `401`, `403`, `404`, `409` |
| `DELETE` | `/api/aulas/:id` | Administrador | `204`, `401`, `403`, `404`, `409` |
| `POST` | `/api/usuarios/cadastro` | Público | `201`, `400`, `409` |
| `POST` | `/api/usuarios/login` | Público | `200`, `400`, `401`, `429` |
| `PATCH` | `/api/usuarios/meu` | Usuário autenticado | `200`, `400`, `401`, `409` |
| `PATCH` | `/api/usuarios/meu/senha` | Usuário autenticado | `200`, `400`, `401` |
| `GET` | `/api/usuarios/alunos` | Administrador | `200`, `401`, `403` |
| `POST` | `/api/matriculas` | Aluno | `201`, `400`, `401`, `403`, `404`, `409` |
| `GET` | `/api/matriculas/minhas` | Aluno | `200`, `401`, `403` |
| `DELETE` | `/api/matriculas/:id` | Aluno, somente a própria matrícula | `204`, `401`, `403`, `404` |
| `GET` | `/api/planos/meu` | Aluno | `200`, `401`, `403` |
| `PUT` | `/api/planos/:usuarioId` | Administrador | `200`, `400`, `401`, `403`, `404` |
| `POST` | `/api/checkins` | Aluno | `201`, `401`, `403` |
| `GET` | `/api/checkins/minhas` | Aluno | `200`, `401`, `403` |

O status `401` indica falta de autenticação ou credenciais inválidas; `403` indica falta de permissão ou bloqueio pela regra do plano; `409` indica conflito com uma regra de negócio; `429` indica excesso de tentativas de login.

## Modelo de dados

- **usuarios**: nome, e-mail único, hash da senha e papel (`aluno` ou `admin`).
- **aulas**: modalidade, instrutor, horário, capacidade e matrículas ativas.
- **matriculas**: relaciona aluno e aula, com estado ativa ou cancelada.
- **planos**: validade do plano de cada aluno.
- **checkins**: registra as entradas e relaciona o aluno ao plano usado.

As tabelas usam chaves primárias e estrangeiras. O banco também aplica restrições para e-mail único, papéis válidos, capacidade positiva, validade de plano e estado de matrícula. Um índice único parcial impede duas matrículas ativas do mesmo aluno na mesma aula.

## Regras de negócio

- Plano vencido ou ausente bloqueia check-in; a verificação é feita pelo servidor.
- Matrículas não podem exceder as vagas disponíveis.
- Um aluno não pode ter duas matrículas ativas na mesma aula.
- A capacidade da aula não pode ficar abaixo do total de matrículas ativas.
- A exclusão de uma aula com histórico de matrículas é bloqueada.
- Cada aluno acessa apenas as próprias matrículas, check-ins e dados de perfil.
- Somente administradores podem gerenciar aulas e planos de alunos.

## Organização do código

- `app.js`: configuração do Express, proteções e montagem das rotas.
- `src/routes/`: rotas HTTP e controle de acesso.
- `src/services/`: validações e regras de negócio.
- `src/database/`: conexão SQLite, schema, repositórios e seed.
- `src/middlewares/`: autenticação JWT e autorização por papel.
- `public/`: interface HTML, CSS e JavaScript.

As consultas SQL usam parâmetros; as rotas delegam as regras aos serviços, que acessam os dados por meio dos repositórios.

## Segurança

- Senhas protegidas com `bcrypt`.
- Tokens JWT assinados com `JWT_SECRET`, expiram após uma hora.
- Cadastro público cria somente contas de aluno.
- Rotas administrativas exigem autenticação e papel de administrador.
- Perfil, matrículas e check-ins são vinculados ao usuário autenticado.
- Helmet adiciona cabeçalhos de segurança.
- O login aceita até cinco tentativas com falha por endereço IP em uma janela de 15 minutos; logins bem-sucedidos não contam para o limite.
- `.env`, banco SQLite e dependências instaladas não devem ser enviados ao Git.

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
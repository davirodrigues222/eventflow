# EventFlow — Plataforma de Gestão de Eventos

**Relatório Técnico — Projeto Final AV3**  
Disciplina: Técnicas de Integração de Sistemas  
Instituição: Fundação Edson Queiroz · Universidade de Fortaleza (Unifor)  
Semestre: 2026.2

---

## Equipe

| Nome | Matrícula | Responsabilidade |
|------|-----------|-----------------|
| Davi Rodrigues | 2517376 | Banco de dados (schema SQL) + controllers backend |
| Davi Fontenele Silva | 2517390 | Frontend React + deploy (Vercel + Render) |
| Julio Vinicius | 2512891 | Autenticação JWT + integração Resend API |

---

## 1. Descrição do Projeto

O **EventFlow** é uma plataforma web para criação, divulgação e gerenciamento de eventos. A solução permite que organizadores publiquem eventos e que participantes se inscrevam neles, recebendo confirmação por e-mail.

### Funcionalidades principais
- Cadastro e autenticação de usuários com dois perfis: **participante** e **organizador**
- Listagem e visualização de eventos disponíveis
- Inscrição em eventos com verificação de vagas disponíveis
- Envio automático de e-mail de confirmação de inscrição (integração externa)
- Criação, edição e exclusão de eventos (exclusivo para organizadores)
- Cancelamento de inscrições com devolução automática de vaga

---

## 2. Arquitetura da Solução

O projeto é composto por **dois sistemas próprios** que se comunicam via API REST, além de **um sistema externo** (Resend API):

```
┌─────────────────────────────────────────────────────────────┐
│                        EVENTFLOW                            │
│                                                             │
│  ┌──────────────────┐   REST/JSON   ┌──────────────────┐   │
│  │   Frontend        │ ◄──────────► │   Backend         │   │
│  │   React + Vite   │              │   Node.js/Express │   │
│  │   (Vercel)       │              │   (Render)        │   │
│  └──────────────────┘              └────────┬─────────┘   │
│                                             │               │
│                                   ┌─────────▼─────────┐    │
│                                   │  PostgreSQL (Neon) │    │
│                                   └───────────────────┘    │
└─────────────────────────────────────────────────────────────┘
                                        │
                               ┌────────▼────────┐
                               │   Resend API    │
                               │ (serviço externo│
                               │  de e-mail)     │
                               └─────────────────┘
```

**Sistema 1 — Frontend:** aplicação React com React Router, consome a API REST do backend via Axios com autenticação por Bearer Token.

**Sistema 2 — Backend:** API REST em Node.js/Express, conectada ao banco PostgreSQL (Neon), responsável por toda a lógica de negócio e segurança.

**Sistema Externo — Resend API:** serviço de envio de e-mails transacionais acionado pelo backend a cada inscrição confirmada, demonstrando a integração com um sistema de terceiros.

---

## 3. Tecnologias Utilizadas

| Camada | Tecnologia |
|--------|-----------|
| Frontend | React 18 + Vite + React Router |
| Backend | Node.js + Express |
| Banco de dados | PostgreSQL — Neon (cloud) |
| Autenticação | JWT (jsonwebtoken) + bcryptjs |
| Integração de e-mail | Resend API |
| Deploy Frontend | Vercel |
| Deploy Backend | Render |
| Versionamento | Git + GitHub |

---

## 4. Links de Produção

| Serviço | URL |
|---------|-----|
| Frontend | https://eventflow-p53yiee51-davi-s-projects21.vercel.app |
| Backend | https://eventflow-po7l.onrender.com |
| Repositório | https://github.com/davirodrigues222/eventflow *(branch: main)* |

---

## 5. Autenticação e Autorização

A autenticação é baseada em **JWT (JSON Web Token)**:

1. O usuário realiza login enviando e-mail e senha
2. O backend valida as credenciais comparando a senha com o hash armazenado (bcrypt)
3. Se válido, retorna um JWT assinado com `JWT_SECRET`, válido por 7 dias
4. O frontend armazena o token e o envia em todas as requisições protegidas via header `Authorization: Bearer <token>`
5. O middleware de autenticação no backend verifica e decodifica o token antes de qualquer rota protegida

**Controle de acesso por role:**
- `participant` — pode se inscrever em eventos e ver suas inscrições
- `organizer` — pode criar, editar e excluir eventos

---

## 6. Integração com Sistema Externo — Resend API

A integração exigida pela disciplina é implementada no `registrationController.js`. A cada inscrição confirmada, o backend realiza uma chamada HTTP POST para a API REST da Resend:

```js
await resend.emails.send({
  from: 'EventFlow <noreply@eventflow.com>',
  to: req.user.email,
  subject: 'Inscrição confirmada!',
  html: `<p>Sua inscrição no evento <strong>${event.rows[0].title}</strong> foi confirmada. Aproveite!</p>`,
});
```

**Fluxo da integração:**
```
Usuário → POST /api/registrations → Backend valida e insere no banco
       → Backend chama Resend API → Resend envia e-mail ao participante
       → Backend retorna 201 Created ao frontend
```

---

## 7. Banco de Dados

O schema possui 3 tabelas:

```sql
-- Usuários com dois perfis possíveis
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name VARCHAR(100) NOT NULL,
  email VARCHAR(150) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role VARCHAR(20) DEFAULT 'participant',
  created_at TIMESTAMP DEFAULT NOW()
);

-- Eventos criados por organizadores
CREATE TABLE events (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT,
  date TIMESTAMP NOT NULL,
  location VARCHAR(200),
  price DECIMAL(10,2) DEFAULT 0,
  capacity INT NOT NULL,
  seats_available INT NOT NULL,
  organizer_id INT REFERENCES users(id),
  created_at TIMESTAMP DEFAULT NOW()
);

-- Inscrições (relação N:N entre users e events)
CREATE TABLE registrations (
  id SERIAL PRIMARY KEY,
  user_id INT REFERENCES users(id) ON DELETE CASCADE,
  event_id INT REFERENCES events(id) ON DELETE CASCADE,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(user_id, event_id)
);
```

---

## 8. Endpoints da API

Rotas protegidas exigem o header:
```
Authorization: Bearer <token>
```

### Usuários
| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| POST | /api/users/register | — | Cadastrar usuário |
| POST | /api/users/login | — | Login → retorna JWT |
| GET | /api/users/me | JWT | Perfil do usuário logado |

### Eventos
| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| GET | /api/events | — | Listar todos os eventos |
| GET | /api/events/:id | — | Detalhe de um evento |
| POST | /api/events | JWT (organizer) | Criar evento |
| PUT | /api/events/:id | JWT (organizer) | Editar evento |
| DELETE | /api/events/:id | JWT (organizer) | Excluir evento |

### Inscrições
| Método | Rota | Auth | Descrição |
|--------|------|------|-----------|
| POST | /api/registrations | JWT | Inscrever em evento + dispara e-mail |
| GET | /api/registrations/me | JWT | Listar minhas inscrições |
| DELETE | /api/registrations/:id | JWT | Cancelar inscrição |

---

## 9. Como Executar Localmente

### Pré-requisitos
- Node.js 18+
- Conta no [Neon](https://neon.tech) com banco PostgreSQL criado
- Conta no [Resend](https://resend.com) com API key

### Backend
```bash
cd backend
npm install
# criar arquivo .env com as variáveis abaixo
npm run dev
```

**Variáveis de ambiente (`backend/.env`):**
```
DATABASE_URL=postgresql://...
JWT_SECRET=sua_chave_secreta
RESEND_API_KEY=re_...
PORT=3001
```

### Frontend
```bash
cd frontend
npm install
# criar arquivo .env com a variável abaixo
npm run dev
```

**Variáveis de ambiente (`frontend/.env`):**
```
# Para desenvolvimento local:
VITE_API_URL=http://localhost:3001/api

# Para produção (Vercel):
VITE_API_URL=https://eventflow-po7l.onrender.com/api
```

Acessa `http://localhost:5173` no navegador.

---

## 10. Requisitos Atendidos

| Requisito do Projeto | Implementação |
|----------------------|---------------|
| Integração entre 2+ sistemas próprios | Frontend (React) ↔ Backend (Node.js) via REST API |
| Integração com sistema externo | Resend API — envio de e-mail por HTTP REST |
| Padrão de comunicação adequado | REST + JSON |
| Autenticação de usuários | JWT com bcrypt |
| Controle de acesso | Roles participant/organizer + middleware JWT |
| Repositório público no GitHub | ✅ |
| Deploy funcional | Frontend: Vercel · Backend: Render |
| README com documentação técnica | ✅ Este documento |

# AMS Server (Node.js + Express + MongoDB)

This is the backend for the Assignment Management System. It provides REST APIs for auth, assignments, submissions, and schedules email reminders for assignment deadlines using Agenda + Nodemailer.

## Features
- JWT auth (register/login) for students and teachers
- Assignments: create and assign to specific students (teacher), view assigned work (student)
- File uploads: students submit Word docs, PDFs, and other documents (10MB limit)
- Submissions: submit with file upload (student), view and grade (teacher)
- Email reminders: 24h before due and at due time

## Quick start
1. Copy `.env.example` to `.env` and fill values
2. Install dependencies

```powershell
# From server folder
npm install
```

3. Run dev server

```powershell
npm run dev
```

- API: http://localhost:5000
- Health check: GET /health

## Environment variables
- PORT: default 5000
- CLIENT_URL: for CORS (e.g., http://localhost:5173)
- MONGO_URI: e.g., mongodb://127.0.0.1:27017/ams
- JWT_SECRET: long random string
- SMTP_HOST/SMTP_PORT/SMTP_USER/SMTP_PASS: SMTP credentials (use Mailtrap in dev)
- EMAIL_FROM: sender email address

## API overview
- Auth: POST /auth/register, POST /auth/login, GET /auth/me
- Users: GET /users/students (for teachers)
- Assignments: GET /assignments, POST /assignments, PATCH /assignments/:id, DELETE /assignments/:id
- Submissions: POST /submissions/:assignmentId (with file upload), GET /submissions/by-assignment/:assignmentId, GET /submissions/me, GET /submissions/download/:id, PATCH /submissions/item/:id/grade

## Notes
- Time is stored in UTC. Provide ISO strings from the client (e.g., 2025-10-11T15:00:00Z)
- Agenda stores jobs in MongoDB (collection: `agendaJobs`) so reminders persist across restarts
- File uploads stored in `server/uploads/` directory
- Supported file types: PDF, DOC, DOCX, ODT (10MB max size)
- Files are renamed with timestamp prefix to avoid conflicts

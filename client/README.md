# AMS Client (React Frontend)

This is the React frontend for the Assignment Management System.

## Features
- 🔐 User authentication (login/register)
- 👨‍🏫 Teacher dashboard: create assignments, view submissions, grade work
- 👨‍🎓 Student dashboard: view assignments, submit files, see grades
- 📁 File upload support (PDF, DOC, DOCX)
- 📱 Responsive design

## Quick Start

1. **Install dependencies**
```powershell
npm install
```

2. **Start development server**
```powershell
npm run dev
```

3. **Open browser to http://localhost:5173**

## Project Structure
```
src/
├── components/     # Reusable components
├── context/        # Auth context
├── pages/          # Page components
├── services/       # API service
├── App.jsx         # Main app component
└── main.jsx        # Entry point
```

## Available Pages
- `/login` - User login
- `/register` - User registration  
- `/dashboard` - Role-based dashboard
- `/create-assignment` - Create new assignment (teachers)
- `/assignment/:id` - View/submit assignment
- `/assignment/:id/submissions` - View submissions (teachers)

## API Integration
- Uses Vite proxy to forward `/api` requests to backend on port 5000
- JWT token stored in localStorage
- Automatic auth header injection

## Build for Production
```powershell
npm run build
```

## Notes
- Backend must be running on http://localhost:5000
- Supports file uploads up to 10MB
- Responsive design works on mobile/desktop
# Assignment Management System (AMS)

A comprehensive web-based assignment management system built with the MERN stack, designed for educational institutions to streamline assignment creation, submission, and grading processes.

## 🚀 Features

### For Teachers
- **Assignment Creation**: Create assignments with detailed descriptions, due dates, and file attachments
- **File Upload Support**: Attach PDF, DOC, or DOCX files to assignments
- **Student Management**: Assign specific students to assignments
- **Submission Review**: View and grade student submissions with file preview
- **Document Viewer**: In-browser viewing of PDF files and download interface for Word documents
- **Grade Management**: Assign grades and provide detailed feedback
- **Email Notifications**: Automatic notifications for assignment creation and grade updates
- **Due Date Management**: Edit assignments and extend due dates with email notifications

### For Students
- **Assignment Viewing**: View assigned assignments with detailed instructions
- **File Submission**: Submit PDF, DOC, or DOCX files
- **Text Submission**: Submit additional text content alongside files
- **Progress Tracking**: View submission status and grades
- **Email Notifications**: Receive notifications for new assignments and grades
- **Assignment Files**: View teacher-uploaded assignment files

### System Features
- **Role-Based Access Control**: Separate interfaces for teachers and students
- **Email Integration**: Gmail SMTP for professional email notifications
- **File Management**: Secure file upload with type validation and size limits
- **Responsive Design**: Modern UI built with Tailwind CSS
- **Real-time Updates**: Live status updates and grade notifications

## 🛠 Tech Stack

### Frontend
- **React 18** - Modern UI library
- **Vite** - Fast build tool and development server
- **Tailwind CSS** - Utility-first CSS framework
- **Axios** - HTTP client for API requests
- **React Router** - Client-side routing

### Backend
- **Node.js** - JavaScript runtime
- **Express.js** - Web application framework
- **MongoDB** - NoSQL database
- **Mongoose** - MongoDB object modeling
- **JWT** - JSON Web Tokens for authentication
- **Multer** - File upload middleware
- **Nodemailer** - Email sending functionality

### Additional Tools
- **Agenda** - Job scheduling for notifications
- **bcryptjs** - Password hashing
- **express-validator** - Input validation
- **cors** - Cross-origin resource sharing
- **morgan** - HTTP request logger

## 📁 Project Structure

```
AMS/
├── client/                 # React frontend
│   ├── public/            # Static files
│   ├── src/
│   │   ├── components/    # Reusable UI components
│   │   │   ├── DocumentViewer.jsx
│   │   │   ├── Navbar.jsx
│   │   │   └── ProtectedRoute.jsx
│   │   ├── context/       # React context providers
│   │   │   └── AuthContext.jsx
│   │   ├── pages/         # Page components
│   │   │   ├── AssignmentView.jsx
│   │   │   ├── CreateAssignment.jsx
│   │   │   ├── Dashboard.jsx
│   │   │   ├── EditAssignment.jsx
│   │   │   ├── Login.jsx
│   │   │   ├── Register.jsx
│   │   │   ├── StudentDashboard.jsx
│   │   │   ├── SubmissionsView.jsx
│   │   │   └── TeacherDashboard.jsx
│   │   ├── services/      # API service layer
│   │   │   └── api.js
│   │   ├── App.jsx        # Main app component
│   │   └── main.jsx       # Entry point
│   ├── package.json
│   └── vite.config.js
│
├── server/                # Node.js backend
│   ├── src/
│   │   ├── config/        # Database configuration
│   │   │   └── database.js
│   │   ├── controllers/   # Business logic
│   │   │   ├── assignment.controller.js
│   │   │   ├── auth.controller.js
│   │   │   ├── submission.controller.js
│   │   │   └── user.controller.js
│   │   ├── jobs/          # Background job processing
│   │   │   ├── agenda.js
│   │   │   └── assignmentJobs.js
│   │   ├── middleware/    # Express middleware
│   │   │   ├── auth.js
│   │   │   ├── errorHandler.js
│   │   │   └── upload.js
│   │   ├── models/        # MongoDB schemas
│   │   │   ├── Assignment.js
│   │   │   ├── Submission.js
│   │   │   └── User.js
│   │   ├── routes/        # API routes
│   │   │   ├── assignment.routes.js
│   │   │   ├── auth.routes.js
│   │   │   ├── submission.routes.js
│   │   │   └── user.routes.js
│   │   ├── services/      # External services
│   │   │   └── emailService.js
│   │   ├── utils/         # Utility functions
│   │   │   └── logger.js
│   │   ├── app.js         # Express app configuration
│   │   └── server.js      # Server entry point
│   ├── uploads/           # File storage directory
│   ├── package.json
│   └── .env.example
│
├── package.json           # Root package.json
└── README.md             # This file
```

## ⚙️ Installation & Setup

### Prerequisites
- Node.js (v16 or higher)
- MongoDB (local or MongoDB Atlas)
- Gmail account (for email notifications)

### 1. Clone the Repository
```bash
git clone <repository-url>
cd AMS
```

### 2. Install Dependencies
```bash
# Install root dependencies
npm install

# Install server dependencies
cd server
npm install

# Install client dependencies
cd ../client
npm install
```

### 3. Environment Configuration

Create a `.env` file in the `server` directory:

```env
# Database
MONGODB_URI=mongodb://localhost:27017/assignment_management
# OR for MongoDB Atlas:
# MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/assignment_management

# JWT
JWT_SECRET=your_jwt_secret_key_here

# Email Configuration (Gmail SMTP)
EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=your_app_password_here
EMAIL_FROM=your_gmail@gmail.com

# Client URL
CLIENT_URL=http://localhost:5173

# Server Port
PORT=5000
```

### 4. Gmail Setup for Email Notifications

1. Enable 2-factor authentication on your Gmail account
2. Generate an App Password:
   - Go to Google Account settings
   - Security → 2-Step Verification → App passwords
   - Generate a password for "Mail"
   - Use this password in `EMAIL_PASS`

### 5. Database Setup

If using local MongoDB:
```bash
# Start MongoDB service
mongod
```

If using MongoDB Atlas:
- Create a cluster
- Get the connection string
- Update `MONGODB_URI` in `.env`

## 🚀 Running the Application

### Development Mode

1. **Start the Backend Server**:
```bash
cd server
npm run dev
```
Server will run on `http://localhost:5000`

2. **Start the Frontend Development Server**:
```bash
cd client
npm run dev
```
Client will run on `http://localhost:5173`

### Production Mode

1. **Build the Client**:
```bash
cd client
npm run build
```

2. **Start the Production Server**:
```bash
cd server
npm start
```

## 👥 User Roles & Permissions

### Teacher Permissions
- Create, edit, and delete assignments
- Upload assignment files (PDF, DOC, DOCX)
- View all student submissions
- Grade submissions and provide feedback
- Send email notifications
- Manage assignment due dates

### Student Permissions
- View assigned assignments
- Submit files and text content
- View grades and feedback
- Receive email notifications
- Update submissions before due date

## 📧 Email Notifications

The system automatically sends professional HTML emails for:

1. **New Assignment Notifications** (to students)
   - Assignment details and instructions
   - Due date and requirements
   - Direct link to assignment page

2. **Grade Notifications** (to students)
   - Grade with color-coded display
   - Teacher feedback
   - Performance indicators and next steps

3. **Due Date Change Notifications** (to students)
   - Clear indication of old vs new due dates
   - Explanation of changes
   - Updated timeline information

## 🔒 Security Features

- **JWT Authentication**: Secure token-based authentication
- **Password Hashing**: bcrypt for secure password storage
- **File Validation**: Strict file type and size validation
- **Role-Based Access**: Route protection based on user roles
- **Input Validation**: express-validator for API security
- **CORS Configuration**: Controlled cross-origin requests

## 📱 API Endpoints

### Authentication
- `POST /api/auth/register` - User registration
- `POST /api/auth/login` - User login

### Assignments
- `GET /api/assignments` - List assignments
- `GET /api/assignments/:id` - Get single assignment
- `POST /api/assignments` - Create assignment (Teacher)
- `PATCH /api/assignments/:id` - Update assignment (Teacher)
- `DELETE /api/assignments/:id` - Delete assignment (Teacher)
- `GET /api/assignments/:id/file` - View assignment file

### Submissions
- `POST /api/submissions/:assignmentId` - Submit assignment (Student)
- `GET /api/submissions/me` - Get my submissions (Student)
- `GET /api/submissions/by-assignment/:assignmentId` - Get submissions (Teacher)
- `PATCH /api/submissions/item/:id/grade` - Grade submission (Teacher)
- `GET /api/submissions/view/:id` - View submission file
- `GET /api/submissions/download/:id` - Download submission file

### Users
- `GET /api/users` - List users
- `GET /api/users/students` - List students (Teacher)

## 🎨 UI Features

- **Modern Design**: Clean, professional interface with Tailwind CSS
- **Responsive Layout**: Works on desktop, tablet, and mobile devices
- **Document Viewer**: In-browser PDF viewing and Word document interface
- **File Upload**: Drag-and-drop file upload with progress indicators
- **Real-time Feedback**: Instant validation and error messages
- **Loading States**: Smooth loading animations and skeleton screens

## 🔧 Development Tools

### Available Scripts

**Server (in `/server` directory):**
```bash
npm run dev    # Start development server with nodemon
npm start      # Start production server
```

**Client (in `/client` directory):**
```bash
npm run dev    # Start Vite development server
npm run build  # Build for production
npm run preview # Preview production build
```

### Code Quality
- ESLint configuration for code quality
- Prettier for code formatting
- Modern JavaScript (ES6+) features
- Modular component architecture

## 🚀 Deployment

### Frontend Deployment (Vercel/Netlify)
1. Build the client: `cd client && npm run build`
2. Deploy the `dist` folder to your hosting service
3. Update API base URL in production

### Backend Deployment (Heroku/Railway)
1. Set environment variables on your hosting platform
2. Deploy the `server` directory
3. Ensure MongoDB connection is configured

### Environment Variables for Production
```env
NODE_ENV=production
MONGODB_URI=your_production_mongodb_uri
JWT_SECRET=your_production_jwt_secret
EMAIL_USER=your_gmail@gmail.com
EMAIL_PASS=your_gmail_app_password
CLIENT_URL=https://your-frontend-domain.com
```

## 🐛 Troubleshooting

### Common Issues

1. **File Upload Not Working**
   - Check file size (max 10MB)
   - Verify file type (PDF, DOC, DOCX only)
   - Ensure uploads directory exists and has write permissions

2. **Email Notifications Not Sending**
   - Verify Gmail App Password is correct
   - Check email environment variables
   - Ensure 2FA is enabled on Gmail account

3. **Database Connection Issues**
   - Verify MongoDB is running (local)
   - Check MongoDB Atlas connection string
   - Ensure network access is configured

4. **Authentication Issues**
   - Check JWT_SECRET is set
   - Verify token is being sent in requests
   - Clear browser localStorage if needed

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch: `git checkout -b feature-name`
3. Commit changes: `git commit -m 'Add feature'`
4. Push to branch: `git push origin feature-name`
5. Submit a pull request

## 📄 License

This project is licensed under the MIT License. See the LICENSE file for details.

## 🙏 Acknowledgments

- Built for educational purposes as a mini project
- Uses modern web development best practices
- Designed with user experience and security in mind

## 📞 Support

For support and questions:
- Create an issue in the repository
- Check the troubleshooting section
- Review the API documentation

---

**Note**: This project is designed as a learning exercise and demonstration of full-stack web development skills using the MERN stack.
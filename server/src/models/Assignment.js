import mongoose from 'mongoose';

const assignmentSchema = new mongoose.Schema(
  {
    title: { type: String, required: true },
    description: { type: String },
    dueAt: { type: Date, required: true, index: true },
    teacherId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    studentIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // assigned to specific students
    notify24h: { type: Boolean, default: true },
    notifyAtDue: { type: Boolean, default: true },
    // File upload support for assignment materials
    filePath: { type: String }, // Path to uploaded file (PDF/DOC/DOCX)
    fileName: { type: String }, // Original filename
    fileSize: { type: Number }, // File size in bytes
  },
  { timestamps: true }
);

export default mongoose.model('Assignment', assignmentSchema);

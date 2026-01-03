import { getAgenda } from './agenda.js';
import Assignment from '../models/Assignment.js';
import User from '../models/User.js';
import { sendEmail } from '../services/emailService.js';

const JOB_REMINDER = 'assignment:reminder';

export function registerJobs(agenda) {
  agenda.define(JOB_REMINDER, { concurrency: 5, lockLifetime: 10000 }, async (job) => {
    const { assignmentId, type } = job.attrs.data;
    const assignment = await Assignment.findById(assignmentId);
    if (!assignment) return;

    const students = await User.find({ _id: { $in: assignment.studentIds }, 'emailPrefs.reminders': true });

    const subject = type === '24h'
      ? `⏰ Reminder: "${assignment.title}" is due in 24 hours`
      : `🚨 Final Notice: "${assignment.title}" is due now!`;

    const dueDate = assignment.dueAt.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f9fafb;">
        <div style="background-color: white; padding: 30px; border-radius: 8px; box-shadow: 0 2px 4px rgba(0,0,0,0.1);">
          <h2 style="color: #1f2937; margin-bottom: 20px; border-bottom: 2px solid #3b82f6; padding-bottom: 10px;">
            ${type === '24h' ? '⏰ Assignment Reminder' : '🚨 Final Notice'}
          </h2>
          
          <div style="background-color: ${type === '24h' ? '#fef3c7' : '#fee2e2'}; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
            <p style="margin: 0; font-weight: bold; color: ${type === '24h' ? '#d97706' : '#dc2626'};">
              ${type === '24h' 
                ? 'Your assignment is due in 24 hours!' 
                : 'This assignment is due now - please submit immediately!'}
            </p>
          </div>

          <div style="margin-bottom: 20px;">
            <h3 style="color: #374151; margin-bottom: 10px;">📝 Assignment Details:</h3>
            <table style="width: 100%; border-collapse: collapse;">
              <tr>
                <td style="padding: 8px; font-weight: bold; color: #6b7280; width: 100px;">Title:</td>
                <td style="padding: 8px; color: #1f2937;">${assignment.title}</td>
              </tr>
              <tr>
                <td style="padding: 8px; font-weight: bold; color: #6b7280;">Due Date:</td>
                <td style="padding: 8px; color: #1f2937;">${dueDate}</td>
              </tr>
              ${assignment.description ? `
              <tr>
                <td style="padding: 8px; font-weight: bold; color: #6b7280; vertical-align: top;">Description:</td>
                <td style="padding: 8px; color: #1f2937;">${assignment.description}</td>
              </tr>
              ` : ''}
            </table>
          </div>

          <div style="background-color: #eff6ff; padding: 15px; border-radius: 6px; margin-bottom: 20px;">
            <h4 style="color: #1e40af; margin-bottom: 10px;">📋 What you need to do:</h4>
            <ol style="margin: 0; padding-left: 20px; color: #374151;">
              <li>Log in to the Assignment Management System</li>
              <li>Navigate to your assignments</li>
              <li>Upload your completed work</li>
              <li>Add any additional notes if required</li>
              <li>Click "Submit Assignment"</li>
            </ol>
          </div>

          ${type === 'due' ? `
          <div style="background-color: #fef2f2; padding: 15px; border-radius: 6px; border-left: 4px solid #dc2626;">
            <p style="margin: 0; color: #dc2626; font-weight: bold;">
              ⚠️ Late submissions may result in grade penalties. Please submit as soon as possible!
            </p>
          </div>
          ` : ''}

          <div style="margin-top: 30px; text-align: center;">
            <a href="#" style="background-color: #3b82f6; color: white; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
              Access Assignment System
            </a>
          </div>

          <div style="margin-top: 20px; padding-top: 20px; border-top: 1px solid #e5e7eb; font-size: 12px; color: #6b7280;">
            <p>This is an automated notification from the Assignment Management System.</p>
            <p>If you have already submitted this assignment, please disregard this email.</p>
            <p>For technical support, please contact your instructor.</p>
          </div>
        </div>
      </div>`;

    for (const s of students) {
      try {
        await sendEmail({ to: s.email, subject, html });
      } catch (err) {
        console.error('Email send failed', s.email, err.message);
      }
    }
  });
}

export async function scheduleAssignmentJobs(assignment) {
  const agenda = getAgenda();
  const base = `assignment:${assignment._id}`;
  // Cancel any previous
  await cancelAssignmentJobs(assignment._id);

  if (assignment.notify24h) {
    const at = new Date(assignment.dueAt.getTime() - 24 * 60 * 60 * 1000);
    if (at > new Date()) {
      await agenda.schedule(at, JOB_REMINDER, { assignmentId: assignment._id, type: '24h' });
    }
  }
  if (assignment.notifyAtDue) {
    const at = new Date(assignment.dueAt);
    if (at > new Date()) {
      await agenda.schedule(at, JOB_REMINDER, { assignmentId: assignment._id, type: 'due' });
    }
  }
}

export async function cancelAssignmentJobs(assignmentId) {
  const agenda = getAgenda();
  await agenda.cancel({ name: JOB_REMINDER, 'data.assignmentId': assignmentId });
}

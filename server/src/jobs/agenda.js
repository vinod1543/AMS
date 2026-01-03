import Agenda from 'agenda';
import { scheduleAssignmentJobs, cancelAssignmentJobs, registerJobs } from './assignmentJobs.js';

let agenda;

export function getAgenda() {
  if (!agenda) throw new Error('Agenda not initialized');
  return agenda;
}

export async function initAgenda() {
  const mongo = process.env.MONGO_URI;
  agenda = new Agenda({ db: { address: mongo, collection: 'agendaJobs' } });

  // Define jobs
  registerJobs(agenda);

  await agenda.start();
  return agenda;
}

export { scheduleAssignmentJobs, cancelAssignmentJobs };

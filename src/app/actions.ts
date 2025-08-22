
"use server";

import { getDatabaseInstance } from "@/lib/firebase";
import { ref, get, set, push, update, remove, child } from "firebase/database";
import type { WorkPossibility, TaskStatus } from "@/lib/types";
import { revalidatePath } from "next/cache";
import { parse as parseDateFns, addDays, getDay, format as formatDateFns, parseISO, getDaysInMonth, startOfMonth } from "date-fns";
import { calculateWorkingDates, countWorkingDays, calculateNewStartDate, calculateNewEarlierStartDate } from "@/lib/date-utils";

// Define the structure for task information that will be used by the calendar
export interface CalendarDayTaskItemInfo {
  id: string;
  description: string;
  category?: string;
  status: TaskStatus;
}

// Helper to get all work possibilities from Firebase
async function fetchAllWorkPossibilities(): Promise<WorkPossibility[]> {
    const database = getDatabaseInstance();
    const snapshot = await get(child(ref(database), 'work-possibilities'));
    if (snapshot.exists()) {
        const data = snapshot.val();
        return Object.keys(data).map(key => ({
            id: key,
            ...data[key],
            // ensure dependsOn is always an array to prevent client-side errors
            dependsOn: data[key].dependsOn || [] 
        }));
    }
    return [];
}

export async function getWorkPossibilitiesForDate(date: string): Promise<WorkPossibility[]> {
  const allWork = await fetchAllWorkPossibilities();
  return allWork.filter(wp => {
    if (!wp.date) return false; // Ensure wp.date is defined
    const effectiveDuration = wp.durationDays && wp.durationDays > 0 ? wp.durationDays : 1;
    const workingDates = calculateWorkingDates(wp.date, effectiveDuration);
    return workingDates.includes(date);
  });
}

export async function getAllWorkPossibilities(): Promise<WorkPossibility[]> {
    return await fetchAllWorkPossibilities();
}

export async function getAllWorkPossibilitiesDates(): Promise<Map<string, CalendarDayTaskItemInfo[]>> {
  const allWork = await fetchAllWorkPossibilities();
  const datesMap = new Map<string, CalendarDayTaskItemInfo[]>();
  allWork.forEach(wp => {
    if (!wp.date) return; // Ensure wp.date is defined
    const effectiveDuration = wp.durationDays && wp.durationDays > 0 ? wp.durationDays : 1;
    const workingDates = calculateWorkingDates(wp.date, effectiveDuration);
    workingDates.forEach(d => {
      const dayData = datesMap.get(d) || [];
      dayData.push({
        id: wp.id,
        description: wp.description,
        category: wp.category,
        status: wp.status || 'todo',
      });
      datesMap.set(d, dayData);
    });
  });
  return datesMap;
}

export async function addWorkPossibility(item: Omit<WorkPossibility, 'id'>): Promise<WorkPossibility> {
  const database = getDatabaseInstance();
  const workPossibilitiesRef = ref(database, 'work-possibilities');
  const newWorkPossibilityRef = push(workPossibilitiesRef);
  
  const itemToSave = {
    ...item,
    durationDays: item.durationDays || 1,
    status: item.status || 'todo',
    dependsOn: item.dependsOn || []
  };

  await set(newWorkPossibilityRef, itemToSave);

  const newItem: WorkPossibility = {
    ...itemToSave,
    id: newWorkPossibilityRef.key!,
  };

  revalidatePath("/");
  return newItem;
}

export async function updateWorkPossibility(id: string, updates: Partial<Omit<WorkPossibility, 'id' | 'date'>>): Promise<WorkPossibility | null> {
    const database = getDatabaseInstance();
    const workPossibilityRef = ref(database, `work-possibilities/${id}`);
    
    const snapshot = await get(workPossibilityRef);
    if (!snapshot.exists()) {
        return null;
    }
    
    const currentData = snapshot.val();
    const updatesToApply = {
        ...updates,
        durationDays: updates.durationDays !== undefined ? updates.durationDays : (currentData.durationDays || 1),
    };

    await update(workPossibilityRef, updatesToApply);
    revalidatePath("/");
    
    const updatedSnapshot = await get(workPossibilityRef);
    return { id, ...updatedSnapshot.val() };
}

export async function delayWorkPossibility(id: string, delayByWorkingDays: number): Promise<WorkPossibility | null> {
  const database = getDatabaseInstance();
  const workPossibilityRef = ref(database, `work-possibilities/${id}`);
  const snapshot = await get(workPossibilityRef);
  if (!snapshot.exists()) {
    console.error(`Work possibility with id ${id} not found for delay.`);
    return null;
  }

  const currentTask = { id, ...snapshot.val() };
  const newStartDate = calculateNewStartDate(currentTask.date, delayByWorkingDays);
  
  await update(workPossibilityRef, { date: newStartDate });
  
  revalidatePath("/");
  return { ...currentTask, date: newStartDate };
}

export async function advanceWorkPossibility(id: string, advanceByWorkingDays: number): Promise<WorkPossibility | null> {
    const database = getDatabaseInstance();
    const workPossibilityRef = ref(database, `work-possibilities/${id}`);
    const snapshot = await get(workPossibilityRef);
    if (!snapshot.exists()) {
        console.error(`Work possibility with id ${id} not found for advance.`);
        return null;
    }
    
    const currentTask = { id, ...snapshot.val() };
    const newStartDate = calculateNewEarlierStartDate(currentTask.date, advanceByWorkingDays);
    
    await update(workPossibilityRef, { date: newStartDate });
    
    revalidatePath("/");
    return { ...currentTask, date: newStartDate };
}


export async function deleteWorkPossibility(id: string): Promise<void> {
  const database = getDatabaseInstance();
  const allTasks = await fetchAllWorkPossibilities();
  const dbRootRef = ref(database);
  
  const updates: { [key: string]: any } = {};

  // Find tasks that depend on the one being deleted and remove the dependency
  allTasks.forEach(task => {
    if (task.dependsOn?.includes(id)) {
      const newDependsOn = task.dependsOn.filter(depId => depId !== id);
      // Set to null to remove the field in Firebase if the array is empty
      updates[`/work-possibilities/${task.id}/dependsOn`] = newDependsOn.length > 0 ? newDependsOn : null;
    }
  });

  // Add the deletion of the task itself to the updates object
  updates[`/work-possibilities/${id}`] = null;

  // Perform a multi-path update for atomicity
  await update(dbRootRef, updates);

  revalidatePath("/");
}

export async function removeCategoryFromWorkItems(categoryName: string): Promise<void> {
  const database = getDatabaseInstance();
  const allTasks = await fetchAllWorkPossibilities();
  const updates: { [key: string]: any } = {};
  let changed = false;

  allTasks.forEach(wp => {
    if (wp.category === categoryName) {
      // Set category to null to remove it from Firebase
      updates[`/work-possibilities/${wp.id}/category`] = null;
      changed = true;
    }
  });

  if (changed) {
    await update(ref(database), updates);
    revalidatePath("/");
  }
}


// Helper to escape text for ICS files
function escapeIcsText(text: string = ""): string {
  return text.replace(/\\/g, "\\\\").replace(/,/g, "\\,").replace(/;/g, "\\;").replace(/\n/g, "\\n");
}

// Helper to unescape text from ICS files
function unescapeIcsText(text: string = ""): string {
  return text.replace(/\\n/g, "\n").replace(/\\,/g, ",").replace(/\\;/g, ";").replace(/\\\\/g, "\\");
}

export async function exportAllWorkPossibilitiesToIcs(): Promise<string | null> {
  const allWork = await fetchAllWorkPossibilities();
  if (allWork.length === 0) {
    return null;
  }

  const icsEvents: string[] = [];
  const prodId = "-//Werfkalender//WorkSchedule//EN";
  const nowTimestamp = formatDateFns(new Date(), "yyyyMMdd'T'HHmmss'Z'");

  allWork.forEach(wp => {
    if (!wp.date) return;
    const startDate = parseISO(wp.date);
    let eventEndDate = addDays(startDate, 1); // Default for single day event

    if (wp.durationDays && wp.durationDays > 0) {
      const workingDates = calculateWorkingDates(wp.date, wp.durationDays);
      if (workingDates.length > 0) {
        const lastWorkingDate = parseISO(workingDates[workingDates.length - 1]);
        eventEndDate = addDays(lastWorkingDate, 1); // ICS DTEND is exclusive for all-day events
      }
    }

    const eventLines = [
      "BEGIN:VEVENT",
      `UID:${wp.id}@werfkalender.app`,
      `DTSTAMP:${nowTimestamp}`,
      `DTSTART;VALUE=DATE:${formatDateFns(startDate, "yyyyMMdd")}`,
      `DTEND;VALUE=DATE:${formatDateFns(eventEndDate, "yyyyMMdd")}`,
      `SUMMARY:${escapeIcsText(wp.description)}`,
    ];

    if (wp.category) {
      eventLines.push(`CATEGORIES:${escapeIcsText(wp.category)}`);
    }

    eventLines.push("END:VEVENT");
    icsEvents.push(eventLines.join("\r\n"));
  });

  const icsCalendar = [
    "BEGIN:VCALENDAR",
    `PRODID:${prodId}`,
    "VERSION:2.0",
    "CALSCALE:GREGORIAN",
    ...icsEvents,
    "END:VCALENDAR",
  ].join("\r\n");

  return icsCalendar;
}

interface ParsedIcsEvent {
  description: string;
  date: string; // YYYY-MM-DD
  durationDays: number;
  category?: string;
  uid?: string;
}

function parseIcsContent(icsContent: string): ParsedIcsEvent[] {
  const events: ParsedIcsEvent[] = [];
  const eventBlocks = icsContent.split('BEGIN:VEVENT');

  for (const block of eventBlocks) {
    if (!block.includes('END:VEVENT')) continue;

    let summary: string | undefined;
    let dtstart: string | undefined; // YYYYMMDD
    let dtend: string | undefined;   // YYYYMMDD
    let category: string | undefined;
    let uid: string | undefined;

    const lines = block.split(/\r\n|\n|\r/);

    for (const line of lines) {
      if (line.startsWith('SUMMARY:')) summary = unescapeIcsText(line.substring(8));
      else if (line.startsWith('DTSTART;VALUE=DATE:')) dtstart = line.substring(19);
      else if (line.startsWith('DTSTART:') && !line.includes('VALUE=DATE')) { // Handle DTSTART without VALUE=DATE (datetime)
        dtstart = line.substring(8, 16); // Extract YYYYMMDD from YYYYMMDDTHHMMSSZ
      }
      else if (line.startsWith('DTEND;VALUE=DATE:')) dtend = line.substring(17);
      else if (line.startsWith('DTEND:') && !line.includes('VALUE=DATE')) { // Handle DTEND without VALUE=DATE (datetime)
         dtend = line.substring(6, 14); // Extract YYYYMMDD from YYYYMMDDTHHMMSSZ
      }
      else if (line.startsWith('CATEGORIES:')) category = unescapeIcsText(line.substring(11));
      else if (line.startsWith('UID:')) uid = unescapeIcsText(line.substring(4));
      else if (line.startsWith('END:VEVENT')) break;
    }

    if (summary && dtstart && dtend) {
      try {
        const startDate = parseDateFns(dtstart, 'yyyyMMdd', new Date()); 
        const formattedStartDate = formatDateFns(startDate, "yyyy-MM-dd");
        const duration = countWorkingDays(dtstart, dtend);

        events.push({
          description: summary,
          date: formattedStartDate,
          durationDays: duration,
          category: category,
          uid: uid, 
        });
      } catch (e) {
        console.error("Error parsing event dates from ICS:", e, {dtstart, dtend});
      }
    }
  }
  return events;
}

export async function importWorkPossibilitiesFromIcs(icsContent: string): Promise<{ importedCount: number }> {
  const parsedEvents = parseIcsContent(icsContent);
  const allWork = await fetchAllWorkPossibilities();
  let importedCount = 0;

  for (const event of parsedEvents) {
    const existing = allWork.find(
      wp => wp.description === event.description && wp.date === event.date
    );
    if (!existing) {
      await addWorkPossibility({ 
        date: event.date,
        description: event.description,
        durationDays: event.durationDays,
        category: event.category,
        status: 'todo', // Default status for imported tasks
        // projectPhase and availableResources are not typically in standard ICS, so they default to undefined
      });
      importedCount++;
    }
  }

  if (importedCount > 0) {
    revalidatePath("/");
  }
  return { importedCount };
}

function escapeHtml(unsafe: string | undefined | null): string {
  if (unsafe === undefined || unsafe === null) return "";
  return unsafe
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

// Map for category colors in HTML export (RGB string for use in rgba())
const categoryRgbColorMap: Record<string, string> = {
  "Afbraakwerken": "251, 146, 60",   // Tailwind orange-500
  "Metselwerken": "120, 113, 108",   // Tailwind stone-500
  "Deadline": "51, 65, 85",        // Tailwind slate-800
  "Lift": "14, 165, 233",        // Tailwind sky-500
  "Schrijnwerk": "132, 204, 22",    // Tailwind lime-500
  "Sanitair": "59, 130, 246",       // Tailwind blue-500
  "Elektriciteitswerken": "250, 204, 21", // Tailwind yellow-400
  "Ruwbouw": "239, 68, 68",        // Tailwind red-500
  "Opmeten": "20, 184, 166",       // Tailwind teal-500
  "Algemene werken": "156, 163, 175", // Tailwind gray-400
  "Glas": "6, 182, 212",          // Tailwind cyan-400
  "Vloerplaat": "225, 29, 72",       // Tailwind rose-500
  "Deuren": "101, 163, 13",       // Tailwind lime-600
  "Ramen": "34, 197, 94",        // Tailwind green-500
  "Verlichting": "234, 179, 8",      // Tailwind yellow-500
  "Trap": "192, 38, 211",        // Tailwind fuchsia-500
  "Afwerking": "147, 51, 234",     // Tailwind purple-500
  "Vloertegels": "180, 83, 9",       // Tailwind amber-700
  "Wandtegels": "125, 211, 252",    // Tailwind sky-300
  "Natuursteen": "113, 113, 122",    // Tailwind zinc-500
  "Toestellen": "148, 163, 184",    // Tailwind slate-400
  "Vakantie": "244, 114, 182",      // Tailwind pink-400
  "Raamdeco": "129, 140, 248",      // Tailwind indigo-400
  "Parket": "161, 98, 7",           // Tailwind yellow-700
  "Pleisterwerken": "212, 212, 212",// Tailwind neutral-300
  "Afmonteren Elektriciteit": "252, 211, 77", // Tailwind amber-400
  "Afmonteren Sanitair": "96, 165, 250",     // Tailwind blue-400
  "Vloerisolatie": "253, 164, 175",   // Tailwind rose-300
  "Chape/Pur": "253, 186, 116",      // Tailwind orange-300
  "Schildertechniek": "139, 92, 246",  // Tailwind violet-500
};
const rowBackgroundOpacity = 0.1; // 10% opacity

export async function exportProjectTimelineToHtml(): Promise<string | null> {
  const allWork = await fetchAllWorkPossibilities();
  if (allWork.length === 0) {
    return "<p>No tasks scheduled.</p>";
  }

  const activeMonthsSet = new Set<string>();
  allWork.forEach(wp => {
    if (wp.date) {
      const taskWorkingDates = calculateWorkingDates(wp.date, wp.durationDays || 1);
      taskWorkingDates.forEach(taskDateStr => {
        activeMonthsSet.add(formatDateFns(parseISO(taskDateStr), "yyyy-MM"));
      });
    }
  });

  if (activeMonthsSet.size === 0) {
    return "<p>No tasks with valid dates found.</p>";
  }

  const sortedActiveMonths = Array.from(activeMonthsSet).sort();

  let html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Werfkalender - Project Timeline</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji"; margin: 0; padding: 20px; background-color: #f9f9f9; color: #333; }
    h1 { text-align: center; color: #2c3e50; margin-bottom: 30px; }
    h2 { color: #34495e; margin-top: 40px; margin-bottom: 15px; border-bottom: 2px solid #e0e0e0; padding-bottom: 5px;}
    table { border-collapse: collapse; width: 100%; box-shadow: 0 2px 4px rgba(0,0,0,0.1); background-color: #fff; margin-bottom: 30px; }
    th, td { border: 1px solid #ddd; padding: 10px 12px; text-align: left; font-size: 13px; }
    th { background-color: #f0f4f7; color: #34495e; font-weight: 600; white-space: nowrap; }
    td.task-description-cell { min-width: 200px; font-weight: 500; }
    td.category-cell { min-width: 120px; white-space: nowrap; }
    .day-col { min-width: 30px; text-align: center; font-size: 11px; }
    .weekend-header { background-color: #e8edf0; color: #7f8c8d; }
    .task-active { background-color: #3498db; color: white; } /* Primary accent for active task cells */
    .task-active-weekend { background-color: #a0d4f8; } /* Lighter blue for task on weekends (should not occur with working days logic) */
    tr:hover { background-color: #f1f1f1 !important; } /* Ensure hover overrides category bg */
  </style>
</head>
<body>
  <h1>Werfkalender - Project Timeline</h1>
`;

  for (const monthYearStr of sortedActiveMonths) {
    const [yearStr, monthStr] = monthYearStr.split('-');
    const year = parseInt(yearStr, 10);
    const month = parseInt(monthStr, 10); // 1-indexed month

    const monthStartDate = startOfMonth(new Date(year, month - 1, 1));
    const daysInMonth = getDaysInMonth(monthStartDate);
    const monthDays: Date[] = [];
    for (let i = 0; i < daysInMonth; i++) {
      monthDays.push(addDays(monthStartDate, i));
    }

    const tasksInThisMonth = allWork.filter(wp => {
      if (!wp.date) return false;
      const taskWorkingDates = calculateWorkingDates(wp.date, wp.durationDays || 1);
      return taskWorkingDates.some(taskDateStr => {
        const taskDate = parseISO(taskDateStr);
        return formatDateFns(taskDate, "yyyy-MM") === monthYearStr;
      });
    });

    if (tasksInThisMonth.length === 0) {
      continue; 
    }

    html += `<h2>${formatDateFns(monthStartDate, "MMMM yyyy")}</h2>`;
    html += `
  <table>
    <thead>
      <tr>
        <th>Task Description</th>
        <th>Category</th>
`;
    monthDays.forEach(day => {
      const dayOfWeek = getDay(day);
      const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
      html += `<th class="day-col ${isWeekend ? 'weekend-header' : ''}">${formatDateFns(day, "d")}</th>`;
    });
    html += `
      </tr>
    </thead>
    <tbody>
`;

    tasksInThisMonth.forEach(task => {
      let rowStyle = "";
      if (task.category && categoryRgbColorMap[task.category]) {
        const rgbColor = categoryRgbColorMap[task.category];
        rowStyle = `style="background-color: rgba(${rgbColor}, ${rowBackgroundOpacity});"`;
      }

      html += `
      <tr ${rowStyle}>
        <td class="task-description-cell">${escapeHtml(task.description)}</td>
        <td class="category-cell">${escapeHtml(task.category || '-')}</td>
    `;
      const taskWorkingDates = calculateWorkingDates(task.date, task.durationDays || 1);
      
      monthDays.forEach(day => {
        const dayStr = formatDateFns(day, "yyyy-MM-dd");
        const isTaskActiveOnDay = taskWorkingDates.includes(dayStr);
        const dayOfWeek = getDay(day);
        const isWeekendDay = dayOfWeek === 0 || dayOfWeek === 6;
        let cellClass = "";
        if (isTaskActiveOnDay) {
          cellClass = isWeekendDay ? "task-active-weekend" : "task-active";
        }
        html += `<td class="day-col ${cellClass}">${isTaskActiveOnDay ? 'X' : ''}</td>`;
      });
      html += `
      </tr>
    `;
    });
    html += `
    </tbody>
  </table>
`;
  }

  html += `
</body>
</html>
`;
  return html;
}
    

    



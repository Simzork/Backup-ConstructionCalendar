
export type TaskStatus = 'todo' | 'inprogress' | 'completed';

export interface WorkPossibility {
  id: string;
  date: string; // YYYY-MM-DD format - effectively the start date
  description: string; // Main text for the task, will be labelled as "Name" in UI
  projectPhase?: string; // Optional: context for AI or display
  availableResources?: string; // Optional: context for AI or display
  category?: string; // New field for construction category
  durationDays?: number; // Optional: duration of the task in working days
  currentWorkingDayNumber?: number; // Optional: e.g., Day 3 of 5 (populated client-side)
  remainingWorkingDays?: number; // Optional: e.g., 3 working days remaining (populated client-side)
  status?: TaskStatus; // New field for task status
  dependsOn?: string[]; // New field for task dependencies (array of work possibility IDs)
}

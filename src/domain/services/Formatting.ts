// MODEL LAYER – etichete și formatări folosite de mai multe view-uri
import { PriorityLevel, RecurrenceFrequency, TaskStatusName } from "../models/Enums";

/** "Elena Konstantinou" -> "Elena K." */
export function shortName(full: string): string {
  const parts = full.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "User";
  if (parts.length === 1) return parts[0]!;
  return `${parts[0]} ${parts[parts.length - 1]![0]!.toUpperCase()}.`;
}

export function priorityLabel(p: PriorityLevel): string {
  switch (p) {
    case PriorityLevel.LOW:
      return "Low";
    case PriorityLevel.MEDIUM:
      return "Medium";
    case PriorityLevel.HIGH:
      return "High";
  }
}

export function recurrenceLabel(r: RecurrenceFrequency | null): string {
  switch (r) {
    case RecurrenceFrequency.DAILY:
      return "Daily";
    case RecurrenceFrequency.WEEKLY:
      return "Weekly";
    case RecurrenceFrequency.CUSTOM:
      return "Custom";
    default:
      return "Does not repeat";
  }
}

export function statusLabel(s: TaskStatusName): string {
  return s; // valorile enum-ului sunt deja etichetele: "To Do", "In Progress", "Completed"
}

/** 165 -> "2h 45m", 45 -> "45m", 120 -> "2h" */
export function formatMinutes(total: number): string {
  const h = Math.floor(total / 60);
  const m = total % 60;
  if (h === 0) return `${m}m`;
  return m === 0 ? `${h}h` : `${h}h ${m}m`;
}

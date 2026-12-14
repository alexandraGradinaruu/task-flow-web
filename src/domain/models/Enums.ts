// MODEL LAYER – enumerări de domeniu (conform diagramei UML)

export enum UserRole {
  TEAM_MEMBER = "TEAM_MEMBER",
  ADMINISTRATOR = "ADMINISTRATOR",
}

export enum PriorityLevel {
  LOW = "LOW",
  MEDIUM = "MEDIUM",
  HIGH = "HIGH",
}

export enum TaskStatusName {
  TODO = "To Do",
  IN_PROGRESS = "In Progress",
  COMPLETED = "Completed",
}

export enum RecurrenceFrequency {
  DAILY = "DAILY",
  WEEKLY = "WEEKLY",
  CUSTOM = "CUSTOM",
}

/** escalateOneLevel() din UML: LOW -> MEDIUM -> HIGH (HIGH rămâne HIGH). */
export function escalateOneLevel(p: PriorityLevel): PriorityLevel {
  switch (p) {
    case PriorityLevel.LOW:
      return PriorityLevel.MEDIUM;
    case PriorityLevel.MEDIUM:
    case PriorityLevel.HIGH:
      return PriorityLevel.HIGH;
  }
}

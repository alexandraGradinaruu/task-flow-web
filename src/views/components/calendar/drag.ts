// VIEW helper – identifies a scheduled task (task + day) in calendar drag & drop.
import type { DragEvent } from "react";
import type { ScheduledTask } from "../../../domain/models/Task";

export function dragKey(item: ScheduledTask): string {
  return `${item.task.id}|${item.occurrence.date}`;
}

export function readDragKey(e: DragEvent): string | null {
  const key = e.dataTransfer.getData("text/plain");
  return key.includes("|") ? key : null;
}

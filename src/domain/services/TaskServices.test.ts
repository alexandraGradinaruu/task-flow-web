import { describe, expect, it } from "vitest";
import { PriorityLevel, RecurrenceFrequency, TaskStatusName } from "../models/Enums";
import { TaskType, type Task } from "../models/Task";
import { rescheduleUnfinished } from "./AutoRescheduleService";
import { layoutDay } from "./CalendarLayout";
import { addDays, diffDays, monthGrid, startOfWeek, weekDays } from "./DateUtils";
import { EMPTY_FILTERS, filterTasks } from "./TaskFilter";
import { entriesForDay, occursOn } from "./RecurrenceEngine";

const TODAY = "2026-11-25"; // miercuri

function task(over: Partial<Task> = {}): Task {
  return {
    id: "t1", code: "TF-1", title: "Write tests", description: "", type: TaskType.DEVELOPMENT,
    projectId: "p1", priority: PriorityLevel.LOW, status: TaskStatusName.TODO, assigneeIds: ["u1"],
    scheduledDate: TODAY, startTime: "09:00", durationMinutes: 30, recurrence: null, subtasks: [], createdBy: "u1",
    ...over,
  };
}

describe("DateUtils", () => {
  it("computes weeks starting on Monday", () => {
    expect(startOfWeek("2026-11-25")).toBe("2026-11-23");
    expect(weekDays("2026-11-29")[0]).toBe("2026-11-23");
    expect(addDays("2026-11-30", 1)).toBe("2026-12-01");
    expect(diffDays("2026-12-01", "2026-11-30")).toBe(1);
  });
  it("builds month grids of full weeks", () => {
    const grid = monthGrid("2026-11-15");
    expect(grid.every((w) => w.length === 7)).toBe(true);
    expect(grid[0]![0]).toBe("2026-10-26");
    expect(grid[grid.length - 1]!.includes("2026-11-30")).toBe(true);
  });
});

describe("AutoRescheduleService", () => {
  it("moves unfinished overdue tasks to today and raises priority one level", () => {
    const { tasks, notices } = rescheduleUnfinished(
      [task({ scheduledDate: "2026-11-24", priority: PriorityLevel.LOW })],
      TODAY,
    );
    expect(tasks[0]!.scheduledDate).toBe(TODAY);
    expect(tasks[0]!.priority).toBe(PriorityLevel.MEDIUM);
    expect(notices).toHaveLength(1);
  });
  it("caps priority at HIGH and ignores completed or recurring tasks", () => {
    const high = rescheduleUnfinished([task({ scheduledDate: "2026-11-20", priority: PriorityLevel.HIGH })], TODAY);
    expect(high.tasks[0]!.priority).toBe(PriorityLevel.HIGH);
    const done = rescheduleUnfinished([task({ scheduledDate: "2026-11-20", status: TaskStatusName.COMPLETED })], TODAY);
    expect(done.notices).toHaveLength(0);
    const rec = rescheduleUnfinished([task({ scheduledDate: "2026-11-20", recurrence: RecurrenceFrequency.DAILY })], TODAY);
    expect(rec.notices).toHaveLength(0);
  });
});

describe("RecurrenceEngine", () => {
  it("repeats daily and weekly tasks from their first date", () => {
    const daily = task({ recurrence: RecurrenceFrequency.DAILY });
    expect(occursOn(daily, addDays(TODAY, 3))).toBe(true);
    expect(occursOn(daily, addDays(TODAY, -1))).toBe(false);
    const weekly = task({ recurrence: RecurrenceFrequency.WEEKLY });
    expect(occursOn(weekly, addDays(TODAY, 7))).toBe(true);
    expect(occursOn(weekly, addDays(TODAY, 8))).toBe(false);
  });
  it("marks generated occurrences as virtual", () => {
    const e = entriesForDay([task({ recurrence: RecurrenceFrequency.DAILY })], addDays(TODAY, 1));
    expect(e).toHaveLength(1);
    expect(e[0]!.virtual).toBe(true);
  });
});

describe("TaskFilter", () => {
  const list = [
    task({ id: "a", title: "Login flow", priority: PriorityLevel.HIGH }),
    task({ id: "b", title: "Standup", assigneeIds: ["u2"], type: TaskType.MEETING }),
  ];
  it("filters by scope, priority, type and search", () => {
    expect(filterTasks(list, { ...EMPTY_FILTERS, scope: "mine" }, "u1").map((t) => t.id)).toEqual(["a"]);
    expect(filterTasks(list, { ...EMPTY_FILTERS, priority: PriorityLevel.HIGH }, "u1")).toHaveLength(1);
    expect(filterTasks(list, { ...EMPTY_FILTERS, type: TaskType.MEETING }, "u1")[0]!.id).toBe("b");
    expect(filterTasks(list, { ...EMPTY_FILTERS, search: "login" }, "u1")).toHaveLength(1);
  });
});

describe("CalendarLayout", () => {
  const o = { dayStartMin: 480, dayEndMin: 1080, pxPerMin: 1, minHeightPx: 20 };
  it("puts overlapping events in separate lanes and others full width", () => {
    const items = [
      { s: 600, d: 60 },
      { s: 630, d: 60 },
      { s: 720, d: 30 },
    ];
    const r = layoutDay(items, (i) => i.s, (i) => i.d, o);
    expect(r[0]!.lanes).toBe(2);
    expect(r[1]!.lane).toBe(1);
    expect(r[2]!.lanes).toBe(1);
    expect(r[0]!.top).toBe(120);
  });
});

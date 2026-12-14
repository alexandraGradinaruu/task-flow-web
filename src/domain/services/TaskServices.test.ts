// Tests of the business rules every TaskFlow client implements identically
// (see "Business rules every client implements" and "Acceptance checks" in the shared backend guide).
import { describe, expect, it } from "vitest";
import type { Task, TaskOccurrence, TaskStatus } from "../models/Task";
import { createUser } from "../models/User";
import { layoutDay } from "./CalendarLayout";
import { addDays, diffDays, monthGrid, startOfWeek, weekDays } from "./DateUtils";
import {
  escalationBanner, escalationNote, formatMinutes, formatProgress, formatWorkload, taskCode,
} from "./Formatting";
import { backlogSections, recursOn, scheduleBacklog, scheduleDay, scheduleRange } from "./Schedule";
import { doneStatusIds, isStatusNameTaken, orderForNewStatus } from "./StatusOrder";
import { EMPTY_FILTERS, matchesFilters } from "./TaskFilter";
import { progressOf, workloadByMember } from "./TeamStats";

const TODAY = "2026-11-25"; // a Wednesday

function task(over: Partial<Task> = {}): Task {
  return {
    id: "t1", taskNumber: 101, title: "Write tests", description: "", priority: "medium",
    estimatedMinutes: 30, typeId: null, projectId: null, recurrence: null, startDate: TODAY,
    startTime: null, createdBy: "u1", createdAt: "2026-11-01T10:00:00Z", escalatedOn: null,
    escalatedFromDate: null, escalatedFromPriority: null, assigneeIds: ["u1"],
    ...over,
  };
}

const occ = (taskId: string, date: string, statusId = "to-do"): TaskOccurrence => ({ taskId, date, statusId });

const DEFAULT_STATUSES: TaskStatus[] = [
  { id: "to-do", name: "To Do", sortOrder: 10, isDone: false, isDefault: true },
  { id: "in-progress", name: "In Progress", sortOrder: 20, isDone: false, isDefault: true },
  { id: "completed", name: "Completed", sortOrder: 30, isDone: true, isDefault: true },
];
const DONE = doneStatusIds(DEFAULT_STATUSES);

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

describe("recursOn", () => {
  it("is false for one-time tasks and before the start date", () => {
    expect(recursOn(task(), TODAY)).toBe(false);
    expect(recursOn(task({ recurrence: "daily" }), addDays(TODAY, -1))).toBe(false);
  });
  it("repeats daily and weekly from the first day", () => {
    const daily = task({ recurrence: "daily" });
    expect(recursOn(daily, TODAY)).toBe(true);
    expect(recursOn(daily, addDays(TODAY, 3))).toBe(true);
    const weekly = task({ recurrence: "weekly" });
    expect(recursOn(weekly, addDays(TODAY, 7))).toBe(true);
    expect(recursOn(weekly, addDays(TODAY, 8))).toBe(false);
  });
  it("skips months without the start day (monthly task started on 31 January)", () => {
    const monthly = task({ recurrence: "monthly", startDate: "2027-01-31" });
    expect(recursOn(monthly, "2027-01-31")).toBe(true);
    for (let d = 1; d <= 28; d++) expect(recursOn(monthly, `2027-02-${String(d).padStart(2, "0")}`)).toBe(false);
    expect(recursOn(monthly, "2027-03-31")).toBe(true);
    expect(recursOn(monthly, "2027-04-30")).toBe(false);
    expect(scheduleRange("2027-04-01", "2027-04-30", [monthly], [])).toHaveLength(0);
  });
});

describe("scheduleDay / scheduleRange", () => {
  it("combines stored occurrences with untouched recurring days in to-do", () => {
    const oneTime = task({ id: "a", title: "One-time" });
    const daily = task({ id: "b", title: "Daily", recurrence: "daily", startDate: "2026-11-23" });
    const day = scheduleDay(TODAY, [oneTime, daily], [occ("a", TODAY, "in-progress")]);
    expect(day.map((s) => [s.task.id, s.occurrence.statusId])).toEqual([
      ["b", "to-do"],
      ["a", "in-progress"],
    ]);
  });

  it("keeps a recurring task's status per day (done Monday is still To Do on Tuesday)", () => {
    const daily = task({ id: "d", recurrence: "daily", startDate: "2026-11-23" });
    const range = scheduleRange("2026-11-23", "2026-11-24", [daily], [occ("d", "2026-11-23", "completed")]);
    expect(range.map((s) => s.occurrence.statusId)).toEqual(["completed", "to-do"]);
  });

  it("sorts by priority (high first), then title A–Z", () => {
    const items = scheduleDay(
      TODAY,
      [task({ id: "1", title: "b", priority: "low" }), task({ id: "2", title: "z", priority: "high" }), task({ id: "3", title: "a", priority: "low" })],
      [occ("1", TODAY), occ("2", TODAY), occ("3", TODAY)],
    );
    expect(items.map((i) => i.task.id)).toEqual(["2", "3", "1"]);
  });

  it("ignores occurrences on other days and of unknown tasks", () => {
    expect(scheduleDay(TODAY, [task()], [occ("t1", addDays(TODAY, 1)), occ("x", TODAY)])).toHaveLength(0);
  });
});

describe("backlog", () => {
  it("lists every task once in Scheduled, Recurring and Completed", () => {
    const tasks = [
      task({ id: "late", title: "Late", startDate: "2026-11-20" }),
      task({ id: "early", title: "Early", startDate: "2026-11-10" }),
      task({ id: "done", title: "Done" }),
      task({ id: "rec", title: "Weekly", recurrence: "weekly", startDate: "2026-11-02" }), // Mondays
    ];
    const occurrences = [
      occ("late", "2026-11-26"),
      occ("early", "2026-11-25"),
      occ("done", "2026-11-24", "completed"),
      occ("rec", "2026-11-30", "in-progress"),
    ];
    const backlog = scheduleBacklog(tasks, occurrences, TODAY);
    expect(backlog).toHaveLength(4);
    const s = backlogSections(backlog, DONE);
    expect(s.scheduled.map((i) => i.task.id)).toEqual(["early", "late"]);
    expect(s.completed.map((i) => i.task.id)).toEqual(["done"]);
    // next Monday on or after today, with the status stored for that day
    expect(s.recurring[0]!.occurrence).toEqual(occ("rec", "2026-11-30", "in-progress"));
  });
});

describe("orderForNewStatus", () => {
  it("puts a new status just before the first finished one", () => {
    expect(orderForNewStatus([])).toBe(10);
    expect(orderForNewStatus(DEFAULT_STATUSES)).toBe(25); // "In Review" between In Progress and Completed
    expect(orderForNewStatus([DEFAULT_STATUSES[0]!, DEFAULT_STATUSES[1]!])).toBe(30);
    const tight: TaskStatus[] = [
      { ...DEFAULT_STATUSES[0]!, sortOrder: 10 },
      { ...DEFAULT_STATUSES[1]!, sortOrder: 29 },
      { ...DEFAULT_STATUSES[2]!, sortOrder: 30 },
    ];
    expect(orderForNewStatus(tight)).toBe(40);
    expect(orderForNewStatus([DEFAULT_STATUSES[2]!, DEFAULT_STATUSES[0]!])).toBe(20);
  });
  it("refuses a name another status has, ignoring case", () => {
    expect(isStatusNameTaken(DEFAULT_STATUSES, "  to do ")).toBe(true);
    expect(isStatusNameTaken(DEFAULT_STATUSES, "To Do", "to-do")).toBe(false);
    expect(isStatusNameTaken(DEFAULT_STATUSES, "In Review")).toBe(false);
  });
});

describe("workload and progress", () => {
  const a = task({ id: "a", estimatedMinutes: 90, assigneeIds: ["u1", "u2"] });
  const b = task({ id: "b", estimatedMinutes: 180, assigneeIds: ["u1"] });
  const c = task({ id: "c", estimatedMinutes: 60, assigneeIds: ["u2"] });
  const items = scheduleDay(TODAY, [a, b, c], [occ("a", TODAY), occ("b", TODAY), occ("c", TODAY, "completed")]);

  it("counts unfinished tasks fully for each assignee", () => {
    const w = workloadByMember(items, DONE);
    expect(w.get("u1")).toEqual({ taskCount: 2, minutes: 270 });
    expect(w.get("u2")).toEqual({ taskCount: 1, minutes: 90 });
    expect(formatWorkload(w.get("u1"))).toBe("2 open tasks · 4h 30m this week");
    expect(formatWorkload(w.get("nobody"))).toBe("No open tasks this week");
  });
  it("counts finished out of all", () => {
    expect(progressOf(items, DONE)).toEqual({ done: 1, total: 3 });
    expect(formatProgress({ done: 14, total: 18 })).toBe("14 of 18 tasks done this week");
    expect(formatProgress({ done: 0, total: 0 })).toBe("No tasks this week");
  });
});

describe("TaskFilter", () => {
  const t = task({ title: "Login flow", description: "OAuth callback", typeId: "bug", projectId: "p1", priority: "high" });
  it("matches all criteria together; empty criteria match everything", () => {
    expect(matchesFilters(t, EMPTY_FILTERS)).toBe(true);
    expect(matchesFilters(t, { ...EMPTY_FILTERS, search: "  oauth " })).toBe(true);
    expect(matchesFilters(t, { ...EMPTY_FILTERS, search: "TF-101" })).toBe(false);
    expect(matchesFilters(t, { ...EMPTY_FILTERS, assigneeId: "u1" })).toBe(true);
    expect(matchesFilters(t, { ...EMPTY_FILTERS, assigneeId: "u2" })).toBe(false);
    expect(matchesFilters(t, { ...EMPTY_FILTERS, projectId: "p1", typeId: "bug" })).toBe(true);
    expect(matchesFilters(t, { ...EMPTY_FILTERS, priorities: ["low", "medium"] })).toBe(false);
    expect(matchesFilters(t, { ...EMPTY_FILTERS, priorities: ["high"], search: "login" })).toBe(true);
  });
});

describe("formatting", () => {
  it("formats durations and task numbers", () => {
    expect(formatMinutes(45)).toBe("45m");
    expect(formatMinutes(120)).toBe("2h");
    expect(formatMinutes(90)).toBe("1h 30m");
    expect(taskCode(task({ taskNumber: 104 }))).toBe("TF-104");
  });
  it("describes escalations on the day the task was moved to", () => {
    const moved = task({ escalatedOn: TODAY, escalatedFromDate: "2026-11-24", escalatedFromPriority: "medium", priority: "high" });
    expect(escalationNote(moved, TODAY)).toBe("Moved from yesterday · was Medium");
    expect(escalationNote(moved, addDays(TODAY, 1))).toBeNull();
    const older = task({ escalatedOn: "2026-03-12", escalatedFromDate: "2026-03-09", escalatedFromPriority: "low" });
    expect(escalationNote(older, "2026-03-12")).toBe("Moved from 9 Mar · was Low");
    expect(escalationBanner(1)).toBe("1 unfinished task was moved here and raised one priority level.");
    expect(escalationBanner(3)).toBe("3 unfinished tasks were moved here and raised one priority level.");
  });
});

describe("permissions", () => {
  const t = task({ createdBy: "creator", assigneeIds: ["assignee"] });
  it("editors are the creator, the assignees and every admin", () => {
    const as = (id: string, role = "member") => createUser({ userId: id, fullName: "X", email: "", role });
    expect(as("creator").canEditTask(t)).toBe(true);
    expect(as("assignee").canEditTask(t)).toBe(true);
    expect(as("other").canEditTask(t)).toBe(false);
    expect(as("other", "admin").canEditTask(t)).toBe(true);
    expect(as("assignee").canDeleteTask(t)).toBe(false);
    expect(as("creator").canDeleteTask(t)).toBe(true);
    expect(as("other", "admin").canDeleteTask(t)).toBe(true);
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

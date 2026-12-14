// VIEWMODEL – a task's subtasks (UC-05) and comments (UC-06), kept current through Realtime.
import { useCallback } from "react";
import type { Comment, Subtask } from "../../domain/models/Task";
import { useTasks } from "../context/TaskContext";
import { useLiveQuery } from "./useLiveQuery";

const messageOf = (e: unknown) => (e instanceof Error ? e.message : "Something went wrong.");

export function useSubtasks(taskId: string) {
  const { repository, setError } = useTasks();
  const q = useLiveQuery<Subtask[]>(() => repository.listSubtasks(taskId), ["subtasks"], `subtasks:${taskId}`);
  const subtasks = q.data ?? [];

  const add = useCallback(
    async (title: string) => {
      const sub = await repository.addSubtask(taskId, title.trim());
      q.setData((prev) => [...(prev ?? []), sub]);
    },
    [repository, taskId, q],
  );

  const toggle = useCallback(
    async (sub: Subtask) => {
      const isDone = !sub.isDone;
      q.setData((prev) => (prev ?? []).map((s) => (s.id === sub.id ? { ...s, isDone } : s)));
      try {
        await repository.setSubtaskDone(sub.id, isDone);
      } catch (e) {
        setError(messageOf(e));
        q.reload();
      }
    },
    [repository, setError, q],
  );

  const remove = useCallback(
    async (sub: Subtask) => {
      q.setData((prev) => (prev ?? []).filter((s) => s.id !== sub.id));
      try {
        await repository.deleteSubtask(sub.id);
      } catch (e) {
        setError(messageOf(e));
        q.reload();
      }
    },
    [repository, setError, q],
  );

  return { subtasks, loading: q.loading, error: q.error, add, toggle, remove };
}

export function useComments(taskId: string) {
  const { repository, setError } = useTasks();
  const q = useLiveQuery<Comment[]>(() => repository.listComments(taskId), ["comments"], `comments:${taskId}`);
  const comments = q.data ?? [];

  const post = useCallback(
    async (text: string) => {
      const c = await repository.addComment(taskId, text.trim());
      q.setData((prev) => [...(prev ?? []).filter((x) => x.id !== c.id), c]);
    },
    [repository, taskId, q],
  );

  const remove = useCallback(
    async (c: Comment) => {
      try {
        await repository.deleteComment(c.id);
        q.setData((prev) => (prev ?? []).filter((x) => x.id !== c.id));
      } catch (e) {
        setError(messageOf(e));
      }
    },
    [repository, setError, q],
  );

  return { comments, loading: q.loading, error: q.error, post, remove };
}

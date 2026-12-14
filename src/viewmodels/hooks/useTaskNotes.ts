// VIEWMODEL – notele (comentariile) unui task: încărcare + adăugare
import { useCallback, useEffect, useState } from "react";
import type { TaskNote } from "../../domain/models/Task";
import { useTasks } from "../context/TaskContext";

export function useTaskNotes(taskId: string) {
  const { listNotes, addNote } = useTasks();
  const [notes, setNotes] = useState<TaskNote[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listNotes(taskId)
      .then((n) => active && setNotes(n))
      .catch((e) => active && setError(e instanceof Error ? e.message : "Could not load notes."))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [taskId, listNotes]);

  const post = useCallback(
    async (body: string) => {
      setError(null);
      try {
        const note = await addNote(taskId, body.trim());
        setNotes((prev) => [...prev, note]);
        return true;
      } catch (e) {
        setError(e instanceof Error ? e.message : "Could not post the note.");
        return false;
      }
    },
    [taskId, addNote],
  );

  return { notes, loading, error, post };
}

# Database

The web client has **no schema of its own**. It uses the one shared TaskFlow Supabase project,
built only from the SQL files in `supabase/` of the Flutter repository (`Gonres/TaskFlow`):

1. Once, when starting from scratch: `reset_public_schema.sql` (deletes everything in the
   `public` schema, including all data; keeps the sign-in accounts).
2. Then every file in `supabase/migrations`, in name order: `create_tasks`,
   `create_task_function`, `create_subtasks_comments`, `end_of_day_escalation`,
   `admin_management`, `task_types_realtime`, `remove_members`, `task_extras`.
3. Check: `select tgname from pg_trigger where tgrelid = 'auth.users'::regclass and not tgisinternal;`
   lists only `on_auth_user_created`.

Never add tables or columns from this client. Schema changes are proposed to the team and added
as new migration files in the shared `supabase/migrations` folder, then run once each.

// MODEL LAYER – User (abstract) + TeamMember + Administrator.
// The role comes from the user's `profiles` row, never from the auth session.
import type { UserRole } from "./Enums";
import type { Task } from "./Task";

export interface UserProps {
  userId: string;
  fullName: string;
  email: string;
}

export abstract class User {
  readonly userId: string;
  readonly fullName: string;
  readonly email: string;
  abstract readonly role: UserRole;

  protected constructor(props: UserProps) {
    this.userId = props.userId;
    this.fullName = props.fullName;
    this.email = props.email;
  }

  abstract isAdmin(): boolean;

  /** A task's editors are its creator, its assignees and every admin. */
  canEditTask(task: Pick<Task, "createdBy" | "assigneeIds">): boolean {
    return this.isAdmin() || task.createdBy === this.userId || task.assigneeIds.includes(this.userId);
  }

  /** Deleting: the creator or an admin. */
  canDeleteTask(task: Pick<Task, "createdBy">): boolean {
    return this.isAdmin() || task.createdBy === this.userId;
  }

  /** Comments: the author or an admin may delete. */
  canDeleteComment(authorId: string): boolean {
    return this.isAdmin() || authorId === this.userId;
  }

  get initials(): string {
    return this.fullName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("");
  }
}

export class TeamMember extends User {
  readonly role = "member" as const;
  constructor(props: UserProps) {
    super(props);
  }
  isAdmin(): boolean {
    return false;
  }
}

export class Administrator extends User {
  readonly role = "admin" as const;
  constructor(props: UserProps) {
    super(props);
  }
  isAdmin(): boolean {
    return true;
  }
}

/** Factory Method: builds the right subclass from the role in the database. */
export function createUser(props: UserProps & { role: UserRole | string }): User {
  return props.role === "admin" ? new Administrator(props) : new TeamMember(props);
}

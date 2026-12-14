// MODEL LAYER – User (abstract) + TeamMember + Administrator (UML: moștenire)
import { UserRole } from "./Enums";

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

  /** Permisiuni folosite de RoleGuard (RBAC). */
  abstract canManageProjects(): boolean;
  abstract canManageTeam(): boolean;
  abstract canEditTask(assigneeIds: readonly string[]): boolean;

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
  readonly role = UserRole.TEAM_MEMBER;
  readonly department: string;
  readonly activeWorkloadMinutes: number;

  constructor(props: UserProps & { department?: string; activeWorkloadMinutes?: number }) {
    super(props);
    this.department = props.department ?? "";
    this.activeWorkloadMinutes = props.activeWorkloadMinutes ?? 0;
  }

  canManageProjects(): boolean {
    return false;
  }
  canManageTeam(): boolean {
    return false;
  }
  /** Un membru poate edita doar task-urile care îi sunt atribuite. */
  canEditTask(assigneeIds: readonly string[]): boolean {
    return assigneeIds.includes(this.userId);
  }
}

export class Administrator extends User {
  readonly role = UserRole.ADMINISTRATOR;
  readonly adminLevel: number;

  constructor(props: UserProps & { adminLevel?: number }) {
    super(props);
    this.adminLevel = props.adminLevel ?? 1;
  }

  canManageProjects(): boolean {
    return true;
  }
  canManageTeam(): boolean {
    return true;
  }
  /** overrideAnyTeamTask(): administratorul poate edita orice task. */
  canEditTask(): boolean {
    return true;
  }
}

/** Factory Method: construiește subclasa corectă pornind de la rolul din baza de date. */
export function createUser(
  props: UserProps & { role: UserRole | string; department?: string; adminLevel?: number },
): User {
  if (props.role === UserRole.ADMINISTRATOR) return new Administrator(props);
  return new TeamMember(props);
}

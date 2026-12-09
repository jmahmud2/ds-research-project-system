/** Session payload from GET /api/auth/me and POST /api/auth/view. */
export type Role = "staff" | "teacher" | "student";

export type SessionPerson = {
  id: number;
  eid: string;
  role: Role;
  firstName: string;
  lastName: string;
  course?: string | null;
  mustChangePassword?: boolean;
};

export type Banner = {
  message: string;
  ready: boolean;
};

export type Me = {
  user: SessionPerson;
  realUser: SessionPerson;
  preview?: boolean;
  banner: Banner;
};

import { Role } from './roles';

/** Who is calling, set by AuthGuard on every web-api route (not on forwarded requests). */
export interface AuthContext {
  userId: string;
  orgId: string;
  role: Role;
}

declare module 'express-serve-static-core' {
  interface Request {
    auth?: AuthContext;
  }
}

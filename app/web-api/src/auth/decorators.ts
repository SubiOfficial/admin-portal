import { SetMetadata } from '@nestjs/common';
import { Role } from './roles';

export const IS_PUBLIC_KEY = 'webApi:isPublic';
export const ROLES_KEY = 'webApi:roles';

/** No sign-in needed (health only). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);

/** Only these roles may call the route; any other role answers 403 FORBIDDEN_ROLE. */
export const Roles = (...roles: Role[]) => SetMetadata(ROLES_KEY, roles);

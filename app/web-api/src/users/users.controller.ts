import { Controller, Get, Req } from '@nestjs/common';
import { Request } from 'express';
import { CorePrisma } from '../prisma/core-prisma.service';

interface UserRow {
  id: string;
  org_id: string;
  email: string;
  first_name: string | null;
  last_name: string | null;
}

interface RoleRow {
  role: string;
}

@Controller('users')
export class UsersController {
  constructor(private readonly core: CorePrisma) {}

  @Get('me')
  async me(@Req() req: Request) {
    const auth = req.auth!;

    try {
      const users = await this.core.$queryRaw<UserRow[]>`
        SELECT id, org_id, email, first_name, last_name FROM users WHERE id = ${auth.userId}
      `;
      const roles = await this.core.$queryRaw<RoleRow[]>`
        SELECT role::text FROM role_assignments WHERE user_id = ${auth.userId}
      `;

      if (users.length === 0) {
        return {
          user: { id: auth.userId, orgId: auth.orgId, email: null, firstName: null, lastName: null },
          roles: [{ role: auth.role }],
        };
      }

      const u = users[0];
      let firstName = u.first_name;
      const lastName = u.last_name;

      if (!firstName && !lastName && u.email) {
        const local = u.email.split('@')[0];
        const parts = local.replace(/[._]/g, ' ').split(' ').filter(Boolean);
        firstName = parts.map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ');
      }

      return {
        user: { id: u.id, orgId: u.org_id, email: u.email, firstName, lastName },
        roles: roles.length > 0 ? roles : [{ role: auth.role }],
      };
    } catch {
      return {
        user: { id: auth.userId, orgId: auth.orgId, email: null, firstName: null, lastName: null },
        roles: [{ role: auth.role }],
      };
    }
  }
}

import { z } from 'zod';
import { USER_ROLES } from '../constants/roles.js';

export const userRoleSchema = z.enum(USER_ROLES);

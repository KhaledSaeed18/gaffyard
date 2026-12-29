import './zod-setup.ts';
import type { z } from 'zod';
import { idSchema } from './id.ts';

export const userIdSchema = idSchema('usr', 'UserId');

export type UserId = z.infer<typeof userIdSchema>;

/**
 * The roles that every rental house starts with (doc 02, section 7): those of its staff, and those of
 * the people at a customer.
 */
export const roles = {
  staff: ['owner', 'rental_agent', 'warehouse', 'service', 'finance'],
  customer: ['account_owner', 'account_manager', 'account_crew', 'accounts_payable'],
} as const;

/** Whether somebody works for the rental house or rents from it. It decides which areas are theirs. */
export type UserKind = keyof typeof roles;

export type Role = (typeof roles)[UserKind][number];

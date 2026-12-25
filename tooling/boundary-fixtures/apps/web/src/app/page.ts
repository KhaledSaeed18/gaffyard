// Allowed: app imports every layer below it, and a feature through its index.ts.
import { board } from '@/features/orders';
import { screen } from '@/shared/compositions/today';
import { env } from '../env';

export const page = [board, screen, env];

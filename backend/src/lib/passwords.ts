import bcrypt from 'bcryptjs';
import { z } from 'zod';

const COST = 10;

/** Same rule as the apps (spec §0.8): at least 8 characters with a letter and a digit. */
export const passwordSchema = z
  .string()
  .min(8)
  .max(128)
  .refine((s) => /\p{L}/u.test(s) && /\d/.test(s), 'password needs a letter and a digit');

export const hashPassword = (plain: string) => bcrypt.hash(plain, COST);

export const checkPassword = (plain: string, hash: string) => bcrypt.compare(plain, hash);

/** Compared against when the account does not exist, so response time does not reveal it. */
const DUMMY_HASH = bcrypt.hashSync('dummy-password-1', COST);
export const burnPasswordCheck = (plain: string) => bcrypt.compare(plain, DUMMY_HASH);

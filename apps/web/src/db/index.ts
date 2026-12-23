import { drizzle } from 'drizzle-orm/node-postgres'

import * as schema from './schema.ts'

const connectionString =
  process.env.DATABASE_URL ?? 'postgresql://placeholder:placeholder@127.0.0.1:5432/postgres'

export const db = drizzle(connectionString, { schema })

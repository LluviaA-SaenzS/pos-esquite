import 'dotenv/config';

function integerFromEnv(value: string | undefined, fallback: number): number {
  if (!value) return fallback;
  const parsed = Number.parseInt(value, 10);
  if (!Number.isInteger(parsed) || parsed <= 0) throw new Error('PORT debe ser un entero positivo.');
  return parsed;
}

export const config = {
  port: integerFromEnv(process.env.PORT, 3000),
  databasePath: process.env.DATABASE_PATH ?? './data/esquite.sqlite',
  nodeEnv: process.env.NODE_ENV ?? 'development',
};

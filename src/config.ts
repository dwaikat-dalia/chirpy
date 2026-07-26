
process.loadEnvFile();
import type { MigrationConfig } from "drizzle-orm/migrator";
import dotenv from "dotenv";
dotenv.config();

function envOrThrow(key: string): string {
  const value = process.env[key];
  if (!value) {
    throw new Error(`Environment variable ${key} is missing`);
  }
  return value;
}
const migrationConfig: MigrationConfig = {
  migrationsFolder: "./src/db/migrations",
};
export type DBConfig = {
  url: string;
  migrationConfig: MigrationConfig;
};
export type APIConfig = {
  fileserverHits: number;
  dbURL: string;
  db: DBConfig;
  polkaKey: string;
  platform: string;
  jwtSecret: string;

};

export const apiConfig: APIConfig = {
  fileserverHits: 0,
  dbURL: envOrThrow("DB_URL"),
  polkaKey: process.env.POLKA_KEY || "",
  platform: envOrThrow("PLATFORM"),
  jwtSecret: envOrThrow("JWT_SECRET"), 
  db: {
    url: envOrThrow("DB_URL"),
    migrationConfig: {
      migrationsFolder: "./src/db/migrations",
    },
  },
};
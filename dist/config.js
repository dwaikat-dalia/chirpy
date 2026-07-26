process.loadEnvFile();
import dotenv from "dotenv";
dotenv.config();
function envOrThrow(key) {
    const value = process.env[key];
    if (!value) {
        throw new Error(`Environment variable ${key} is missing`);
    }
    return value;
}
const migrationConfig = {
    migrationsFolder: "./src/db/migrations",
};
export const apiConfig = {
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

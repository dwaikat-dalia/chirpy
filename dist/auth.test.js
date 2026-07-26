import { describe, it, expect, beforeAll } from "vitest";
import { hashPassword, checkPasswordHash, makeJWT, validateJWT } from "./auth.js";
describe("Password Hashing", () => {
    const password = "mySecretPassword123!";
    let hashedPassword;
    beforeAll(async () => {
        hashedPassword = await hashPassword(password);
    });
    it("should return true for correct password", async () => {
        const isValid = await checkPasswordHash(password, hashedPassword);
        expect(isValid).toBe(true);
    });
    it("should return false for incorrect password", async () => {
        const isValid = await checkPasswordHash("wrongPassword", hashedPassword);
        expect(isValid).toBe(false);
    });
});
describe("JWT Creation and Validation", () => {
    const secret = "mySuperSecretKey";
    const userId = "user-123-uuid";
    it("should create and validate a JWT successfully", () => {
        const token = makeJWT(userId, 3600, secret);
        expect(token).toBeTypeOf("string");
        const extractedId = validateJWT(token, secret);
        expect(extractedId).toBe(userId);
    });
    it("should fail validation with a wrong secret", () => {
        const token = makeJWT(userId, 3600, secret);
        expect(() => {
            validateJWT(token, "wrongSecretKey");
        }).toThrow();
    });
});

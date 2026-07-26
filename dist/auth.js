import argon2 from "argon2";
import jwt from "jsonwebtoken";
import crypto from "crypto";
export function makeRefreshToken() {
    return crypto.randomBytes(32).toString("hex");
}
export async function hashPassword(password) {
    return await argon2.hash(password);
}
export async function checkPasswordHash(password, hash) {
    try {
        return await argon2.verify(hash, password);
    }
    catch {
        return false;
    }
}
export function makeJWT(userID, expiresIn, secret) {
    const issuedAt = Math.floor(Date.now() / 1000);
    const payload = {
        iss: "chirpy",
        sub: userID,
        iat: issuedAt,
        exp: issuedAt + expiresIn,
    };
    return jwt.sign(payload, secret);
}
export function validateJWT(tokenString, secret) {
    try {
        const decoded = jwt.verify(tokenString, secret);
        if (!decoded.sub) {
            throw new Error("Token missing subject");
        }
        return decoded.sub;
    }
    catch (error) {
        throw new Error("Invalid token");
    }
}
export function getBearerToken(req) {
    const authHeader = req.get("Authorization");
    if (!authHeader) {
        throw new Error("Authorization header not found");
    }
    const parts = authHeader.split(" ");
    if (parts.length !== 2 || parts[0] !== "Bearer") {
        throw new Error("Malformed Authorization header");
    }
    return parts[1];
}
export function getAPIKey(req) {
    const authHeader = req.headers.authorization;
    if (!authHeader) {
        throw new Error("No authorization header found");
    }
    const splitAuth = authHeader.split(" ");
    if (splitAuth.length !== 2 || splitAuth[0] !== "ApiKey") {
        throw new Error("Malformed authorization header");
    }
    return splitAuth[1];
}

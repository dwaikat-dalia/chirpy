import express from "express";
import { apiConfig } from "./config.js";
import { chirps } from "./db/schema.js";
import { createUser, deleteAllUsers, getUserByEmail, updateUser, upgradeUserToChirpyRed } from "./db/queries/users.js";
import { createChirp, getChirpById } from "./db/queries/chirps.js";
import { hashPassword, checkPasswordHash } from "./auth.js";
import { makeJWT, getBearerToken, validateJWT } from "./auth.js";
import { getAPIKey } from "./auth.js";
import { makeRefreshToken } from "./auth.js";
import { db } from "./db/index.js";
import { refreshTokens } from "./db/schema.js";
import { eq } from "drizzle-orm";
import { deleteChirp } from "./db/queries/chirps.js";
const app = express();
const PORT = 8080;
const profane = ["kerfuffle", "sharbert", "fornax"];
const middlewareResponses = (req, res, next) => {
    res.on("finish", () => {
        if (res.statusCode < 200 || res.statusCode >= 300) {
            console.log(`[NON-OK] ${req.method} ${req.url} - Status: ${res.statusCode}`);
        }
    });
    next();
};
app.use(express.json());
app.use(middlewareResponses);
function middlewareMetricsInc(req, res, next) {
    apiConfig.fileserverHits += 1;
    next();
}
;
app.use("/app", middlewareMetricsInc, express.static("./src/app"));
app.post("/api/polka/webhooks", async (req, res) => {
    try {
        const apiKey = getAPIKey(req);
        if (!apiKey || apiKey !== apiConfig.polkaKey) {
            return res.status(401).json({ error: "Unauthorized" });
        }
        const { event, data } = req.body;
        if (event !== "user.upgraded") {
            return res.status(204).send();
        }
        const updatedUser = await upgradeUserToChirpyRed(data.userId);
        if (!updatedUser) {
            return res.status(404).json({ error: "User not found" });
        }
        return res.status(204).send();
    }
    catch (error) {
        return res.status(401).json({ error: "Unauthorized" });
    }
});
app.get("/api/healthz", (req, res) => {
    res.set("Content-Type", "text/plain; charset=utf-8");
    res.send("OK");
});
app.get("/admin/metrics", (req, res) => {
    res.set("Content-Type", "text/html; charset=utf-8");
    const htmlContent = `
<html>
  <body>
    <h1>Welcome, Chirpy Admin</h1>
    <p>Chirpy has been visited ${apiConfig.fileserverHits} times!</p>
  </body>
</html>
`;
    res.status(200).send(htmlContent);
});
app.delete("/api/chirps/:chirpId", async (req, res) => {
    try {
        const token = getBearerToken(req);
        const userId = validateJWT(token, apiConfig.jwtSecret);
        const { chirpId } = req.params;
        const result = await deleteChirp(chirpId, userId);
        if (result === null) {
            return res.status(404).json({ error: "Chirp not found" });
        }
        if (result === false) {
            return res.status(403).json({ error: "Forbidden" });
        }
        return res.status(204).send();
    }
    catch (error) {
        return res.status(401).json({ error: "Unauthorized" });
    }
});
app.post("/api/users", async (req, res) => {
    const { email, password } = req.body;
    try {
        const hashedPassword = await hashPassword(password);
        const newUser = await createUser({ email, hashedPassword });
        res.status(201).json({
            id: newUser.id,
            createdAt: newUser.createdAt,
            updatedAt: newUser.updatedAt,
            email: newUser.email,
            isChirpyRed: newUser.isChirpyRed,
        });
    }
    catch (error) {
        console.error("Error creating user details:", error);
        res.status(500).json({ error: "Failed to create user" });
    }
});
app.get("/api/chirps/:chirpId", async (req, res) => {
    const { chirpId } = req.params;
    try {
        const chirp = await getChirpById(chirpId);
        if (!chirp) {
            return res.status(404).json({ error: "Chirp not found" });
        }
        res.status(200).json({
            id: chirp.id,
            createdAt: chirp.createdAt,
            updatedAt: chirp.updatedAt,
            body: chirp.body,
            userId: chirp.userId,
        });
    }
    catch (error) {
        console.error("Error getting chirp:", error);
        res.status(500).json({ error: "Failed to get chirp" });
    }
});
app.get("/api/chirps", async (req, res) => {
    let authorId = "";
    const authorIdQuery = req.query.authorId;
    if (typeof authorIdQuery === "string") {
        authorId = authorIdQuery;
    }
    let sortOrder = "asc";
    const sortQuery = req.query.sort;
    if (typeof sortQuery === "string") {
        sortOrder = sortQuery;
    }
    try {
        let allChirps;
        if (authorId) {
            allChirps = await db
                .select()
                .from(chirps)
                .where(eq(chirps.userId, authorId));
        }
        else {
            allChirps = await db.select().from(chirps);
        }
        allChirps.sort((a, b) => {
            const dateA = new Date(a.createdAt).getTime();
            const dateB = new Date(b.createdAt).getTime();
            if (sortOrder === "desc") {
                return dateB - dateA;
            }
            else {
                return dateA - dateB;
            }
        });
        res.status(200).json(allChirps);
    }
    catch (error) {
        res.status(500).json({ error: "Internal server error" });
    }
});
app.post("/api/login", async (req, res) => {
    const { email, password } = req.body;
    try {
        const user = await getUserByEmail(email);
        if (!user) {
            return res.status(401).json({ error: "incorrect email or password" });
        }
        const isValid = await checkPasswordHash(password, user.hashedPassword);
        if (!isValid) {
            return res.status(401).json({ error: "incorrect email or password" });
        }
        const token = makeJWT(user.id, 3600, apiConfig.jwtSecret);
        const refreshToken = makeRefreshToken();
        const expiresAt = new Date(Date.now() + 60 * 24 * 60 * 60 * 1000).toISOString();
        await db.insert(refreshTokens).values({
            token: refreshToken,
            userId: user.id,
            expiresAt: expiresAt,
        });
        res.status(200).json({
            id: user.id,
            createdAt: user.createdAt,
            updatedAt: user.updatedAt,
            email: user.email,
            isChirpyRed: user.isChirpyRed,
            token: token,
            refreshToken: refreshToken,
        });
    }
    catch (error) {
        console.error("Login error:", error);
        res.status(401).json({ error: "incorrect email or password" });
    }
});
app.post("/api/chirps", async (req, res) => {
    try {
        const token = getBearerToken(req);
        const userId = validateJWT(token, apiConfig.jwtSecret);
        const { body } = req.body;
        const chirp = await createChirp(body, userId);
        return res.status(201).json(chirp);
    }
    catch (error) {
        return res.status(401).json({ error: "Unauthorized" });
    }
});
app.post("/api/refresh", async (req, res) => {
    try {
        const token = getBearerToken(req);
        const [refreshTokenRecord] = await db
            .select()
            .from(refreshTokens)
            .where(eq(refreshTokens.token, token));
        if (!refreshTokenRecord || refreshTokenRecord.revokedAt !== null || new Date() > new Date(refreshTokenRecord.expiresAt)) {
            return res.status(401).json({ error: "Unauthorized" });
        }
        const newAccessToken = makeJWT(refreshTokenRecord.userId, 3600, apiConfig.jwtSecret);
        res.status(200).json({
            token: newAccessToken,
        });
    }
    catch (error) {
        res.status(401).json({ error: "Unauthorized" });
    }
});
app.post("/api/revoke", async (req, res) => {
    try {
        const token = getBearerToken(req);
        const now = new Date().toISOString();
        await db
            .update(refreshTokens)
            .set({
            revokedAt: now,
            updatedAt: now,
        })
            .where(eq(refreshTokens.token, token));
        res.status(204).send();
    }
    catch (error) {
        res.status(401).json({ error: "Unauthorized" });
    }
});
app.put("/api/users", async (req, res) => {
    try {
        const token = getBearerToken(req);
        const userId = validateJWT(token, apiConfig.jwtSecret);
        const { email, password } = req.body;
        if (!email || !password) {
            return res.status(400).json({ error: "Email and password are required" });
        }
        const hashedPassword = await hashPassword(password);
        const updatedUser = await updateUser(userId, email, hashedPassword);
        if (!updatedUser) {
            return res.status(404).json({ error: "User not found" });
        }
        res.status(200).json({
            id: updatedUser.id,
            createdAt: updatedUser.createdAt,
            updatedAt: updatedUser.updatedAt,
            email: updatedUser.email,
            isChirpyRed: updatedUser.isChirpyRed,
        });
    }
    catch (error) {
        res.status(401).json({ error: "Unauthorized" });
    }
});
app.post("/admin/reset", async (req, res) => {
    if (apiConfig.platform !== "dev") {
        res.status(403).send("Forbidden");
        return;
    }
    apiConfig.fileserverHits = 0;
    await deleteAllUsers();
    res.set("Content-Type", "text/plain; charset=utf-8");
    res.send("Reset successful");
});
class BadRequestError extends Error {
    constructor(message) {
        super(message);
        this.name = "Bad Request Error";
    }
}
class UnauthorizedError extends Error {
    constructor(message) {
        super(message);
        this.name = "UnauthorizedError";
    }
}
class ForbiddenError extends Error {
    constructor(message) {
        super(message);
        this.name = "ForbiddenError";
    }
}
class NotFoundError extends Error {
    constructor(message) {
        super(message);
        this.name = "NotFoundError";
    }
}
const errorHandler = (err, req, res, next) => {
    if (err instanceof BadRequestError) {
        res.status(400).json({ error: err.message });
    }
    else if (err instanceof UnauthorizedError) {
        res.status(401).json({ error: err.message });
    }
    else if (err instanceof ForbiddenError) {
        res.status(403).json({ error: err.message });
    }
    else if (err instanceof NotFoundError) {
        res.status(404).json({ error: err.message });
    }
    else {
        console.log(err);
        res.status(500).json({
            error: "Something went wrong on our end"
        });
    }
};
app.use(errorHandler);
app.listen(PORT, () => {
    console.log(`Server is running on port ${PORT}`);
});

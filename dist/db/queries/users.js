import { db } from "../index.js";
import { users } from "../schema.js";
import { eq } from "drizzle-orm";
export async function createUser({ email, hashedPassword }) {
    const [user] = await db
        .insert(users)
        .values({
        email,
        hashedPassword,
    })
        .returning();
    return user;
}
export async function deleteAllUsers() {
    await db.delete(users);
}
export async function getUserByEmail(email) {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user;
}
export async function updateUser(userId, email, hashedPassword) {
    const [updatedUser] = await db
        .update(users)
        .set({
        email: email,
        hashedPassword: hashedPassword,
        updatedAt: new Date(),
    })
        .where(eq(users.id, userId))
        .returning();
    return updatedUser;
}
export async function upgradeUserToChirpyRed(userId) {
    const [updatedUser] = await db
        .update(users)
        .set({
        isChirpyRed: true,
        updatedAt: new Date(),
    })
        .where(eq(users.id, userId))
        .returning();
    return updatedUser;
}

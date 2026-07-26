import { db } from "../index.js";
import { NewUser, users } from "../schema.js";
import { eq } from "drizzle-orm";

export async function createUser({ email, hashedPassword }: { email: string; hashedPassword: string }) {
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
export async function getUserByEmail(email: string) {
  const [user] = await db.select().from(users).where(eq(users.email, email));
  return user;
}


export async function updateUser(userId: string, email: string, hashedPassword: string) {
  const [updatedUser] = await db
    .update(users)
    .set({
      email: email,
      hashedPassword: hashedPassword,
      updatedAt:  new Date(),  })
    .where(eq(users.id, userId))
    .returning();
  return updatedUser;
}

export async function upgradeUserToChirpyRed(userId: string) {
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
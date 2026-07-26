import { asc ,eq} from "drizzle-orm";
import { db } from "../index.js";
import { chirps } from "../schema.js";



export async function createChirp(body: string, userId: string) {
  const [newChirp] = await db
    .insert(chirps)
    .values({ body, userId })
    .returning();
  return newChirp;
}
export async function getChirpById(chirpId: string) {
  const [chirp] = await db.select().from(chirps).where(eq(chirps.id, chirpId));
  return chirp;
}
export async function getChirps() {
  return await db.select().from(chirps).orderBy(asc(chirps.createdAt));
}

export async function deleteChirp(chirpId: string, userId: string) {
  const [chirp] = await db.select().from(chirps).where(eq(chirps.id, chirpId));
  if (!chirp) {
    return null; 
  }
  if (chirp.userId !== userId) {
    return false; 
  }
  await db.delete(chirps).where(eq(chirps.id, chirpId));
  return true; 
}

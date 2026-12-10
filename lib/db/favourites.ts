import { ObjectId, type Collection } from "mongodb";
import { getDatabase } from "@/lib/mongodb";
import type { SearchKind } from "@/lib/search-types";
import { isSearchKind } from "@/lib/search-types";

export type FavouriteDocument = {
  _id?: ObjectId;
  userId: string;
  kind: SearchKind;
  targetId: string;
  createdAt: Date;
};

export type FavouriteEntry = {
  kind: SearchKind;
  targetId: string;
  createdAt: string;
};

const FAVOURITES_COLLECTION = "favourites";

let indexesReady: Promise<void> | undefined;

async function getFavouritesCollection(): Promise<Collection<FavouriteDocument>> {
  const database = await getDatabase();
  const collection = database.collection<FavouriteDocument>(FAVOURITES_COLLECTION);

  if (!indexesReady) {
    indexesReady = (async () => {
      await collection.createIndex(
        { userId: 1, kind: 1, targetId: 1 },
        { unique: true },
      );
      await collection.createIndex({ userId: 1, kind: 1, createdAt: -1 });
    })().catch((error) => {
      indexesReady = undefined;
      throw error;
    });
  }

  await indexesReady;
  return collection;
}

/** Ids the member saved for one profile type. */
export async function getFavouriteIds(
  userId: string,
  kind: SearchKind,
): Promise<string[]> {
  const collection = await getFavouritesCollection();
  const documents = await collection
    .find({ userId, kind }, { projection: { targetId: 1 } })
    .toArray();

  return documents.map((document) => document.targetId);
}

export async function listFavourites(userId: string): Promise<FavouriteEntry[]> {
  const collection = await getFavouritesCollection();
  const documents = await collection
    .find({ userId })
    .sort({ createdAt: -1 })
    .limit(500)
    .toArray();

  return documents
    .filter((document) => isSearchKind(document.kind))
    .map((document) => ({
      kind: document.kind,
      targetId: document.targetId,
      createdAt: document.createdAt.toISOString(),
    }));
}

/** Save or remove one profile. Returns the new state. */
export async function toggleFavourite(
  userId: string,
  kind: SearchKind,
  targetId: string,
): Promise<boolean> {
  const collection = await getFavouritesCollection();
  const filter = { userId, kind, targetId };

  const removed = await collection.findOneAndDelete(filter);

  if (removed) {
    return false;
  }

  await collection.updateOne(
    filter,
    { $setOnInsert: { ...filter, createdAt: new Date() } },
    { upsert: true },
  );

  return true;
}

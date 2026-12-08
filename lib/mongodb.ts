import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI;
const databaseName = process.env.MONGODB_DB ?? "collabo";

declare global {
  // eslint-disable-next-line no-var
  var _collaboMongoClient: Promise<MongoClient> | undefined;
}

function getClient() {
  if (!uri) {
    throw new Error(
      "MONGODB_URI is missing. Add your connection string to .env.local.",
    );
  }

  if (!global._collaboMongoClient) {
    const client = new MongoClient(uri, { maxPoolSize: 10 });
    global._collaboMongoClient = client.connect();
  }

  return global._collaboMongoClient;
}

export async function getDatabase(): Promise<Db> {
  const client = await getClient();
  return client.db(databaseName);
}

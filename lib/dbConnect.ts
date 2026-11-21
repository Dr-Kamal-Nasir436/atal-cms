// lib/dbConnect.ts
import mongoose from "mongoose";

interface MongooseCache {
  conn: typeof mongoose | null;
  promise: Promise<typeof mongoose> | null;
}

declare global {
  var mongoose: MongooseCache;
  var mongooseTransactionsPatched: boolean | undefined;
}

const cached: MongooseCache = global.mongoose || { conn: null, promise: null };

if (!global.mongoose) {
  global.mongoose = { conn: null, promise: null };
}

// Some deployments (and the default local docker-compose database) run a
// standalone mongod, which does not support multi-document transactions.
// Mongoose throws "Transaction numbers are only allowed on a replica set
// member or mongos" and every write path that opens a transaction fails.
// Keep real transactions on replica sets, but degrade gracefully to
// non-transactional writes on standalone servers so the application remains
// usable in development and single-node deployments.
function patchTransactionsForStandalone() {
  if (global.mongooseTransactionsPatched) return;

  const originalStartSession = mongoose.startSession.bind(mongoose);

  (mongoose as any).startSession = async function (...args: any[]) {
    const session = await (originalStartSession as any)(...args);
    let supportsTransactions = true;

    try {
      const hello = await mongoose.connection.db?.admin().command({ hello: 1 });
      supportsTransactions = Boolean(hello?.setName || hello?.msg === "isdbgrid");
    } catch {
      supportsTransactions = false;
    }

    if (!supportsTransactions) {
      (session as any).startTransaction = () => session;
      (session as any).commitTransaction = async () => undefined;
      (session as any).abortTransaction = async () => undefined;
      (session as any).inTransaction = () => false;
    }

    return session;
  };

  global.mongooseTransactionsPatched = true;
}

async function dbConnect(): Promise<typeof mongoose> {
  const MONGODB_URI = process.env.MONGODB_URI;
  if (!MONGODB_URI) {
    throw new Error(
      "Please define the MONGODB_URI environment variable inside .env.local"
    );
  }

  if (cached.conn) {
    return cached.conn;
  }

  if (!cached.promise) {
    const opts = {
      bufferCommands: false,
      serverSelectionTimeoutMS: 5000, // Timeout after 5s instead of 30s
      socketTimeoutMS: 45000, // Close sockets after 45s of inactivity
      connectTimeoutMS: 5000, // Connection timeout
      maxPoolSize: 10, // Maintain up to 10 socket connections
      family: 4, // Use IPv4, skip trying IPv6
      retryWrites: true,
      retryReads: true,
    };

    cached.promise = mongoose.connect(MONGODB_URI, opts).then((mongoose) => {
      patchTransactionsForStandalone();
      console.log("Database connected successfully");
      return mongoose;
    });
  }

  try {
    cached.conn = await cached.promise;
  } catch (e) {
    cached.promise = null;
    console.error("Database connection failed:", e);
    throw e;
  }

  return cached.conn;
}

export default dbConnect;

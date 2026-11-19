// Fix legacy unique indexes on optional User fields.
// Run this once to replace legacy unique indexes with sparse unique indexes.

const { MongoClient } = require("mongodb");

const uri = process.env.MONGODB_URI || "mongodb://localhost:27017/test";

async function fixUserOptionalUniqueIndexes() {
  const client = new MongoClient(uri);

  try {
    await client.connect();
    console.log("Connected to MongoDB");

    const db = client.db();
    const collection = db.collection("users");
    const indexes = await collection.indexes();

    console.log("Current indexes:", indexes);

    for (const field of ["employeeId", "licenseNumber"]) {
      const uniqueIndexes = indexes.filter(
        (idx) => idx.key?.[field] === 1 && idx.unique === true,
      );

      for (const idx of uniqueIndexes) {
        await collection.dropIndex(idx.name);
        console.log(`Dropped legacy unique index for ${field}: ${idx.name}`);
      }

      await collection.updateMany(
        { [field]: "" },
        { $unset: { [field]: "" } },
      );
      console.log(`Removed empty-string values for ${field}`);

      await collection.createIndex(
        { [field]: 1 },
        {
          unique: true,
          sparse: true,
        },
      );
      console.log(`Created sparse unique index for ${field}`);
    }

    console.log("User index fix completed successfully");
  } catch (error) {
    console.error("Error fixing user indexes:", error);
    process.exitCode = 1;
  } finally {
    await client.close();
  }
}

fixUserOptionalUniqueIndexes();

import MongoService from "server/services/MongoService";

export type MetaDocument = { key: string; value: string; updatedAt: string };

const table = () => MongoService.getDatabase().collection<MetaDocument>("meta");

export const metaRepository = {
  async findAll(): Promise<MetaDocument[]> {
    return table()
      .find({}, { projection: { _id: 0 } })
      .toArray();
  },

  async upsert(key: string, value: string) {
    await table().updateOne({ key }, { $set: { value, updatedAt: new Date().toISOString() } }, { upsert: true });
  },

  async remove(key: string) {
    await table().deleteOne({ key });
  },
};

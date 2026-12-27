import { MongoBinary } from "mongodb-memory-server";
import { MONGO_VERSION } from "./mongo-version.js";

export default async function setup() {
  process.env.MONGOMS_VERSION = MONGO_VERSION;
  await MongoBinary.getPath({ version: MONGO_VERSION });
}

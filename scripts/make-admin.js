import mongoose from "mongoose";
import { env } from "../src/config/env.js";
import { User } from "../src/models/user.model.js";

const email = process.argv[2]?.trim().toLowerCase();

if (!email) {
  console.error("Usage: npm run make-admin -- <email>");
  process.exit(1);
}

await mongoose.connect(env.DB_URL);

const user = await User.findOneAndUpdate(
  { email },
  { $set: { role: "admin" } },
  { returnDocument: "after" },
);

console.log(user ? `${user.email} is now an admin` : `No user found: ${email}`);

await mongoose.disconnect();
process.exit(user ? 0 : 1);

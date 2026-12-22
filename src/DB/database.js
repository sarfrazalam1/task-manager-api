import mongoose from "mongoose";

const connectDB = async () => {
  if (!process.env.DB_URL) {
    console.log("DB_URL is not defined in environment variables");
    process.exit(1);
  }
  try {
    const connectionInstance = await mongoose.connect(process.env.DB_URL);
    console.log(
      `\n MongoDB connected !! DB HOST: ${connectionInstance.connection.host}`,
    );
  } catch (error) {
    console.log("MONGODB connection FAILED ", error.message);
    process.exit(1);
  }
};

export default connectDB;

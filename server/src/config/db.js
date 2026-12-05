import mongoose from 'mongoose';

const connectDB = async (uri) => {
  if (!uri) {
    console.warn('MongoDB is not configured. Only public movie features are available.');
    return;
  }

  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log('MongoDB connected');
  } catch {
    console.warn('MongoDB is unavailable. Public movie features are still available.');
  }
};

export default connectDB;

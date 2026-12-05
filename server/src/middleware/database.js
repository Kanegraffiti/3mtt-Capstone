import mongoose from 'mongoose';

export const requireDatabase = (_req, res, next) => {
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({ message: 'Account features are temporarily unavailable.' });
  }
  next();
};

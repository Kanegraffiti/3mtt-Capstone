import dotenv from 'dotenv';
dotenv.config();

import express from 'express';
import cors from 'cors';
import connectDB from './config/db.js';
import authRoutes from './routes/auth.js';
import userRoutes from './routes/users.js';
import movieRoutes from './routes/movies.js';
import watchlistRoutes from './routes/watchlist.js';
import reviewRoutes from './routes/reviews.js';
import favoriteRoutes from './routes/favorites.js';
import { requireDatabase } from './middleware/database.js';
const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => res.json({ status: 'ok' }));
app.use('/auth', requireDatabase, authRoutes);
app.use('/users', requireDatabase, userRoutes);
app.use('/movies', movieRoutes);
app.use('/watchlist', requireDatabase, watchlistRoutes);
app.use('/reviews', reviewRoutes);
app.use('/favorites', requireDatabase, favoriteRoutes);

const PORT = process.env.PORT || 5000;
const server = app.listen(Number(PORT), () => {
  console.log(`Server running on port ${server.address().port}`);
});
void connectDB(process.env.MONGO_URI);

const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.m7thtuu.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    await client.connect();
    const roomCollection = client.db('hotelDB').collection('rooms');
    const bookingCollection = client.db('hotelDB').collection('bookings');

    // ✅ Rooms with server-side price filtering
    app.get('/rooms', async (req, res) => {
      const minPrice = parseFloat(req.query.minPrice);
      const maxPrice = parseFloat(req.query.maxPrice);

      const priceFilter = {};
      if (!isNaN(minPrice)) priceFilter.$gte = minPrice;
      if (!isNaN(maxPrice)) priceFilter.$lte = maxPrice;

      const query = Object.keys(priceFilter).length > 0 ? { price: priceFilter } : {};
      const result = await roomCollection.find(query).toArray();
      res.send(result);
    });

    // Get room by ID
    app.get('/rooms/:id', async (req, res) => {
      const id = req.params.id;
      const room = await roomCollection.findOne({ _id: new ObjectId(id) });
      res.send(room);
    });

    // Top rooms based on average review
    app.get('/top-rooms', async (req, res) => {
      const allRooms = await roomCollection.find().toArray();
      const withAverage = allRooms.map(room => {
        const ratings = room.reviews?.map(r => r.rating) || [];
        const avg = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
        return { ...room, avgRating: avg };
      });
      const topRooms = withAverage.sort((a, b) => b.avgRating - a.avgRating).slice(0, 6);
      res.send(topRooms);
    });

    // Book a room (prevent duplicate booking for same room/date)
    app.post('/bookings', async (req, res) => {
      const booking = req.body;

      const existingBooking = await bookingCollection.findOne({
        roomId: booking.roomId,
        date: booking.date
      });

      if (existingBooking) {
        return res.status(409).send({ message: 'Room already booked for this date.' });
      }

      const result = await bookingCollection.insertOne(booking);
      res.send(result);
    });

    // Get bookings by user email
    app.get('/bookings', async (req, res) => {
      const email = req.query.email;
      const query = email ? { userEmail: email } : {};
      const result = await bookingCollection.find(query).toArray();
      res.send(result);
    });

    // Submit a review
    app.post('/reviews', async (req, res) => {
      const { roomId, user, rating, comment } = req.body;

      if (!roomId || !user || !rating || !comment) {
        return res.status(400).send({ message: 'Invalid review data' });
      }

      const review = {
        user,
        rating: parseInt(rating),
        comment,
        timestamp: new Date()
      };

      const result = await roomCollection.updateOne(
        { _id: new ObjectId(roomId) },
        { $push: { reviews: review } }
      );

      res.send(result);
    });

    // Get all reviews from all rooms
    app.get('/all-reviews', async (req, res) => {
      const rooms = await roomCollection.find().project({ reviews: 1, title: 1 }).toArray();
      const allReviews = rooms.flatMap(room =>
        (room.reviews || []).map(r => ({
          ...r,
          roomTitle: room.title,
        }))
      );
      res.send(allReviews);
    });

    // Test connection
    await client.db("admin").command({ ping: 1 });
    console.log("✅ Connected to MongoDB");
  } finally {
    // Don't close the client to keep the server running
  }
}

run().catch(console.dir);

app.get('/', (req, res) => {
  res.send('Hotel server is running smoothly');
});

app.listen(port, () => {
  console.log(`Hotel Server running on http://localhost:${port}`);
});

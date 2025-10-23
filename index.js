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

    // Rooms with price filtering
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

    // Top rooms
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

    // Book a room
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

    /* =================================== */
    // Cancel booking by ID with date check
    app.delete('/bookings/:id', async (req, res) => {
      const id = req.params.id;
      const booking = await bookingCollection.findOne({ _id: new ObjectId(id) });

      if (!booking) {
        return res.status(404).send({ message: 'Booking not found' });
      }

      const bookingDate = new Date(booking.date);
      const today = new Date();
      today.setHours(0, 0, 0, 0); // Ignore time

      const timeDiff = bookingDate.getTime() - today.getTime();
      const daysDiff = timeDiff / (1000 * 60 * 60 * 24);

      if (daysDiff <= 1) {
        return res.status(403).send({ message: 'Cannot cancel booking within 1 day of the date' });
      }

      const result = await bookingCollection.deleteOne({ _id: new ObjectId(id) });
      res.send(result);
    });

    /* =================================== */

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


    
    const wishlistCollection = client.db('hotelDB').collection('wishlist');

    // Add to wishlist
    app.post('/wishlist', async (req, res) => {
      const item = req.body;

      if (!item.userEmail || !item.roomId) {
        return res.status(400).send({ message: 'Missing required fields' });
      }

      // Prevent duplicate wishlist entries
      const exists = await wishlistCollection.findOne({
        userEmail: item.userEmail,
        roomId: item.roomId
      });

      if (exists) {
        return res.status(409).send({ message: 'Already in wishlist' });
      }

      const result = await wishlistCollection.insertOne(item);
      res.send(result);
    });

    // Get wishlist items for a user
    app.get('/wishlist', async (req, res) => {
      const email = req.query.email;
      if (!email) return res.status(400).send({ message: 'Email required' });
      const items = await wishlistCollection.find({ userEmail: email }).toArray();
      res.send(items);
    });

    // Delete from wishlist
    app.delete('/wishlist/:id', async (req, res) => {
      const id = req.params.id;
      const result = await wishlistCollection.deleteOne({ _id: new ObjectId(id) });
      res.send(result);
    });





    /* ================================= */
    /* ================================= */

    // Test connection
    await client.db("admin").command({ ping: 1 });
    console.log("Connected to MongoDB");
  } finally {

  }
}

run().catch(console.dir);

app.get('/', (req, res) => {
  res.send('Hotel server is running smoothly');
});

app.listen(port, () => {
  console.log(`Hotel Server running on port ${port}`);
});

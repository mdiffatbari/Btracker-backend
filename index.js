const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { MongoClient, ServerApiVersion } = require('mongodb');

const app = express();
const port = process.env.PORT || 3000;

app.use(cors());
app.use(express.json());

//
//


const uri = `mongodb+srv://${process.env.DB_USER}:${process.env.DB_PASS}@cluster0.m7thtuu.mongodb.net/?retryWrites=true&w=majority&appName=Cluster0`;

// Create a MongoClient with a MongoClientOptions object to set the Stable API version
const client = new MongoClient(uri, {
  serverApi: {
    version: ServerApiVersion.v1,
    strict: true,
    deprecationErrors: true,
  }
});

async function run() {
  try {
    // Connect the client to the server	(optional starting in v4.7)
    await client.connect();

    const roomCollection = client.db('hotelDB').collection('rooms')

    app.get('/rooms', async (req, res) => {
      const result = await roomCollection.find().toArray();
      res.send(result);
    })

    /* ========================================================== */


    app.get('/top-rooms', async (req, res) => {
      const allRooms = await roomCollection.find().toArray();


      const withAverage = allRooms.map(room => {
        const ratings = room.reviews?.map(r => r.rating) || [];
        const avg = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0;
        return { ...room, avgRating: avg };
      });


      const topRooms = withAverage
        .sort((a, b) => b.avgRating - a.avgRating)
        .slice(0, 6);

      res.send(topRooms);
    });

    const { ObjectId } = require('mongodb');

    app.get('/rooms/:id', async (req, res) => {
      const id = req.params.id;
      const room = await roomCollection.findOne({ _id: new ObjectId(id) });
      res.send(room);
    });




    /* ========================================================== */


    // Send a ping to confirm a successful connection
    await client.db("admin").command({ ping: 1 });
    console.log("Pinged your deployment. You successfully connected to MongoDB!");
  } finally {
    // Ensures that the client will close when you finish/error
    //await client.close();
  }
}
run().catch(console.dir);


app.get('/', (req, res) => {
  res.send('hotel server is running smoothly')
});

app.listen(port, () => {
  console.log(`hotel server is running on port ${port}`)
})
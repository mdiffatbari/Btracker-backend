const express = require('express');
const cors = require('cors');
require('dotenv').config();
const { MongoClient, ServerApiVersion, ObjectId } = require('mongodb');

const app = express();
const port = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());

// MongoDB URI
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
    // Collections
    const userCollection = client.db('btrackerDB').collection('users');
    const taskCollection = client.db('btrackerDB').collection('tasks');

    /* ================= USERS ================= */

    // Save user (after login/signup)
    app.post('/users', async (req, res) => {
      const user = req.body;

      const exists = await userCollection.findOne({ email: user.email });
      if (exists) {
        return res.send({ message: 'User already exists' });
      }

      const result = await userCollection.insertOne(user);
      res.send(result);
    });

    // Get user by email
    app.get('/users/:email', async (req, res) => {
      const email = req.params.email;
      const user = await userCollection.findOne({ email });
      res.send(user);
    });

    /* ================= TASKS ================= */

    // Add task
    app.post('/tasks', async (req, res) => {
      const task = {
        title: req.body.title,
        description: req.body.description || '',
        status: 'pending',
        userEmail: req.body.userEmail,
        createdAt: new Date()
      };

      const result = await taskCollection.insertOne(task);
      res.send(result);
    });

    // Get tasks by user
    app.get('/tasks', async (req, res) => {
      const email = req.query.email;
      const query = email ? { userEmail: email } : {};
      const result = await taskCollection.find(query).sort({ createdAt: -1 }).toArray();
      res.send(result);
    });

    // Update task
    app.patch('/tasks/:id', async (req, res) => {
      const id = req.params.id;
      const updatedTask = req.body;

      const result = await taskCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: updatedTask }
      );

      res.send(result);
    });

    // Update task status
    app.patch('/tasks/status/:id', async (req, res) => {
      const id = req.params.id;
      const { status } = req.body;

      const result = await taskCollection.updateOne(
        { _id: new ObjectId(id) },
        { $set: { status } }
      );

      res.send(result);
    });

    // Delete task
    app.delete('/tasks/:id', async (req, res) => {
      const id = req.params.id;
      const result = await taskCollection.deleteOne({ _id: new ObjectId(id) });
      res.send(result);
    });

    /* ================= TEST ================= */

    /* await client.db('admin').command({ ping: 1 });
    console.log('✅ MongoDB connected successfully'); */
  } finally {
  }
}

run().catch(console.dir);

// Root
app.get('/', (req, res) => {
  res.send('Btracker server is running 🚀');
});

app.listen(port, () => {
  console.log(`🚀 Btracker server running on port ${port}`);
});

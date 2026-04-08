const express = require('express')
const cors = require('cors');
require('dotenv').config();

const app = express()
const port = process.env.PORT || 3000;

const corsOptions = {
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:4200',
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
};

app.use(cors(corsOptions));
app.use(express.json());

// Connect to MongoDB
const mongoose = require('mongoose');
const clientOptions = { serverApi: { version: '1', strict: true, deprecationErrors: true } };
mongoose.connect(process.env.MONGO_URI, clientOptions)
    .then(() => console.log('Connected to MongoDB Atlas'))
    .catch(err => console.error('Could not connect to MongoDB:', err));

app.get('/', (req, res) => {
  res.send('Hello World!')
})

// Add routes
const tripRoutes = require('./routes/trips');
const authRoutes = require('./routes/auth');

app.use('/auth', authRoutes);
app.use('/trips', tripRoutes);

// Start server
app.listen(port, () => {
  console.log(`App listening on port ${port}`)
})

// Disconnect from MongoDB on app termination
process.on('SIGINT', async () => {
    await mongoose.connection.close();
    console.log('Mongoose connection closed due to app termination');
    process.exit(0);
});

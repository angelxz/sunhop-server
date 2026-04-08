const express = require('express');
const router = express.Router();
const axios = require('axios');
const Trip = require('../models/Trip');
const auth = require('../middleware/auth');

const getUnsplashPhotoUrl = async (city) => {
    //return ''; // Disable Unsplash for now to avoid hitting rate limits during development
    const apiKey = process.env.UNSPLASH_API_KEY;
    if (!apiKey) {
        return '';
    }

    const queries = [city, 'travel'];

    for (const query of queries) {
        const response = await axios.get('https://api.unsplash.com/search/photos', {
            headers: {
                Authorization: `Client-ID ${apiKey}`,
                'Accept-Version': 'v1'
            },
            params: {
                query,
                per_page: 1,
                orientation: 'landscape',
                content_filter: 'high'
            }
        });

        const photo = response.data?.results?.[0];
        if (photo?.urls?.regular) {
            return photo.urls.regular;
        }
    }

    return '';
};

const getCountryName = (countryCode) => {
    const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
    return regionNames.of(countryCode);
}

// Get all trips for the logged-in user
router.get('/', auth, async (req, res) => {
    try {
        const tripsRaw = await Trip.find({ userId: req.user.userId });
        const trips = [];
        for (const trip of tripsRaw) {
            trip.imageUrl = await getUnsplashPhotoUrl(trip.destination);
            trips.push({
                ...trip.toObject(),
                imageUrl: trip.imageUrl
            });
        }
        res.json(trips);
    } catch (err) {
        res.status(500).json({ msg: "Server Error" });
    }
});

// Add a new trip
router.post('/', auth, async (req, res) => {
    try {
        const { destination, startDate, endDate, notes } = req.body;
        const newTrip = new Trip({
            userId: req.user.userId,
            destination,
            startDate,
            endDate,
            notes
        });
        const savedTrip = await newTrip.save();
        res.status(201).json(savedTrip);
    } catch (err) {
        res.status(400).json({ msg: "Invalid Data" });
    }
});

// Get details of a specific trip TODO
router.get('/:id', auth, async (req, res) => {
    try {
        const trip = await Trip.findOne({ _id: req.params.id, userId: req.user.userId });
        if (!trip) return res.status(404).json({ msg: "Trip not found" });

        const tripData = trip.toObject();
        const city = trip.destination;

        // OpenWeatherMap
        const weatherRes = await axios.get(`https://api.openweathermap.org/data/2.5/weather?q=${city}&units=metric&appid=${process.env.WEATHER_API_KEY}`);

        // NewsAPI
        const newsRes = await axios.get(`https://newsapi.org/v2/everything?q=${city}&language=en&sortBy=mostPopular&apiKey=${process.env.NEWS_API_KEY}`);

        // Unsplash photo (city first, then country fallback)
        const imageUrl = await getUnsplashPhotoUrl(city);

        res.json({
            ...tripData,
            city,
            country: getCountryName(weatherRes.data.sys.country),
            imageUrl,
            timezone: weatherRes.data.timezone,
            // TODO get time for the country?
            datetime: new Date((weatherRes.data.dt + weatherRes.data.timezone) * 1000).toLocaleString("en-GB"),
            weather: {
                temperature: Math.round(weatherRes.data.main.temp),  // Celsius
                condition: weatherRes.data.weather[0].description,
                windSpeed: Math.round(weatherRes.data.wind.speed),  // Meters/sec
                icon: `http://openweathermap.org/img/wn/${weatherRes.data.weather[0].icon}@2x.png`
            },
            localNews: newsRes.data.articles.slice(0, 3) // Top 3 articles
        });

    } catch (err) {
        console.error(err);
        res.status(500).json({ msg: "Error fetching external data" });
    }
});

// Edit a trip's notes or dates
router.put('/:id', auth, async (req, res) => {
    try {
        const updatedTrip = await Trip.findOneAndUpdate(
            { _id: req.params.id, userId: req.user.userId }, // Ensure user owns the trip
            req.body,
            { returnDocument: "after" }
        );
        if (!updatedTrip) return res.status(404).json({ msg: "Trip not found" });
        res.json(updatedTrip);
    } catch (err) {
        res.status(400).json({ msg: "Update failed" });
    }
});

// Remove a trip
router.delete('/:id', auth, async (req, res) => {
    try {
        const deletedTrip = await Trip.findOneAndDelete({ _id: req.params.id, userId: req.user.userId });
        if (!deletedTrip) return res.status(404).json({ msg: "Trip not found" });
        res.status(204).send();
    } catch (err) {
        res.status(500).json({ msg: "Delete failed" });
    }
});

module.exports = router;
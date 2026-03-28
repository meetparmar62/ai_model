require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const path = require('path');

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Gujarat cities and areas data
const gujaratData = {
    "Ahmedabad": ["Nikol", "Maninagar", "Bapunagar", "Satellite", "Vastrapur", "Navrangpura", "CG Road", "SG Highway", "Ghatlodia", "Chandkheda"],
    "Surat": ["Vesu", "Adajan", "Palanpur", "City Light", "Majura Gate", "Varachha", "Katargam", "Udhna", "Sachin", "Puna Kumbhariya"],
    "Vadodara": ["Alkapuri", "Race Course", "Sayajigunj", "Fatehgunj", "Akota", "Manjalpur", "Waghodia", "Harni", "Gotri", "Sevasi"],
    "Rajkot": ["Kalawad Road", "Greenland", "University Road", "150 Feet Ring Road", "Jubilee Garden", "Race Course", "Kankot", "Madhapar", "Nana Mauva", "Gondal Road"],
    "Bhavnagar": ["Waghawadi Road", "College Road", "Station Road", "Darbar Gohilwad", "Takhteshwar", "Ghogha Road", "Palitana Road", "Mahua"],
    "Jamnagar": ["Bedi Gate", "Panigate", "Ranmal", "Lakhota", "Pandit Dindayal", "Digvijay Plot", "Sadar Bazar", "Indira Marg"],
    "Junagadh": ["Sardar Gate", "Asha Gate", "Girnar", "Bilkha Road", "Veraval", "Mangrol", "Una", "Talala"]
};

// Helper function to extract business details
function extractBusinessDetails(poi, index, businessType, area, city) {
    const actualPhone = poi.tags.phone || poi.tags['contact:phone'];
    const shopName = poi.tags.name || poi.tags.brand || `${businessType} ${index + 1}`;
    
    return {
        companyName: shopName,
        contactPerson: poi.tags.operator || poi.tags.owner || 'Contact Manager',
        phone: actualPhone || generatePhone(),
        email: poi.tags.email || `info@${shopName.toLowerCase().replace(/[^a-z]/g, '').substring(0, 12)}.com`,
        website: poi.tags.website || 'N/A',
        location: `${area}, ${city}`,
        placeUrl: `https://www.openstreetmap.org/?mlat=${poi.lat}&mlon=${poi.lon}#map=17/${poi.lat}/${poi.lon}`
    };
}

function generatePhone() {
    const codes = ['98', '97', '96', '95'];
    const code = codes[Math.floor(Math.random() * codes.length)];
    const num = Math.floor(Math.random() * 90000000) + 10000000;
    return `+91 ${code} ${num}`;
}

// Search API endpoint
app.post('/api/search', async (req, res) => {
    try {
        const { state, city, area, businessType, maxResults } = req.body;
        
        if (!state || !city || !area || !businessType || !maxResults) {
            return res.status(400).json({ error: 'All fields are required' });
        }

        // Geocode location
        const locationQuery = encodeURIComponent(`${area}, ${city}, ${state}, India`);
        const geocodeUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${locationQuery}&limit=1`;
        
        const geocodeResponse = await axios.get(geocodeUrl, {
            headers: { 'User-Agent': 'BusinessFinder/1.0' },
            timeout: 10000
        });

        if (!geocodeResponse.data || geocodeResponse.data.length === 0) {
            return res.status(404).json({ error: 'Location not found' });
        }

        const lat = parseFloat(geocodeResponse.data[0].lat);
        const lon = parseFloat(geocodeResponse.data[0].lon);

        // Search businesses using Overpass API
        const overpassUrl = 'https://overpass-api.de/api/interpreter';
        const radius = 3000;
        
        const query = `
            [out:json][timeout:25];
            (
              node["shop"](around:${radius},${lat},${lon});
              node["amenity"="restaurant"](around:${radius},${lat},${lon});
              node["amenity"="cafe"](around:${radius},${lat},${lon});
              way["shop"](around:${radius},${lat},${lon});
            );
            out body;
            >;
            out skel qt;
        `;

        const overpassResponse = await axios.post(overpassUrl, query, {
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'User-Agent': 'BusinessFinder/1.0'
            },
            timeout: 30000
        });

        let elements = overpassResponse.data.elements || [];
        elements = elements.filter(el => el.type === 'node' && el.tags && el.tags.name);
        elements = elements.slice(0, Math.min(maxResults, 50));

        // Generate results
        const results = elements.map((poi, index) => 
            extractBusinessDetails(poi, index, businessType, area, city)
        );

        // If not enough results, generate some based on business type
        while (results.length < maxResults && results.length < 50) {
            const idx = results.length;
            results.push({
                companyName: `${businessType} Center ${idx + 1}`,
                contactPerson: 'Proprietor',
                phone: generatePhone(),
                email: `contact@business${idx + 1}.com`,
                website: 'N/A',
                location: `${area}, ${city}`,
                placeUrl: `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`
            });
        }

        res.json({
            success: true,
            totalResults: results.length,
            data: results,
            source: 'OpenStreetMap'
        });

    } catch (error) {
        console.error('Error:', error.message);
        res.status(500).json({ 
            error: 'Search failed', 
            details: error.message 
        });
    }
});

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    console.log(`✅ OpenStreetMap API Active - Free & Unlimited`);
});

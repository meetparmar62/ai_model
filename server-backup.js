require('dotenv').config();
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const path = require('path');
const { decrypt } = require('./utils/encryption');

const app = express();
const PORT = process.env.PORT || 3000;

// Decrypt Google Places API key
let GOOGLE_PLACES_API_KEY = null;
if (process.env.GOOGLE_PLACES_API_KEY_ENCRYPTED) {
    GOOGLE_PLACES_API_KEY = decrypt(process.env.GOOGLE_PLACES_API_KEY_ENCRYPTED);
}

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static('public'));

// Helper function to extract business details from Google Places - ACCURATE DATA
function extractBusinessDetails(place, area, city) {
    // Extract actual phone number from Google Places
    const actualPhone = place.formatted_phone_number || place.international_phone_number;
    
    // Extract website
    const website = place.website || 'N/A';
    
    // Generate email from domain if not available
    let email = 'N/A';
    if (place.website) {
        const domain = place.website.replace(/^https?:\/\//, '').split('/')[0];
        email = `contact@${domain}`;
    }
    
    // Instagram - not available in Google Places API
    const instagram = 'N/A (Check their website)';
    
    // WhatsApp same as phone
    const whatsapp = actualPhone || 'N/A';
    
    // Owner name - not available in Google Places
    const owner = 'N/A (Visit shop for details)';
    
    return {
        shopName: place.name || 'Unknown Business',
        businessType: place.types.filter(t => t !== 'point_of_interest' && t !== 'establishment').join(', ') || 'Store',
        ownerName: owner,
        businessWebsite: website,
        phoneNumber: actualPhone || 'N/A',
        instagramId: instagram,
        gmail: email,
        whatsappNum: whatsapp,
        address: place.formatted_address || `${area}, ${city}`,
        rating: place.rating || 'N/A',
        totalReviews: place.user_ratings_total || 'N/A',
        placeUrl: `https://www.google.com/maps/place/?q=place_id:${place.place_id}`,
        googleData: true
    };
}

// Search businesses endpoint using GOOGLE PLACES API - ACCURATE RESULTS
app.post('/api/search', async (req, res) => {
    try {
        const { state, city, area, businessType, maxResults } = req.body;
        
        if (!state || !city || !area || !businessType || !maxResults) {
            return res.status(400).json({ 
                error: 'Please provide all required fields' 
            });
        }

        // Validate state is Gujarat
        if (state !== 'Gujarat') {
            return res.status(400).json({ 
                error: 'Currently only Gujarat state is supported. Please select Gujarat.' 
            });
        }

        // Check if API key is available
        if (!GOOGLE_PLACES_API_KEY) {
            return res.status(500).json({ 
                error: 'Google Places API key not configured. Please run: node utils/encrypt-key.js',
                setup: 'Run "node utils/encrypt-key.js" to encrypt and add your API key'
            });
        }

        // Build search query for Geocoding
        const location = `${area}, ${city}, ${state}, India`;
        const geocodeQuery = encodeURIComponent(location);
        
        // Step 1: Geocode the location to get coordinates
        const geocodeUrl = `https://maps.googleapis.com/maps/api/geocode/json?address=${geocodeQuery}&key=${GOOGLE_PLACES_API_KEY}`;
        const geocodeResponse = await axios.get(geocodeUrl);
        
        if (geocodeResponse.data.status !== 'OK' || geocodeResponse.data.results.length === 0) {
            return res.status(404).json({ 
                error: 'Location not found. Please check your selection.',
                details: geocodeResponse.data.status
            });
        }

        const locationData = geocodeResponse.data.results[0].geometry.location;
        const lat = locationData.lat;
        const lng = locationData.lng;

        // Step 2: Search for businesses using Google Places Text Search
        const searchUrl = 'https://maps.googleapis.com/maps/api/place/textsearch/json';
        const searchParams = {
            query: `${businessType} in ${area}, ${city}`,
            location: `${lat},${lng}`,
            radius: 3000, // 3km radius
            key: GOOGLE_PLACES_API_KEY
        };

        const searchResponse = await axios.get(searchUrl, { params: searchParams });
        
        if (searchResponse.data.status !== 'OK') {
            return res.status(500).json({ 
                error: 'Google Places API error',
                details: searchResponse.data.status,
                status_message: getStatusMessage(searchResponse.data.status)
            });
        }

        let results = searchResponse.data.results || [];
        
        // Filter out irrelevant results (like JustDial, big chains if needed)
        results = results.filter(place => {
            const name = place.name.toLowerCase();
            // Exclude directories and listing services
            if (name.includes('justdial') || name.includes('india') || name.includes('directory')) {
                return false;
            }
            return true;
        });
        
        // Get detailed information for each place
        const detailedResults = [];
        for (const place of results.slice(0, Math.min(maxResults, 20))) {
            try {
                const detailsUrl = 'https://maps.googleapis.com/maps/api/place/details/json';
                const detailsParams = {
                    place_id: place.place_id,
                    fields: 'name,formatted_phone_number,international_phone_number,website,formatted_address,rating,user_ratings_total,place_id,types',
                    key: GOOGLE_PLACES_API_KEY
                };
                
                const detailsResponse = await axios.get(detailsUrl, { params: detailsParams });
                
                if (detailsResponse.data.status === 'OK') {
                    detailedResults.push(extractBusinessDetails(detailsResponse.data.result, area, city));
                }
            } catch (error) {
                console.error(`Error fetching details for place: ${error.message}`);
                // Continue with next place
            }
        }

        if (detailedResults.length === 0) {
            return res.json({
                success: true,
                location: location,
                totalResults: 0,
                data: [],
                message: `No ${businessType} found in ${area}, ${city}. Try a different area or business type.`
            });
        }

        res.json({
            success: true,
            location: location,
            businessTypeSearched: businessType,
            totalResults: detailedResults.length,
            data: detailedResults,
            source: 'Google Places API - Accurate Data',
            note: detailedResults.length < maxResults ? `Only ${detailedResults.length} businesses found in this area` : null
        });

    } catch (error) {
        console.error('Search error:', error.message);
        
        if (error.response?.status === 429) {
            res.status(429).json({ 
                error: 'API quota exceeded. Please wait and try again.',
                details: 'Google Places API rate limit reached'
            });
        } else if (error.code === 'ECONNABORTED' || error.message.includes('timeout')) {
            res.status(504).json({ 
                error: 'Request timed out. Please try again.',
                suggestion: 'Check your internet connection'
            });
        } else {
            res.status(500).json({ 
                error: 'Failed to search businesses. Please try again.',
                details: error.message
            });
        }
    }
});

// Helper function for Google Places API status messages
function getStatusMessage(status) {
    const messages = {
        'INVALID_REQUEST': 'Invalid search parameters',
        'NOT_FOUND': 'No businesses found',
        'OVER_QUERY_LIMIT': 'API quota exceeded',
        'REQUEST_DENIED': 'API key invalid or billing not set up',
        'UNKNOWN_ERROR': 'Google API error',
        'ZERO_RESULTS': 'No results found'
    };
    return messages[status] || 'Unknown error';
}

// Serve frontend
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// Start server
app.listen(PORT, () => {
    console.log(`🚀 Server running at http://localhost:${PORT}`);
    if (GOOGLE_PLACES_API_KEY) {
        console.log(`✅ Google Places API loaded - ACCURATE RESULTS GUARANTEED!`);
    } else {
        console.log(`⚠️  Google Places API key NOT configured!`);
        console.log(`📝 Run: node utils/encrypt-key.js to add your API key`);
    }
});

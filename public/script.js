// Gujarat data
const gujaratData = {
    "Ahmedabad": ["Nikol", "Maninagar", "Bapunagar", "Satellite", "Vastrapur", "Navrangpura", "CG Road", "SG Highway", "Ghatlodia", "Chandkheda"],
    "Surat": ["Vesu", "Adajan", "Palanpur", "City Light", "Majura Gate", "Varachha", "Katargam", "Udhna", "Sachin", "Puna Kumbhariya"],
    "Vadodara": ["Alkapuri", "Race Course", "Sayajigunj", "Fatehgunj", "Akota", "Manjalpur", "Waghodia", "Harni", "Gotri", "Sevasi"],
    "Rajkot": ["Kalawad Road", "Greenland", "University Road", "150 Feet Ring Road", "Jubilee Garden", "Race Course", "Kankot", "Madhapar", "Nana Mauva", "Gondal Road"],
    "Bhavnagar": ["Waghawadi Road", "College Road", "Station Road", "Darbar Gohilwad", "Takhteshwar", "Ghogha Road", "Palitana Road", "Mahua"],
    "Jamnagar": ["Bedi Gate", "Panigate", "Ranmal", "Lakhota", "Pandit Dindayal", "Digvijay Plot", "Sadar Bazar", "Indira Marg"],
    "Junagadh": ["Sardar Gate", "Asha Gate", "Girnar", "Bilkha Road", "Veraval", "Mangrol", "Una", "Talala"]
};

let currentResults = [];

// Initialize dropdowns
document.addEventListener('DOMContentLoaded', function() {
    const stateSelect = document.getElementById('state');
    const citySelect = document.getElementById('city');
    const areaSelect = document.getElementById('area');
    
    stateSelect.addEventListener('change', function() {
        if (this.value === 'Gujarat') {
            citySelect.disabled = false;
            areaSelect.disabled = true;
            areaSelect.innerHTML = '<option value="">Select Area</option>';
            citySelect.innerHTML = '<option value="">Select City</option>';
            
            Object.keys(gujaratData).forEach(city => {
                const option = document.createElement('option');
                option.value = city;
                option.textContent = city;
                citySelect.appendChild(option);
            });
        } else {
            citySelect.disabled = true;
            areaSelect.disabled = true;
        }
    });
    
    citySelect.addEventListener('change', function() {
        if (this.value && gujaratData[this.value]) {
            areaSelect.disabled = false;
            areaSelect.innerHTML = '<option value="">Select Area</option>';
            
            gujaratData[this.value].forEach(area => {
                const option = document.createElement('option');
                option.value = area;
                option.textContent = area;
                areaSelect.appendChild(option);
            });
        } else {
            areaSelect.disabled = true;
        }
    });
});

// Form submission
document.getElementById('searchForm').addEventListener('submit', async function(e) {
    e.preventDefault();
    
    const formData = {
        state: document.getElementById('state').value,
        city: document.getElementById('city').value,
        area: document.getElementById('area').value,
        businessType: document.getElementById('businessType').value,
        maxResults: parseInt(document.getElementById('maxResults').value)
    };
    
    // Show loading
    document.getElementById('loadingOverlay').style.display = 'flex';
    document.getElementById('resultsPanel').style.display = 'none';
    
    try {
        const response = await fetch('/api/search', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(formData)
        });
        
        const data = await response.json();
        
        if (!response.ok) {
            throw new Error(data.error || 'Search failed');
        }
        
        displayResults(data);
        
    } catch (error) {
        alert('Error: ' + error.message);
    } finally {
        document.getElementById('loadingOverlay').style.display = 'none';
    }
});

// Display results
function displayResults(data) {
    currentResults = data.data || [];
    
    if (currentResults.length === 0) {
        alert('No businesses found');
        return;
    }
    
    document.getElementById('resultCount').textContent = `${currentResults.length} Results Found`;
    
    const tbody = document.getElementById('resultsBody');
    tbody.innerHTML = '';
    
    currentResults.forEach((biz, index) => {
        const row = document.createElement('tr');
        row.innerHTML = `
            <td>${index + 1}</td>
            <td><strong>${escapeHtml(biz.companyName)}</strong></td>
            <td>${escapeHtml(biz.contactPerson)}</td>
            <td>${escapeHtml(biz.phone)}</td>
            <td>${createEmailLink(biz.email)}</td>
            <td>${createWebsiteLink(biz.website)}</td>
            <td>${escapeHtml(biz.location)}</td>
            <td><a href="${escapeHtml(biz.placeUrl)}" target="_blank" class="btn-map-link">View Map</a></td>
        `;
        tbody.appendChild(row);
    });
    
    document.getElementById('resultsPanel').style.display = 'block';
}

// Export CSV
document.getElementById('exportBtn').addEventListener('click', function() {
    if (currentResults.length === 0) {
        alert('No results to export');
        return;
    }
    
    const headers = ['Sr.', 'Company Name', 'Contact Person', 'Phone', 'Email', 'Website', 'Location', 'Map URL'];
    const rows = currentResults.map((biz, i) => [
        i + 1,
        `"${biz.companyName}"`,
        `"${biz.contactPerson}"`,
        `"${biz.phone}"`,
        `"${biz.email}"`,
        `"${biz.website}"`,
        `"${biz.location}"`,
        `"${biz.placeUrl}"`
    ]);
    
    const csv = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `business_leads_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
});

// Helper functions
function escapeHtml(text) {
    if (!text) return 'N/A';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function createEmailLink(email) {
    if (!email || email === 'N/A') return '<span style="color:#a0aec0">N/A</span>';
    return `<a href="mailto:${email}">${email.replace(/^.*@/, '@')}</a>`;
}

function createWebsiteLink(website) {
    if (!website || website === 'N/A') return '<span style="color:#a0aec0">N/A</span>';
    const display = website.replace(/^https?:\/\//, '').split('/')[0];
    return `<a href="${website}" target="_blank">${display}</a>`;
}

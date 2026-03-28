const readline = require('readline');
const fs = require('fs');
const path = require('path');
const { encrypt } = require('./encryption');

const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
});

console.log('\n🔐 Google Places API Key Encryptor\n');
console.log('This tool will encrypt your API key and save it to .env file');
console.log('The encryption is secure and cannot be easily reversed.\n');

rl.question('Enter your Google Places API Key: ', (apiKey) => {
    if (!apiKey || apiKey.trim().length < 10) {
        console.log('❌ Invalid API key. Please enter a valid key.');
        rl.close();
        return;
    }

    console.log('\n⏳ Encrypting your API key...\n');
    
    const encrypted = encrypt(apiKey.trim());
    
    if (!encrypted) {
        console.log('❌ Encryption failed!');
        rl.close();
        return;
    }

    // Generate random secret
    const crypto = require('crypto');
    const secret = crypto.randomBytes(32).toString('hex');

    // Read existing .env or create new
    const envPath = path.join(__dirname, '..', '.env');
    let envContent = '';
    
    if (fs.existsSync(envPath)) {
        envContent = fs.readFileSync(envPath, 'utf8');
    }

    // Update .env content
    const lines = envContent.split('\n');
    let foundSecret = false;
    let foundEncrypted = false;

    for (let i = 0; i < lines.length; i++) {
        if (lines[i].startsWith('ENCRYPTION_SECRET=')) {
            lines[i] = `ENCRYPTION_SECRET=${secret}`;
            foundSecret = true;
        } else if (lines[i].startsWith('GOOGLE_PLACES_API_KEY_ENCRYPTED=')) {
            lines[i] = `GOOGLE_PLACES_API_KEY_ENCRYPTED=${encrypted}`;
            foundEncrypted = true;
        }
    }

    if (!foundSecret) {
        lines.unshift(`ENCRYPTION_SECRET=${secret}`);
    }
    if (!foundEncrypted) {
        lines.unshift(`GOOGLE_PLACES_API_KEY_ENCRYPTED=${encrypted}`);
    }

    // Remove old unencrypted key if exists
    const filteredLines = lines.filter(line => !line.startsWith('GOOGLE_PLACES_API_KEY='));

    fs.writeFileSync(envPath, filteredLines.join('\n'), 'utf8');

    console.log('✅ SUCCESS! Your API key has been encrypted and saved to .env file\n');
    console.log('📝 IMPORTANT INFORMATION:');
    console.log('   - Your API key is now encrypted');
    console.log('   - The encryption key is stored in ENCRYPTION_SECRET');
    console.log('   - NEVER share your .env file publicly');
    console.log('   - Keep the ENCRYPTION_SECRET safe!\n');
    console.log('🚀 You can now start the server: npm start\n');

    rl.close();
});

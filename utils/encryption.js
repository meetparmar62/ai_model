require('dotenv').config();
const crypto = require('crypto');

// Encryption configuration
const ALGORITHM = 'aes-256-cbc';
const IV_LENGTH = 16;

// Generate encryption key from environment variables
function getEncryptionKey() {
    const secret = process.env.ENCRYPTION_SECRET || 'default-secret-key-change-in-production';
    return crypto.createHash('sha256').update(secret).digest('base64').substr(0, 32);
}

// Encrypt API key
function encrypt(text) {
    try {
        const iv = crypto.randomBytes(IV_LENGTH);
        const cipher = crypto.createCipheriv(ALGORITHM, Buffer.from(getEncryptionKey()), iv);
        let encrypted = cipher.update(text, 'utf8', 'hex');
        encrypted += cipher.final('hex');
        return iv.toString('hex') + ':' + encrypted;
    } catch (error) {
        console.error('Encryption error:', error.message);
        return null;
    }
}

// Decrypt API key
function decrypt(encryptedText) {
    try {
        if (!encryptedText || !encryptedText.includes(':')) {
            return null;
        }
        
        const parts = encryptedText.split(':');
        const iv = Buffer.from(parts[0], 'hex');
        const encrypted = parts[1];
        
        const decipher = crypto.createDecipheriv(ALGORITHM, Buffer.from(getEncryptionKey()), iv);
        let decrypted = decipher.update(encrypted, 'hex', 'utf8');
        decrypted += decipher.final('utf8');
        
        return decrypted;
    } catch (error) {
        console.error('Decryption error:', error.message);
        return null;
    }
}

module.exports = { encrypt, decrypt };

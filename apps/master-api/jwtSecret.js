module.exports = function getJwtSecret() {
    const secret = process.env.JWT_SECRET?.trim();
    if (!secret || secret.length < 32) {
        throw new Error('Set JWT_SECRET to a unique random value of at least 32 characters.');
    }
    return secret;
};

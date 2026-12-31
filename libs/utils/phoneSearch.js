// Match complete words so "phone" never matches "headphones" or "microphone".
const normalize = text => String(text).normalize('NFKC').toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ').trim();
const phoneWords = /\b(?:phones?|smartphones?|cellphones?|mobiles?|handsets?|iphone(?:s|\d+\w*)?)\b/;
const excludedCategories = [
    /\b(?:accessor(?:y|ies)|cases?|backcovers?|covers?|skins?|pouches?|sleeves?|wallets?|bags?|straps?|lanyards?)\b/,
    /\b(?:guards?|protectors?|tempered|glass|films?|lenses?|lens|replacement|repair|spare|digitizers?)\b/,
    /\b(?:cables?|adapters?|adaptors?|chargers?|charging pads?|power ?banks?|batter(?:y|ies)|sim cards?)\b/,
    /\b(?:holders?|mounts?|stands?|grips?|rings?|tripods?|selfie sticks?|gimbals?|triggers?|coolers?|cleaners?)\b/,
    /\b(?:earphones?|earbuds?|headphones?|headsets?|neckbands?|microphones?|speakers?|ear pods?|airpods?)\b/,
    /\b(?:(?:smart ?)?watch(?:es)?|galaxy tab|ipad|tablets?|laptops?|projectors?|printers?|toys?|dummy)\b/,
    /\b(?:mobile data|recharges?|plans?|insurance|subscriptions?|warranty extension)\b/
];
const excluded = text => excludedCategories.some(pattern => pattern.test(text));
const model = /\b(?:galaxy (?:[amsf]\d+|z (?:flip|fold)\d*)|pixel \d+[a-z]*|(?:redmi|poco|realme|vivo|oppo|oneplus|motorola|moto|nokia|honor|infinix|iqoo|xiaomi|tecno|lava) (?:note |edge |narzo |hot |spark |t |razr )?[a-z]{0,3}\d+\w*|oneplus nord|nothing phone)\b/;
const specs = /\b(?:[345]g|\d+\s*(?:gb|tb)\b|dual sim|android)\b/;
const brands = /\b(?:samsung|apple|redmi|poco|realme|vivo|oppo|oneplus|motorola|moto|nokia|honor|infinix|iqoo|xiaomi|tecno|lava|google|pixel|nothing|itel)\b/;

function isPhoneSearch(query) {
    const text = normalize(query);
    return phoneWords.test(text) && !excluded(text);
}

function matchesPhone(query, title) {
    const request = normalize(query);
    const text = normalize(title);
    // A bundled charger or case after "with" does not make a phone an accessory.
    const primary = text.replace(/\bgorilla glass\b/g, '').replace(/\bmah battery\b/g, 'mah').split(/\s+(?:with|includes?|including|bundled with)\s+/)[0];
    if (excluded(primary) || /\b(?:for|compatible with) (?:apple |samsung )?(?:iphone|galaxy|phones?|mobiles?|smartphones?)\b/.test(text)) return false;
    if (/\biphone/.test(request)) {
        if (!/\biphone/.test(primary)) return false;
        const generation = request.match(/\biphone\s*(\d+)/)?.[1];
        if (generation && primary.match(/\biphone\s*(\d+)/)?.[1] !== generation) return false;
    }
    const brand = request.match(brands)?.[0];
    if (brand && !primary.split(' ').includes(brand) && !(brand === 'apple' && /\biphone/.test(primary))) return false;
    return phoneWords.test(primary) || model.test(primary) || (brands.test(primary) && specs.test(primary));
}

module.exports = { isPhoneSearch, matchesPhone };

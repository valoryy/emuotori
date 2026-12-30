// Wonder Stage Shop items (bought with shared pyon pyons).

export const shopItems = [
    {
        id: 'taiyaki',
        name: 'Taiyaki',
        emoji: '🐟',
        type: 'collectible',
        price: 50,
        description: 'A warm, sweet taiyaki snack! Emu says it tastes like happiness.',
    },
    {
        id: 'kira_star',
        name: 'Kira Star',
        emoji: '✨',
        type: 'collectible',
        price: 200,
        description: 'A tiny falling star Emu caught just for you! It sparkles all day.',
    },
    {
        id: 'smile_balloon',
        name: 'Smile Balloon',
        emoji: '🎈',
        type: 'collectible',
        price: 350,
        description: 'A big shiny balloon that makes everyone who sees it smile!',
    },
    {
        id: 'wonder_megaphone',
        name: 'Wonder Megaphone',
        emoji: '📣',
        type: 'collectible',
        price: 750,
        description: 'Shout "wonderhoy!" so loud that the whole theme park hears you!',
    },
    {
        id: 'backstage_pass',
        name: 'Backstage Pass',
        emoji: '🎟️',
        type: 'collectible',
        price: 1500,
        description: 'A golden pass to see Emu and the Wonderlands x Showtime show from backstage!',
    },
];

export function getItemById(itemId) {
    return shopItems.find(item => item.id === itemId);
}

export function getItemsByType(type) {
    return shopItems.filter(item => item.type === type);
}

export function getItemPrice(itemId) {
    const item = getItemById(itemId);
    return item ? item.price : 0;
}

export function validatePurchase(itemId, quantity = 1, userData = null) {
    const item = getItemById(itemId);
    if (!item) {
        return { valid: false, reason: 'Item not found' };
    }

    if (!Number.isInteger(quantity) || quantity < 1) {
        return { valid: false, reason: 'Invalid quantity' };
    }

    const totalPrice = item.price * quantity;
    const wallet = Number(userData?.wallet) || 0;
    if (userData && wallet < totalPrice) {
        return { valid: false, reason: 'Not enough pyon pyons', totalPrice };
    }

    return { valid: true, item, quantity, totalPrice };
}

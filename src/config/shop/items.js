// Wonder Stage Shop items (bought with shared pyon pyons).

export const shopItems = [
    {
        id: 'taiyaki',
        name: 'Taiyaki',
        emoji: '🐟',
        price: 50,
        description: 'A warm, sweet taiyaki snack! Emu says it tastes like happiness.',
    },
    {
        id: 'kira_star',
        name: 'Kira Star',
        emoji: '✨',
        price: 200,
        description: 'A tiny falling star Emu caught just for you! It sparkles all day.',
    },
    {
        id: 'smile_balloon',
        name: 'Smile Balloon',
        emoji: '🎈',
        price: 350,
        description: 'A big shiny balloon that makes everyone who sees it smile!',
    },
    {
        id: 'wonder_megaphone',
        name: 'Wonder Megaphone',
        emoji: '📣',
        price: 750,
        description: 'Shout "wonderhoy!" so loud that the whole theme park hears you!',
    },
    {
        id: 'backstage_pass',
        name: 'Backstage Pass',
        emoji: '🎟️',
        price: 1500,
        description: 'A golden pass to see Emu and the Wonderlands x Showtime show from backstage!',
    },
];

export function getItemById(itemId) {
    return shopItems.find(item => item.id === itemId);
}

export function getItemPrice(itemId) {
    const item = getItemById(itemId);
    return item ? item.price : 0;
}

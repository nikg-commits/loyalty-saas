// Remembers card links on this device (localStorage). This is a convenience, not a backup:
// clearing browser data loses the card (see PRODUCT.md M-6).
export interface StoredCard {
  token: string;
  slug: string;
  name: string;
}

const KEY = "stempelkarte.cards.v1";

export function loadCards(): StoredCard[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    return Array.isArray(parsed) ? parsed.filter((c) => typeof c?.token === "string") : [];
  } catch {
    return [];
  }
}

export function saveCard(card: StoredCard): void {
  try {
    const others = loadCards().filter((c) => c.token !== card.token);
    localStorage.setItem(KEY, JSON.stringify([card, ...others].slice(0, 20)));
  } catch {
    // storage disabled (private mode): the link still works
  }
}

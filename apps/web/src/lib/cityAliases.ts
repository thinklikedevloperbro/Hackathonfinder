/**
 * Other names students type for a catalog city: the old name, or the satellite cities
 * whose events already land on that city's page (see packages/ai/src/rules.ts). They go
 * into the city page's title, description and copy so "hackathons in Bangalore" or
 * "hackathons in Gurugram" match the page that actually lists those events.
 */
export const CITY_ALIASES: Record<string, string[]> = {
  bengaluru: ['Bangalore'],
  'delhi-ncr': ['New Delhi', 'Gurugram (Gurgaon)', 'Noida'],
  mumbai: ['Navi Mumbai', 'Thane'],
  pune: ['Pimpri-Chinchwad'],
  hyderabad: ['Secunderabad'],
  ahmedabad: ['Gandhinagar'],
  chandigarh: ['Mohali', 'Panchkula'],
  kochi: ['Cochin', 'Ernakulam'],
};

/** The name for titles: the official name plus the one alias most people search, if any. */
export function cityDisplayName(city: { slug: string; name: string }): string {
  return city.slug === 'bengaluru' ? 'Bengaluru (Bangalore)' : city.name;
}

/** "Bengaluru (also Bangalore)" style suffix for descriptions; empty when there is none. */
export function cityAliasPhrase(slug: string): string {
  const aliases = CITY_ALIASES[slug];
  if (!aliases?.length) return '';
  return aliases.length === 1 ? aliases[0] : `${aliases.slice(0, -1).join(', ')} and ${aliases[aliases.length - 1]}`;
}

export const MEDIA = {
  hero: "/images/hero-roadtrip.jpg",
  tirupati: "/images/route-tirupati.jpg",
  coorg: "/images/route-coorg.jpg",
  pondicherry: "/images/route-pondicherry.jpg",
  mysuru: "/images/route-mysuru.jpg",
  goa: "/images/route-goa.jpg",
  jaipur: "/images/route-jaipur.jpg",
  munnar: "/images/route-munnar.jpg",
  araku: "/images/route-araku.jpg",
} as const;

export function getCorridorImage(origin = "", destination = ""): string {
  const hay = `${origin} ${destination}`.toLowerCase();
  if (
    hay.includes("tirupati") ||
    hay.includes("tirumala") ||
    hay.includes("srisailam") ||
    hay.includes("rameshwaram") ||
    hay.includes("ujjain") ||
    hay.includes("puri") ||
    hay.includes("rishikesh")
  ) {
    return MEDIA.tirupati;
  }
  if (hay.includes("goa") || hay.includes("panaji") || hay.includes("alleppey")) return MEDIA.goa;
  if (
    hay.includes("jaipur") ||
    hay.includes("agra") ||
    hay.includes("udaipur") ||
    hay.includes("jodhpur") ||
    hay.includes("hampi")
  ) {
    return MEDIA.jaipur;
  }
  if (
    hay.includes("munnar") ||
    hay.includes("kochi") ||
    hay.includes("wayanad") ||
    hay.includes("shillong") ||
    hay.includes("mahabaleshwar")
  ) {
    return MEDIA.munnar;
  }
  if (
    hay.includes("araku") ||
    hay.includes("visakhapatnam") ||
    hay.includes("lonavala") ||
    hay.includes("darjeeling") ||
    hay.includes("shimla") ||
    hay.includes("leh") ||
    hay.includes("manali")
  ) {
    return MEDIA.araku;
  }
  if (hay.includes("coorg") || hay.includes("kodagu") || hay.includes("madikeri") || hay.includes("ooty")) {
    return MEDIA.coorg;
  }
  if (hay.includes("pondicherry") || hay.includes("puducherry") || hay.includes("pondy") || hay.includes("chennai")) {
    return MEDIA.pondicherry;
  }
  if (hay.includes("mysuru") || hay.includes("mysore")) return MEDIA.mysuru;
  return MEDIA.hero;
}

export function getPlaceImage(placeName = "", category = ""): string {
  const hay = `${placeName} ${category}`.toLowerCase();
  if (hay.includes("temple") || hay.includes("tirupati") || hay.includes("tirumala")) return MEDIA.tirupati;
  if (hay.includes("palace") || hay.includes("mysuru") || hay.includes("fort") || hay.includes("jaipur") || hay.includes("heritage")) {
    return MEDIA.jaipur;
  }
  if (hay.includes("goa") || hay.includes("baga") || hay.includes("beach")) return MEDIA.goa;
  if (hay.includes("pondicherry") || hay.includes("auroville") || hay.includes("french")) return MEDIA.pondicherry;
  if (hay.includes("munnar") || hay.includes("tea") || hay.includes("kerala")) return MEDIA.munnar;
  if (hay.includes("fall") || hay.includes("valley") || hay.includes("araku") || hay.includes("ghat")) return MEDIA.araku;
  if (hay.includes("coffee") || hay.includes("hill") || hay.includes("coorg") || hay.includes("nature") || hay.includes("scenic")) {
    return MEDIA.coorg;
  }
  return MEDIA.hero;
}

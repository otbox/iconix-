// Busca o endereço no Google Maps: no celular abre o aplicativo, no computador
// a página do mapa.
export function getMapsUrl(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

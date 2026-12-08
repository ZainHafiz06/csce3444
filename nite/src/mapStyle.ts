/**
 * nite map skin (Google Maps JSON style). Near-black ground (#0C0C0C), tile-grey
 * roads (#1E1E1E), muted labels (#6D6D6D). The only colour on the map is the
 * brand purple that the route overlay adds on top.
 */
export const NITE_MAP_STYLE = [
  { elementType: 'geometry', stylers: [{ color: '#0C0C0C' }] },
  { elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#6D6D6D' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#0C0C0C' }] },
  { featureType: 'administrative', elementType: 'geometry', stylers: [{ color: '#2A2A2A' }] },
  { featureType: 'administrative.land_parcel', stylers: [{ visibility: 'off' }] },
  { featureType: 'administrative.neighborhood', elementType: 'labels.text.fill', stylers: [{ color: '#555555' }] },
  { featureType: 'poi', elementType: 'geometry', stylers: [{ color: '#141414' }] },
  { featureType: 'poi', elementType: 'labels.text.fill', stylers: [{ color: '#555555' }] },
  { featureType: 'poi.business', stylers: [{ visibility: 'off' }] },
  { featureType: 'poi.park', elementType: 'geometry', stylers: [{ color: '#101310' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#1E1E1E' }] },
  { featureType: 'road', elementType: 'geometry.stroke', stylers: [{ color: '#141414' }] },
  { featureType: 'road', elementType: 'labels.text.fill', stylers: [{ color: '#6D6D6D' }] },
  { featureType: 'road.highway', elementType: 'geometry', stylers: [{ color: '#262626' }] },
  { featureType: 'road.highway', elementType: 'geometry.stroke', stylers: [{ color: '#1A1A1A' }] },
  { featureType: 'road.arterial', elementType: 'geometry', stylers: [{ color: '#202020' }] },
  { featureType: 'transit', elementType: 'geometry', stylers: [{ color: '#161616' }] },
  { featureType: 'transit.station', elementType: 'labels.text.fill', stylers: [{ color: '#7F7F7F' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#070709' }] },
  { featureType: 'water', elementType: 'labels.text.fill', stylers: [{ color: '#3A3A3A' }] },
];

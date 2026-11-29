import * as Location from 'expo-location';
import { Platform } from 'react-native';
import type { WeatherCoordinates } from './weather';

export async function getWeatherLocation(requestPermission: boolean): Promise<WeatherCoordinates | null> {
  if (Platform.OS === 'web') {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      throw new Error('Location unavailable');
    }
    if (!requestPermission) {
      const permission = await navigator.permissions?.query({ name: 'geolocation' }).catch(() => null);
      if (permission?.state !== 'granted') return null;
    }
    return new Promise((resolve, reject) => navigator.geolocation.getCurrentPosition(
      ({ coords }) => resolve({ lat: coords.latitude, lon: coords.longitude }),
      reject,
      { timeout: 10_000, maximumAge: 60_000 },
    ));
  }

  const permission = requestPermission
    ? await Location.requestForegroundPermissionsAsync()
    : await Location.getForegroundPermissionsAsync();
  if (!permission.granted) return null;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const position = await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(new Error('Location timed out')), 10_000);
      }),
    ]);
    return { lat: position.coords.latitude, lon: position.coords.longitude };
  } finally {
    clearTimeout(timer);
  }
}

export async function getWeatherLocationName(coords: WeatherCoordinates, signal: AbortSignal) {
  if (Platform.OS !== 'web') {
    const [address] = await Location.reverseGeocodeAsync({ latitude: coords.lat, longitude: coords.lon });
    if (!address) return null;
    return formatLocation(address.city || address.subregion || address.region, address.district || address.subregion);
  }

  const query = new URLSearchParams({
    latitude: String(coords.lat),
    longitude: String(coords.lon),
    localityLanguage: 'zh',
  });
  const response = await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?${query}`, { signal });
  if (!response.ok) return null;
  const { city, locality, principalSubdivision } = await response.json();
  return formatLocation(city || principalSubdivision, locality);
}

function formatLocation(city?: string | null, district?: string | null) {
  if (city?.replace(/市$/, '') === district?.replace(/市$/, '')) return city || null;
  return [city, district].filter(Boolean).join(' · ') || null;
}

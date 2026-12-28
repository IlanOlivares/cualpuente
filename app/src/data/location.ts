import * as Location from 'expo-location';

export type Place = { lat: number; lng: number };

// Whether the person lets the app see where they are.
export const mayLocate = async () => (await Location.getForegroundPermissionsAsync()).granted;

// Where the phone is, or null. Used on the phone only; it is never stored or
// sent. `ask` false means: only if the person already allowed it.
export async function locate(ask: boolean): Promise<Place | null> {
  try {
    const { granted } = ask ? await Location.requestForegroundPermissionsAsync() : await Location.getForegroundPermissionsAsync();
    if (!granted) return null;
    const last = await Location.getLastKnownPositionAsync({ maxAge: 300000 });
    const pos = last || await Promise.race([
      Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced }),
      new Promise<null>((done) => setTimeout(() => done(null), 8000)),
    ]);
    return pos && { lat: pos.coords.latitude, lng: pos.coords.longitude };
  } catch { return null; }
}

import type { Reservation } from '../../types/schedule';

/**
 * Interfejs adaptera Channel Managera (docelowo Beds24 API v2).
 *
 * UWAGA BEZPIECZEŃSTWA:
 * Realna implementacja wywołująca `https://api.beds24.com/v2` musi działać
 * po stronie serwera (np. w Next.js Route Handlers `app/api/beds24/*`),
 * ponieważ `refreshToken` / `accessToken` nie mogą trafić do przeglądarki.
 */
export interface ChannelManagerAdapter {
  pullBookings(range: { from: string; to: string }): Promise<Reservation[]>;
  pushReservation(reservation: Reservation): Promise<{ externalId?: string }>;
  pushAvailability(typeId: string, range: { from: string; to: string }): Promise<void>;
}

export const mockBeds24Adapter: ChannelManagerAdapter = {
  async pullBookings() {
    return [];
  },
  async pushReservation(reservation) {
    return { externalId: reservation.externalId };
  },
  async pushAvailability() {
    // Brak wywołań sieciowych w trybie lokalnym
  },
};

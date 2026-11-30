import type { Monument, Room } from "./types";

export const MONUMENTS: Monument[] = [
  { id: 0, name: "Il Colosseo", city: "Roma", emoji: "🏛️", lat: 41.89021, lng: 12.49223, radius: 85 },
  { id: 1, name: "Il Duomo di Firenze", city: "Firenze", emoji: "⛪", lat: 43.7731, lng: 11.256, radius: 75 },
  { id: 2, name: "La Torre di Pisa", city: "Pisa", emoji: "🗼", lat: 43.72299, lng: 10.39659, radius: 70 },
  { id: 3, name: "Il Duomo di Milano", city: "Milano", emoji: "⛪", lat: 45.46419, lng: 9.1919, radius: 85 },
  { id: 4, name: "Il Ponte di Rialto", city: "Venezia", emoji: "🌉", lat: 45.43797, lng: 12.33589, radius: 45 },
];

export const DISTANCES = [100, 200, 300, 500, 750, 1000, 1500, 2000];

export const monumentOf = (room: Room): Monument => MONUMENTS[room.monument_id ?? 0] ?? MONUMENTS[0];

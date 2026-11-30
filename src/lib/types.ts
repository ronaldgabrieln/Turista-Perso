export type RoomStatus = "lobby" | "playing" | "won";

export interface Room {
  code: string;
  host_id: string;
  status: RoomStatus;
  monument_choice: number; // -1 = casuale
  monument_id: number | null;
  distance: number;
  tourist_id: string | null;
  start_lat: number | null;
  start_lng: number | null;
  tourist_lat: number | null;
  tourist_lng: number | null;
  tourist_heading: number | null;
  round: number;
  started_at: string | null;
  won_at: string | null;
  created_at?: string;
}

export interface Player {
  id: string;
  name: string;
  at: number;
}

export interface PosMsg {
  round: number;
  lat: number;
  lng: number;
  heading: number;
  moved: boolean;
}

export interface Monument {
  id: number;
  name: string;
  city: string;
  emoji: string;
  lat: number;
  lng: number;
  /** raggio (m) entro cui il turista è "arrivato" */
  radius: number;
}

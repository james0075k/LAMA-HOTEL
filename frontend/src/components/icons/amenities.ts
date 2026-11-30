import {
  Bath,
  BedDouble,
  Bike,
  Car,
  ConciergeBell,
  Croissant,
  CupSoda,
  Fence,
  Flame,
  Heater,
  Laptop,
  Mountain,
  MountainSnow,
  ShowerHead,
  SquareParking,
  Trees,
  Tv,
  Wifi,
  type LucideIcon,
} from "lucide-react";

/**
 * The ONLY place amenities get icons. Keys match the backend `RoomType.amenities[]` strings (Phase 3).
 * Labels are translated via messages `amenities.<key>`.
 */
export const amenityIcons = {
  wifi: Wifi,
  mountainView: Mountain,
  kanchenjungaView: MountainSnow,
  gardenView: Trees,
  balcony: Fence,
  teaKettle: CupSoda,
  breakfast: Croissant,
  heater: Heater,
  fireplace: Flame,
  bathtub: Bath,
  rainShower: ShowerHead,
  kingBed: BedDouble,
  workDesk: Laptop,
  tv: Tv,
  roomService: ConciergeBell,
  parking: SquareParking,
  airportTransfer: Car,
  bicycles: Bike,
} as const satisfies Record<string, LucideIcon>;

export type AmenityKey = keyof typeof amenityIcons;

export function isAmenityKey(key: string): key is AmenityKey {
  return key in amenityIcons;
}

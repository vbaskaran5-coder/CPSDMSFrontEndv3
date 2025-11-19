// src/lib/bookingStoreHelpers.ts
import {
  MasterBooking,
  Worker,
  ManagementUser,
  UserPermissions,
  Cart,
  ConsoleProfile,
} from '../types';
import {
  getStorageItem,
  setStorageItem,
  STORAGE_KEYS,
} from './localStorage';
import { getSeasonConfigById } from './hardcodedData';

/**
 * Finds the ConsoleProfile ID associated with a given worker.
 * This traces the worker's assignments:
 * Worker -> RM/Cart -> RM User/Cart Object -> ConsolePermissionLink -> ConsoleProfile ID
 */
export const findConsoleProfileIdForWorker = (
  workerId: string
): number | null => {
  const allWorkers = getStorageItem<Worker[]>(STORAGE_KEYS.CONSOLE_WORKERS, []);
  const worker = allWorkers.find((w) => w.contractorId === workerId);
  if (!worker) return null;

  let managerName: string | undefined;

  // Case 1: Worker is in a Cart (Team Season)
  if (worker.cartId) {
    const allCarts = getStorageItem<Cart[]>(STORAGE_KEYS.CONSOLE_CARTS, []);
    const cart = allCarts.find((c) => c.id === worker.cartId);
    managerName = cart?.routeManager?.name;
  }
  // Case 2: Worker is assigned to an RM (Individual Season)
  else {
    managerName = worker.routeManager?.name;
  }

  if (!managerName) return null;

  // Find the ManagementUser object for that RM
  const allUsers = getStorageItem<ManagementUser[]>(
    STORAGE_KEYS.MANAGEMENT_USERS,
    []
  );
  const rmUser = allUsers.find((u) => u.name === managerName);
  if (!rmUser) return null;

  // Find that RM's permissions
  const allPermissions = getStorageItem<UserPermissions[]>(
    STORAGE_KEYS.USER_PERMISSIONS,
    []
  );
  const perms = allPermissions.find((p) => p.userId === rmUser.userId);
  if (!perms) return null;

  // *** UPDATED LOGIC: Use the top-level permission ***
  // Return the console ID they are an RM for
  return perms.routeManagerForConsoleId;
};

/**
 * Gets all bookings for a specific worker for their console's *ACTIVE* season.
 * Used by the Staff Portal (JobContext).
 */
export const getBookingsForWorker = (workerId: string): MasterBooking[] => {
  const consoleProfileId = findConsoleProfileIdForWorker(workerId);
  if (!consoleProfileId) {
    console.warn(`[getBookingsForWorker] Could not find consoleProfileId for worker ${workerId}`);
    return [];
  }

  const consoleProfile = getStorageItem<ConsoleProfile[]>(
    STORAGE_KEYS.CONSOLE_PROFILES,
    []
  ).find((p) => p.id === consoleProfileId);
  if (!consoleProfile) {
    console.warn(`[getBookingsForWorker] Could not find consoleProfile with ID ${consoleProfileId}`);
    return [];
  }

  // *** USE THE CONSOLE'S ACTIVE SEASON ***
  const activeSeasonId = consoleProfile.activeSeasonHardcodedId;
  const seasonConfig = getSeasonConfigById(activeSeasonId);
  if (!seasonConfig) {
     console.warn(`[getBookingsForWorker] Could not find season config for activeSeasonId ${activeSeasonId}`);
    return [];
  }

  const storageKeyName = seasonConfig.storageKey;
  if (!storageKeyName || !(storageKeyName in STORAGE_KEYS)) {
    console.warn(`[getBookingsForWorker] No valid storageKeyName for season ${activeSeasonId}`);
    return [];
  }
  
  // *** FIX for implicit 'any' error ***
  const storageKey = STORAGE_KEYS[storageKeyName as keyof typeof STORAGE_KEYS];
  const allBookings = getStorageItem<MasterBooking[]>(storageKey, []);
  const routeAssignments = getStorageItem<Record<string, string>>(STORAGE_KEYS.ROUTE_ASSIGNMENTS, {});

  return allBookings.filter((booking) => {
    const isDirectlyAssigned = booking['Contractor Number'] === workerId;
    const isRouteAssigned =
      booking['Route Number'] &&
      routeAssignments[booking['Route Number']] === workerId;
    return isDirectlyAssigned || isRouteAssigned;
  });
};

/**
 * Gets all bookings for a *specific season* attached to a *specific console*.
 * Filters by territory. Used by Management Portal components.
 */
export const getBookingsForConsoleSeason = (
  consoleProfileId: number,
  seasonHardcodedId: string
): MasterBooking[] => {
  const consoleProfile = getStorageItem<ConsoleProfile[]>(
    STORAGE_KEYS.CONSOLE_PROFILES,
    []
  ).find((p) => p.id === consoleProfileId);
  if (!consoleProfile) return [];

  const seasonConfig = getSeasonConfigById(seasonHardcodedId);
  if (!seasonConfig) return [];

  const storageKeyName = seasonConfig.storageKey;
  if (!storageKeyName || !(storageKeyName in STORAGE_KEYS)) return [];
  
  // *** FIX for implicit 'any' error ***
  const storageKey = STORAGE_KEYS[storageKeyName as keyof typeof STORAGE_KEYS];
  const allBookings = getStorageItem<MasterBooking[]>(storageKey, []);
  
  // Filter by territory
  const territoryAssignments = getStorageItem<
    Record<string, number[]>
  >(STORAGE_KEYS.TERRITORY_ASSIGNMENTS, {});
  const assignedMaps = new Set<string>();
  for (const map in territoryAssignments) {
    if (territoryAssignments[map]?.includes(consoleProfileId)) {
      assignedMaps.add(map);
    }
  }

  return allBookings.filter((booking) => {
    const map = booking['Master Map'];
    return map && assignedMaps.has(map);
  });
};

/**
 * Helper function to get the storage key for a given season.
 */
const getStorageKeyForSeason = (
  seasonHardcodedId: string | null
): string | null => {
  if (!seasonHardcodedId) return null;
  const seasonConfig = getSeasonConfigById(seasonHardcodedId);
  if (!seasonConfig) return null;

  const storageKeyName = seasonConfig.storageKey;
  if (!storageKeyName || !(storageKeyName in STORAGE_KEYS)) return null;

  // *** FIX for implicit 'any' error ***
  return STORAGE_KEYS[storageKeyName as keyof typeof STORAGE_KEYS];
};

/**
 * Updates a booking in the correct season's database.
 */
export const updateBooking = (
  seasonHardcodedId: string,
  bookingId: string,
  updates: Partial<MasterBooking>
): boolean => {
  const storageKey = getStorageKeyForSeason(seasonHardcodedId);
  if (!storageKey) return false;

  const allBookings = getStorageItem<MasterBooking[]>(storageKey, []);
  let bookingFound = false;

  const updatedBookings = allBookings.map((booking) => {
    if (booking['Booking ID'] === bookingId) {
      bookingFound = true;
      if (updates.Price && typeof updates.Price === 'string') {
        // Ensure price is stored as a string with 2 decimal places
        const numPrice = parseFloat(updates.Price);
        if (!isNaN(numPrice)) {
          updates.Price = numPrice.toFixed(2);
        }
      } else if (updates.Price && typeof updates.Price === 'number') {
         // *** FIX for 'toFixed' does not exist on type 'never' ***
         updates.Price = updates.Price.toFixed(2);
      }
      return {
        ...booking,
        ...updates,
        updated_at: new Date().toISOString(),
      };
    }
    return booking;
  });

  if (bookingFound) {
    setStorageItem(storageKey, updatedBookings);
  }
  return bookingFound;
};

/**
 * Adds a new booking to the correct season's database.
 */
export const addBooking = (
  seasonHardcodedId: string,
  bookingData: Partial<MasterBooking>
): boolean => {
  const storageKey = getStorageKeyForSeason(seasonHardcodedId);
  if (!storageKey) {
    throw new Error(
      `Cannot add booking: No valid storage key found for season ${seasonHardcodedId}.`
    );
  }

  const timestamp = Date.now();
  const random = Math.random().toString(36).substring(2, 9);
  const keyPrefix = storageKey.replace('bookings_', '');
  const bookingId = bookingData['Route Number']
    ? `${bookingData['Route Number']}-${keyPrefix}-${timestamp}-${random}`
    : `${keyPrefix}-nobooking-${timestamp}-${random}`;

  // Ensure Price is a string
  const price = (typeof bookingData.Price === 'number')
    ? bookingData.Price.toFixed(2)
    : (parseFloat(bookingData.Price || '0').toFixed(2)).toString();

  const newBooking: MasterBooking = {
    ...bookingData, // Spread existing data first
    'Booking ID': bookingId,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    isPrebooked: bookingData.isPrebooked ?? false,
    Completed: bookingData.Completed || '',
    Status: bookingData.Status || 'pending',
    Price: price, // Use the sanitized price
    'First Name': bookingData['First Name'] || '',
    'Last Name': bookingData['Last Name'] || '',
    'Full Address': bookingData['Full Address'] || '',
    'Master Map': bookingData['Master Map'] || 'Unknown',
    Group: bookingData['Group'] || 'Unknown',
  };

  const allBookings = getStorageItem<MasterBooking[]>(storageKey, []);
  allBookings.push(newBooking);
  setStorageItem(storageKey, allBookings);
  return true;
};
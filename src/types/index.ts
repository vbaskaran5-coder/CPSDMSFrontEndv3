// src/types/index.ts

// --- Hardcoded Data Reference Types ---
// *** RENAMED this to HardcodedSeason to fix import errors ***
export interface HardcodedSeason {
  id: string;
  name: string;
  type: 'Individual' | 'Team' | 'Service';
  hasPayoutLogic: boolean;
  availableUpsellIds: string[];
  storageKey: string; // Make sure this is here
}

export interface UpsellRef {
  id: string;
  name: string;
}

// --- NEW MANAGEMENT USER & PERMISSIONS ---
export interface ManagementUser {
  userId: number;
  name: string;
  title: string;
  username: string;
  password?: string;
}

export interface UserPermissions {
  userId: number;
  canAccessAdminPanel: boolean;
  routeManagerForConsoleId: number | null; // Top-level RM role
  admin: {
    canManageConsoles: boolean;
    canManageUsers: boolean;
    canManageTerritoryAndBookings: boolean;
    canResetApp: boolean;
  };
  consoleProfileLinks: ConsolePermissionLink[];
}

export interface ConsolePermissionLink {
  consoleProfileId: number;
  canAccessWorkerBook: boolean;
  canAccessMasterBookings: boolean;
  canAccessMapAssignments: boolean;
}

// --- UPDATED CONSOLE PROFILE ---
export interface ConsoleProfile {
  id: number;
  title: string;
  region: 'West' | 'Central' | 'East';
  seasons: ConfiguredSeason[];
  activeSeasonHardcodedId: string | null;
}

export interface ConfiguredSeason {
  hardcodedId: string;
  enabled: boolean;
  enabledUpsellIds: string[];
  payoutLogic?: PayoutLogicSettings;
}

// --- Payout Logic (Same as before) ---
export interface PayoutLogicSettings {
  taxRate: number;
  productCost?: number;
  baseCommissionRate?: number;
  soloBaseCommissionRate?: number;
  teamBaseCommissionRate?: number;
  applySilverRaises: boolean;
  applyAlumniRaises: boolean;
  paymentMethodPercentages: {
    [key: string]: {
      percentage: number;
      applyTaxes: boolean;
    };
  };
}

// --- Bookings (Same as before) ---
export interface MasterBooking {
  [key: string]: any;
  'Booking ID': string;
  'Route Number'?: string;
  'Contractor Number'?: string;
  'First Name'?: string;
  'Last Name'?: string;
  'Full Address'?: string;
  'Home Phone'?: string;
  'Cell Phone'?: string;
  'Email Address'?: string;
  Price?: string;
  'FO/BO/FP'?: 'FP' | 'FO' | 'BO' | string;
  'Log Sheet Notes'?: string;
  services?: SoldService[];
  Completed?: 'x' | '' | undefined | null;
  'Date Completed'?: string;
  Status?:
    | 'cancelled'
    | 'next_time'
    | 'pending'
    | 'contract'
    | 'redo'
    | 'ref/dnb'
    | string;
  Prepaid?: 'x' | '' | undefined | null;
  'Payment Method'?: string;
  'Is Paid'?: boolean;
  isPrebooked?: boolean;
  isContract?: boolean;
  contractTitle?: string;
  upsellMenuId?: string;
  created_at?: string;
  updated_at?: string;
  'Booked By'?: string;
  'Date/Time Booked'?: string;
  'Master Map'?: string;
  Group?: string;
  Sprinkler?: string;
  Gate?: string;
  'Must be home'?: string;
  'Call First'?: string;
  'Second Run'?: string;
}

export interface SoldService {
  hardcodedId: string;
  name: string;
  optionId?: string;
  optionName?: string;
  price: number;
}

// --- Workers (Same as before, used by Staff Portal & Workerbook) ---
export interface Worker {
  contractorId: string;
  firstName: string;
  lastName: string;
  cellPhone?: string;
  homePhone?: string;
  email?: string;
  address?: string;
  city?: string;
  status: 'Rookie' | 'Alumni' | string;
  daysWorked?: number;
  daysWorkedPreviousYears?: string;
  aerationSilversPreviousYears?: string;
  rejuvSilversPreviousYears?: string;
  sealingSilversPreviousYears?: string;
  cleaningSilversPreviousYears?: string;
  showed?: boolean;
  showedDate?: string;
  bookingStatus?:
    | 'today'
    | 'next_day'
    | 'calendar'
    | 'wdr_tnb'
    | 'quit_fired'
    | 'no_show'
    | string;
  bookedDate?: string;
  subStatus?: 'WDR' | 'TNB' | 'Quit' | 'Fired' | string;
  noShows?: number;
  routeManager?: {
    name: string;
    initials: string;
  };
  cartId?: number | null;
  shuttleLine?: string;
  payoutCompleted?: boolean;
  commission?: number;
  grossSales?: number;
  equivalent?: number;
  deductions?: Deduction[];
  bonuses?: Bonus[];
  payoutHistory?: PayoutRecord[];
  confirmationStatus?: {
    confirmed?: boolean;
    leftMessage?: number;
    notAvailable?: number;
  };
}

export interface PayoutRecord {
  date: string;
  grossSales: number;
  equivalent: number;
  commission: number;
  deductions: Deduction[];
  bonuses: Bonus[];
}

export interface Deduction {
  id: number;
  name: string;
  amount: number;
}

export interface Bonus {
  id: number;
  type: string;
  amount: number;
}

export interface Cart {
  id: number;
  routeManager?: {
    name: string;
    initials: string;
  };
}

// --- App Settings (Same as before) ---
export interface AppSettings {
  syncFrequency: number;
  notificationsEnabled: boolean;
  darkMode: boolean;
  defaultView: 'list' | 'map';
}
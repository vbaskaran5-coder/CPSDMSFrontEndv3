// src/pages/Management/ConsoleMasterBookings.tsx
import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  CheckCircle,
  Clock,
  XCircle,
  Loader,
  X,
  Save,
  Search,
  Phone,
  Mail,
  ChevronDown,
  ChevronUp,
  Database,
  RefreshCw,
  Check,
} from 'lucide-react';
import {
  MasterBooking,
  ConsoleProfile,
  ConfiguredSeason,
} from '../../types';
import * as bookingHelpers from '../../lib/bookingStoreHelpers';
import { getStorageItem, STORAGE_KEYS } from '../../lib/localStorage';
import { getSeasonConfigById, HardcodedSeason } from '../../lib/hardcodedData';
import EditBookingModal from '../../components/EditBookingModal';

// --- Types ---
type SubTabStatus =
  | 'Active'
  | 'Completed'
  | 'Cancelled'
  | 'Redo'
  | 'Billed'
  | 'Ref/DNB';

const SUB_TABS: SubTabStatus[] = [
  'Active',
  'Completed',
  'Cancelled',
  'Redo',
  'Billed',
  'Ref/DNB',
];
// --- End Types ---

const ConsoleMasterBookings: React.FC = () => {
  const { consoleProfileId } = useParams<{ consoleProfileId: string }>();
  const navigate = useNavigate();

  // --- State ---
  const [consoleProfile, setConsoleProfile] = useState<ConsoleProfile | null>(
    null
  );
  const [enabledSeasons, setEnabledSeasons] = useState<HardcodedSeason[]>([]);
  const [activeSeason, setActiveSeason] = useState<HardcodedSeason | null>(
    null
  );
  const [activeSubTab, setActiveSubTab] = useState<SubTabStatus>('Active');

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [searchTerm, setSearchTerm] = useState('');

  const [currentBookings, setCurrentBookings] = useState<MasterBooking[]>([]);
  
  // Editing State
  const [editingBooking, setEditingBooking] = useState<MasterBooking | null>(null);

  const numConsoleId = parseInt(consoleProfileId || '0', 10);
  // --- End State ---

  // --- Data Loading ---
  const loadData = useCallback(() => {
    console.log('Console MasterBookings: loadData triggered.');
    setLoading(true);
    setError(null);
    try {
      if (isNaN(numConsoleId) || numConsoleId === 0) {
        throw new Error('Invalid Console Profile ID.');
      }

      const profiles = getStorageItem<ConsoleProfile[]>(
        STORAGE_KEYS.CONSOLE_PROFILES,
        []
      );
      const profile = profiles.find((p) => p.id === numConsoleId);
      if (!profile) throw new Error('Console Profile not found.');
      setConsoleProfile(profile);

      // Get all *enabled* seasons for this console
      const seasons: HardcodedSeason[] = [];
      profile.seasons.forEach((cs: ConfiguredSeason) => {
        if (cs.enabled) {
          const hcSeason = getSeasonConfigById(cs.hardcodedId);
          if (hcSeason) {
            seasons.push(hcSeason);
          }
        }
      });
      setEnabledSeasons(seasons);

      // Set the active season (first one, or keep existing if still valid)
      let currentActive = activeSeason;
      if (
        !currentActive ||
        !seasons.find((s) => s.id === currentActive?.id)
      ) {
        currentActive = seasons[0] || null;
      }
      setActiveSeason(currentActive);

      // Load bookings for the active season
      if (currentActive) {
        const bookings = bookingHelpers.getBookingsForConsoleSeason(
          numConsoleId,
          currentActive.id
        );
        setCurrentBookings(bookings);
      } else {
        setCurrentBookings([]); // No enabled seasons
      }
    } catch (err) {
      console.error('Error loading data in Console MasterBookings:', err);
      setError(err instanceof Error ? err.message : 'Failed to load data');
    } finally {
      setLoading(false);
    }
  }, [consoleProfileId, activeSeason]); // Depend on activeSeason

  // Initial load and listener setup
  useEffect(() => {
    loadData();
    const handleStorageUpdate = (event: any) => {
      const key = event?.detail?.key;
      if (
        key === STORAGE_KEYS.CONSOLE_PROFILES ||
        key === STORAGE_KEYS.TERRITORY_ASSIGNMENTS ||
        key?.startsWith('bookings_')
      ) {
        loadData();
      }
    };
    window.addEventListener('storageUpdated', handleStorageUpdate);
    return () => {
      window.removeEventListener('storageUpdated', handleStorageUpdate);
    };
  }, [loadData]); // Only depends on loadData

  // Reload bookings when activeSeason tab changes
  useEffect(() => {
    if (activeSeason && numConsoleId) {
      setLoading(true);
      try {
        const bookings = bookingHelpers.getBookingsForConsoleSeason(
          numConsoleId,
          activeSeason.id
        );
        setCurrentBookings(bookings);
      } catch (err) {
        setError('Failed to load bookings for selected season.');
      } finally {
        setLoading(false);
      }
    } else if (!activeSeason) {
      setCurrentBookings([]); // Clear bookings if no season is active
    }
  }, [activeSeason, numConsoleId]);

  // Reset UI state when tabs change
  useEffect(() => {
    setSearchTerm('');
    setEditingBooking(null);
  }, [activeSubTab, activeSeason]);

  // --- Filtering Logic ---
  const filteredBookings = useMemo(() => {
    let filtered = currentBookings;
    switch (activeSubTab) {
      case 'Active':
        filtered = filtered.filter(
          (b) =>
            !b.Completed &&
            (!b.Status || b.Status === 'pending' || b.Status === 'contract')
        );
        break;
      case 'Completed':
        filtered = filtered.filter(
          (b) =>
            b.Completed === 'x' &&
            (b['Payment Method'] || '').toLowerCase() !== 'billed'
        );
        break;
      case 'Cancelled':
        filtered = filtered.filter((b) => b.Status === 'cancelled');
        break;
      case 'Redo':
        filtered = filtered.filter((b) => b.Status === 'redo');
        break;
      case 'Billed':
        filtered = filtered.filter(
          (b) =>
            b.Completed === 'x' &&
            (b['Payment Method'] || '').toLowerCase() === 'billed'
        );
        break;
      case 'Ref/DNB':
        filtered = filtered.filter((b) => b.Status === 'ref/dnb');
        break;
      default:
        break;
    }
    if (searchTerm.trim()) {
      const lowerSearch = searchTerm.toLowerCase();
      filtered = filtered.filter(
        (b) =>
          [
            b['Route Number'],
            b['Full Address'],
            b['First Name'],
            b['Last Name'],
            b['Home Phone']?.replace(/\D/g, ''),
            b['Cell Phone']?.replace(/\D/g, ''),
            b['Email Address'],
            b['Booking ID'],
          ].some((field) => field?.toLowerCase().includes(lowerSearch)) ||
          b['Home Phone']
            ?.replace(/\D/g, '')
            .includes(lowerSearch.replace(/\D/g, '')) ||
          b['Cell Phone']
            ?.replace(/\D/g, '')
            .includes(lowerSearch.replace(/\D/g, ''))
      );
    }
    filtered.sort((a, b) =>
      (a['Route Number'] || '').localeCompare(b['Route Number'] || '')
    );
    return filtered;
  }, [currentBookings, activeSubTab, searchTerm]);

  // --- Edit Handlers ---
  const handleUpdateBooking = (
    bookingId: string,
    updates: Partial<MasterBooking>
  ) => {
    if (!activeSeason) return;
    setError(null);
    setSuccessMessage(null);
    try {
      const success = bookingHelpers.updateBooking(
        activeSeason.id,
        bookingId,
        updates
      );
      if (success) {
        setSuccessMessage('Booking updated successfully.');
        // Optimistically update local state
        setCurrentBookings(prev => 
          prev.map(b => b['Booking ID'] === bookingId ? {...b, ...updates} : b)
        );
        setTimeout(() => setSuccessMessage(null), 2000);
      } else {
        throw new Error('Booking not found in database.');
      }
    } catch (err) {
      console.error('Error saving booking via store:', err);
      setError(
        `Error saving: ${err instanceof Error ? err.message : 'Unknown error'}`
      );
    } finally {
      setEditingBooking(null); // Close modal
    }
  };

  // --- Render Functions ---
  const renderBookingRow = (booking: MasterBooking) => {
    const isEditing = editingBooking?.['Booking ID'] === booking['Booking ID'];
    const currentData = isEditing ? editingBooking : booking;
    
    const price = parseFloat(currentData.Price || '0').toFixed(2);
    const allBadges = [
      { key: 'Prepaid', text: 'PP' },
      { key: 'FO/BO/FP', text: currentData['FO/BO/FP'] || 'FP' },
      { key: 'Sprinkler', text: 'SS' },
      { key: 'Gate', text: 'LG' },
      { key: 'Must be home', text: 'MBH' },
      { key: 'Call First', text: 'CF' },
      { key: 'Second Run', text: '2nd' },
    ];
    const currentBadges = allBadges.filter(
      (badge) =>
        badge.key === 'FO/BO/FP' ||
        currentData[badge.key as keyof MasterBooking] === 'x'
    );
    return (
      <div
        key={booking['Booking ID']}
        className={`border-b border-gray-700 transition-all duration-300 ease-in-out ${
          isEditing ? 'bg-gray-700/50' : 'hover:bg-gray-700/30'
        }`}
      >
        <div
          onClick={() => setEditingBooking(booking)}
          className="p-2 grid grid-cols-[80px_1fr_1fr_1.5fr_80px_1fr_30px] gap-2 items-center text-sm cursor-pointer"
        >
          <span className="truncate text-gray-300 font-mono text-xs">{currentData['Route Number']}</span>
          <span className="truncate text-gray-300">{currentData['First Name']}</span>
          <span className="truncate text-gray-300">{currentData['Last Name']}</span>
          <span className="truncate text-gray-300">{currentData['Full Address']}</span>
          <span className="text-right text-gray-200 font-medium">${price}</span>
          <span className="flex flex-wrap gap-1 items-center">
            {currentBadges.map((badge) => (
              <span
                key={badge.key}
                className={`text-[10px] px-1.5 py-0.5 rounded ${
                  badge.key === 'Prepaid' ? 'bg-green-900/40 text-green-300' :
                  badge.key === 'FO/BO/FP' ? 'bg-blue-900/40 text-blue-300' :
                  'bg-yellow-900/40 text-yellow-300'
                } whitespace-nowrap font-medium`}
                title={badge.key}
              >
                {badge.text}
              </span>
            ))}
          </span>
          <span className="text-center text-gray-400 flex justify-center">
            {isEditing ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </span>
        </div>
      </div>
    );
  };

  const renderBookingTable = () => {
    return (
      <div className="bg-gray-800 rounded-lg shadow-lg flex flex-col h-full animate-fade-in">
        {/* Header */}
        <div className="p-4 border-b border-gray-700 flex-shrink-0">
          <div className="flex flex-wrap justify-between items-center gap-4 ">
            <div>
              <h3 className="text-xl font-semibold text-white">
                {activeSeason?.name || 'Bookings'}
              </h3>
              <p className="text-sm text-gray-400">
                Total Filtered: {filteredBookings.length}
              </p>
            </div>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">
                <Search size={16} />
              </span>
              <input
                type="text"
                placeholder="Search..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="input pl-9 w-64 text-sm py-1.5"
              />
            </div>
          </div>
        </div>
        {/* Table Area */}
        <div className="flex-grow overflow-hidden flex flex-col">
          {/* Table Header */}
          <div className="p-2 bg-gray-700 text-xs text-gray-400 grid grid-cols-[80px_1fr_1fr_1.5fr_80px_1fr_30px] gap-2 font-medium sticky top-0 z-10 flex-shrink-0">
            <span>Route #</span> <span>First</span> <span>Last</span>
            <span>Address</span>
            <span className="text-right">Price</span> <span>Badges</span>
            <span></span>
          </div>
          {/* Table Body */}
          <div className="flex-grow overflow-y-auto scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-gray-800">
            {loading ? (
              <div className="flex justify-center items-center h-40">
                <Loader className="animate-spin text-cps-blue" size={32} />
              </div>
            ) : filteredBookings.length > 0 ? (
              filteredBookings.map(renderBookingRow)
            ) : (
              <p className="p-6 text-center text-gray-500">
                No bookings found for "{activeSubTab}"
                {searchTerm ? ` matching "${searchTerm}"` : ''}.
              </p>
            )}
          </div>
        </div>
      </div>
    );
  };
  // --- End Renderers ---

  // --- Main Render ---
  return (
    // *** UPDATED: Removed fixed height, added h-full ***
    <div className="animate-fade-in flex flex-col h-full">
      {/* Top-level Season Tabs */}
      <div className="flex border-b border-gray-700 mb-6 flex-shrink-0">
        {enabledSeasons.map((season) => (
          <button
            key={season.id}
            onClick={() => setActiveSeason(season)}
            className={`flex items-center gap-2 px-4 py-2 text-sm font-medium border-b-2 transition-colors duration-150 focus:outline-none ${
              activeSeason?.id === season.id
                ? 'border-cps-blue text-white'
                : 'border-transparent text-gray-400 hover:text-gray-200 hover:border-gray-500'
            }`}
          >
            <Database size={16} /> {season.name}
          </button>
        ))}
        {enabledSeasons.length === 0 && !loading && (
          <p className="p-4 text-gray-500">
            No seasons are enabled for this console profile.
          </p>
        )}
      </div>

      {/* Messages Area */}
      {error && (
        <div className="mb-4 p-3 bg-red-900/30 text-red-300 border border-red-700 rounded-md text-sm flex items-center justify-between shadow-lg flex-shrink-0">
          <span className="flex items-center gap-2">
            <AlertCircle size={16} /> {error}
          </span>
          <button
            onClick={() => setError(null)}
            className="p-1 rounded-full hover:bg-red-800/50"
          >
            <X size={18} />
          </button>
        </div>
      )}
      {successMessage && (
        <div className="mb-4 p-3 bg-green-900/30 text-green-300 border border-green-700 rounded-md text-sm flex items-center justify-between shadow-lg flex-shrink-0">
          <span className="flex items-center gap-2">
            <CheckCircle size={16} /> {successMessage}
          </span>
          <button
            onClick={() => setSuccessMessage(null)}
            className="p-1 rounded-full hover:bg-green-800/50"
          >
            <X size={18} />
          </button>
        </div>
      )}

      {/* Render correct view */}
      <div className="flex-grow overflow-hidden">
        {activeSeason ? (
          renderBookingTable()
        ) : (
          !loading && (
            <div className="text-center text-gray-500 pt-10">
              Please select an enabled season to view bookings.
            </div>
          )
        )}
      </div>

      {/* Sub-Tabs Footer */}
      <div className="flex-shrink-0 border-t border-gray-700 bg-gray-800 rounded-b-lg overflow-hidden mt-auto">
        <div className="flex overflow-x-auto scrollbar-thin scrollbar-thumb-gray-600 scrollbar-track-gray-800">
          {SUB_TABS.map((tabName) => (
            <button
              key={tabName}
              onClick={() => setActiveSubTab(tabName)}
              className={`px-3 py-2 text-xs font-medium whitespace-nowrap border-r border-gray-700 last:border-r-0 transition-colors focus:outline-none ${
                activeSubTab === tabName
                  ? 'bg-gray-600 text-white'
                  : 'bg-gray-700/50 text-gray-400 hover:bg-gray-700 hover:text-gray-200'
              }`}
            >
              {tabName}
            </button>
          ))}
          <div className="flex-grow border-r border-gray-700 bg-gray-700/50"></div>
        </div>
      </div>
      
      {/* Edit Modal */}
      {editingBooking && (
        <EditBookingModal 
          booking={editingBooking}
          onClose={() => setEditingBooking(null)}
          onSave={handleUpdateBooking}
        />
      )}
    </div>
  );
};

export default ConsoleMasterBookings;
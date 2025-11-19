// src/components/AssignRouteManager.tsx
import React from 'react';
import { X } from 'lucide-react';
// *** FIX: Renamed 'getRouteManagers' to 'getAssignableRouteManagers' ***
import {
  getAssignableRouteManagers,
  RouteManager,
} from '../lib/routeManagers';

interface AssignRouteManagerProps {
  isOpen: boolean;
  onClose: () => void;
  onAssign: (manager: RouteManager) => void;
  selectedMaps: Set<string>;
  selectedRoutes: Set<string>;
  assignableManagers: RouteManager[]; // Pass this in as a prop
}

const AssignRouteManager: React.FC<AssignRouteManagerProps> = ({
  isOpen,
  onClose,
  onAssign,
  selectedMaps,
  selectedRoutes,
  assignableManagers,
}) => {
  if (!isOpen) return null;

  const totalSelections = selectedMaps.size + selectedRoutes.size;
  const selectionText = [
    selectedMaps.size > 0 ? `${selectedMaps.size} maps` : '',
    selectedRoutes.size > 0 ? `${selectedRoutes.size} routes` : '',
  ]
    .filter(Boolean)
    .join(' and ');

  return (
    <div className="fixed inset-0 bg-black bg-opacity-70 flex items-center justify-center z-50 p-4">
      <div className="bg-gray-800 rounded-lg p-6 w-full max-w-sm mx-auto shadow-xl">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-semibold text-white">
            Assign Route Manager
          </h3>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-700 rounded-full text-gray-400 hover:text-white"
          >
            <X size={20} />
          </button>
        </div>
        <p className="text-sm text-gray-400 mb-4">
          Assigning {selectionText} ({totalSelections} total items) to:
        </p>
        <div className="space-y-2 max-h-60 overflow-y-auto pr-1 scrollbar-thin scrollbar-thumb-gray-600">
          {assignableManagers.map((manager) => (
            <button
              key={manager.name}
              onClick={() => onAssign(manager)}
              className="w-full text-left bg-gray-700 text-gray-300 rounded-md hover:bg-gray-600 transition-colors p-3 flex items-center gap-2"
            >
              {manager.name !== 'Unassigned' && (
                <span className="w-6 h-6 rounded-full bg-cps-blue flex-shrink-0 flex items-center justify-center text-xs font-medium text-white">
                  {manager.initials}
                </span>
              )}
              <span>{manager.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
};

export default AssignRouteManager;
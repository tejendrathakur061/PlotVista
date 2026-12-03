export const PROPERTY_TYPE_CONFIG = {
  apartment: {
    fields: [
      {
        key: 'floorNumber',
        label: 'Floor number',
        type: 'number',
        options: [],
        optional: true,
      },
      {
        key: 'totalFloors',
        label: 'Total floors',
        type: 'number',
        options: [],
        optional: true,
      },
      {
        key: 'buildingName',
        label: 'Building name',
        type: 'text',
        options: [],
        optional: true,
      },
      {
        key: 'balcony',
        label: 'Balcony',
        type: 'boolean',
        options: [],
        optional: true,
      },
    ],
  },
  house: {
    fields: [
      {
        key: 'floors',
        label: 'Floors',
        type: 'number',
        options: [],
        optional: true,
      },
      {
        key: 'lotSize',
        label: 'Lot size',
        type: 'number',
        options: [],
        optional: true,
      },
      {
        key: 'parkingSpaces',
        label: 'Parking spaces',
        type: 'number',
        options: [],
        optional: true,
      },
    ],
  },
  villa: {
    fields: [
      {
        key: 'floors',
        label: 'Floors',
        type: 'number',
        options: [],
        optional: true,
      },
      {
        key: 'privatePool',
        label: 'Private pool',
        type: 'boolean',
        options: [],
        optional: true,
      },
      {
        key: 'gardenArea',
        label: 'Garden area',
        type: 'number',
        options: [],
        optional: true,
      },
    ],
  },
  plot: {
    fields: [
      {
        key: 'zoning',
        label: 'Zoning',
        type: 'select',
        options: [
          'residential',
          'commercial',
          'agricultural',
          'industrial',
          'mixed-use',
          'other',
        ],
        optional: true,
      },
      {
        key: 'plotDimensions',
        label: 'Plot dimensions',
        type: 'text',
        options: [],
        optional: true,
      },
      {
        key: 'roadAccess',
        label: 'Road access',
        type: 'boolean',
        options: [],
        optional: true,
      },
    ],
  },
  commercial: {
    fields: [
      {
        key: 'commercialUse',
        label: 'Commercial use',
        type: 'select',
        options: [
          'office',
          'retail',
          'warehouse',
          'industrial',
          'hospitality',
          'other',
        ],
        optional: true,
      },
      {
        key: 'floor',
        label: 'Floor',
        type: 'number',
        options: [],
        optional: true,
      },
      {
        key: 'parkingSpaces',
        label: 'Parking spaces',
        type: 'number',
        options: [],
        optional: true,
      },
    ],
  },
};

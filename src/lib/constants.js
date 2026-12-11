const PEP_TECHNOLOGIES = {
  name: 'PEP TECHNOLOGIES PRIVATE LIMITED',
  addressLines: [
    '3RD FLOOR, A1 304, Kanakia Boomerang,',
    'Chandivali Road, Yadav Nagar,',
    'Mumbai Suburban, Maharashtra - 400072',
  ],
  gst: '27AAICP2804J2ZB',
  pan: 'AAICP2804J',
  state: 'Maharashtra',
};

// Key = brand name shown to creators (and written to the sheet); value = legal entity billed.
export const COMPANIES = {
  mCaffeine: PEP_TECHNOLOGIES,
  'Drip and Dip': PEP_TECHNOLOGIES,
  Hyphen: {
    name: 'KREATIVE BEAUTY PRIVATE LIMITED',
    addressLines: [
      '3RD Floor, A WING - 304, Kanakia Boomerang,',
      'Chandivali Road, Yadav Nagar,',
      'Mumbai Suburban, Maharashtra - 400072',
    ],
    gst: '27AAJCK9697FIZS',
    pan: 'AAFCT6601C',
    state: 'Maharashtra',
  },
};

export const GST_RATE = 0.18;

export const INDIAN_STATES = [
  'Andaman and Nicobar Islands', 'Andhra Pradesh', 'Arunachal Pradesh', 'Assam', 'Bihar',
  'Chandigarh', 'Chhattisgarh', 'Dadra and Nagar Haveli and Daman and Diu', 'Delhi', 'Goa',
  'Gujarat', 'Haryana', 'Himachal Pradesh', 'Jammu and Kashmir', 'Jharkhand', 'Karnataka',
  'Kerala', 'Ladakh', 'Lakshadweep', 'Madhya Pradesh', 'Maharashtra', 'Manipur', 'Meghalaya',
  'Mizoram', 'Nagaland', 'Odisha', 'Puducherry', 'Punjab', 'Rajasthan', 'Sikkim', 'Tamil Nadu',
  'Telangana', 'Tripura', 'Uttar Pradesh', 'Uttarakhand', 'West Bengal',
];

export const OTHER_SERVICE = 'Other';

export const SERVICE_OPTIONS = [
  'Instagram Reel',
  'Instagram Story',
  'Instagram Static Post',
  'Instagram Carousel',
  'YouTube Video',
  'YouTube Short',
  'Ad / Usage Rights',
  'Whitelisting / Partnership Ads',
  OTHER_SERVICE,
];

export const newServiceItem = () => ({ service: 'Instagram Reel', qty: '1', rate: '', details: '' });

export const itemsSubtotal = (items) =>
  items.reduce((sum, it) => sum + (Number(it.qty) || 0) * (Number(it.rate) || 0), 0);

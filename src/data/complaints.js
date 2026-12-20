// Districts, grievance categories, and initial demo complaints shown in the 1905 Grievance section.

export const UTTARAKHAND_DISTRICTS = [
  'Almora',
  'Bageshwar',
  'Chamoli',
  'Champawat',
  'Dehradun',
  'Haridwar',
  'Nainital',
  'Pauri Garhwal',
  'Pithoragarh',
  'Rudraprayag',
  'Tehri Garhwal',
  'Udham Singh Nagar',
  'Uttarkashi',
];

export const GRIEVANCE_CATEGORIES = [
  { id: 'electricity', label: 'Electricity & Power Supply (UPCL)', department: 'Uttarakhand Power Corporation Ltd.' },
  { id: 'water', label: 'Drinking Water & Pipeline (Jal Sansthan)', department: 'Uttarakhand Jal Sansthan' },
  { id: 'roads', label: 'Hill Roads, Landslides & PWD', department: 'Public Works Department (PWD)' },
  { id: 'revenue', label: 'Revenue, Bhulekh & Certificates', department: 'Revenue Department / Apuni Sarkar' },
  { id: 'ration', label: 'Ration Card & Food Supply (FCS)', department: 'Food, Civil Supplies & Consumer Affairs' },
  { id: 'pension', label: 'Social Welfare & Pensions (SSP)', department: 'Social Welfare Department' },
  { id: 'health', label: 'Healthcare & Ayushman Card', department: 'Medical Health & Family Welfare' },
  { id: 'police', label: 'Public Safety & Police Assistance', department: 'Uttarakhand Police' },
];

// Stage numbers: 1 = Registered, 2 = Assigned to Dept, 3 = Field Verification, 4 = Resolved
export const INITIAL_COMPLAINTS = [
  {
    id: 'UK-1905-2026-1001',
    district: 'Uttarkashi',
    category: 'Drinking Water & Pipeline (Jal Sansthan)',
    department: 'Uttarakhand Jal Sansthan',
    citizenName: 'Ramesh Singh Negi',
    mobile: '9876543210',
    address: 'Ward 4, Gyansu, Uttarkashi',
    subject: 'Low drinking water pressure in Gyansu upper lane for 4 days',
    description: 'Main supply valve near Gyansu primary school is leaking, causing severe low water pressure in 18 households.',
    filedDate: '18 Nov 2026',
    stage: 3,
    officerNote: 'Junior Engineer (Jal Sansthan, Uttarkashi) inspected the site on 20 Nov 2026. Replacement valve sanctioned; repair scheduled within 24 hours.',
    attachmentName: 'gyansu_pipeline_photo.jpg',
  },
  {
    id: 'UK-1905-2026-1002',
    district: 'Dehradun',
    category: 'Electricity & Power Supply (UPCL)',
    department: 'Uttarakhand Power Corporation Ltd.',
    citizenName: 'Sunita Rawat',
    mobile: '9812345678',
    address: 'Nehru Colony, Block B, Dehradun',
    subject: 'Frequent voltage fluctuation & street light pole fault',
    description: 'Transformer phase imbalance causing evening voltage drops and 3 street lights non-functional.',
    filedDate: '12 Nov 2026',
    stage: 4,
    officerNote: 'UPCL Sub-Station team balanced transformer load and replaced faulty MCB on 15 Nov 2026. Verified with citizen over phone.',
    attachmentName: null,
  },
];

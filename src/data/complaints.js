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

export const DISTRICT_HINDI = {
  Almora: 'अल्मोड़ा',
  Bageshwar: 'बागेश्वर',
  Chamoli: 'चमोली',
  Champawat: 'चम्पावत',
  Dehradun: 'देहरादून',
  Haridwar: 'हरिद्वार',
  Nainital: 'नैनीताल',
  'Pauri Garhwal': 'पौड़ी गढ़वाल',
  Pithoragarh: 'पिथौरागढ़',
  Rudraprayag: 'रुद्रप्रयाग',
  'Tehri Garhwal': 'टिहरी गढ़वाल',
  'Udham Singh Nagar': 'ऊधम सिंह नगर',
  Uttarkashi: 'उत्तरकाशी',
};

export const GRIEVANCE_CATEGORIES = [
  {
    id: 'electricity',
    label: 'Electricity & Power Supply (UPCL)',
    hindiLabel: 'बिजली एवं विद्युत आपूर्ति (UPCL)',
    department: 'Uttarakhand Power Corporation Ltd.',
    hindiDepartment: 'उत्तराखंड पावर कॉरपोरेशन लिमिटेड (UPCL)',
  },
  {
    id: 'water',
    label: 'Drinking Water & Pipeline (Jal Sansthan)',
    hindiLabel: 'पेयजल एवं पाइपलाइन (जल संस्थान)',
    department: 'Uttarakhand Jal Sansthan',
    hindiDepartment: 'उत्तराखंड जल संस्थान',
  },
  {
    id: 'roads',
    label: 'Hill Roads, Landslides & PWD',
    hindiLabel: 'पर्वतीय सड़कें, भूस्खलन एवं लोनिवि (PWD)',
    department: 'Public Works Department (PWD)',
    hindiDepartment: 'लोक निर्माण विभाग (PWD)',
  },
  {
    id: 'revenue',
    label: 'Revenue, Bhulekh & Certificates',
    hindiLabel: 'राजस्व, भूलेख एवं प्रमाण-पत्र',
    department: 'Revenue Department / Apuni Sarkar',
    hindiDepartment: 'राजस्व विभाग / अपनी सरकार',
  },
  {
    id: 'ration',
    label: 'Ration Card & Food Supply (FCS)',
    hindiLabel: 'राशन कार्ड एवं खाद्य आपूर्ति (FCS)',
    department: 'Food, Civil Supplies & Consumer Affairs',
    hindiDepartment: 'खाद्य, नागरिक आपूर्ति एवं उपभोक्ता मामले विभाग',
  },
  {
    id: 'pension',
    label: 'Social Welfare & Pensions (SSP)',
    hindiLabel: 'समाज कल्याण एवं पेंशन (SSP)',
    department: 'Social Welfare Department',
    hindiDepartment: 'समाज कल्याण विभाग',
  },
  {
    id: 'health',
    label: 'Healthcare & Ayushman Card',
    hindiLabel: 'स्वास्थ्य सेवाएं एवं आयुष्मान कार्ड',
    department: 'Medical Health & Family Welfare',
    hindiDepartment: 'चिकित्सा स्वास्थ्य एवं परिवार कल्याण विभाग',
  },
  {
    id: 'police',
    label: 'Public Safety & Police Assistance',
    hindiLabel: 'जन सुरक्षा एवं पुलिस सहायता',
    department: 'Uttarakhand Police',
    hindiDepartment: 'उत्तराखंड पुलिस',
  },
  {
    id: 'other',
    label: 'Other Citizen Help (CM Helpline 1905)',
    hindiLabel: 'अन्य नागरिक सहायता (सीएम हेल्पलाइन 1905)',
    department: 'CM Helpline 1905 Assistance Desk',
    hindiDepartment: 'सीएम हेल्पलाइन 1905 सहायता डेस्क',
  },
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
    hi: {
      subject: 'ज्ञानसू ऊपरी गली में 4 दिनों से पेयजल दबाव कम है',
      description: 'ज्ञानसू प्राथमिक विद्यालय के पास मुख्य आपूर्ति वाल्व लीक होने के कारण 18 परिवारों में पानी का दबाव अत्यंत कम हो गया है।',
      filedDate: '18 नवम्बर 2026',
      officerNote: 'कनिष्ठ अभियंता (जल संस्थान, उत्तरकाशी) ने 20 नवम्बर 2026 को स्थल निरीक्षण किया। नया वाल्व स्वीकृत हो गया है; 24 घंटे में मरम्मत निर्धारित है।',
    },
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
    hi: {
      subject: 'लगातार वोल्टेज उतार-चढ़ाव एवं स्ट्रीट लाइट खंभे में खराबी',
      description: 'ट्रांसफॉर्मर फेज असंतुलन के कारण शाम के समय वोल्टेज गिर रहा है और 3 स्ट्रीट लाइटें बंद पड़ी हैं।',
      filedDate: '12 नवम्बर 2026',
      officerNote: 'UPCL उप-केंद्र टीम ने 15 नवम्बर 2026 को ट्रांसफॉर्मर लोड संतुलित कर खराब MCB बदल दी है। फोन पर नागरिक से पुष्टि हो चुकी है।',
    },
  },
];

export const INITIAL_VOICE_DEMO_COMPLAINTS = [
  {
    id: 'UK-1905-2026-V101',
    source: 'voice',
    isDemoSample: true,
    demoAudioVariant: 'water',
    audioId: null,
    audioDurationSec: 2,
    audioMimeType: 'audio/wav',
    voiceLang: 'gar',
    categoryId: 'water',
    callbackStatus: 'pending_morning_call',
    district: 'Confirm on Call',
    category: 'Drinking Water & Pipeline (Jal Sansthan)',
    department: 'Uttarakhand Jal Sansthan',
    citizenName: 'Voice Caller (Sample)',
    mobile: '9876501234',
    address: 'To be confirmed during morning callback',
    subject: 'Voice Complaint — Water (Sample Demo)',
    description: 'Sample demo voice entry queued for morning callback between 9:00 AM and 12:00 PM. Plays a gentle chime clip for offline testing.',
    filedDate: '30 Dec 2026',
    filedAt: '2026-12-30T21:15:00+05:30',
    stage: 1,
    officerNote: 'Sample demo queued for morning callback (9:00 AM – 12:00 PM).',
    attachmentName: 'demo_water_chime.wav',
    hi: {
      subject: 'वॉइस शिकायत — पानी (सैंपल डेमो)',
      description: 'सुबह 9:00 से 12:00 बजे के कॉलबैक के लिए सैंपल डेमो वॉइस प्रविष्टि। ऑफ़लाइन जांच के लिए इसमें हल्की घंटी (टोन) की ऑडियो है।',
      filedDate: '30 दिसम्बर 2026',
      officerNote: 'सुबह कॉलबैक (9:00 – 12:00) हेतु सैंपल डेमो सूची में।',
    },
  },
  {
    id: 'UK-1905-2026-V102',
    source: 'voice',
    isDemoSample: true,
    demoAudioVariant: 'electricity',
    audioId: null,
    audioDurationSec: 3,
    audioMimeType: 'audio/wav',
    voiceLang: 'hi',
    categoryId: 'electricity',
    callbackStatus: 'pending_morning_call',
    district: 'Confirm on Call',
    category: 'Electricity & Power Supply (UPCL)',
    department: 'Uttarakhand Power Corporation Ltd.',
    citizenName: 'Voice Caller (Sample)',
    mobile: '9412005678',
    address: 'To be confirmed during morning callback',
    subject: 'Voice Complaint — Electricity (Sample Demo)',
    description: 'Sample demo voice entry queued for morning callback between 9:00 AM and 12:00 PM. Plays a gentle chime clip for offline testing.',
    filedDate: '30 Dec 2026',
    filedAt: '2026-12-30T22:05:00+05:30',
    stage: 1,
    officerNote: 'Sample demo queued for morning callback (9:00 AM – 12:00 PM).',
    attachmentName: 'demo_electricity_chime.wav',
    hi: {
      subject: 'वॉइस शिकायत — बिजली (सैंपल डेमो)',
      description: 'सुबह 9:00 से 12:00 बजे के कॉलबैक के लिए सैंपल डेमो वॉइस प्रविष्टि। ऑफ़लाइन जांच के लिए इसमें हल्की घंटी (टोन) की ऑडियो है।',
      filedDate: '30 दिसम्बर 2026',
      officerNote: 'सुबह कॉलबैक (9:00 – 12:00) हेतु सैंपल डेमो सूची में।',
    },
  },
];

export function getDistrictDisplay(district, isDevanagari) {
  if (district === 'Confirm on Call') {
    return isDevanagari ? 'कॉल पर पुष्टि करें' : 'Confirm on morning call';
  }
  return isDevanagari ? DISTRICT_HINDI[district] || district : district;
}

export function getDepartmentDisplay(department, isDevanagari) {
  if (!isDevanagari) return department;
  const matched = GRIEVANCE_CATEGORIES.find((cat) => cat.department === department);
  return matched ? matched.hindiDepartment : department;
}

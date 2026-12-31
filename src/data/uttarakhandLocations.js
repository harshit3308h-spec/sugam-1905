// Representative Blocks / Tehsils for all 13 Uttarakhand districts plus category SLA helpers.
// Note: To reach full production coverage, replace/expand with the official 95-block & ULB LGD directory from ITDA.

export const DISTRICT_BLOCKS = {
  Almora: [
    { id: 'almora-sadar', en: 'Hawalbagh / Almora Sadar', hi: 'हवालबाग / अल्मोड़ा सदर' },
    { id: 'ranikhet', en: 'Ranikhet / Tarikhet', hi: 'रानीखेत / ताड़ीखेत' },
    { id: 'dwara', en: 'Dwarahat', hi: 'द्वाराहाट' },
    { id: 'someshwar', en: 'Takula / Someshwar', hi: 'ताकुला / सोमेश्वर' },
    { id: 'bhikiyasain', en: 'Bhikiyasain', hi: 'भिकियासैंण' },
  ],
  Bageshwar: [
    { id: 'bageshwar', en: 'Bageshwar Sadar', hi: 'बागेश्वर सदर' },
    { id: 'garur', en: 'Garur', hi: 'गरुड़' },
    { id: 'kapkot', en: 'Kapkot', hi: 'कपकोट' },
  ],
  Chamoli: [
    { id: 'gopeshwar', en: 'Dasholi / Gopeshwar', hi: 'दशोली / गोपेश्वर' },
    { id: 'joshimath', en: 'Joshimath', hi: 'जोशीमठ' },
    { id: 'karnaprayag', en: 'Karnaprayag', hi: 'कर्णप्रयाग' },
    { id: 'tharali', en: 'Tharali', hi: 'थराली' },
    { id: 'gairsain', en: 'Gairsain', hi: 'गैरसैंण' },
  ],
  Champawat: [
    { id: 'champawat', en: 'Champawat Sadar', hi: 'चम्पावत सदर' },
    { id: 'lohaghat', en: 'Lohaghat', hi: 'लोहाघाट' },
    { id: 'tanakpur', en: 'Purnagiri / Tanakpur', hi: 'पूर्णागिरि / टनकपुर' },
    { id: 'pati', en: 'Pati', hi: 'पाटी' },
  ],
  Dehradun: [
    { id: 'raipur', en: 'Raipur (Dehradun City)', hi: 'रायपुर (देहरादून नगर)' },
    { id: 'doiawala', en: 'Doiwala', hi: 'डोईवाला' },
    { id: 'vikasnagar', en: 'Vikasnagar', hi: 'विकासनगर' },
    { id: 'chakrata', en: 'Chakrata', hi: 'चकराता' },
    { id: 'kalsi', en: 'Kalsi', hi: 'कालसी' },
    { id: 'sahaspur', en: 'Sahaspur', hi: 'सहसपुर' },
  ],
  Haridwar: [
    { id: 'bahadrabad', en: 'Bahadrabad / Haridwar', hi: 'बहादराबाद / हरिद्वार' },
    { id: 'roorkee', en: 'Roorkee', hi: 'रुड़की' },
    { id: 'laksar', en: 'Laksar', hi: 'लक्सर' },
    { id: 'bhagwanpur', en: 'Bhagwanpur', hi: 'भगवानपुर' },
    { id: 'narsan', en: 'Narsan', hi: 'नारसन' },
  ],
  Nainital: [
    { id: 'haldwani', en: 'Haldwani', hi: 'हल्द्वानी' },
    { id: 'bhimtal', en: 'Bhimtal / Nainital', hi: 'भीमताल / नैनीताल' },
    { id: 'ramnagar', en: 'Ramnagar', hi: 'रामनगर' },
    { id: 'ramgarh', en: 'Ramgarh', hi: 'रामगढ़' },
    { id: 'kotabagh', en: 'Kotabagh', hi: 'कोटाबाग' },
  ],
  'Pauri Garhwal': [
    { id: 'pauri', en: 'Pauri', hi: 'पौड़ी' },
    { id: 'kotdwar', en: 'Dugadda / Kotdwar', hi: 'दुगड्डा / कोटद्वार' },
    { id: 'srinagar', en: 'Khirsu / Srinagar', hi: 'खिर्सू / श्रीनगर' },
    { id: 'lansdowne', en: 'Jaiharikhal / Lansdowne', hi: 'जयहरीखाल / लैंसडाउन' },
    { id: 'thalisain', en: 'Thalisain', hi: 'थलीसैंण' },
  ],
  Pithoragarh: [
    { id: 'pithoragarh', en: 'Bin / Pithoragarh', hi: 'बिण / पिथौरागढ़' },
    { id: 'dharchula', en: 'Dharchula', hi: 'धारचूला' },
    { id: 'munsyari', en: 'Munsyari', hi: 'मुनस्यारी' },
    { id: 'gangolihat', en: 'Gangolihat', hi: 'गंगोलीहाट' },
    { id: 'didihat', en: 'Didihat', hi: 'डीडीहाट' },
  ],
  Rudraprayag: [
    { id: 'augustmuni', en: 'Augustmuni / Rudraprayag', hi: 'अगस्त्यमुनि / रुद्रप्रयाग' },
    { id: 'ukhimath', en: 'Ukhimath', hi: 'ऊखीमठ' },
    { id: 'jakholi', en: 'Jakholi', hi: 'जखोली' },
  ],
  'Tehri Garhwal': [
    { id: 'chamba', en: 'Chamba / New Tehri', hi: 'चम्बा / नई टिहरी' },
    { id: 'narendranagar', en: 'Narendranagar', hi: 'नरेन्द्रनगर' },
    { id: 'devprayag', en: 'Devprayag', hi: 'देवप्रयाग' },
    { id: 'ghanshali', en: 'Bhilangana / Ghanshali', hi: 'भिलंगना / घनसाली' },
    { id: 'pratapnagar', en: 'Pratapnagar', hi: 'प्रतापनगर' },
  ],
  'Udham Singh Nagar': [
    { id: 'rudrapur', en: 'Rudrapur', hi: 'रुद्रपुर' },
    { id: 'kashipur', en: 'Kashipur', hi: 'काशीपुर' },
    { id: 'khatima', en: 'Khatima', hi: 'खटीमा' },
    { id: 'sitarganj', en: 'Sitarganj', hi: 'सितारगंज' },
    { id: 'bazpur', en: 'Bazpur', hi: 'बाजपुर' },
  ],
  // Complete official 6 development blocks for Uttarkashi pilot district
  Uttarkashi: [
    { id: 'bhatwari', en: 'Bhatwari', hi: 'भटवाड़ी' },
    { id: 'dunda', en: 'Dunda', hi: 'डुंडा' },
    { id: 'chinyalisaur', en: 'Chinyalisaur', hi: 'चिन्यालीसौड़' },
    { id: 'naugaon', en: 'Naugaon', hi: 'नौगांव' },
    { id: 'purola', en: 'Purola', hi: 'पुरोला' },
    { id: 'mori', en: 'Mori', hi: 'मोरी' },
  ],
};

export const CATEGORY_SLA_DAYS = {
  electricity: 2,
  water: 2,
  roads: 7,
  revenue: 15,
  ration: 7,
  pension: 15,
  health: 3,
  police: 3,
  other: 7,
};

export function getBlocksForDistrict(district) {
  return DISTRICT_BLOCKS[district] || [];
}

export function getBlockDisplay(district, blockIdOrName, isDevanagari) {
  if (!blockIdOrName) return '';
  const list = getBlocksForDistrict(district);
  const found = list.find((b) => b.id === blockIdOrName || b.en === blockIdOrName);
  if (!found) return blockIdOrName;
  return isDevanagari ? found.hi : found.en;
}

export function computeSlaDueAt(categoryId = 'other', fromDate = new Date()) {
  const days = CATEGORY_SLA_DAYS[categoryId] || 7;
  const due = new Date(fromDate.getTime() + days * 24 * 60 * 60 * 1000);
  return due.toISOString();
}

export function getSlaStatus(slaDueAt, stage = 1, now = new Date()) {
  if (stage === 4) {
    return { state: 'resolved', daysDelta: 0 };
  }
  if (!slaDueAt) {
    return { state: 'none', daysDelta: 0 };
  }
  const dueMs = new Date(slaDueAt).getTime();
  if (!Number.isFinite(dueMs)) {
    return { state: 'none', daysDelta: 0 };
  }
  const diffMs = dueMs - now.getTime();
  const daysDelta = Math.ceil(Math.abs(diffMs) / (24 * 60 * 60 * 1000));
  if (diffMs < 0) {
    return { state: 'overdue', daysDelta: Math.max(1, daysDelta) };
  }
  if (diffMs <= 24 * 60 * 60 * 1000) {
    return { state: 'due_soon', daysDelta: Math.max(0, Math.round(diffMs / (60 * 60 * 1000))) };
  }
  return { state: 'on_track', daysDelta: Math.max(1, daysDelta) };
}

export function isValidPincode(pin = '') {
  const trimmed = String(pin || '').trim();
  return trimmed === '' || /^\d{6}$/.test(trimmed);
}

export const ESCALATION_ORDER = ['L1', 'L2', 'L3', 'L4'];

export function nextEscalationLevel(current = 'L1') {
  const idx = ESCALATION_ORDER.indexOf(current);
  if (idx === -1) return 'L2';
  return ESCALATION_ORDER[Math.min(ESCALATION_ORDER.length - 1, idx + 1)];
}

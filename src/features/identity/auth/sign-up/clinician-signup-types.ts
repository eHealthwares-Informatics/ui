export type UploadedCertificate = {
  id: string;
  certificateType: string;
  speciality: string;
  yearsOfService: string;
  yearOfCertification: string;
  fileName: string;
  fileSize: number;
  fileType: string;
};

export type FacilitySource = 'concepts' | 'manual';

export type SelectedFacility = {
  id: string;
  name: string;
  type: string;
  country: string;
  state: string;
  address?: string;
  source: FacilitySource;
  externalId?: string;
};

export type PayoutMethod = 'bank' | 'palmpay';
export type BillingPlanId = 'essential' | 'professional' | 'clinic';
export type BillingCycle = 'monthly' | 'annual';

export type EngagementOptions = {
  chat: boolean;
  voice: boolean;
  video: boolean;
  homeVisits: boolean;
  followUps: boolean;
  aiHandoff: boolean;
};

export type ClinicianSignupData = {
  // Step 1 — Account Basics
  fullName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  agreeTerms: boolean;

  // Step 2 — Professional Credentials
  qualification: string;
  licenceNumber: string;
  issuingAuthority: string;
  otherAuthority: string;
  certificates: UploadedCertificate[];

  // Step 3 — Location & Facilities
  countriesOfPractice: string[];
  countriesOfResidence: string[];
  countriesOfLicence: string[];
  facilities: SelectedFacility[];

  // Step 4 — Schedule & Availability
  workingDays: string[];
  startTime: string;
  endTime: string;
  slotDuration: string;
  timezone: string;
  urgentConsults: boolean;

  // Step 5 — Payment Details
  payoutMethod: PayoutMethod;
  accountName: string;
  bankName: string;
  accountNumber: string;
  palmPayPhone: string;
  payoutFrequency: string;

  // Step 6 — Billing Plan
  billingPlan: BillingPlanId;
  billingCycle: BillingCycle;
  consultationFee: string;
  offersFreeInitialConsultation: boolean;

  // Step 7 — Engagement Options
  engagement: EngagementOptions;
};

export type StepErrors = Partial<Record<string, string>>;

export const CLINICIAN_STEPS = [
  {
    id: 'account',
    title: 'Account Basics',
    description: 'Your personal details',
    heading: 'Account Basics',
    intro: 'Tell us who you are and how patients and the care team can reach you.',
  },
  {
    id: 'credentials',
    title: 'Professional Credentials',
    description: 'Certifications and licence',
    heading: 'Professional Credentials',
    intro: 'Tell us about your qualifications, certifications and professional licence.',
  },
  {
    id: 'location',
    title: 'Location & Facilities',
    description: 'Countries and facilities',
    heading: 'Location & Facilities',
    intro:
      'Choose the countries where you practise, live and are licensed, and pick or add the facilities in your area.',
  },
  {
    id: 'schedule',
    title: 'Schedule & Availability',
    description: 'Your working hours',
    heading: 'Schedule & Availability',
    intro: 'Set the days and hours you are available for consultations.',
  },
  {
    id: 'payment',
    title: 'Payment Details',
    description: 'How you get paid',
    heading: 'Payment Details',
    intro: 'Choose how you would like to receive your consultation payouts.',
  },
  {
    id: 'billing',
    title: 'Billing Plan',
    description: 'Your pricing model',
    heading: 'Billing Plan',
    intro: 'Pick the plan that matches the way you practise.',
  },
  {
    id: 'engagement',
    title: 'Engagement Options',
    description: 'Enhance patient interaction',
    heading: 'Engagement Options',
    intro: 'Choose how you want to engage with patients on MyAIha.',
  },
] as const;

export const COUNTRIES = [
  { value: 'NG', label: 'Nigeria' },
  { value: 'GB', label: 'United Kingdom' },
  { value: 'ZA', label: 'South Africa' },
  { value: 'KE', label: 'Kenya' },
  { value: 'ZW', label: 'Zimbabwe' },
  { value: 'GH', label: 'Ghana' },
  { value: 'EG', label: 'Egypt' },
  { value: 'ZM', label: 'Zambia' },
  { value: 'LR', label: 'Liberia' },
  { value: 'UG', label: 'Uganda' },
];

export type Option = { value: string; label: string };

function states(entries: Array<[string, string]>): Option[] {
  return entries.map(([value, label]) => ({ value, label }));
}

export const COUNTRY_STATES: Record<string, Option[]> = {
  NG: states([
    ['101', 'Abia'],
    ['102', 'Adamawa'],
    ['103', 'Akwa-Ibom'],
    ['104', 'Anambra'],
    ['105', 'Bauchi'],
    ['106', 'Bayelsa'],
    ['107', 'Benue'],
    ['108', 'Borno'],
    ['109', 'Cross River'],
    ['110', 'Delta'],
    ['111', 'Ebonyi'],
    ['112', 'Edo'],
    ['113', 'Ekiti'],
    ['114', 'Enugu'],
    ['115', 'Gombe'],
    ['116', 'Imo'],
    ['117', 'Jigawa'],
    ['118', 'Kaduna'],
    ['119', 'Kano'],
    ['120', 'Katsina'],
    ['121', 'Kebbi'],
    ['122', 'Kogi'],
    ['123', 'Kwara'],
    ['124', 'Lagos'],
    ['125', 'Nasarawa'],
    ['126', 'Niger'],
    ['127', 'Ogun'],
    ['128', 'Ondo'],
    ['129', 'Osun'],
    ['130', 'Oyo'],
    ['131', 'Plateau'],
    ['132', 'Rivers'],
    ['133', 'Sokoto'],
    ['134', 'Taraba'],
    ['135', 'Yobe'],
    ['136', 'Zamfara'],
    ['137', 'FCT - Abuja'],
  ]),
  GB: states([
    ['GB-ENG', 'England'],
    ['GB-SCT', 'Scotland'],
    ['GB-WLS', 'Wales'],
    ['GB-NIR', 'Northern Ireland'],
  ]),
  ZA: states([
    ['ZA-EC', 'Eastern Cape'],
    ['ZA-FS', 'Free State'],
    ['ZA-GP', 'Gauteng'],
    ['ZA-KZN', 'KwaZulu-Natal'],
    ['ZA-LP', 'Limpopo'],
    ['ZA-MP', 'Mpumalanga'],
    ['ZA-NW', 'North West'],
    ['ZA-NC', 'Northern Cape'],
    ['ZA-WC', 'Western Cape'],
  ]),
  KE: states([
    ['KE-01', 'Mombasa'],
    ['KE-02', 'Kwale'],
    ['KE-03', 'Kilifi'],
    ['KE-04', 'Tana River'],
    ['KE-05', 'Lamu'],
    ['KE-06', 'Taita-Taveta'],
    ['KE-07', 'Garissa'],
    ['KE-08', 'Wajir'],
    ['KE-09', 'Mandera'],
    ['KE-10', 'Marsabit'],
    ['KE-11', 'Isiolo'],
    ['KE-12', 'Meru'],
    ['KE-13', 'Tharaka-Nithi'],
    ['KE-14', 'Embu'],
    ['KE-15', 'Kitui'],
    ['KE-16', 'Machakos'],
    ['KE-17', 'Makueni'],
    ['KE-18', 'Nyandarua'],
    ['KE-19', 'Nyeri'],
    ['KE-20', 'Kirinyaga'],
    ['KE-21', "Murang'a"],
    ['KE-22', 'Kiambu'],
    ['KE-23', 'Turkana'],
    ['KE-24', 'West Pokot'],
    ['KE-25', 'Samburu'],
    ['KE-26', 'Trans Nzoia'],
    ['KE-27', 'Uasin Gishu'],
    ['KE-28', 'Elgeyo-Marakwet'],
    ['KE-29', 'Nandi'],
    ['KE-30', 'Baringo'],
    ['KE-31', 'Laikipia'],
    ['KE-32', 'Nakuru'],
    ['KE-33', 'Narok'],
    ['KE-34', 'Kajiado'],
    ['KE-35', 'Kericho'],
    ['KE-36', 'Bomet'],
    ['KE-37', 'Kakamega'],
    ['KE-38', 'Vihiga'],
    ['KE-39', 'Bungoma'],
    ['KE-40', 'Busia'],
    ['KE-41', 'Siaya'],
    ['KE-42', 'Kisumu'],
    ['KE-43', 'Homa Bay'],
    ['KE-44', 'Migori'],
    ['KE-45', 'Kisii'],
    ['KE-46', 'Nyamira'],
    ['KE-47', 'Nairobi City'],
  ]),
  ZW: states([
    ['ZW-BU', 'Bulawayo'],
    ['ZW-HA', 'Harare'],
    ['ZW-MA', 'Manicaland'],
    ['ZW-MC', 'Mashonaland Central'],
    ['ZW-ME', 'Mashonaland East'],
    ['ZW-MW', 'Mashonaland West'],
    ['ZW-MV', 'Masvingo'],
    ['ZW-MN', 'Matabeleland North'],
    ['ZW-MS', 'Matabeleland South'],
    ['ZW-MI', 'Midlands'],
  ]),
  GH: states([
    ['GH-AF', 'Ahafo'],
    ['GH-AH', 'Ashanti'],
    ['GH-BO', 'Bono'],
    ['GH-BE', 'Bono East'],
    ['GH-CP', 'Central'],
    ['GH-EP', 'Eastern'],
    ['GH-AA', 'Greater Accra'],
    ['GH-NE', 'North East'],
    ['GH-NP', 'Northern'],
    ['GH-OT', 'Oti'],
    ['GH-SV', 'Savannah'],
    ['GH-UE', 'Upper East'],
    ['GH-UW', 'Upper West'],
    ['GH-TV', 'Volta'],
    ['GH-WP', 'Western'],
    ['GH-WN', 'Western North'],
  ]),
  EG: states([
    ['EG-ALX', 'Alexandria'],
    ['EG-ASN', 'Aswan'],
    ['EG-AST', 'Asyut'],
    ['EG-BH', 'Beheira'],
    ['EG-BNS', 'Beni Suef'],
    ['EG-C', 'Cairo'],
    ['EG-DK', 'Dakahlia'],
    ['EG-DT', 'Damietta'],
    ['EG-FYM', 'Faiyum'],
    ['EG-GH', 'Gharbia'],
    ['EG-GZ', 'Giza'],
    ['EG-IS', 'Ismailia'],
    ['EG-KFS', 'Kafr El Sheikh'],
    ['EG-LX', 'Luxor'],
    ['EG-MT', 'Matrouh'],
    ['EG-MN', 'Minya'],
    ['EG-MNF', 'Monufia'],
    ['EG-WAD', 'New Valley'],
    ['EG-SIN', 'North Sinai'],
    ['EG-PTS', 'Port Said'],
    ['EG-KB', 'Qalyubia'],
    ['EG-KN', 'Qena'],
    ['EG-BA', 'Red Sea'],
    ['EG-SHR', 'Sharqia'],
    ['EG-SHG', 'Sohag'],
    ['EG-JS', 'South Sinai'],
    ['EG-SUZ', 'Suez'],
  ]),
  ZM: states([
    ['ZM-CE', 'Central'],
    ['ZM-CO', 'Copperbelt'],
    ['ZM-EP', 'Eastern'],
    ['ZM-LP', 'Luapula'],
    ['ZM-LS', 'Lusaka'],
    ['ZM-MU', 'Muchinga'],
    ['ZM-NP', 'Northern'],
    ['ZM-NW', 'North-Western'],
    ['ZM-SP', 'Southern'],
    ['ZM-WP', 'Western'],
  ]),
  LR: states([
    ['LR-BM', 'Bomi'],
    ['LR-BG', 'Bong'],
    ['LR-GP', 'Gbarpolu'],
    ['LR-GB', 'Grand Bassa'],
    ['LR-CM', 'Grand Cape Mount'],
    ['LR-GG', 'Grand Gedeh'],
    ['LR-GK', 'Grand Kru'],
    ['LR-LO', 'Lofa'],
    ['LR-MG', 'Margibi'],
    ['LR-MY', 'Maryland'],
    ['LR-MO', 'Montserrado'],
    ['LR-NI', 'Nimba'],
    ['LR-RI', 'River Cess'],
    ['LR-RG', 'River Gee'],
    ['LR-SI', 'Sinoe'],
  ]),
  UG: states([
    ['UG-C', 'Central'],
    ['UG-E', 'Eastern'],
    ['UG-N', 'Northern'],
    ['UG-W', 'Western'],
  ]),
};

export function countryLabel(code: string): string {
  return COUNTRIES.find((country) => country.value === code)?.label ?? code;
}

export function countryCodeForLabel(label: string): string {
  return COUNTRIES.find((country) => country.label === label)?.value ?? label;
}

export const NIGERIAN_STATES = COUNTRY_STATES.NG;

export const AUTHORITIES = [
  { value: 'mdcn', label: 'Medical and Dental Council of Nigeria (MDCN)' },
  { value: 'nmc', label: 'Nursing and Midwifery Council of Nigeria' },
  { value: 'pcn', label: 'Pharmacy Council of Nigeria' },
  { value: 'mlscn', label: 'Medical Laboratory Science Council of Nigeria' },
  { value: 'gmc', label: 'General Medical Council (United Kingdom)' },
  { value: 'nmc-uk', label: 'Nursing and Midwifery Council (United Kingdom)' },
  { value: 'gphc', label: 'General Pharmaceutical Council (United Kingdom)' },
  { value: 'hcpc', label: 'Health and Care Professions Council (United Kingdom)' },
  { value: 'hpcsa', label: 'Health Professions Council of South Africa (HPCSA)' },
  { value: 'sanc', label: 'South African Nursing Council (SANC)' },
  { value: 'sapc', label: 'South African Pharmacy Council (SAPC)' },
  { value: 'kmpdc', label: 'Kenya Medical Practitioners and Dentists Council (KMPDC)' },
  { value: 'nck', label: 'Nursing Council of Kenya (NCK)' },
  { value: 'ppb', label: 'Pharmacy and Poisons Board (Kenya)' },
  { value: 'mdpcz', label: 'Medical and Dental Practitioners Council of Zimbabwe' },
  { value: 'ncz', label: 'Nurses Council of Zimbabwe' },
  { value: 'pcaz', label: 'Pharmacists Council of Zimbabwe' },
  { value: 'mdc-gh', label: 'Medical and Dental Council (Ghana)' },
  { value: 'nmc-gh', label: 'Nursing and Midwifery Council (Ghana)' },
  { value: 'pc-gh', label: 'Pharmacy Council (Ghana)' },
  { value: 'ems', label: 'Egyptian Medical Syndicate' },
  { value: 'enhc', label: 'Egyptian Nursing and Health Care Council' },
  { value: 'hpcza', label: 'Health Professions Council of Zambia (HPCZa)' },
  { value: 'gnc', label: 'General Nursing Council of Zambia' },
  { value: 'pcz', label: 'Pharmacy Council of Zambia' },
  { value: 'lmb', label: 'Liberia Medical and Dental Board' },
  { value: 'lnb', label: 'Liberia Board of Nursing' },
  { value: 'umc', label: 'Uganda Medical and Dental Practitioners Council' },
  { value: 'unc', label: 'Uganda Nurses and Midwives Council' },
  { value: 'pcu', label: 'Pharmaceutical Society of Uganda' },
  { value: 'other', label: 'Other' },
];

export const CERTIFICATE_TYPES: Array<{ value: string; label: string; group: string }> = [
  { value: 'bsc', label: 'BSc', group: 'Academic qualifications' },
  { value: 'masters', label: 'Masters', group: 'Academic qualifications' },
  { value: 'phd', label: 'PhD', group: 'Academic qualifications' },
  { value: 'diploma', label: 'Diploma', group: 'Academic qualifications' },

  { value: 'ng-mbbs', label: 'Nigeria — MBBS', group: 'Country-specific certifications' },
  { value: 'ng-bds', label: 'Nigeria — BDS', group: 'Country-specific certifications' },
  { value: 'ng-rn', label: 'Nigeria — RN', group: 'Country-specific certifications' },
  { value: 'ng-rm', label: 'Nigeria — RM', group: 'Country-specific certifications' },
  { value: 'ng-pharmd', label: 'Nigeria — PharmD', group: 'Country-specific certifications' },
  { value: 'ng-fwacp', label: 'Nigeria — FWACP', group: 'Country-specific certifications' },
  { value: 'ng-fmcp', label: 'Nigeria — FMCP', group: 'Country-specific certifications' },

  { value: 'uk-mbchb', label: 'United Kingdom — MBChB', group: 'Country-specific certifications' },
  { value: 'uk-mrcp', label: 'United Kingdom — MRCP', group: 'Country-specific certifications' },
  { value: 'uk-mrcs', label: 'United Kingdom — MRCS', group: 'Country-specific certifications' },
  { value: 'uk-mrcgp', label: 'United Kingdom — MRCGP', group: 'Country-specific certifications' },
  { value: 'uk-frcp', label: 'United Kingdom — FRCP', group: 'Country-specific certifications' },

  { value: 'za-mmed', label: 'South Africa — MMed', group: 'Country-specific certifications' },
  { value: 'za-fcpsa', label: 'South Africa — FCPSA', group: 'Country-specific certifications' },
  {
    value: 'za-fcp-sa',
    label: 'South Africa — FCP (SA)',
    group: 'Country-specific certifications',
  },

  { value: 'ke-mbchb', label: 'Kenya — MBChB', group: 'Country-specific certifications' },
  { value: 'ke-mmed', label: 'Kenya — MMed', group: 'Country-specific certifications' },

  { value: 'zw-mbchb', label: 'Zimbabwe — MBChB', group: 'Country-specific certifications' },
  { value: 'zw-mmed', label: 'Zimbabwe — MMed', group: 'Country-specific certifications' },

  { value: 'gh-mbchb', label: 'Ghana — MBChB', group: 'Country-specific certifications' },
  { value: 'gh-mgcp', label: 'Ghana — MGCP', group: 'Country-specific certifications' },

  { value: 'eg-mbbch', label: 'Egypt — MBBCh', group: 'Country-specific certifications' },
  { value: 'eg-msc', label: 'Egypt — MSc', group: 'Country-specific certifications' },
  { value: 'eg-md', label: 'Egypt — MD', group: 'Country-specific certifications' },

  { value: 'zm-mbchb', label: 'Zambia — MBChB', group: 'Country-specific certifications' },
  { value: 'zm-mmed', label: 'Zambia — MMed', group: 'Country-specific certifications' },

  { value: 'lr-md', label: 'Liberia — MD', group: 'Country-specific certifications' },

  { value: 'ug-mbchb', label: 'Uganda — MBChB', group: 'Country-specific certifications' },
  { value: 'ug-mmed', label: 'Uganda — MMed', group: 'Country-specific certifications' },

  { value: 'other', label: 'Other', group: 'Other' },
];

export const CERTIFICATE_TYPE_GROUPS = (() => {
  const groups = new Map<string, Option[]>();
  for (const type of CERTIFICATE_TYPES) {
    const items = groups.get(type.group) ?? [];
    items.push({ value: type.value, label: type.label });
    groups.set(type.group, items);
  }
  return Array.from(groups.entries()).map(([group, items]) => ({ group, items }));
})();

export function certificateTypeLabel(value: string): string {
  return CERTIFICATE_TYPES.find((type) => type.value === value)?.label ?? value;
}

export const FACILITY_TYPES = [
  { value: 'clinic', label: 'Clinic' },
  { value: 'hospital', label: 'Hospital' },
  { value: 'diagnostic', label: 'Laboratory / Diagnostic Centre' },
  { value: 'pharmacy', label: 'Pharmacy' },
  { value: 'telehealth', label: 'Telehealth only' },
  { value: 'other', label: 'Other' },
];

export const NIGERIAN_BANKS = [
  'Access Bank',
  'Ecobank',
  'Fidelity Bank',
  'First Bank of Nigeria',
  'First City Monument Bank (FCMB)',
  'Guaranty Trust Bank (GTBank)',
  'Keystone Bank',
  'Polaris Bank',
  'Stanbic IBTC Bank',
  'Sterling Bank',
  'Union Bank',
  'United Bank for Africa (UBA)',
  'Unity Bank',
  'Wema Bank',
  'Zenith Bank',
  'Other',
].map((bank) => ({ value: bank, label: bank }));

export const WORKING_DAYS = [
  { value: 'mon', label: 'Mon' },
  { value: 'tue', label: 'Tue' },
  { value: 'wed', label: 'Wed' },
  { value: 'thu', label: 'Thu' },
  { value: 'fri', label: 'Fri' },
  { value: 'sat', label: 'Sat' },
  { value: 'sun', label: 'Sun' },
];

export const TIME_SLOTS = Array.from({ length: 29 }, (_, index) => {
  const totalMinutes = 7 * 60 + index * 30;
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  const value = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
  return { value, label: value };
});

export const SLOT_DURATIONS = [
  { value: '15', label: '15 minutes' },
  { value: '20', label: '20 minutes' },
  { value: '30', label: '30 minutes' },
  { value: '45', label: '45 minutes' },
  { value: '60', label: '60 minutes' },
];

export const TIMEZONES = [
  { value: 'Africa/Lagos', label: 'West Africa Time (Lagos, GMT+1)' },
  { value: 'Africa/Accra', label: 'Greenwich Mean Time (Accra, GMT+0)' },
  { value: 'Africa/Nairobi', label: 'East Africa Time (Nairobi, GMT+3)' },
  { value: 'Africa/Johannesburg', label: 'South Africa Standard Time (GMT+2)' },
  { value: 'Africa/Cairo', label: 'Eastern European Time (Cairo, GMT+2)' },
  { value: 'Africa/Harare', label: 'Central Africa Time (Harare, GMT+2)' },
  { value: 'Africa/Lusaka', label: 'Central Africa Time (Lusaka, GMT+2)' },
  { value: 'Africa/Monrovia', label: 'Greenwich Mean Time (Monrovia, GMT+0)' },
  { value: 'Africa/Kampala', label: 'East Africa Time (Kampala, GMT+3)' },
  { value: 'Europe/London', label: 'London (GMT/BST)' },
  { value: 'America/New_York', label: 'New York (EST/EDT)' },
  { value: 'UTC', label: 'UTC' },
];

export const PAYOUT_FREQUENCIES = [
  { value: 'weekly', label: 'Weekly' },
  { value: 'biweekly', label: 'Every two weeks' },
  { value: 'monthly', label: 'Monthly' },
];

export const BILLING_PLANS: Array<{
  id: BillingPlanId;
  name: string;
  monthlyPrice: number;
  tagline: string;
  features: string[];
  popular?: boolean;
}> = [
  {
    id: 'essential',
    name: 'Essential',
    monthlyPrice: 0,
    tagline: 'For clinicians getting started with digital consultations',
    features: [
      'Clinician profile & directory listing',
      'In-app patient messaging',
      'Appointment scheduling',
      'Standard payout schedule',
    ],
  },
  {
    id: 'professional',
    name: 'Professional',
    monthlyPrice: 15000,
    tagline: 'For independent clinicians growing a practice',
    features: [
      'Everything in Essential',
      'Video & voice consultations',
      'E-prescriptions and lab orders',
      'Priority directory placement',
      'Lower platform commission',
    ],
    popular: true,
  },
  {
    id: 'clinic',
    name: 'Clinic',
    monthlyPrice: 45000,
    tagline: 'For teams and multi-provider facilities',
    features: [
      'Everything in Professional',
      'Up to 10 provider seats',
      'Facility analytics dashboard',
      'Custom engagement workflows',
      'Dedicated onboarding support',
    ],
  },
];

export const ENGAGEMENT_OPTIONS: Array<{
  key: keyof EngagementOptions;
  title: string;
  description: string;
}> = [
  {
    key: 'chat',
    title: 'In-app chat',
    description: 'Answer patient questions and follow-ups asynchronously.',
  },
  {
    key: 'voice',
    title: 'Voice calls',
    description: 'Offer scheduled telephone consultations.',
  },
  {
    key: 'video',
    title: 'Video consultations',
    description: 'See patients face to face from anywhere.',
  },
  {
    key: 'homeVisits',
    title: 'Home visits',
    description: 'Let patients request a visit at their home or office.',
  },
  {
    key: 'followUps',
    title: 'Automated follow-ups',
    description: 'Send recovery check-ins and appointment reminders.',
  },
  {
    key: 'aiHandoff',
    title: 'AI assistant handoff',
    description: 'Receive routed conversations from the MyAIha assistant.',
  },
];

export function createDefaultClinicianData(): ClinicianSignupData {
  return {
    fullName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    agreeTerms: false,

    qualification: '',
    licenceNumber: '',
    issuingAuthority: 'mdcn',
    otherAuthority: '',
    certificates: [],

    countriesOfPractice: [],
    countriesOfResidence: [],
    countriesOfLicence: [],
    facilities: [],

    workingDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
    startTime: '09:00',
    endTime: '17:00',
    slotDuration: '30',
    timezone: 'Africa/Lagos',
    urgentConsults: true,

    payoutMethod: 'bank',
    accountName: '',
    bankName: '',
    accountNumber: '',
    palmPayPhone: '',
    payoutFrequency: 'weekly',

    billingPlan: 'professional',
    billingCycle: 'monthly',
    consultationFee: '5000',
    offersFreeInitialConsultation: false,

    engagement: {
      chat: true,
      voice: true,
      video: true,
      homeVisits: false,
      followUps: true,
      aiHandoff: true,
    },
  };
}

const emailPattern = /^\S+@\S+\.\S+$/;
const phonePattern = /^\+?[0-9][0-9\s-]{8,16}$/;

function isPhoneValid(value: string): boolean {
  return phonePattern.test(value.trim());
}

export function validateClinicianStep(step: number, data: ClinicianSignupData): StepErrors {
  const errors: StepErrors = {};

  switch (step) {
    case 0: {
      if (data.fullName.trim().length < 2) {
        errors.fullName = 'Please enter your full name';
      }
      if (!data.email.trim()) {
        errors.email = 'Please enter your email';
      } else if (!emailPattern.test(data.email.trim())) {
        errors.email = 'Invalid email address';
      }
      if (!data.phone.trim()) {
        errors.phone = 'Please enter your phone number';
      } else if (!isPhoneValid(data.phone)) {
        errors.phone = 'Enter a valid phone number';
      }
      if (!data.password) {
        errors.password = 'Please enter a password';
      } else if (data.password.length < 8) {
        errors.password = 'Password must be at least 8 characters long';
      }
      if (!data.confirmPassword) {
        errors.confirmPassword = 'Please confirm your password';
      } else if (data.confirmPassword !== data.password) {
        errors.confirmPassword = "Passwords don't match";
      }
      if (!data.agreeTerms) {
        errors.agreeTerms = 'Please accept the Terms of Service and Privacy Policy';
      }
      break;
    }

    case 1: {
      if (!data.qualification.trim()) {
        errors.qualification = 'Please enter your medical qualification(s)';
      }
      if (!data.licenceNumber.trim()) {
        errors.licenceNumber = 'Please enter your professional licence number';
      }
      if (!data.issuingAuthority) {
        errors.issuingAuthority = 'Please select your licence issuing authority';
      } else if (data.issuingAuthority === 'other' && !data.otherAuthority.trim()) {
        errors.otherAuthority = 'Please specify the issuing authority';
      }
      if (data.certificates.length === 0) {
        errors.certificates = 'Add at least one certificate with its details';
      }
      const currentYear = new Date().getFullYear();
      data.certificates.forEach((certificate, index) => {
        const prefix = `certificates.${index}`;
        if (!certificate.certificateType) {
          errors[`${prefix}.certificateType`] = 'Select the certificate type';
        }
        if (!certificate.speciality.trim()) {
          errors[`${prefix}.speciality`] = 'Enter your speciality';
        }
        if (!certificate.yearsOfService.trim()) {
          errors[`${prefix}.yearsOfService`] = 'Enter your years of service';
        } else if (
          !/^\d{1,2}$/.test(certificate.yearsOfService.trim()) ||
          Number(certificate.yearsOfService) > 80
        ) {
          errors[`${prefix}.yearsOfService`] = 'Enter a valid number of years';
        }
        if (!certificate.yearOfCertification.trim()) {
          errors[`${prefix}.yearOfCertification`] = 'Enter the year of certification';
        } else if (
          !/^\d{4}$/.test(certificate.yearOfCertification.trim()) ||
          Number(certificate.yearOfCertification) < 1950 ||
          Number(certificate.yearOfCertification) > currentYear
        ) {
          errors[`${prefix}.yearOfCertification`] = `Enter a year between 1950 and ${currentYear}`;
        }
      });
      break;
    }

    case 2: {
      if (data.countriesOfPractice.length === 0) {
        errors.countriesOfPractice = 'Select at least one country of practice';
      }
      if (data.countriesOfResidence.length === 0) {
        errors.countriesOfResidence = 'Select at least one country of residence';
      }
      if (data.countriesOfLicence.length === 0) {
        errors.countriesOfLicence = 'Select at least one country of licence';
      }
      break;
    }

    case 3: {
      if (data.workingDays.length === 0) {
        errors.workingDays = 'Select at least one working day';
      }
      if (!data.startTime) {
        errors.startTime = 'Select a start time';
      }
      if (!data.endTime) {
        errors.endTime = 'Select an end time';
      } else if (data.startTime && data.endTime <= data.startTime) {
        errors.endTime = 'End time must be after start time';
      }
      if (!data.slotDuration) {
        errors.slotDuration = 'Select a consultation duration';
      }
      if (!data.timezone) {
        errors.timezone = 'Select your timezone';
      }
      break;
    }

    case 4: {
      if (!data.accountName.trim()) {
        errors.accountName = 'Enter the account holder name';
      }
      if (data.payoutMethod === 'bank') {
        if (!data.bankName) {
          errors.bankName = 'Select your bank';
        }
        if (!data.accountNumber.trim()) {
          errors.accountNumber = 'Enter your account number';
        } else if (!/^\d{6,18}$/.test(data.accountNumber.trim())) {
          errors.accountNumber = 'Enter a valid account number (6–18 digits)';
        }
      } else if (!data.palmPayPhone.trim()) {
        errors.palmPayPhone = 'Enter your PalmPay phone number';
      } else if (!isPhoneValid(data.palmPayPhone)) {
        errors.palmPayPhone = 'Enter a valid phone number';
      }
      if (!data.payoutFrequency) {
        errors.payoutFrequency = 'Select a payout frequency';
      }
      break;
    }

    case 5: {
      if (!data.billingPlan) {
        errors.billingPlan = 'Choose a billing plan';
      }
      if (!data.billingCycle) {
        errors.billingCycle = 'Choose a billing cycle';
      }
      if (!data.consultationFee.trim()) {
        errors.consultationFee = 'Enter your standard consultation fee';
      } else if (!/^\d+$/.test(data.consultationFee.trim())) {
        errors.consultationFee = 'Enter a valid amount';
      }
      break;
    }

    default:
      break;
  }

  return errors;
}

export function formatNaira(amount: number): string {
  return `₦${amount.toLocaleString('en-NG')}`;
}

export function deviceFileSummary(size: number): string {
  if (size >= 1024 * 1024) {
    return `${(size / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(size / 1024))} KB`;
}

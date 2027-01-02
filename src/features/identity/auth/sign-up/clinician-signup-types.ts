export type UploadedCertificate = {
  id: string;
  qualification: string;
  issuingCountry: string;
  institution: string;
  institutionId?: string;
  institutionFromBackend?: boolean;
  licenceNumber: string;
  fileName: string;
  fileSize: number;
  fileType: string;
};

export type CvFile = {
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

export type PayoutMethod = 'bank';
export type VerificationChannel = 'email' | 'sms' | 'whatsapp' | 'telegram';
export type PhoneVerificationChannel = Exclude<VerificationChannel, 'email'>;
export type PaymentFrequency =
  | 'daily'
  | 'weekly'
  | 'monthly'
  | 'per_encounter'
  | 'per_consultation'
  | 'per_appointment';

export type EngagementOptions = {
  chat: boolean;
  voice: boolean;
  video: boolean;
  homeVisits: boolean;
  followUps: boolean;
  aiHandoff: boolean;
  inquiryEvaluation: boolean;
  physicalVisitsLocality: boolean;
  futureAppointments: boolean;
  immediateAppointments: boolean;
};

export type ClinicianSignupData = {
  // Step 1 — Account Basics
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  password: string;
  confirmPassword: string;
  displayPicture: string;
  agreeTerms: boolean;

  // Step 2 — Certifications
  cv: CvFile | null;
  certificates: UploadedCertificate[];
  speciality: string;
  professionalLevel: string;
  yearsOfExperience: string;
  yearOfFirstCertification: string;

  // Step 3 — Partners (formerly Facilities in your Area)
  languagesSpoken: string[];
  tribe: string;
  religion: string;
  facilities: SelectedFacility[];

  // Step 4 — Schedule & Availability
  workingDays: string[];
  startTime: string;
  endTime: string;
  slotDuration: string;
  timezone: string;
  urgentConsults: boolean;

  // Step 5 — Engagement Options
  engagement: EngagementOptions;

  // Step 6 — Payment Details
  payoutMethod: PayoutMethod;
  accountName: string;
  bankCountry: string;
  bankName: string;
  accountNumber: string;
  paymentFrequency: PaymentFrequency;
  consultationFee: string;
  offersFreeInitialConsultation: boolean;

  // Step 7 — Channels Verification
  verificationChannels: VerificationChannel[];
  emailVerificationCode: string;
  smsVerificationCode: string;
  whatsappVerificationCode: string;
  telegramVerificationCode: string;
};

export type StepErrors = Partial<Record<string, string>>;

export type IdentityCheckAccount = {
  id: string;
  username: string;
  firstName: string | null;
  lastName: string | null;
  email: string | null;
  phone: string | null;
  pictureUrl: string | null;
  isShadow: boolean;
};

export type IdentityCheckField = {
  value: string | null;
  exists: boolean;
  account: IdentityCheckAccount | null;
};

export type IdentityCheckResult = {
  canProceed: boolean;
  conflict: boolean;
  account: IdentityCheckAccount | null;
  fields: {
    email: IdentityCheckField;
    phone: IdentityCheckField;
    username: IdentityCheckField;
  };
  message: string | null;
};

/** First + last name → lowercase `firstname.lastname` username. */
export function signupUsername(firstName: string, lastName: string): string {
  return [firstName, lastName]
    .map((part) =>
      part
        .trim()
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '')
    )
    .filter(Boolean)
    .join('.');
}

export const CLINICIAN_STEPS = [
  {
    id: 'account',
    title: 'Identity',
    description: 'Your personal details',
    heading: 'Identity',
    intro: 'Tell us who you are and how patients and the care team can reach you.',
  },
  {
    id: 'credentials',
    title: 'Certifications',
    description: 'Certifications and licence',
    heading: 'Certifications',
    intro: 'Tell us about your qualifications, certifications and professional licence.',
  },
  {
    id: 'location',
    title: 'Locality & Physical care Teams',
    description: 'Demographics and facilities by certificate country',
    heading: 'Locality & Physical care Teams',
    intro:
      'Share your languages, tribe and religion, and pick the facilities where you have practised grouped by the issuing country of your certificates.',
  },
  {
    id: 'schedule',
    title: 'Schedule & Duty',
    description: 'Your working hours',
    heading: 'Schedule & Duty',
    intro: 'Set the days and hours you are available for consultations.',
  },
  {
    id: 'engagement',
    title: 'Engagement Options',
    description: 'Enhance patient interaction',
    heading: 'Engagement Options',
    intro: 'Choose how you want to engage with patients on eHealthWares.',
  },
  {
    id: 'payment',
    title: 'Payment',
    description: 'Banks, fees and payment frequency',
    heading: 'Payment',
    intro:
      'Choose how patients pay you, set your consultation fee and add your payout bank account.',
  },
  {
    id: 'channels',
    title: 'Communication Channels',
    description: 'Verify email and phone',
    heading: 'Communication Channels',
    intro:
      'Verify your email and phone channels now, or submit your application and verify them later.',
  },
] as const;

export const PROFESSIONAL_LEVELS = [
  'Auxiliary Nurse',
  'CHEW',
  'Technician',
  'Phlebotomist',
  'Independent Practitioner',
  'Intern',
  'Officer',
  'Senior Officer',
  'Matron',
  'Consultant / Superintendent',
  'Director',
  'Superintendent',
];

export const DEFAULT_SPECIALITIES = [
  'General Practice',
  'Family Medicine',
  'Internal Medicine',
  'Cardiology',
  'Dermatology',
  'Paediatrics',
  'Obstetrics & Gynaecology',
  'Surgery',
  'Orthopaedics',
  'Ophthalmology',
  'ENT',
  'Psychiatry',
  'Neurology',
  'Radiology',
  'Anaesthesiology',
  'Pathology',
  'Dentistry',
  'Public Health',
  'Emergency Medicine',
  'Urology',
  'Endocrinology',
  'Gastroenterology',
  'Nephrology',
  'Pulmonology',
  'Oncology',
  'Haematology',
  'Rheumatology',
  'Physiotherapy',
  'Nursing',
  'Pharmacy',
  'Optometry',
  'Nutrition & Dietetics',
];

export const LANGUAGE_SUGGESTIONS = [
  'English',
  'Afrikaans',
  'Yoruba',
  'Hausa',
  'Igbo',
  'Nigerian Pidgin',
  'Edo',
  'Efik',
  'Tiv',
  'Kanuri',
  'Fulfulde',
  'Ibibio',
  'Nupe',
  'Ijaw',
  'French',
  'Arabic',
  'Swahili',
  'Spanish',
  'Portuguese',
];

export const RELIGION_OPTIONS: Option[] = [
  { value: 'Christianity', label: 'Christianity' },
  { value: 'Islam', label: 'Islam' },
  { value: 'Traditional', label: 'Traditional' },
  { value: 'Hinduism', label: 'Hinduism' },
  { value: 'Buddhism', label: 'Buddhism' },
  { value: 'Judaism', label: 'Judaism' },
  { value: 'Other', label: 'Other' },
  { value: 'Prefer not to say', label: 'Prefer not to say' },
];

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

  {
    value: 'provisional-registration-certificate',
    label: 'Provisional Registration Certificate',
    group: 'Licences & registration',
  },
  {
    value: 'full-registration-licence',
    label: 'Full Registration Licence',
    group: 'Licences & registration',
  },
  {
    value: 'specialist-fellowship',
    label: 'Specialist Fellowship',
    group: 'Licences & registration',
  },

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

export const QUALIFICATION_GROUPS: Array<{ group: string; items: Option[] }> = [
  {
    group: 'Academic qualifications',
    items: [
      { value: 'bsc', label: 'BSc' },
      { value: 'mbbs', label: 'MBBS' },
      { value: 'msc', label: 'MSc' },
      { value: 'phd', label: 'PhD' },
      { value: 'diploma', label: 'Diploma' },
    ],
  },
  {
    group: 'Licences & registration',
    items: [
      {
        value: 'provisional-registration-certificate',
        label: 'Provisional Registration Certificate',
      },
      {
        value: 'full-registration-licence',
        label: 'Full Registration Licence',
      },
      { value: 'specialist-fellowship', label: 'Specialist Fellowship' },
    ],
  },
  {
    group: 'Other certificates',
    items: [
      { value: 'other-certificate', label: 'Other certificate' },
      { value: 'other', label: 'Other' },
    ],
  },
];

export const ACADEMIC_QUALIFICATION_VALUES = new Set(['bsc', 'mbbs', 'msc', 'phd', 'diploma']);

export function qualificationLabel(value: string): string {
  for (const group of QUALIFICATION_GROUPS) {
    const match = group.items.find((item) => item.value === value);
    if (match) {
      return match.label;
    }
  }
  return value;
}

export const QUALIFICATION_LICENCE_TRAINING_GROUPS: Array<{ group: string; items: Option[] }> =
  (() => {
    const groups = new Map<string, Option[]>();
    const seenValues = new Set<string>();
    const seenLabels = new Set<string>();
    const add = (group: string, item: Option) => {
      const valueKey = item.value.toLowerCase();
      const labelKey = item.label.toLowerCase();
      if (seenValues.has(valueKey) || seenLabels.has(labelKey)) {
        return;
      }
      seenValues.add(valueKey);
      seenLabels.add(labelKey);
      const canonicalGroup = group === 'Other' ? 'Other certificates' : group;
      const items = groups.get(canonicalGroup) ?? [];
      items.push(item);
      groups.set(canonicalGroup, items);
    };
    for (const type of CERTIFICATE_TYPES) {
      add(type.group, { value: type.value, label: type.label });
    }
    for (const group of QUALIFICATION_GROUPS) {
      for (const item of group.items) {
        add(group.group, item);
      }
    }
    return Array.from(groups.entries()).map(([group, items]) => ({ group, items }));
  })();

export function qualificationOptionFor(value: string): Option | undefined {
  const normalized = value.trim().toLowerCase();
  if (!normalized) {
    return undefined;
  }
  for (const group of QUALIFICATION_LICENCE_TRAINING_GROUPS) {
    const match = group.items.find(
      (item) => item.label.toLowerCase() === normalized || item.value.toLowerCase() === normalized
    );
    if (match) {
      return match;
    }
  }
  return undefined;
}

export type ClinicalProfession =
  | 'Doctor'
  | 'Nurse'
  | 'Pharmacist'
  | 'Laboratory Technician'
  | 'Dietician'
  | 'Other';

/**
 * Derive the clinician's profession from the qualifications/certifications
 * they entered. The profession determines the identity role assigned at
 * onboarding and the EMR staff role type.
 */
export function professionForCertificates(
  certificates: Array<Pick<UploadedCertificate, 'qualification'>>
): ClinicalProfession {
  const text = certificates
    .map((certificate) => certificate.qualification.trim().toLowerCase())
    .filter(Boolean)
    .join(' ');
  if (!text) {
    return 'Other';
  }
  if (/\bnurs|\bmidwif|\brn\b|\brm\b/.test(text)) {
    return 'Nurse';
  }
  if (/pharm/.test(text)) {
    return 'Pharmacist';
  }
  if (/laborator|\bmls\b|\bbmls\b|\bmlscn\b|biomedical scientist/.test(text)) {
    return 'Laboratory Technician';
  }
  if (/diet/.test(text)) {
    return 'Dietician';
  }
  if (
    /\bmbbs\b|\bmbchb\b|\bmbbch\b|\bbds\b|\bmd\b|doctor|fwacp|fmcp|mrcp|mrcs|mrcgp|frcp|mmed|fcpsa|\bfcp\b|mgcp|medical degree/.test(
      text
    )
  ) {
    return 'Doctor';
  }
  return 'Other';
}

export function emrRoleTypeForProfession(profession: ClinicalProfession): string {
  switch (profession) {
    case 'Doctor':
      return 'Doctor';
    case 'Nurse':
      return 'Nurse';
    case 'Pharmacist':
      return 'Specialist';
    case 'Laboratory Technician':
      return 'Technician';
    case 'Dietician':
      return 'Therapist';
    default:
      return 'Specialist';
  }
}

export function certificateCountries(
  certificates: Array<Pick<UploadedCertificate, 'issuingCountry'>>
): string[] {
  const seen = new Set<string>();
  const countries: string[] = [];
  for (const certificate of certificates) {
    const code = certificate.issuingCountry;
    if (code && !seen.has(code)) {
      seen.add(code);
      countries.push(code);
    }
  }
  return countries;
}

export const FACILITY_TYPES = [
  { value: 'clinic', label: 'Clinic' },
  { value: 'hospital', label: 'Hospital' },
  { value: 'diagnostic', label: 'Laboratory / Diagnostic Centre' },
  { value: 'pharmacy', label: 'Pharmacy' },
  { value: 'telehealth', label: 'Telehealth only' },
  { value: 'other', label: 'Other' },
];

export const BANKS_BY_COUNTRY: Record<string, Option[]> = {
  NG: [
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
  ].map((bank) => ({ value: bank, label: bank })),
  GB: [
    'Barclays',
    'HSBC UK',
    'Lloyds Bank',
    'Monzo',
    'NatWest',
    'Revolut',
    'Santander UK',
    'Starling Bank',
    'Other',
  ].map((bank) => ({ value: bank, label: bank })),
  ZA: [
    'Absa Bank',
    'Capitec Bank',
    'First National Bank (FNB)',
    'Nedbank',
    'Standard Bank',
    'TymeBank',
    'Other',
  ].map((bank) => ({ value: bank, label: bank })),
  KE: [
    'Absa Bank Kenya',
    'Co-operative Bank',
    'Equity Bank',
    'KCB Bank',
    'NCBA Bank',
    'Stanbic Bank Kenya',
    'Other',
  ].map((bank) => ({ value: bank, label: bank })),
  GH: [
    'Absa Bank Ghana',
    'Ecobank Ghana',
    'Fidelity Bank Ghana',
    'GCB Bank',
    'Stanbic Bank Ghana',
    'Zenith Bank Ghana',
    'Other',
  ].map((bank) => ({ value: bank, label: bank })),
  EG: [
    'Banque Misr',
    'Commercial International Bank (CIB)',
    'National Bank of Egypt',
    'QNB Alahli',
    'Other',
  ].map((bank) => ({ value: bank, label: bank })),
  ZM: [
    'Absa Bank Zambia',
    'First National Bank Zambia',
    'Standard Chartered Zambia',
    'Zanaco',
    'Other',
  ].map((bank) => ({ value: bank, label: bank })),
  LR: [
    'Ecobank Liberia',
    'International Bank (Liberia)',
    'Liberian Bank for Development and Investment',
    'Other',
  ].map((bank) => ({ value: bank, label: bank })),
  UG: [
    'Absa Bank Uganda',
    'Centenary Bank',
    'DFCU Bank',
    'Equity Bank Uganda',
    'Stanbic Bank Uganda',
    'Other',
  ].map((bank) => ({ value: bank, label: bank })),
  ZW: [
    'CBZ Bank',
    'EcoCash',
    'Nedbank Zimbabwe',
    'Stanbic Bank Zimbabwe',
    'Standard Chartered Zimbabwe',
    'Other',
  ].map((bank) => ({ value: bank, label: bank })),
};

export const DEFAULT_BANKS: Option[] = [{ value: 'Other', label: 'Other' }];

export function banksForCountry(countryCode: string): Option[] {
  return BANKS_BY_COUNTRY[countryCode] ?? DEFAULT_BANKS;
}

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

export const PAYMENT_FREQUENCIES: Array<{
  value: PaymentFrequency;
  label: string;
  description: string;
}> = [
  {
    value: 'daily',
    label: 'Daily',
    description: 'Patients can reach you and pay per day of access.',
  },
  {
    value: 'weekly',
    label: 'Weekly',
    description: 'Patients can reach you and pay per week of access.',
  },
  {
    value: 'monthly',
    label: 'Monthly',
    description: 'Patients can reach you and pay per month of access.',
  },
  {
    value: 'per_encounter',
    label: 'Per Encounter',
    description: 'Patients can reach you and pay for each encounter.',
  },
  {
    value: 'per_consultation',
    label: 'Per Consultation',
    description: 'Patients pay for the consultation.',
  },
  {
    value: 'per_appointment',
    label: 'Per Appointment',
    description: 'Patients pay for a future appointment.',
  },
];

export const VERIFICATION_CHANNELS: Array<{
  value: VerificationChannel;
  label: string;
  description: string;
}> = [
  { value: 'email', label: 'Email', description: 'Send a code to your email address.' },
  { value: 'sms', label: 'SMS', description: 'Send a text message to your phone.' },
  { value: 'whatsapp', label: 'WhatsApp', description: 'Send a WhatsApp message to your phone.' },
  { value: 'telegram', label: 'Telegram', description: 'Send a Telegram message to your phone.' },
];

export function verificationChannelLabel(channel: VerificationChannel): string {
  return VERIFICATION_CHANNELS.find((item) => item.value === channel)?.label ?? channel;
}

export const VERIFICATION_CODE_FIELDS: Record<
  VerificationChannel,
  | 'emailVerificationCode'
  | 'smsVerificationCode'
  | 'whatsappVerificationCode'
  | 'telegramVerificationCode'
> = {
  email: 'emailVerificationCode',
  sms: 'smsVerificationCode',
  whatsapp: 'whatsappVerificationCode',
  telegram: 'telegramVerificationCode',
};

export function verificationCodeFor(
  data: Pick<
    ClinicianSignupData,
    | 'emailVerificationCode'
    | 'smsVerificationCode'
    | 'whatsappVerificationCode'
    | 'telegramVerificationCode'
  >,
  channel: VerificationChannel
): string {
  return data[VERIFICATION_CODE_FIELDS[channel]];
}

export function verificationCodePatch(
  channel: VerificationChannel,
  code: string
): Partial<ClinicianSignupData> {
  return { [VERIFICATION_CODE_FIELDS[channel]]: code };
}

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
    description: 'Receive routed conversations from the eHealthWares assistant.',
  },
  {
    key: 'inquiryEvaluation',
    title: 'Inquiry Evaluation',
    description: 'Review and evaluate patient inquiries before booking.',
  },
  {
    key: 'physicalVisitsLocality',
    title: 'Physical Visits in Locality',
    description: 'See patients in person within your locality.',
  },
  {
    key: 'futureAppointments',
    title: 'Future appointments',
    description: 'Accept scheduled appointments for later dates.',
  },
  {
    key: 'immediateAppointments',
    title: 'Immediate Appointments',
    description: 'Accept on-demand appointments for immediate consultations.',
  },
];

export function createDefaultClinicianData(): ClinicianSignupData {
  return {
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    password: '',
    confirmPassword: '',
    displayPicture: '',
    agreeTerms: false,
    verificationChannels: ['email'],
    emailVerificationCode: '',
    smsVerificationCode: '',
    whatsappVerificationCode: '',
    telegramVerificationCode: '',

    cv: null,
    certificates: [],
    speciality: '',
    professionalLevel: '',
    yearsOfExperience: '',
    yearOfFirstCertification: '',

    languagesSpoken: [],
    tribe: '',
    religion: '',
    facilities: [],

    workingDays: ['mon', 'tue', 'wed', 'thu', 'fri'],
    startTime: '09:00',
    endTime: '17:00',
    slotDuration: '30',
    timezone: 'Africa/Lagos',
    urgentConsults: true,

    payoutMethod: 'bank',
    accountName: '',
    bankCountry: 'NG',
    bankName: '',
    accountNumber: '',
    paymentFrequency: 'per_consultation',
    consultationFee: '5000',
    offersFreeInitialConsultation: false,

    engagement: {
      chat: true,
      voice: true,
      video: true,
      homeVisits: false,
      followUps: true,
      aiHandoff: true,
      inquiryEvaluation: true,
      physicalVisitsLocality: true,
      futureAppointments: true,
      immediateAppointments: true,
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
      if (data.firstName.trim().length < 2) {
        errors.firstName = 'Please enter your first name';
      }
      if (data.lastName.trim().length < 2) {
        errors.lastName = 'Please enter your last name';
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
      if (data.certificates.length === 0) {
        errors.certificates = 'Add at least one certificate with its details';
      }
      data.certificates.forEach((certificate, index) => {
        const prefix = `certificates.${index}`;
        if (!certificate.qualification.trim()) {
          errors[`${prefix}.qualification`] =
            'Enter or select the qualification, licence or training';
        }
        if (!certificate.institution.trim()) {
          errors[`${prefix}.institution`] = 'Enter the issuing institution';
        }
        if (!certificate.issuingCountry && !certificate.institutionFromBackend) {
          errors[`${prefix}.issuingCountry`] = 'Select the certificate issuing country';
        }
        if (!certificate.licenceNumber.trim()) {
          errors[`${prefix}.licenceNumber`] = 'Enter the licence or institution number';
        }
      });
      if (!data.speciality.trim()) {
        errors.speciality = 'Enter your specialty';
      }
      if (!data.professionalLevel) {
        errors.professionalLevel = 'Select your professional level';
      }
      if (!data.yearsOfExperience.trim()) {
        errors.yearsOfExperience = 'Enter your years of professional practice';
      } else if (
        !/^\d{1,2}$/.test(data.yearsOfExperience.trim()) ||
        Number(data.yearsOfExperience) > 80
      ) {
        errors.yearsOfExperience = 'Enter a valid number of years';
      }
      if (!data.yearOfFirstCertification.trim()) {
        errors.yearOfFirstCertification = 'Enter your year of first professional certification';
      } else {
        const year = Number(data.yearOfFirstCertification);
        const currentYear = new Date().getFullYear();
        if (
          !/^\d{4}$/.test(data.yearOfFirstCertification.trim()) ||
          year < 1950 ||
          year > currentYear
        ) {
          errors.yearOfFirstCertification = 'Enter a valid 4-digit year';
        }
      }
      break;
    }

    case 2: {
      // Facilities are grouped by each certificate's issuing country. Nothing
      // is mandatory here — clinicians may practise without a listed facility.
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
      // Engagement options are all optional toggles.
      break;
    }

    case 5: {
      if (!data.accountName.trim()) {
        errors.accountName = 'Enter the account holder name';
      }
      if (!data.bankCountry) {
        errors.bankCountry = 'Select the bank country';
      }
      if (!data.bankName) {
        errors.bankName = 'Select your bank';
      }
      if (!data.accountNumber.trim()) {
        errors.accountNumber = 'Enter your account number';
      } else if (!/^\d{6,18}$/.test(data.accountNumber.trim())) {
        errors.accountNumber = 'Enter a valid account number (6–18 digits)';
      }
      if (!data.paymentFrequency) {
        errors.paymentFrequency = 'Select a payment frequency';
      }
      if (!data.consultationFee.trim()) {
        errors.consultationFee = 'Enter your standard consultation fee';
      } else if (!/^\d+$/.test(data.consultationFee.trim())) {
        errors.consultationFee = 'Enter a valid amount';
      }
      break;
    }

    case 6: {
      if (data.verificationChannels.length === 0) {
        errors.verificationChannels = 'Select at least one channel to verify';
      }
      for (const channel of data.verificationChannels) {
        const code = verificationCodeFor(data, channel).trim();
        if (!code) {
          errors[`${channel}VerificationCode`] =
            `Enter the code sent via ${verificationChannelLabel(channel)}`;
        } else if (!/^\d{4,8}$/.test(code)) {
          errors[`${channel}VerificationCode`] = 'Enter a valid verification code';
        }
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

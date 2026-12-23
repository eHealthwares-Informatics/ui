export type UploadedCertificate = {
  id: string;
  name: string;
  size: number;
  type: string;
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
  facilityName: string;
  facilityType: string;
  address: string;
  city: string;
  state: string;
  country: string;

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
    intro: 'Tell us about your qualifications and professional licence.',
  },
  {
    id: 'location',
    title: 'Location & Facilities',
    description: 'Your practice locations',
    heading: 'Location & Facilities',
    intro: 'Where do you practise? Add the facility patients should know about.',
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

export const AUTHORITIES = [
  { value: 'mdcn', label: 'Medical and Dental Council of Nigeria' },
  { value: 'nmc', label: 'Nursing and Midwifery Council of Nigeria' },
  { value: 'pcn', label: 'Pharmacy Council of Nigeria' },
  { value: 'mlscn', label: 'Medical Laboratory Science Council of Nigeria' },
  { value: 'other', label: 'Other' },
];

export const FACILITY_TYPES = [
  { value: 'clinic', label: 'Clinic' },
  { value: 'hospital', label: 'Hospital' },
  { value: 'diagnostic', label: 'Diagnostic Centre' },
  { value: 'pharmacy', label: 'Pharmacy' },
  { value: 'telehealth', label: 'Telehealth only' },
  { value: 'other', label: 'Other' },
];

export const NIGERIAN_STATES = [
  'Abia',
  'Adamawa',
  'Akwa Ibom',
  'Anambra',
  'Bauchi',
  'Bayelsa',
  'Benue',
  'Borno',
  'Cross River',
  'Delta',
  'Ebonyi',
  'Edo',
  'Ekiti',
  'Enugu',
  'FCT - Abuja',
  'Gombe',
  'Imo',
  'Jigawa',
  'Kaduna',
  'Kano',
  'Katsina',
  'Kebbi',
  'Kogi',
  'Kwara',
  'Lagos',
  'Nasarawa',
  'Niger',
  'Ogun',
  'Ondo',
  'Osun',
  'Oyo',
  'Plateau',
  'Rivers',
  'Sokoto',
  'Taraba',
  'Yobe',
  'Zamfara',
].map((state) => ({ value: state, label: state }));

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

    facilityName: '',
    facilityType: 'clinic',
    address: '',
    city: '',
    state: 'Lagos',
    country: 'Nigeria',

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
      break;
    }

    case 2: {
      if (!data.facilityName.trim()) {
        errors.facilityName = 'Please enter the facility or practice name';
      }
      if (!data.facilityType) {
        errors.facilityType = 'Please select a facility type';
      }
      if (!data.address.trim()) {
        errors.address = 'Please enter the street address';
      }
      if (!data.city.trim()) {
        errors.city = 'Please enter your city';
      }
      if (!data.state) {
        errors.state = 'Please select a state';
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
        } else if (!/^\d{10}$/.test(data.accountNumber.trim())) {
          errors.accountNumber = 'Enter a valid 10-digit account number';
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

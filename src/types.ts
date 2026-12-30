export interface Clinic {
  clinic_id: string;
  customer_no: string;
  ship_to_no: string;
  mvso_customer_no: string;
  customer_key: string;
  nickname: string;
  nickname_locked: boolean;
  bill_to_name: string;
  ship_to_name: string;
  route_group_id: string;
  latitude: number | null;
  longitude: number | null;
  geocode_status: 'ok' | 'pending' | 'failed' | string;
  address_1: string;
  address_2: string;
  address_3: string;
  city: string;
  state: string;
  zip_code: string;
  phone: string;
  fax: string;
  billing_address_1: string;
  billing_city: string;
  billing_state: string;
  billing_zip: string;
  salesman_1_name: string;
  salesman_2_name: string;
  status: string;
  default_inv_loc: string;
  open_date: string;
  last_invoice_date: string;
  mvso_last_invoice_date: string;
  mclub_flag: string;
  customer_class_code: string;
  customer_class_desc: string;
  vectra_customer: string;
  proheart_customer: string;
  practice_mgmt_software: string;
  print_statements: string;
  credit_card_surcharge: string;
  parent_no: string;
  parent_name: string;
  lunch_hours: string;
  best_visit_days: string;
  primary_distributor: string;
  pinned_notes: string;
  last_visit_date: string;
  next_follow_up_date: string;
  next_follow_up_note: string;
  updated_at: string;
}

export interface Contact {
  contact_id: string;
  clinic_id: string;
  full_name: string;
  role: string;
  is_primary: boolean;
  best_days_times: string;
  phone: string;
  notes: string;
  updated_at: string;
}

export type EmailLabel =
  | 'Purchaser'
  | 'Practice Manager'
  | 'Front Desk'
  | 'Doctor / DVM'
  | 'Promos / Marketing'
  | 'Billing / AP'
  | 'MVSO'
  | 'Primary Cognos';

export const EMAIL_LABELS: EmailLabel[] = [
  'Purchaser',
  'Practice Manager',
  'Front Desk',
  'Doctor / DVM',
  'Promos / Marketing',
  'Billing / AP',
  'MVSO',
  'Primary Cognos',
];

export interface ClinicEmail {
  email_id: string;
  clinic_id: string;
  contact_id: string;
  email_address: string;
  label: EmailLabel | string;
  contact_person_name: string;
  is_primary: boolean;
  include_in_promos: boolean;
  source: string;
  updated_at: string;
}

export type InteractionType =
  | 'Visit'
  | 'Call'
  | 'Email'
  | 'Lunch & Learn'
  | 'Vendor Co-Travel';

export const INTERACTION_TYPES: InteractionType[] = [
  'Visit',
  'Call',
  'Email',
  'Lunch & Learn',
  'Vendor Co-Travel',
];

export interface ClinicNote {
  note_id: string;
  clinic_id: string;
  noted_at: string;
  interaction_type: InteractionType | string;
  spoken_with: string;
  note_body: string;
  created_at: string;
}

export interface RouteGroup {
  route_group_id: string;
  name: string;
  hex_color: string;
  sort_order: number;
}

export interface ScheduleEntry {
  schedule_date: string; // YYYY-MM-DD
  route_group_id: string;
  event_notes: string;
  updated_at: string;
}

export interface CrmConfig {
  erp_data_as_of?: string;
  last_import_at?: string;
  rep_name?: string;
  promo_context?: string;
  email_signature?: string;
  [key: string]: string | undefined;
}

export interface BootstrapData {
  tabsVerified?: boolean;
  presentTabs?: string[];
  missingTabs?: string[];
  spreadsheetName?: string;
  clinics: Clinic[];
  contacts: Contact[];
  emails: ClinicEmail[];
  notes: ClinicNote[];
  routeGroups: RouteGroup[];
  schedule: ScheduleEntry[];
  config: CrmConfig;
}

export interface UserSession {
  userEmail: string;
  userName: string;
  userAvatar?: string;
  authMethod: 'google' | 'token' | 'demo';
  sheetId: string;
  sheetUrl: string;
  webAppUrl: string;
  apiToken: string;
  onboardedAt: string;
}

export type AuthState = 'unauthenticated' | 'onboarding' | 'verifying' | 'ready';

export const UNASSIGNED_ROUTE_COLOR = '#6B7280';

export const DEFAULT_ROUTE_GROUPS: RouteGroup[] = [
  { route_group_id: 'rg_dark_purple', name: 'Dark Purple', hex_color: '#5B21B6', sort_order: 1 },
  { route_group_id: 'rg_dark_blue', name: 'Dark Blue', hex_color: '#1D4ED8', sort_order: 2 },
  { route_group_id: 'rg_dark_green', name: 'Dark Green', hex_color: '#15803D', sort_order: 3 },
  { route_group_id: 'rg_red', name: 'Red', hex_color: '#DC2626', sort_order: 4 },
  { route_group_id: 'rg_yellow', name: 'Yellow', hex_color: '#CA8A04', sort_order: 5 },
  { route_group_id: 'rg_orange', name: 'Orange', hex_color: '#EA580C', sort_order: 6 },
  { route_group_id: 'rg_light_purple', name: 'Light Purple', hex_color: '#A855F7', sort_order: 7 },
  { route_group_id: 'rg_turquoise', name: 'Turquoise', hex_color: '#0D9488', sort_order: 8 },
  { route_group_id: 'rg_pink', name: 'Pink', hex_color: '#DB2777', sort_order: 9 },
  { route_group_id: 'rg_light_green', name: 'Light Green', hex_color: '#65A30D', sort_order: 10 },
];

import type {
  BloodGroup,
  DepartmentName,
  Employee,
  EmployeeDocument,
  EmployeeStatus,
  EmploymentType,
  EntityName,
  Gender,
  MaritalStatus,
  PayslipRecord,
  SalaryAdvance,
  ShirtSize,
} from '../types/employee';
import {
  COVER_IMAGES,
  DEFAULT_APP_SETTINGS,
  DEPARTMENTS,
  ENTITIES,
  FEMALE_DP_IMAGES,
  MALE_DP_IMAGES,
  calculateSalaryBreakdown,
  getMonthlyAdvanceDeduction,
} from '../utils/hrms';

const DP_PALETTES = [
  '#1d4ed8',
  '#0b57d0',
  '#0f766e',
  '#1e40af',
  '#374151',
  '#115e59',
  '#0369a1',
  '#4338ca',
  '#334155',
  '#047857',
  '#1e3a5f',
  '#b45309',
];

interface PersonSeed {
  first: string;
  last: string;
  nick: string;
  gender: Gender;
  dept: DepartmentName;
  role: string;
  entity: EntityName;
  type: EmploymentType;
  status: EmployeeStatus;
  dob: string;
  joining: string;
  gross: number;
  hasAdvance?: boolean;
  exitDate?: string;
  exitReason?: string;
}

const PEOPLE_SEEDS: PersonSeed[] = [
  { first: 'Karthik', last: 'Reddy', nick: 'Sunny', gender: 'Male', dept: 'Events & Execution', role: 'Head of Live Events', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1991-12-21', joining: '2019-12-24', gross: 145000, hasAdvance: true },
  { first: 'Ananya', last: 'Rao', nick: 'Annu', gender: 'Female', dept: 'PR & Promotions', role: 'Senior PR Strategist', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1994-12-24', joining: '2021-03-10', gross: 92000 },
  { first: 'Sai Charan', last: 'Naidu', nick: 'Chaitu', gender: 'Male', dept: 'Creative & Production', role: 'Creative Director', entity: 'Shreyas Multimedia', type: 'Full-Time', status: 'Active', dob: '1992-12-28', joining: '2020-12-22', gross: 132000, hasAdvance: true },
  { first: 'Priya', last: 'Menon', nick: 'Priyu', gender: 'Female', dept: 'Digital & Social', role: 'Digital Campaign Lead', entity: 'Wassap Media', type: 'Full-Time', status: 'Active', dob: '1996-01-03', joining: '2022-06-15', gross: 78000 },
  { first: 'Rohan', last: 'Kulkarni', nick: 'Rocky', gender: 'Male', dept: 'Sales & BD', role: 'VP Brand Partnerships', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1989-07-14', joining: '2018-12-27', gross: 165000 },
  { first: 'Divya', last: 'Srinivasan', nick: 'Divi', gender: 'Female', dept: 'HR & Operations', role: 'People Operations Lead', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1993-12-30', joining: '2020-08-03', gross: 86000 },
  { first: 'Vikram', last: 'Varma', nick: 'Vicky', gender: 'Male', dept: 'Events & Execution', role: 'Stage Production Manager', entity: 'Swaas Entertainment', type: 'Full-Time', status: 'Active', dob: '1990-05-19', joining: '2021-01-04', gross: 96000, hasAdvance: true },
  { first: 'Meghana', last: 'Choudhary', nick: 'Megs', gender: 'Female', dept: 'Creative & Production', role: 'Senior Motion Designer', entity: 'Shreyas Multimedia', type: 'Full-Time', status: 'Active', dob: '1995-09-12', joining: '2022-01-08', gross: 74000 },
  { first: 'Arjun', last: 'Goud', nick: 'AJ', gender: 'Male', dept: 'Digital & Social', role: 'Performance Marketing Lead', entity: 'YouWe Media', type: 'Full-Time', status: 'Active', dob: '1993-11-02', joining: '2021-05-17', gross: 88000 },
  { first: 'Harika', last: 'Devi', nick: 'Hari', gender: 'Female', dept: 'Finance & Accounts', role: 'Senior Accounts Officer', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1992-03-25', joining: '2019-09-02', gross: 82000, hasAdvance: true },
  { first: 'Nikhil', last: 'Sharma', nick: 'Nik', gender: 'Male', dept: 'PR & Promotions', role: 'Cinema PR Executive', entity: 'J Media', type: 'Full-Time', status: 'Active', dob: '1995-08-17', joining: '2022-11-11', gross: 58000 },
  { first: 'Sneha', last: 'Kapoor', nick: 'Sneh', gender: 'Female', dept: 'Sales & BD', role: 'Client Servicing Manager', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1994-01-09', joining: '2021-12-20', gross: 79000 },
  { first: 'Pranav', last: 'Desai', nick: 'Prax', gender: 'Male', dept: 'Creative & Production', role: 'Film Editor', entity: 'Shreyas Multimedia', type: 'Full-Time', status: 'Active', dob: '1996-04-28', joining: '2023-02-01', gross: 64000 },
  { first: 'Lakshmi', last: 'Narayanan', nick: 'Lucky', gender: 'Female', dept: 'Events & Execution', role: 'Artist Liaison Lead', entity: 'Swaas Entertainment', type: 'Full-Time', status: 'Active', dob: '1991-06-11', joining: '2020-04-06', gross: 91000, hasAdvance: true },
  { first: 'Siddharth', last: 'Joshi', nick: 'Sid', gender: 'Male', dept: 'Digital & Social', role: 'YouTube Growth Strategist', entity: 'YouWe Media', type: 'Full-Time', status: 'Active', dob: '1997-02-14', joining: '2023-07-03', gross: 62000 },
  { first: 'Keerthi', last: 'Raju', nick: 'Kiki', gender: 'Female', dept: 'PR & Promotions', role: 'Media Relations Manager', entity: 'J Media', type: 'Full-Time', status: 'Active', dob: '1993-10-08', joining: '2021-10-18', gross: 72000 },
  { first: 'Tarun', last: 'Teja', nick: 'Bunny', gender: 'Male', dept: 'Events & Execution', role: 'On-Ground Operations Lead', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1994-07-23', joining: '2020-12-29', gross: 68000, hasAdvance: true },
  { first: 'Kavya', last: 'Nair', nick: 'Kav', gender: 'Female', dept: 'Creative & Production', role: 'Art Director', entity: 'Shreyas Multimedia', type: 'Full-Time', status: 'Active', dob: '1992-01-12', joining: '2022-03-14', gross: 84000 },
  { first: 'Abhishek', last: 'Iyer', nick: 'Abhi', gender: 'Male', dept: 'Finance & Accounts', role: 'Finance Controller', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1988-12-19', joining: '2019-01-15', gross: 138000 },
  { first: 'Pooja', last: 'Hegde', nick: 'Pooj', gender: 'Female', dept: 'Digital & Social', role: 'Social Media Manager', entity: 'Wassap Media', type: 'Full-Time', status: 'Active', dob: '1996-11-30', joining: '2023-04-10', gross: 61000 },
  { first: 'Deepak', last: 'Murali', nick: 'Deepu', gender: 'Male', dept: 'Sales & BD', role: 'Sponsorship Lead', entity: 'Swaas Entertainment', type: 'Full-Time', status: 'Active', dob: '1990-09-05', joining: '2020-11-02', gross: 95000 },
  { first: 'Shruti', last: 'Bhat', nick: 'Shru', gender: 'Female', dept: 'HR & Operations', role: 'Talent Acquisition Specialist', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1995-12-26', joining: '2022-08-22', gross: 56000 },
  { first: 'Manoj', last: 'Kumar', nick: 'Manu', gender: 'Male', dept: 'Events & Execution', role: 'Sound & Lighting Engineer', entity: 'Swaas Entertainment', type: 'Full-Time', status: 'Active', dob: '1991-04-02', joining: '2021-07-12', gross: 69000, hasAdvance: true },
  { first: 'Aishwarya', last: 'Krishnan', nick: 'Aish', gender: 'Female', dept: 'PR & Promotions', role: 'Press Release Writer', entity: 'J Media', type: 'Full-Time', status: 'Active', dob: '1997-08-20', joining: '2024-01-06', gross: 48000 },
  { first: 'Varun', last: 'Chakravarthy', nick: 'VC', gender: 'Male', dept: 'Digital & Social', role: 'SEO & Analytics Specialist', entity: 'YouWe Media', type: 'Full-Time', status: 'Active', dob: '1995-03-11', joining: '2023-01-09', gross: 59000 },
  { first: 'Nandini', last: 'Prasad', nick: 'Nandu', gender: 'Female', dept: 'Finance & Accounts', role: 'Payroll Executive', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1994-06-29', joining: '2022-05-02', gross: 54000 },
  { first: 'Rahul', last: 'Shetty', nick: 'Rah', gender: 'Male', dept: 'Creative & Production', role: 'DOP & Cinematographer', entity: 'Shreyas Multimedia', type: 'Full-Time', status: 'Active', dob: '1990-10-16', joining: '2020-02-18', gross: 108000, hasAdvance: true },
  { first: 'Swathi', last: 'Yadav', nick: 'Swatz', gender: 'Female', dept: 'Sales & BD', role: 'Key Account Executive', entity: 'Wassap Media', type: 'Full-Time', status: 'Active', dob: '1996-05-07', joining: '2023-09-04', gross: 52000 },
  { first: 'Kiran', last: 'Babu', nick: 'KB', gender: 'Male', dept: 'Events & Execution', role: 'Logistics Coordinator', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1993-02-21', joining: '2021-11-29', gross: 46000 },
  { first: 'Bhavna', last: 'Patel', nick: 'Bhavi', gender: 'Female', dept: 'Creative & Production', role: 'Graphic Designer', entity: 'Wassap Media', type: 'Full-Time', status: 'Active', dob: '1998-01-16', joining: '2024-03-18', gross: 44000 },
  { first: 'Sandeep', last: 'Vemuri', nick: 'Sandy', gender: 'Male', dept: 'PR & Promotions', role: 'Regional PR Head (AP/TS)', entity: 'J Media', type: 'Full-Time', status: 'Active', dob: '1989-11-24', joining: '2019-06-10', gross: 112000, hasAdvance: true },
  { first: 'Tejaswini', last: 'Gowda', nick: 'Teju', gender: 'Female', dept: 'Digital & Social', role: 'Influencer Partnerships Lead', entity: 'YouWe Media', type: 'Full-Time', status: 'Active', dob: '1995-07-04', joining: '2022-09-19', gross: 67000 },
  { first: 'Mahesh', last: 'Kancharla', nick: 'Mahi', gender: 'Male', dept: 'Events & Execution', role: 'Venue Permissions Manager', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1991-08-30', joining: '2020-10-05', gross: 71000 },
  { first: 'Ritu', last: 'Agarwal', nick: 'Rits', gender: 'Female', dept: 'Finance & Accounts', role: 'Vendor Billing Specialist', entity: 'Swaas Entertainment', type: 'Full-Time', status: 'Active', dob: '1994-04-13', joining: '2022-12-23', gross: 55000 },
  { first: 'Naveen', last: 'Rao', nick: 'Navi', gender: 'Male', dept: 'Creative & Production', role: 'DI Colorist', entity: 'Shreyas Multimedia', type: 'Full-Time', status: 'Active', dob: '1993-01-20', joining: '2021-08-09', gross: 77000 },
  { first: 'Sindhu', last: 'Pilli', nick: 'Sin', gender: 'Female', dept: 'HR & Operations', role: 'Admin & Facilities Lead', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1992-09-27', joining: '2020-06-01', gross: 58000 },
  { first: 'Gautam', last: 'Sastry', nick: 'Gau', gender: 'Male', dept: 'Sales & BD', role: 'Enterprise Revenue Manager', entity: 'Shreyas Media', type: 'Full-Time', status: 'Active', dob: '1990-12-03', joining: '2021-04-19', gross: 98000, hasAdvance: true },
  { first: 'Mounika', last: 'Reddy', nick: 'Mouni', gender: 'Female', dept: 'Digital & Social', role: 'Content Producer', entity: 'Wassap Media', type: 'Full-Time', status: 'Active', dob: '1997-03-14', joining: '2024-02-05', gross: 49000 },
  // Freelance (8)
  { first: 'Aditya', last: 'Vardhan', nick: 'Adi', gender: 'Male', dept: 'Creative & Production', role: 'Drone Cinematographer', entity: 'Shreyas Multimedia', type: 'Freelance', status: 'Active', dob: '1994-12-22', joining: '2024-05-12', gross: 55000 },
  { first: 'Zoya', last: 'Mirza', nick: 'Zoe', gender: 'Female', dept: 'PR & Promotions', role: 'Celebrity Stylist Consultant', entity: 'J Media', type: 'Freelance', status: 'Active', dob: '1995-02-08', joining: '2024-08-01', gross: 62000 },
  { first: 'Harsha', last: 'Pothula', nick: 'Harsh', gender: 'Male', dept: 'Creative & Production', role: '3D Stage Visualizer', entity: 'Swaas Entertainment', type: 'Freelance', status: 'Active', dob: '1992-06-18', joining: '2023-11-15', gross: 70000 },
  { first: 'Sravani', last: 'Kommu', nick: 'Srav', gender: 'Female', dept: 'Digital & Social', role: 'Copywriter (Telugu/EN)', entity: 'Wassap Media', type: 'Freelance', status: 'Active', dob: '1996-10-21', joining: '2025-01-10', gross: 42000 },
  { first: 'Kishore', last: 'Nallam', nick: 'Kish', gender: 'Male', dept: 'Events & Execution', role: 'Show Caller', entity: 'Shreyas Media', type: 'Freelance', status: 'Active', dob: '1989-03-07', joining: '2023-06-20', gross: 68000, hasAdvance: true },
  { first: 'Ishita', last: 'Sen', nick: 'Ishi', gender: 'Female', dept: 'Creative & Production', role: 'Motion Illustrator', entity: 'YouWe Media', type: 'Freelance', status: 'Active', dob: '1997-11-12', joining: '2025-03-04', gross: 48000 },
  { first: 'Pavan', last: 'Kalyan', nick: 'PK', gender: 'Male', dept: 'Events & Execution', role: 'Event Photographer', entity: 'Shreyas Media', type: 'Freelance', status: 'Active', dob: '1993-05-26', joining: '2024-04-02', gross: 52000 },
  { first: 'Ramya', last: 'Subramanian', nick: 'Ramz', gender: 'Female', dept: 'PR & Promotions', role: 'Chennai PR Consultant', entity: 'J Media', type: 'Freelance', status: 'Active', dob: '1991-09-14', joining: '2023-12-28', gross: 58000 },
  // Interns (6) -> total Active = 52!
  { first: 'Rithvik', last: 'Maddala', nick: 'Rith', gender: 'Male', dept: 'Digital & Social', role: 'Social Media Intern', entity: 'Wassap Media', type: 'Intern', status: 'Active', dob: '2003-12-25', joining: '2026-09-01', gross: 18000 },
  { first: 'Tanvi', last: 'Deshmukh', nick: 'Tans', gender: 'Female', dept: 'Creative & Production', role: 'Video Editing Intern', entity: 'Shreyas Multimedia', type: 'Intern', status: 'Active', dob: '2004-04-17', joining: '2026-08-15', gross: 16000 },
  { first: 'Akshay', last: 'Venu', nick: 'Akki', gender: 'Male', dept: 'Events & Execution', role: 'Event Ops Intern', entity: 'Shreyas Media', type: 'Intern', status: 'Active', dob: '2003-07-09', joining: '2026-10-01', gross: 15000 },
  { first: 'Neha', last: 'Chawla', nick: 'Neh', gender: 'Female', dept: 'PR & Promotions', role: 'PR & Media Intern', entity: 'J Media', type: 'Intern', status: 'Active', dob: '2004-01-05', joining: '2026-09-15', gross: 15000 },
  { first: 'Surya', last: 'Prakash', nick: 'Suri', gender: 'Male', dept: 'Sales & BD', role: 'Partnerships Intern', entity: 'YouWe Media', type: 'Intern', status: 'Active', dob: '2003-10-30', joining: '2026-11-02', gross: 16000 },
  { first: 'Charitha', last: 'Rao', nick: 'Chari', gender: 'Female', dept: 'HR & Operations', role: 'HR Operations Intern', entity: 'Shreyas Media', type: 'Intern', status: 'Active', dob: '2004-06-22', joining: '2026-10-12', gross: 15000 },
  // Past Squad (6) -> total Till Date = 58!
  { first: 'Vivek', last: 'Anand', nick: 'Viv', gender: 'Male', dept: 'Sales & BD', role: 'Account Manager', entity: 'Shreyas Media', type: 'Full-Time', status: 'Resigned', dob: '1991-02-11', joining: '2020-05-14', gross: 76000, exitDate: '2026-08-31', exitReason: 'Relocating to Bengaluru for family reasons' },
  { first: 'Shilpa', last: 'Rathore', nick: 'Shilps', gender: 'Female', dept: 'Digital & Social', role: 'Community Lead', entity: 'Wassap Media', type: 'Full-Time', status: 'Resigned', dob: '1995-08-03', joining: '2022-02-01', gross: 61000, exitDate: '2026-09-30', exitReason: 'Pursuing higher studies' },
  { first: 'Chetan', last: 'Kulkarni', nick: 'Chet', gender: 'Male', dept: 'Events & Execution', role: 'Production Executive', entity: 'Swaas Entertainment', type: 'Full-Time', status: 'Terminated', dob: '1993-11-19', joining: '2023-03-06', gross: 48000, exitDate: '2026-06-15', exitReason: 'Repeated policy non-compliance' },
  { first: 'Pallavi', last: 'Kamat', nick: 'Pal', gender: 'Female', dept: 'Creative & Production', role: 'Senior Illustrator', entity: 'Shreyas Multimedia', type: 'Full-Time', status: 'Resigned', dob: '1994-05-24', joining: '2021-09-13', gross: 69000, exitDate: '2026-10-31', exitReason: 'Accepted independent studio role' },
  { first: 'Raghav', last: 'Bansal', nick: 'Ragz', gender: 'Male', dept: 'Finance & Accounts', role: 'Accounts Executive', entity: 'Shreyas Media', type: 'Full-Time', status: 'Terminated', dob: '1992-07-08', joining: '2022-04-18', gross: 52000, exitDate: '2026-05-20', exitReason: 'Contract ended after review' },
  { first: 'Gitanjali', last: 'Verma', nick: 'Gita', gender: 'Female', dept: 'PR & Promotions', role: 'PR Associate', entity: 'J Media', type: 'Intern', status: 'Resigned', dob: '2002-09-16', joining: '2026-01-10', gross: 15000, exitDate: '2026-07-10', exitReason: 'Internship tenure completed' },
];

const BLOOD_GROUPS: BloodGroup[] = ['O+', 'A+', 'B+', 'AB+', 'O-', 'A-', 'B-', 'AB-'];
const SHIRT_SIZES: ShirtSize[] = ['S', 'M', 'L', 'XL', 'XXL'];
const QUALIFICATIONS = [
  'B.Tech — Computer Science',
  'MBA — Media & Entertainment',
  'B.Des — Visual Communication',
  'BA — Mass Communication & Journalism',
  'B.Com — Finance & Accounts',
  'M.Sc — Digital Film Production',
  'BBA — Event Management',
];
const PREV_COMPANIES = [
  'Ramoji Film City Productions',
  'BookMyShow Live',
  'Aha Media Pvt. Ltd.',
  'Sithara Entertainments',
  'TV9 Digital Network',
  'Only Much Louder',
  'Fresher / Campus Cohort',
];
const AREAS = [
  'Jubilee Hills, Hyderabad',
  'Banjara Hills, Hyderabad',
  'Madhapur, Hyderabad',
  'Kondapur, Hyderabad',
  'Gachibowli, Hyderabad',
  'Filmnagar, Hyderabad',
  'Srinagar Colony, Hyderabad',
  'Andheri West, Mumbai',
];
const HOBBIES = [
  'Cinema screenings, vinyl collecting, weekend road trips',
  'Photography, specialty coffee, live indie gigs',
  'Cricket, fitness training, documentary filmmaking',
  'Sketching, UI experiments, travel blogging',
  'Cooking regional food, music festivals, reading memoirs',
];
const LANGUAGES = [
  'Telugu, English, Hindi',
  'English, Hindi, Tamil',
  'Telugu, English, Kannada',
  'English, Hindi, Marathi',
  'Telugu, English, Malayalam',
];
const CAREER_GOALS = [
  'Scale flagship live cinema experiences across pan-India venues.',
  'Build high-impact digital storytelling engines for film releases.',
  'Lead creative direction for theatrical and OTT brand campaigns.',
  'Streamline operations and create an inspiring studio culture.',
];
const OPEN_BOX_NOTES = [
  'Thrilled to be part of the Shreyas Media release season.',
  'Would love more cross-team creative jam sessions every Friday.',
  'Excited to take on bigger pan-India live event launches.',
  'Grateful for the collaborative energy across departments.',
];
const INSURERS = [
  'Star Health & Allied Insurance',
  'ICICI Lombard Corporate Care',
  'HDFC ERGO Group Health',
  'Niva Bupa Corporate Shield',
];

function makeAadhar(i: number): string {
  const a = 4200 + ((i * 73) % 5000);
  const b = 1100 + ((i * 131) % 8000);
  const c = 3100 + ((i * 97) % 6000);
  return `${a} ${b} ${c}`;
}

function makePan(first: string, last: string, i: number): string {
  const f = (first.charAt(0) || 'A').toUpperCase();
  const l = (last.charAt(0) || 'Z').toUpperCase();
  const num = String(1040 + i * 17).slice(-4);
  const tail = String.fromCharCode(65 + (i % 26));
  return `${f}BC${l}P${num}${tail}`;
}

function buildSeedEmployee(person: PersonSeed, index: number): Employee {
  const num = 1001 + index;
  const squadId = `SM-${num}`;
  const slug = `${person.first.toLowerCase().replace(/\s+/g, '.')}.${person.last.toLowerCase()}`;
  const email = `${slug}@shreyasmedia.com`;
  const phoneBase = `98${String(48000000 + index * 137913).slice(0, 8)}`;
  const altBase = `90${String(12000000 + index * 91823).slice(0, 8)}`;
  const emgBase = `94${String(40000000 + index * 65431).slice(0, 8)}`;
  const entityIndex = ENTITIES.indexOf(person.entity);
  const coverUrl = COVER_IMAGES[(entityIndex >= 0 ? entityIndex : index) % COVER_IMAGES.length];
  const dpColor = DP_PALETTES[index % DP_PALETTES.length];
  const area = AREAS[index % AREAS.length];
  const city = area.includes('Mumbai') ? 'Mumbai, MH 400053' : 'Hyderabad, TS 500033';

  const isSalaried = person.type === 'Full-Time';
  const basicSalary = Math.round(person.gross * 0.45);
  const hra = Math.round(person.gross * 0.25);
  const otherAllowances = Math.max(0, person.gross - basicSalary - hra);
  const employeePf = isSalaried ? Math.min(1800, Math.round(basicSalary * 0.12)) : 0;
  const employerPf = employeePf;
  const tds =
    person.gross >= 100000
      ? Math.round(person.gross * 0.1)
      : person.gross >= 70000
        ? Math.round(person.gross * 0.05)
        : 0;
  const pt = isSalaried ? 200 : 0;

  const salaryConfig = {
    grossSalary: person.gross,
    basicSalary,
    hra,
    otherAllowances,
    employeePf,
    employerPf,
    tds,
    pt,
    workingDays: 26,
    lopDays: 0,
  };

  const salaryAdvances: SalaryAdvance[] = person.hasAdvance
    ? [
        {
          id: `adv-${squadId}-1`,
          amount: 40000 + (index % 3) * 15000,
          monthlyDeduction: 5000 + (index % 2) * 2500,
          recoveredAmount: 10000 + (index % 2) * 5000,
          dateTime: '2026-09-12T11:30',
          approvedBy: 'raaaj',
          transactionDetails: `IMPS/UTR${625500112200 + index * 37} — HDFC Corporate`,
          proofFileName: `advance_receipt_${squadId}.pdf`,
          active: true,
        },
      ]
    : [];

  const advDeduction = getMonthlyAdvanceDeduction({ salaryAdvances });
  const breakdown = calculateSalaryBreakdown(salaryConfig, advDeduction);

  const payslips: PayslipRecord[] =
    person.status === 'Active'
      ? [
          {
            id: `ps-${squadId}-2026-11`,
            month: 'November 2026',
            generatedAt: '2026-12-01T10:15:00.000Z',
            workingDays: 26,
            lopDays: 0,
            grossSalary: salaryConfig.grossSalary,
            basicSalary: salaryConfig.basicSalary,
            hra: salaryConfig.hra,
            otherAllowances: salaryConfig.otherAllowances,
            employeePf: salaryConfig.employeePf,
            employerPf: salaryConfig.employerPf,
            tds: salaryConfig.tds,
            pt: salaryConfig.pt,
            lopDeduction: 0,
            advanceDeduction: advDeduction,
            totalDeductions: breakdown.totalDeductions,
            netSalary: breakdown.netSalary,
            status: 'Paid',
          },
          {
            id: `ps-${squadId}-2026-10`,
            month: 'October 2026',
            generatedAt: '2026-11-01T09:40:00.000Z',
            workingDays: 26,
            lopDays: index % 9 === 0 ? 1 : 0,
            grossSalary: salaryConfig.grossSalary,
            basicSalary: salaryConfig.basicSalary,
            hra: salaryConfig.hra,
            otherAllowances: salaryConfig.otherAllowances,
            employeePf: salaryConfig.employeePf,
            employerPf: salaryConfig.employerPf,
            tds: salaryConfig.tds,
            pt: salaryConfig.pt,
            lopDeduction: index % 9 === 0 ? Math.round(salaryConfig.grossSalary / 26) : 0,
            advanceDeduction: advDeduction,
            totalDeductions:
              breakdown.totalDeductions +
              (index % 9 === 0 ? Math.round(salaryConfig.grossSalary / 26) : 0),
            netSalary: Math.max(
              0,
              breakdown.netSalary -
                (index % 9 === 0 ? Math.round(salaryConfig.grossSalary / 26) : 0)
            ),
            status: 'Paid',
          },
        ]
      : [];

  const aadharNumber = makeAadhar(index);
  const panNumber = makePan(person.first, person.last, index);

  const documents: EmployeeDocument[] = [
    {
      id: `doc-${squadId}-aadhar`,
      name: 'Aadhar Card',
      docNumber: aadharNumber,
      category: 'Aadhar Card',
      fileName: `${person.first}_Aadhar.pdf`,
      fileType: 'application/pdf',
      uploadedAt: `${person.joining}T10:00:00.000Z`,
    },
    {
      id: `doc-${squadId}-pan`,
      name: 'PAN Card',
      docNumber: panNumber,
      category: 'PAN Card',
      fileName: `${person.first}_PAN.pdf`,
      fileType: 'application/pdf',
      uploadedAt: `${person.joining}T10:05:00.000Z`,
    },
    {
      id: `doc-${squadId}-qual`,
      name: 'Qualification Proof',
      docNumber: `DEG-${2014 + (index % 9)}-${300 + index}`,
      category: 'Qualification Proof',
      fileName: `${person.first}_Degree_Certificate.pdf`,
      fileType: 'application/pdf',
      uploadedAt: `${person.joining}T10:15:00.000Z`,
    },
    {
      id: `doc-${squadId}-photo`,
      name: 'Passport Size Photo',
      docNumber: `IMG-${num}`,
      category: 'Passport Photo',
      fileName: `${person.first}_Passport.jpg`,
      fileType: 'image/jpeg',
      uploadedAt: `${person.joining}T10:20:00.000Z`,
    },
  ];

  const fatherFirsts = ['Srinivas', 'Venkatesh', 'Ramesh', 'Prakash', 'Rajesh', 'Suresh', 'Mahender'];
  const motherFirsts = ['Padma', 'Lakshmi', 'Kavitha', 'Sunitha', 'Anitha', 'Suvarna', 'Radha'];

  // Apply realistic studio portrait DPs cleanly across top featured cards
  let dpDataUrl: string | undefined;
  if (index === 0) dpDataUrl = MALE_DP_IMAGES[0];
  else if (index === 1) dpDataUrl = FEMALE_DP_IMAGES[0];
  else if (index === 2) dpDataUrl = MALE_DP_IMAGES[1];
  else if (index === 3) dpDataUrl = FEMALE_DP_IMAGES[1];
  else if (index === 4) dpDataUrl = MALE_DP_IMAGES[2];
  else if (index === 5) dpDataUrl = FEMALE_DP_IMAGES[2];

  const assets =
    index < 12 && person.status === 'Active'
      ? [
          {
            id: `ast-${squadId}-1`,
            assetType: 'Laptop',
            assetName: index % 2 === 0 ? 'MacBook Pro 14" (M3)' : 'Dell Latitude 5440',
            serialNumber: index % 2 === 0 ? `C02X${1000 + index}MD6R` : `DL5440-${8100 + index}`,
            givenDate: person.joining,
            photos: [],
            remarks: 'Issued with charger and protective sleeve.',
            status: 'Assigned' as const,
          },
          ...(index % 2 === 0
            ? [
                {
                  id: `ast-${squadId}-2`,
                  assetType: 'SIM Card',
                  assetName: 'Corporate Postpaid SIM',
                  serialNumber: `8991000900${1000 + index}`,
                  simNumber: `8991000900${1000 + index}`,
                  mobileNumber: phoneBase,
                  carrier: 'Airtel Business',
                  givenDate: person.joining,
                  photos: [],
                  remarks: 'Unlimited voice & 100GB corporate data plan.',
                  status: 'Assigned' as const,
                },
              ]
            : []),
        ]
      : [];

  const notes =
    index < 6
      ? [
          {
            id: `note-${squadId}-1`,
            content: `Key contributor across ${person.dept} release campaigns. POC approved for priority event launches.`,
            createdAt: '2026-11-18T11:20:00.000Z',
            author: 'raaaj',
            pinned: index === 0,
          },
        ]
      : [];

  const salaryRevisions =
    index < 8 && person.type === 'Full-Time'
      ? [
          {
            id: `srev-${squadId}-1`,
            effectiveDate: '2026-04-01',
            previousGross: Math.round(person.gross * 0.88),
            newGross: person.gross,
            previousNet: Math.round(breakdown.netSalary * 0.89),
            newNet: breakdown.netSalary,
            reason: 'Annual appraisal FY 2026–27',
            updatedBy: 'raaaj',
            salaryConfig,
          },
        ]
      : [];

  const designationRevisions =
    index < 6
      ? [
          {
            id: `drev-${squadId}-1`,
            effectiveDate: '2025-04-01',
            previousDesignation: person.role.replace(/^(Senior |Head of |VP )/, 'Associate '),
            newDesignation: person.role,
            previousDepartment: person.dept,
            newDepartment: person.dept,
            previousEntity: person.entity,
            newEntity: person.entity,
            remarks: 'Promoted after successful multi-city film launch season.',
            updatedBy: 'raaaj',
          },
        ]
      : [];

  const entryChecklist = DEFAULT_APP_SETTINGS.entryChecklistTemplate.map((label, ci) => ({
    id: `ent-${squadId}-${ci}`,
    label,
    completed: person.status === 'Active' && (index >= 48 ? ci < 4 : true),
    completedAt:
      person.status === 'Active' && (index >= 48 ? ci < 4 : true)
        ? `${person.joining}T11:00:00.000Z`
        : undefined,
    completedBy:
      person.status === 'Active' && (index >= 48 ? ci < 4 : true) ? 'raaaj' : undefined,
  }));

  const exitChecklist =
    person.status !== 'Active'
      ? DEFAULT_APP_SETTINGS.exitChecklistTemplate.map((label, ci) => ({
          id: `ext-${squadId}-${ci}`,
          label,
          completed: true,
          completedAt: person.exitDate ? `${person.exitDate}T16:00:00.000Z` : undefined,
          completedBy: 'raaaj',
        }))
      : [];

  return {
    id: `emp-${num}`,
    squadId,
    entity: person.entity,
    department: person.dept,
    designation: person.role,
    employmentType: person.type,
    status: person.status,
    poc: index % 2 === 0 ? 'Divya Srinivasan' : 'Rohan Kulkarni',
    exitDate: person.exitDate,
    exitReason: person.exitReason,

    dpDataUrl,
    dpColor,
    coverUrl,

    firstName: person.first,
    lastName: person.last,
    nickname: person.nick,
    fatherName: `${fatherFirsts[index % fatherFirsts.length]} ${person.last}`,
    motherName: `${motherFirsts[(index + 2) % motherFirsts.length]} ${person.last}`,
    dob: person.dob,
    gender: person.gender,
    maritalStatus: (index % 3 === 0 ? 'Married' : 'Single') as MaritalStatus,
    bloodGroup: BLOOD_GROUPS[index % BLOOD_GROUPS.length],

    email,
    companyEmail: email,
    phone: phoneBase,
    altPhone: altBase,
    whatsapp: phoneBase,
    emergencyContactName: `${fatherFirsts[(index + 1) % fatherFirsts.length]} ${person.last}`,
    emergencyPhone: emgBase,
    permanentAddress: `Plot ${12 + index}, ${area}, ${city}`,
    currentAddress: `Flat ${201 + (index % 15)}, Road No. ${3 + (index % 12)}, ${area}`,

    qualification: QUALIFICATIONS[index % QUALIFICATIONS.length],
    joiningDate: person.joining,
    previousCompany: person.type === 'Intern' ? 'Fresher / Campus Cohort' : PREV_COMPANIES[index % PREV_COMPANIES.length],
    previousCtc: person.type === 'Intern' ? 'N/A' : `₹${Math.max(3, Math.round((person.gross * 10) / 100000))}.0 LPA`,

    accountHolderName: `${person.first} ${person.last}`,
    accountNumber: `50100${String(42001000 + index * 9137).slice(0, 9)}`,
    ifscCode: index % 2 === 0 ? 'HDFC0001204' : 'ICIC0000812',
    bankBranch: index % 2 === 0 ? 'Jubilee Hills, Hyderabad' : 'Banjara Hills, Hyderabad',
    upiId: `${person.first.toLowerCase().replace(/\s+/g, '')}${index}@okhdfcbank`,
    aadharNumber,
    panNumber,

    linkedin: `https://linkedin.com/in/${slug}`,
    facebook: `https://facebook.com/${slug.replace('.', '')}`,
    instagram: `https://instagram.com/${person.nick.toLowerCase()}.${person.last.toLowerCase()}`,
    twitter: `https://x.com/${person.nick.toLowerCase()}_sm`,
    otherSocial: '',
    hobbies: HOBBIES[index % HOBBIES.length],
    languagesKnown: LANGUAGES[index % LANGUAGES.length],
    shirtSize: SHIRT_SIZES[index % SHIRT_SIZES.length],
    careerGoal: CAREER_GOALS[index % CAREER_GOALS.length],
    openBoxNote: OPEN_BOX_NOTES[index % OPEN_BOX_NOTES.length],

    documents,
    salaryConfig,
    salaryAdvances,
    payslips,
    insurance: {
      provider: INSURERS[index % INSURERS.length],
      policyNumber: `SMG-HLTH-2026-${4000 + index}`,
      memberId: `SHY-${num}-01`,
      planType: index % 3 === 0 ? 'Family Floater (1+3)' : 'Individual Comprehensive',
      sumInsured: person.type === 'Intern' ? 200000 : person.gross >= 100000 ? 1000000 : 500000,
      validFrom: '2026-04-01',
      validTill: '2027-03-31',
      tpaContact: '1800-425-9900',
    },
    activityLogs: [
      {
        id: `log-${squadId}-init`,
        timestamp: `${person.joining}T09:30:00.000Z`,
        actor: 'raaaj',
        action: 'Profile Enrolled',
        section: 'Master Form',
        details: `Enrolled via Shreyas Media Master Form (${squadId}) in ${person.dept}.`,
      },
      ...(person.status !== 'Active' && person.exitDate
        ? [
            {
              id: `log-${squadId}-exit`,
              timestamp: `${person.exitDate}T17:00:00.000Z`,
              actor: 'raaaj',
              action: person.status === 'Terminated' ? 'Employee Terminated' : 'Marked as Resigned',
              section: 'Status',
              details: person.exitReason || 'Moved to Past Squad.',
            },
          ]
        : []),
    ],
    notes,
    salaryRevisions,
    designationRevisions,
    assets,
    entryChecklist,
    exitChecklist,
  };
}

export function createSeedEmployees(): Employee[] {
  const base = PEOPLE_SEEDS.map((person, index) => buildSeedEmployee(person, index));

  // Add 1 sample Draft / Queue candidate (Hola submitted) awaiting HR review & Publish
  const draftCandidate = buildSeedEmployee(
    {
      first: 'Aarav',
      last: 'Kulkarni',
      nick: 'Avi',
      gender: 'Male',
      dept: 'Digital & Social',
      role: 'Pending Assignment',
      entity: 'Wassap Media',
      type: 'Full-Time',
      status: 'Draft',
      dob: '1997-08-14',
      joining: '2027-01-04',
      gross: 58000,
    },
    58
  );
  draftCandidate.id = 'draft-aarav';
  draftCandidate.squadId = 'PENDING';
  draftCandidate.status = 'Draft';
  draftCandidate.dpDataUrl = MALE_DP_IMAGES[1];
  draftCandidate.entryChecklist = [];
  draftCandidate.payslips = [];
  draftCandidate.assets = [];
  draftCandidate.activityLogs = [
    {
      id: 'log-draft-aarav',
      timestamp: '2026-12-17T14:22:00.000Z',
      actor: 'Aarav Kulkarni',
      action: 'Hola Form Submitted',
      section: 'Drafts / Queue',
      details: 'Candidate completed Shreyas Squad DNA review & enrollment form via invite link.',
    },
  ];

  // Add 1 sample Exit In Progress employee so Formalities -> Exit Checklist is immediately populated
  const exitEmployee = buildSeedEmployee(
    {
      first: 'Suhani',
      last: 'Reddy',
      nick: 'Suhu',
      gender: 'Female',
      dept: 'PR & Promotions',
      role: 'PR Account Executive',
      entity: 'J Media',
      type: 'Full-Time',
      status: 'Exit In Progress',
      dob: '1996-03-19',
      joining: '2022-07-04',
      gross: 54000,
      exitDate: '2026-12-31',
      exitReason: 'Moving overseas for masters program',
    },
    59
  );
  exitEmployee.id = 'emp-exit-demo';
  exitEmployee.squadId = 'SM-1059';
  exitEmployee.status = 'Exit In Progress';
  exitEmployee.exitTargetStatus = 'Resigned';
  exitEmployee.exitDecisionDate = '2026-12-05';
  exitEmployee.exitNotes = 'Smooth handover in progress. Laptop and SIM pending return.';
  exitEmployee.dpDataUrl = FEMALE_DP_IMAGES[2];
  exitEmployee.exitChecklist = DEFAULT_APP_SETTINGS.exitChecklistTemplate.map((label, i) => ({
    id: `ext-demo-${i}`,
    label,
    completed: i < 3,
    completedAt: i < 3 ? '2026-12-16T15:00:00.000Z' : undefined,
    completedBy: i < 3 ? 'raaaj' : undefined,
  }));

  return [...base, draftCandidate, exitEmployee];
}

export { DEPARTMENTS, ENTITIES };

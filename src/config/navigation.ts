import type { LucideIcon } from 'lucide-react';
import {
  BookUser, Smartphone, Trophy, BriefcaseBusiness,
  CalendarHeart,
  ClipboardCheck,
  FileText,
  FolderOpen,
  Inbox,
  Laptop,
  Orbit,
  ReceiptIndianRupee,
  Settings,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';

export interface NavSubItem {
  id: string;
  label: string;
  description: string;
}

export interface NavItem {
  id: string;
  label: string;
  icon: LucideIcon;
  description?: string;
  children?: NavSubItem[];
}

export interface ActiveViewMeta {
  id: string;
  label: string;
  parentLabel?: string;
  description: string;
  icon: LucideIcon;
}

export const NAV_ITEMS: NavItem[] = [
  {
    id: 'galaxy',
    label: 'Galaxy',
    icon: Orbit,
    description: 'Main dashboard with all snapshots across Shreyas Media.',
  },
  {
    id: 'squad',
    label: 'Squad',
    icon: Users,
    children: [
      {
        id: 'squad-active',
        label: 'Active Squad',
        description: 'Current full-time and active team members.',
      },
      {
        id: 'squad-interns',
        label: 'Interns',
        description: 'Active interns, cohorts, and mentorship details.',
      },
      {
        id: 'squad-past',
        label: 'Past Squad',
        description: 'Former team members and alumni records.',
      },
      {
        id: 'squad-drafts',
        label: 'Drafts / Queue',
        description: 'Invited, AI-scanned, and Hola-submitted profiles awaiting HR review & publishing.',
      },
      {
        id: 'squad-trash',
        label: 'Trash',
        description: 'Deleted Active Squad and Draft profiles stored safely for restore or permanent removal.',
      },
    ],
  },
  {
    id: 'special-days',
    label: 'Special Days',
    icon: CalendarHeart,
    children: [
      {
        id: 'special-birthdays',
        label: 'Birthdays',
        description: 'Upcoming and monthly team birthdays.',
      },
      {
        id: 'special-anniversaries',
        label: 'Anniversaries',
        description: 'Work anniversaries and tenure milestones.',
      },
      {
        id: 'special-festivals',
        label: 'Festivals',
        description: 'Company holidays and festival calendar.',
      },
    ],
  },
  {
    id: 'payroll',
    label: 'Payroll',
    icon: Wallet,
    children: [
      {
        id: 'payroll-generator',
        label: 'Payroll Generator',
        description: 'Process monthly payroll, upload salary files for moderation, and push payslips.',
      },
      {
        id: 'salary-sheet',
        label: 'Salary Sheet Generator',
        description: 'Print-ready consolidated salary sheet for management review and approval.',
      },
    ],
  },
  {
    id: 'formalities',
    label: 'Formalities',
    icon: ClipboardCheck,
    children: [
      {
        id: 'formalities-entry',
        label: 'Entry Checklist',
        description: 'Onboarding steps and documentation for new joiners.',
      },
      {
        id: 'formalities-exit',
        label: 'Exit Checklist',
        description: 'Offboarding steps, handovers, and clearance tracking.',
      },
    ],
  },
  {
    id: 'settings',
    label: 'Settings',
    icon: Settings,
    description: 'Workspace preferences and organization configuration.',
  },
  {
    id: 'letters',
    label: 'Letters',
    icon: FileText,
    description: 'Offer letters, experience certificates, and official templates.',
  },
  {
    id: 'content-ai',
    label: 'Content AI',
    icon: Sparkles,
    children: [
      {
        id: 'content-writer',
        label: 'Writer',
        description: 'Universal AI writer for emails, WhatsApp wishes, policies, announcements, and HR replies.',
      },
      {
        id: 'content-image',
        label: 'Image',
        description: 'Configure Birthday & Anniversary templates and generate Squad ID posters matching your style.',
      },
    ],
  },
  {
    id: 'insurances',
    label: 'Insurances',
    icon: ShieldCheck,
    description: 'Team health coverage, policies, and renewal tracking.',
  },
  {
    id: 'assets',
    label: 'Asset Management',
    icon: Laptop,
    description: 'Track company laptops, phones, gear, invoices, warranties, repairs, transfers, and exit clearance.',
  },
  {
    id: 'media-manager',
    label: 'Media Manager',
    icon: FolderOpen,
    description: 'Searchable folders for Aadhar, PAN, bank details, insurance cards, payslips, photos, and letters.',
  },
  {
    id: 'reimbursements',
    label: 'Reimbursements',
    icon: ReceiptIndianRupee,
    description: 'Event travel, stay, logistics & out-of-pocket claims with multi-bill uploads and approvals.',
  },
  {
    id: 'requests',
    label: 'Requests & Approvals',
    icon: Inbox,
    description: 'Approve employee bank detail updates, leave applications, and HR/Accounts/Admin requests.',
  },
  { id: 'engagement', label: 'Squad Engagement', icon: Trophy, description: 'Events, ideas, rewards, Speak Up and Shreyas DNA.' },
  { id: 'jobs', label: 'Jobs & Referrals', icon: BriefcaseBusiness, description: 'Vacancies, application forms and referrals.' },
  { id: 'app-management', label: 'App Management', icon: Smartphone, description: 'Manage employee app content, notifications and releases.' },
  {
    id: 'contacts',
    label: 'Contacts',
    icon: BookUser,
    description: 'Published Squad member contact directory.',
  },
];

export const DEFAULT_VIEW_ID = 'galaxy';

export function resolveActiveView(viewId: string): ActiveViewMeta {
  for (const item of NAV_ITEMS) {
    if (item.id === viewId && !item.children) {
      return {
        id: item.id,
        label: item.label,
        description: item.description ?? '',
        icon: item.icon,
      };
    }

    if (item.children) {
      const sub = item.children.find((child) => child.id === viewId);
      if (sub) {
        return {
          id: sub.id,
          label: sub.label,
          parentLabel: item.label,
          description: sub.description,
          icon: item.icon,
        };
      }
    }
  }

  const fallback = NAV_ITEMS[0];
  return {
    id: fallback.id,
    label: fallback.label,
    description: fallback.description ?? '',
    icon: fallback.icon,
  };
}

export function findParentId(viewId: string): string | null {
  for (const item of NAV_ITEMS) {
    if (item.children?.some((child) => child.id === viewId)) {
      return item.id;
    }
  }
  return null;
}

import {
  BagPlusIcon,
  BanknoteIcon,
  BoxIcon,
  CalendarIcon,
  CalendarPlusIcon,
  ClockIcon,
  HomeIcon,
  IdCardIcon,
  ReceiptIcon,
  ScissorsIcon,
  ShieldIcon,
  TagIcon,
  UsersIcon,
  WalletIcon,
} from "@/components/ui/icons";

export const SIDEBAR_COOKIE = "sidebar_collapsed";

export interface NavItem {
  label: string;
  href: string;
  icon: (props: React.SVGProps<SVGSVGElement>) => React.ReactNode;
  /** Only highlight on an exact match (for parent routes like /dashboard). */
  exact?: boolean;
  /** Shown only to the owner (see selectIsOwner). The backend still enforces access. */
  ownerOnly?: boolean;
}

export interface NavSection {
  title?: string;
  items: NavItem[];
}

/**
 * Sidebar entries. Each module (Bookings, Orders, Deals, ...) is added here
 * when its page is implemented, so the sidebar never links to a missing page.
 */
export const navigation: NavSection[] = [
  {
    items: [
      { label: "Dashboard", href: "/dashboard", icon: HomeIcon, exact: true },
    ],
  },
  {
    title: "Sales",
    items: [
      { label: "New order", href: "/dashboard/orders/new", icon: BagPlusIcon },
      { label: "Orders", href: "/dashboard/orders", icon: ReceiptIcon },
    ],
  },
  {
    title: "Appointments",
    items: [
      { label: "New booking", href: "/dashboard/bookings/new", icon: CalendarPlusIcon },
      { label: "Bookings", href: "/dashboard/bookings", icon: CalendarIcon },
    ],
  },
  {
    title: "Clients",
    items: [{ label: "Customers", href: "/dashboard/customers", icon: UsersIcon }],
  },
  {
    title: "Catalog",
    items: [
      { label: "Services", href: "/dashboard/services", icon: ScissorsIcon },
      { label: "Deals", href: "/dashboard/deals", icon: TagIcon },
      { label: "Products", href: "/dashboard/products", icon: BoxIcon },
    ],
  },
  {
    title: "Team",
    items: [
      { label: "Attendance", href: "/dashboard/attendance", icon: ClockIcon },
      { label: "Employees", href: "/dashboard/employees", icon: IdCardIcon },
    ],
  },
  {
    title: "Finance",
    items: [
      { label: "Expenses", href: "/dashboard/expenses", icon: BanknoteIcon },
      { label: "Income", href: "/dashboard/income", icon: WalletIcon, ownerOnly: true },
    ],
  },
  { title: "Settings", items: [{ label: "Security", href: "/dashboard/settings/security", icon: ShieldIcon }] },
];

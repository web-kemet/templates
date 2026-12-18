export type CustomerProfile = {
  id: string;
  first_name: string | null;
  last_name: string | null;
  company_name: string | null;
  email: string | null;
  phone: string | null;
  has_account: boolean;
  created_at: string;
  updated_at: string;
  display_shortened: boolean;
};
export type CustomerDirectoryData = {
  customers: CustomerProfile[];
  count: number;
  offset: number;
  limit: number;
  filters: { q: string; account: string; offset: number };
};
export type CustomerAddress = {
  id: string;
  address_name: string | null;
  first_name: string | null;
  last_name: string | null;
  company: string | null;
  address_1: string | null;
  address_2: string | null;
  city: string | null;
  province: string | null;
  postal_code: string | null;
  country_code: string | null;
  phone: string | null;
  is_default_shipping: boolean;
  is_default_billing: boolean;
  display_shortened: boolean;
};
export type CustomerOrder = {
  id: string;
  display_id: number | string;
  status: string;
  created_at: string;
  currency_code: string;
  accounting: Record<
    "current_order_total" | "paid_total" | "refunded_total",
    string
  > | null;
};
export type CustomerDetailData = {
  customer: CustomerProfile;
  addresses: {
    items: CustomerAddress[];
    count: number;
    offset: number;
    limit: number;
  };
  orders: {
    items: CustomerOrder[];
    count: number;
    offset: number;
    limit: number;
  };
};

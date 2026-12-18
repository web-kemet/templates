export type TaxonomyRecord = {
  id: string;
  name: string;
  handle: string;
  product_count: number;
  updated_at: string;
  description?: string;
  parent_category_id?: string | null;
  is_active?: boolean;
  is_internal?: boolean;
  rank?: number | string;
  child_count?: number;
};
export type TaxonomyState = {
  collections: TaxonomyRecord[];
  categories: TaxonomyRecord[];
  revision: string;
  limit: number;
  product: null | {
    id: string;
    collection_id: string | null;
    category_ids: string[];
    revision: string;
  };
};

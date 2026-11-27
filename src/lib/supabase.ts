import { createClient, type SupabaseClient } from '@supabase/supabase-js';

let cachedAdminClient: SupabaseClient | null = null;

export function getSupabaseUrl(): string | null {
  if (process.env.SUPABASE_URL && process.env.SUPABASE_URL.startsWith('https://')) {
    return process.env.SUPABASE_URL
      .trim()
      .replace(/\/rest\/v1\/?$/i, '')
      .replace(/\/+$/, '');
  }
  if (process.env.SUPABASE_PROJECT_ID && /^[a-z0-9-]+$/i.test(process.env.SUPABASE_PROJECT_ID.trim())) {
    return `https://${process.env.SUPABASE_PROJECT_ID.trim()}.supabase.co`;
  }
  return null;
}

export function getSupabaseBucket(): string {
  return (process.env.SUPABASE_STORAGE_BUCKET || 'student-documents').trim();
}

export function isSupabaseStorageConfigured(): boolean {
  return Boolean(getSupabaseUrl() && process.env.SUPABASE_SERVICE_ROLE_KEY?.trim());
}

export function getSupabaseAdmin(): SupabaseClient | null {
  const url = getSupabaseUrl();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  if (!cachedAdminClient) {
    cachedAdminClient = createClient(url, serviceKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
    });
  }
  return cachedAdminClient;
}

export async function ensureSupabasePrivateBucket(): Promise<string | null> {
  const client = getSupabaseAdmin();
  if (!client) return null;
  const bucket = getSupabaseBucket();

  const { data: buckets, error: listErr } = await client.storage.listBuckets();
  if (listErr) {
    throw new Error(`Supabase storage connection failed: ${listErr.message}`);
  }

  const exists = buckets?.some((b) => b.name === bucket);
  if (!exists) {
    const { error: createErr } = await client.storage.createBucket(bucket, {
      public: false,
      fileSizeLimit: 5 * 1024 * 1024,
      allowedMimeTypes: ['application/pdf', 'image/jpeg', 'image/png', 'image/webp'],
    });
    if (createErr && !createErr.message.toLowerCase().includes('already exists')) {
      throw new Error(`Could not initialize private Supabase bucket: ${createErr.message}`);
    }
  }
  return bucket;
}

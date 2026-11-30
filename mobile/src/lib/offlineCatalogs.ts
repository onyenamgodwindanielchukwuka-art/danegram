import NetInfo from '@react-native-community/netinfo';
import { readOfflineRecord, saveOfflineRecord } from './offline';
import { supabase } from './supabase';

export type OfflineGroup = {
  id: string;
  creator_id: string;
  name: string;
  description: string | null;
  category: string | null;
  visibility: 'public';
  created_at: string | null;
  member_count: number;
};

export type OfflineMarketplaceListing = {
  id: string;
  seller_id: string;
  title: string;
  description: string | null;
  category: string | null;
  price: number | null;
  currency: string | null;
  status: 'active';
  created_at: string | null;
};

export type OfflineBookingService = {
  id: string;
  provider_id: string;
  title: string;
  description: string | null;
  category: string | null;
  price: number | null;
  currency: string | null;
  duration_minutes: number | null;
  is_active: boolean;
  created_at: string | null;
};

export type OfflineCatalogResult = {
  groups: OfflineGroup[];
  marketplace: OfflineMarketplaceListing[];
  bookingServices: OfflineBookingService[];
  stale: boolean;
};

const EMPTY: OfflineCatalogResult = {
  groups: [], marketplace: [], bookingServices: [], stale: false,
};

/**
 * Read-only public catalogs for offline discovery. These queries deliberately
 * exclude membership state, orders, bookings, listing media, payment details,
 * and all private records. RLS remains the authority for online reads.
 */
export async function loadOfflinePublicCatalogs(accountId: string): Promise<OfflineCatalogResult> {
  if (!accountId) return EMPTY;
  const connection = await NetInfo.fetch();
  const online = !!connection.isConnected && connection.isInternetReachable !== false;

  if (!online) {
    const [groups, marketplace, bookingServices] = await Promise.all([
      readOfflineRecord<OfflineGroup[]>(accountId, 'public-groups'),
      readOfflineRecord<OfflineMarketplaceListing[]>(accountId, 'public-marketplace'),
      readOfflineRecord<OfflineBookingService[]>(accountId, 'active-booking-services'),
    ]);
    return {
      groups: groups || [],
      marketplace: marketplace || [],
      bookingServices: bookingServices || [],
      stale: true,
    };
  }

  const [groupResult, listingResult, serviceResult] = await Promise.all([
    supabase.from('dg_groups')
      .select('id,creator_id,name,description,category,visibility,created_at,dg_group_members(count)')
      .eq('visibility', 'public')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase.from('dg_marketplace_listings')
      .select('id,seller_id,title,description,category,price,currency,status,created_at')
      .eq('status', 'active')
      .order('created_at', { ascending: false })
      .limit(100),
    supabase.from('dg_booking_services')
      .select('id,provider_id,title,description,category,price,currency,duration_minutes,is_active,created_at')
      .eq('is_active', true)
      .order('created_at', { ascending: false })
      .limit(100),
  ]);

  // If any source fails, use its last safe snapshot without mixing private data.
  const cached = await Promise.all([
    readOfflineRecord<OfflineGroup[]>(accountId, 'public-groups'),
    readOfflineRecord<OfflineMarketplaceListing[]>(accountId, 'public-marketplace'),
    readOfflineRecord<OfflineBookingService[]>(accountId, 'active-booking-services'),
  ]);

  const groups: OfflineGroup[] = groupResult.error
    ? cached[0] || []
    : (groupResult.data || []).map((g: any) => ({
        id: g.id, creator_id: g.creator_id, name: g.name,
        description: g.description, category: g.category,
        visibility: 'public', created_at: g.created_at,
        member_count: Number(g.dg_group_members?.[0]?.count || 0),
      }));
  const marketplace: OfflineMarketplaceListing[] = listingResult.error
    ? cached[1] || []
    : (listingResult.data || []) as OfflineMarketplaceListing[];
  const bookingServices: OfflineBookingService[] = serviceResult.error
    ? cached[2] || []
    : (serviceResult.data || []) as OfflineBookingService[];

  await Promise.all([
    groupResult.error ? Promise.resolve() : saveOfflineRecord(accountId, 'public-groups', groups),
    listingResult.error ? Promise.resolve() : saveOfflineRecord(accountId, 'public-marketplace', marketplace),
    serviceResult.error ? Promise.resolve() : saveOfflineRecord(accountId, 'active-booking-services', bookingServices),
  ]);

  return {
    groups,
    marketplace,
    bookingServices,
    stale: !!(groupResult.error || listingResult.error || serviceResult.error),
  };
}

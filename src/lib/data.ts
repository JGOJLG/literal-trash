import { createClient } from '@supabase/supabase-js';
import { BOOK_COLS, EMPTY_WHEEL, POST_COLS, REC_COLS, SCORE_COLS, WHEEL_COLS, type ClubData } from './types';

/** Load everything the home page needs on the server, so the page arrives already filled in. */
export async function loadClubData(): Promise<ClubData> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const empty: ClubData = { books: [], members: [], scores: [], posts: [], recs: [], wheel: EMPTY_WHEEL };
  if (!url || !key) return empty;
  const sb = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
  try {
    const [books, members, scores, recs, wheel] = await Promise.all([
      sb.from('literal_trash_books').select(BOOK_COLS).order('meeting_date', { ascending: false, nullsFirst: true }),
      sb.from('literal_trash_members').select('id,name').eq('active', true).order('name'),
      sb.from('literal_trash_scores').select(SCORE_COLS).order('created_at', { ascending: true }),
      sb.from('literal_trash_recommendations').select(REC_COLS).eq('active', true).order('created_at', { ascending: true }),
      sb.from('literal_trash_wheel_state').select(WHEEL_COLS).eq('id', true).maybeSingle(),
    ]);
    const current = (books.data || []).find((b) => b.status === 'current');
    const posts = current
      ? await sb.from('literal_trash_board_posts').select(POST_COLS).eq('book_id', current.id).order('created_at', { ascending: false }).limit(100)
      : { data: [] };
    return {
      books: (books.data || []) as ClubData['books'],
      members: (members.data || []) as ClubData['members'],
      scores: (scores.data || []) as ClubData['scores'],
      posts: (posts.data || []) as ClubData['posts'],
      recs: (recs.data || []) as ClubData['recs'],
      wheel: (wheel.data as ClubData['wheel']) || EMPTY_WHEEL,
    };
  } catch {
    return empty;
  }
}

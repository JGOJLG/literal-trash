export type BookStatus = 'current' | 'upcoming' | 'past';

export type Book = {
  id: string;
  title: string;
  author: string;
  description: string | null;
  cover_url: string | null;
  meeting_date: string | null;
  status: BookStatus;
  hook_avg: number;
  story_avg: number;
  rating_count: number;
};

/** Public member info only — contact details live behind the admin password. */
export type Member = { id: string; name: string };

export type Score = {
  id: string;
  book_id: string;
  member_id: string | null;
  display_name: string;
  hook_score: number;
  story_score: number;
  created_at: string;
};

export type PostType = 'question' | 'discussion' | 'hot_take' | 'other';
export type Post = {
  id: string;
  book_id: string | null;
  display_name: string;
  post_type: PostType;
  title: string;
  body: string;
  created_at: string;
};

export type Recommendation = {
  id: string;
  display_name: string;
  title: string;
  author: string | null;
  active: boolean;
  winner: boolean;
  eliminated_at: string | null;
  created_at: string;
};

export type WheelState = {
  spin_nonce: number;
  selected_nomination_id: string | null;
  started_at: string | null;
  round: number;
  status: 'collecting' | 'spinning' | 'winner';
};

export type ClubData = {
  books: Book[];
  members: Member[];
  scores: Score[];
  posts: Post[];
  recs: Recommendation[];
  wheel: WheelState;
};

export const BOOK_COLS = 'id,title,author,description,cover_url,meeting_date,status,hook_avg,story_avg,rating_count';
export const SCORE_COLS = 'id,book_id,member_id,display_name,hook_score,story_score,created_at';
export const POST_COLS = 'id,book_id,display_name,post_type,title,body,created_at';
export const REC_COLS = 'id,display_name,title,author,active,winner,eliminated_at,created_at';
export const WHEEL_COLS = 'spin_nonce,selected_nomination_id,started_at,round,status';

export const EMPTY_WHEEL: WheelState = { spin_nonce: 0, selected_nomination_id: null, started_at: null, round: 0, status: 'collecting' };

export const overall = (hook: number | string, story: number | string) => (Number(hook) + Number(story)) / 2;

/** A fun verdict for a 0–5 score. */
export function verdict(score: number) {
  if (score >= 4.6) return { emoji: '🔥', label: 'Cancelled all plans' };
  if (score >= 4) return { emoji: '😍', label: 'Obsessed' };
  if (score >= 3.2) return { emoji: '📖', label: 'Solid read' };
  if (score >= 2.4) return { emoji: '😐', label: 'It was… a book' };
  if (score >= 1.5) return { emoji: '😬', label: 'Struggled' };
  return { emoji: '🗑️', label: 'Literal trash' };
}

export const monthYear = (date: string | null) =>
  date ? new Date(date + 'T12:00:00').toLocaleDateString(undefined, { month: 'short', year: 'numeric' }) : '';

/** Open Library serves S/M/L sizes — thumbnails don't need the large one. */
export const thumb = (url: string | null) => (url ? url.replace(/-L\.jpg$/, '-M.jpg') : url);

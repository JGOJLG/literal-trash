import type { SupabaseClient } from '@supabase/supabase-js';

/**
 * Save (or update) a member's score for a book. Always checks the database first,
 * so rating again from another phone/tab updates instead of creating a duplicate.
 */
export async function saveScore(sb: SupabaseClient, bookId: string, member: { id: string; name: string }, hook: number, story: number) {
  const payload = { display_name: member.name, member_id: member.id, hook_score: hook, story_score: story };
  const { data: existing } = await sb.from('literal_trash_scores').select('id').eq('book_id', bookId).eq('member_id', member.id).maybeSingle();
  if (existing) {
    const { error } = await sb.from('literal_trash_scores').update(payload).eq('id', existing.id);
    return { error, updated: true };
  }
  const { error } = await sb.from('literal_trash_scores').insert({ ...payload, book_id: bookId });
  return { error, updated: false };
}

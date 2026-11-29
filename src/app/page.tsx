import ClubProvider from '@/components/ClubProvider';
import Home from '@/components/Home';
import { loadClubData } from '@/lib/data';

// The page is rendered on the server with fresh data (re-checked every 20s),
// then stays live in the browser through one realtime connection.
export const revalidate = 20;

export default async function Page() {
  const initial = await loadClubData();
  return (
    <ClubProvider initial={initial}>
      <Home />
    </ClubProvider>
  );
}

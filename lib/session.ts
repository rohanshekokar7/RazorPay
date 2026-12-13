import crypto from 'crypto';
import { cookies } from 'next/headers';
import { getSessionUser } from '@/lib/auth';

export const GUEST_SESSION_COOKIE = 'buybuddy_guest_id';

export async function getNegotiationSessionId(): Promise<{
  sessionId: string;
  isNewGuestCookie: boolean;
  guestCookieValue?: string;
}> {
  const authUser = await getSessionUser();
  if (authUser) {
    return { sessionId: `user:${authUser.id}`, isNewGuestCookie: false };
  }

  const cookieStore = await cookies();
  const existingGuest = cookieStore.get(GUEST_SESSION_COOKIE)?.value;
  if (existingGuest) {
    return { sessionId: `guest:${existingGuest}`, isNewGuestCookie: false };
  }

  const newGuestId = crypto.randomUUID();
  return {
    sessionId: `guest:${newGuestId}`,
    isNewGuestCookie: true,
    guestCookieValue: newGuestId,
  };
}

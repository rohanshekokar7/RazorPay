import { NextResponse } from 'next/server';
import { getNegotiationSessionId, GUEST_SESSION_COOKIE } from '@/lib/session';
import { negotiateOfferForSession } from '@/lib/offerService';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const {
      productId,
      quantity = 1,
      requestedDiscountPct,
      targetUnitPriceInr,
      conversationId = 'default',
      userMessageText = '',
    } = body as {
      productId?: string;
      quantity?: number;
      requestedDiscountPct?: number;
      targetUnitPriceInr?: number;
      conversationId?: string;
      userMessageText?: string;
    };

    if (!productId || typeof productId !== 'string') {
      return NextResponse.json({ error: 'productId is required.' }, { status: 400 });
    }

    const session = await getNegotiationSessionId();
    const result = await negotiateOfferForSession({
      sessionId: session.sessionId,
      conversationId,
      productId,
      quantity,
      requestedDiscountPct,
      targetUnitPriceInr,
      userMessageText,
    });

    if ('error' in result) {
      return NextResponse.json({ error: result.error }, { status: result.statusCode });
    }

    const res = NextResponse.json({ offer: result });
    if (session.isNewGuestCookie && session.guestCookieValue) {
      res.cookies.set(GUEST_SESSION_COOKIE, session.guestCookieValue, {
        httpOnly: true,
        sameSite: 'lax',
        path: '/',
        maxAge: 60 * 60 * 24 * 30,
      });
    }
    return res;
  } catch (error) {
    console.error('Negotiate offer error:', error);
    return NextResponse.json({ error: 'Failed to negotiate offer.' }, { status: 500 });
  }
}

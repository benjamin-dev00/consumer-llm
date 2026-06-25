import { NextResponse } from 'next/server';

export function middleware(req) {
  const token = req.headers.get('x-db-token') || req.nextUrl.searchParams.get('dbToken');
  const validToken = process.env.APP_PASSWORD; 

  if (!token || token !== validToken) {
    return new NextResponse(
      JSON.stringify({ error: 'Unauthorized. Check your Database Token in settings.' }),
      { status: 401, headers: { 'Content-Type': 'application/json' } }
    );
  }
  return NextResponse.next();
}

export const config = {
  // Added /api/settings/:path* to protect your synced API keys and model settings
  matcher: ['/api/chat/:path*', '/api/messages/:path*', '/api/conversations/:path*', '/api/settings/:path*'],
};

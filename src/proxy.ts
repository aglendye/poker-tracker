import { NextResponse, type NextRequest } from "next/server";

// Optimistic gate only: real session validation happens on the server for every page and action.
const PUBLIC = ["/login", "/setup", "/manifest.webmanifest"];

export function proxy(req: NextRequest) {
  const { pathname } = req.nextUrl;
  if (PUBLIC.some((p) => pathname === p || pathname.startsWith(p + "/"))) return NextResponse.next();
  if (!req.cookies.get("pt_session")) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icons/|apple-touch-icon.png|robots.txt).*)"],
};

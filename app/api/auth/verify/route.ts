// app/api/auth/verify/route.ts
import { NextRequest, NextResponse } from "next/server";
import jwt, { type JwtPayload } from "jsonwebtoken";
import { cookies } from "next/headers";
import { requireJwtSecret } from "@/lib/env";

export async function GET(req: NextRequest) {
  try {
    const JWT_SECRET = requireJwtSecret();
    const cookieStore = await cookies();
    const accessToken = cookieStore.get("accessToken")?.value;

    if (!accessToken) {
      return NextResponse.json({ authenticated: false }, { status: 200 });
    }

    try {
      const decoded = jwt.verify(
        accessToken,
        JWT_SECRET
      ) as JwtPayload;
      const currentTime = Math.floor(Date.now() / 1000);

      if (decoded.exp && decoded.exp < currentTime) {
        return NextResponse.json({ authenticated: false }, { status: 200 });
      }

      return NextResponse.json({
        authenticated: true,
        user: {
          id: decoded.id,
          role: decoded.role,
          email: decoded.email,
        },
      });
    } catch (error) {
      return NextResponse.json({ authenticated: false }, { status: 200 });
    }
  } catch (error: any) {
    // Handle missing JWT_SECRET specifically - return not authenticated, not error
    if (error?.message?.includes("JWT_SECRET")) {
      console.error("[auth] Verify session failed: JWT_SECRET is not configured");
      return NextResponse.json({ authenticated: false }, { status: 200 });
    }

    console.error("Error verifying session:", error);
    return NextResponse.json({ authenticated: false }, { status: 200 });
  }
}

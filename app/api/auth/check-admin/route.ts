// app/api/auth/check-admin/route.ts
import { NextRequest, NextResponse } from "next/server";
import jwt, { JwtPayload } from "jsonwebtoken";
import { cookies } from "next/headers";
import { requireJwtSecret } from "@/lib/env";

export async function GET(req: NextRequest) {
  try {
    const JWT_SECRET = requireJwtSecret();
    const cookieStore = await cookies();
    const accessToken = cookieStore.get("accessToken")?.value;

    if (!accessToken) {
      return NextResponse.json(
        { isAdmin: false, error: "Unauthorized" },
        { status: 401 }
      );
    }

    let decoded: JwtPayload;
    try {
      decoded = jwt.verify(accessToken, JWT_SECRET) as JwtPayload;
    } catch (error) {
      return NextResponse.json(
        { isAdmin: false, error: "Invalid token" },
        { status: 401 }
      );
    }

    const isAdmin = decoded.role === "admin";

    if (!isAdmin) {
      return NextResponse.json(
        { isAdmin: false, error: "Admin access required" },
        { status: 403 }
      );
    }

    return NextResponse.json({
      isAdmin: true,
      user: {
        id: decoded.id,
        email: decoded.email,
      },
    });
  } catch (error: any) {
    // Handle missing JWT_SECRET specifically
    if (error?.message?.includes("JWT_SECRET")) {
      console.error("[auth] Check admin failed: JWT_SECRET is not configured");
      return NextResponse.json(
        { isAdmin: false, error: "Authentication configuration error. Please contact administrator." },
        { status: 503 }
      );
    }

    console.error("Error checking admin status:", error);
    return NextResponse.json(
      { isAdmin: false, error: "Internal server error" },
      { status: 500 }
    );
  }
}

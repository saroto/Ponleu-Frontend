import "server-only";
import { cookies } from "next/headers";

export async function setAuthCookies(
    accessToken: string,
    refreshToken: string
) {
    const cookieStore = await cookies();

    const options = {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax" as const,
        path: "/",
    };

    cookieStore.set("access_token", accessToken, {
        ...options,

    });

    cookieStore.set("refresh_token", refreshToken, {
        ...options,
        path: "/api/auth",

    });
}

export async function clearAuthCookies() {
    const cookieStore = await cookies();

    cookieStore.set("access_token", "", {
        path: "/",

    });

    cookieStore.set("refresh_token", "", {
        path: "/api/auth",

    });
}
"use server";

import { cookies } from "next/headers";
import { getSession } from "@/server/session";

export async function setActiveRestaurant(restaurantId: string) {
  const session = await getSession();
  if (!session?.memberships.some((membership) => membership.restaurantId === restaurantId)) {
    return { ok: false as const };
  }
  (await cookies()).set("deliup_restaurant", restaurantId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return { ok: true as const };
}

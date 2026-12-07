"use server";

import { cookies } from "next/headers";
import { digitsOnly } from "@deliup/utils";
import { LOCATION_COOKIE } from "@/lib/http";

export async function saveDiscoveryLocation(postalCode: string, label: string) {
  const digits = digitsOnly(postalCode);
  if (digits.length !== 8) {
    return { ok: false as const, message: "Informe um CEP com 8 dígitos." };
  }
  (await cookies()).set(LOCATION_COOKIE, JSON.stringify({ postalCode: digits, label }), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 30,
  });
  return { ok: true as const };
}

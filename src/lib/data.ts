"use client";
import type { DataStore } from "./store";
import { createLocalStore } from "./local-store";
import { createSupabaseStore } from "./supabase-store";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** true si hay claves reales de Supabase (no placeholders). */
export const supabaseConfigured =
  URL.startsWith("https://") && !URL.includes("TU-PROYECTO") && KEY.length > 40;

let store: DataStore | null = null;

export function getStore(): DataStore {
  if (!store) store = supabaseConfigured ? createSupabaseStore(URL, KEY) : createLocalStore();
  return store;
}

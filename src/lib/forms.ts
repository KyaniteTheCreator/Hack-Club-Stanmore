import { supabase } from "./supabase";

export async function submitForm(table: string, data: Record<string, unknown>) {
  if (!supabase) {
    throw new Error("Service not configured");
  }

  const { error } = await supabase.from(table).insert(data);
  if (error) {
    throw error;
  }
}

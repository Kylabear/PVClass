import { NextResponse } from "next/server";
import { createSupabaseAdminClient } from "@/lib/supabase/admin";

export async function POST(request: Request) {
  let payload: unknown;

  try {
    payload = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Request body is required." },
      { status: 400 }
    );
  }

  const rows = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && "rows" in payload
      ? (payload as { rows: unknown }).rows
      : null;

  if (!Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json(
      { error: "No availability rows provided." },
      { status: 400 }
    );
  }

  try {
    const supabase = createSupabaseAdminClient();
    const { error } = await supabase.from("teacher_availability").upsert(rows, {
      onConflict: "teacher_id,slot_start",
    });

    if (error) {
      throw error;
    }

    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to save availability.";
    console.error("teacher availability save failed", message);

    return NextResponse.json(
      { error: message },
      { status: 500 }
    );
  }
}

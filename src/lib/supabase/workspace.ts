import { createClient } from "@/lib/supabase/server";

export async function getWorkspaceContext() {
  const supabase = await createClient();
  if (!supabase) return { supabase: null, user: null, organizationId: null };
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return { supabase, user: null, organizationId: null };
  const { data: membership } = await supabase
    .from("memberships")
    .select("organization_id")
    .eq("user_id", user.id)
    .in("role", ["owner", "admin"])
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  return { supabase, user, organizationId: membership?.organization_id ?? null };
}

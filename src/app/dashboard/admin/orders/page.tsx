import { redirect } from "next/navigation";
import { DashboardShell } from "@/components/dashboard-shell";
import { AdminOrders } from "@/components/admin-orders";
import { createClient } from "@/lib/supabase/server";
import { isConfiguredAdmin } from "@/lib/supabase/admin";

export default async function AdminOrdersPage() {
  const supabase = await createClient();
  if (!supabase) redirect("/login?error=configuration");

  const { data: { user } } = await supabase.auth.getUser();
  if (!user) redirect("/login");
  if (!isConfiguredAdmin(user.email)) redirect("/dashboard");

  return (
    <DashboardShell
      title="Order management."
      subtitle="Review manual WhatsApp bookings and activate verified events."
    >
      <AdminOrders />
    </DashboardShell>
  );
}

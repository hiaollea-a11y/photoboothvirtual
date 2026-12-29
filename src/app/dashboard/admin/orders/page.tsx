import { DashboardShell } from "@/components/dashboard-shell";
import { AdminOrders } from "@/components/admin-orders";

export default function AdminOrdersPage() {
  return <DashboardShell title="Order management." subtitle="Review manual WhatsApp bookings and activate verified events.">
    <AdminOrders />
  </DashboardShell>;
}

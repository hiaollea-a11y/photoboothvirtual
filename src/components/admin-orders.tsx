"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw, CheckCircle2, MessageCircle, Clock3 } from "lucide-react";

type Order = {
  id: string; order_number: string; customer_email: string | null; couple_names: string;
  event_date: string | null; package_key: string; package_price_idr: number;
  addon_items: { name: string; quantity: number; unit_label: string; line_total_idr: number }[];
  addon_total_idr: number; total_price_idr: number; status: string; created_at: string; event_id: string | null;
};

const money = (value: number) => new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(value);

export function AdminOrders() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch("/api/admin/orders", { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Tidak dapat memuat pesanan.");
      setOrders(result.orders || []);
    } catch (err) { setError(err instanceof Error ? err.message : "Terjadi kesalahan."); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { void refresh(); }, [refresh]);

  async function updateOrder(order: Order, status: string) {
    setBusy(order.id); setError("");
    try {
      const response = await fetch("/api/admin/orders", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ orderId: order.id, status }) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Status pesanan gagal diperbarui.");
      await refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Terjadi kesalahan."); }
    finally { setBusy(null); }
  }

  return <section className="admin-orders">
    <div className="page-toolbar"><div><p className="eyebrow">MANUAL CHECKOUT · WHATSAPP</p><h2>Incoming orders</h2></div><button className="button button-outline" onClick={() => void refresh()}><RefreshCw size={15}/> Refresh</button></div>
    {error && <p className="error-text admin-error">{error}</p>}
    {loading ? <div className="empty-hint">Loading orders…</div> : orders.length === 0 ? <div className="empty-state"><div className="empty-icon"><MessageCircle size={25}/></div><p className="eyebrow">NO ORDERS YET</p><h2>New bookings will appear here.</h2><p>Orders placed from the homepage will be listed here after the customer continues to WhatsApp.</p></div> : <div className="admin-order-list">{orders.map(order => <article className="admin-order-card" key={order.id}>
      <div className="admin-order-head"><div><span className="order-number">{order.order_number}</span><h3>{order.couple_names}</h3><p>{order.customer_email || "Email belum tersedia"} · {order.event_date || "Tanggal belum ditentukan"}</p></div><span className={`order-status status-${order.status}`}>{order.status.replaceAll("_", " ")}</span></div>
      <div className="admin-order-detail"><div><span>Package</span><strong>{order.package_key.toUpperCase()} · {money(order.package_price_idr)}</strong></div><div><span>Add-ons</span><strong>{order.addon_items?.length ? order.addon_items.map(item => `${item.name} ×${item.quantity}`).join(", ") : "None"}</strong></div><div><span>Total</span><strong>{money(order.total_price_idr)}</strong></div></div>
      <div className="admin-order-actions">
        {order.status === "pending_whatsapp" && <button className="button button-outline" disabled={busy === order.id} onClick={() => void updateOrder(order, "waiting_payment")}><Clock3 size={14}/> Waiting payment</button>}
        {order.status === "waiting_payment" && <button className="button button-outline" disabled={busy === order.id} onClick={() => void updateOrder(order, "payment_review")}>Payment received</button>}
        {order.status === "payment_review" && !order.event_id && <button className="button button-dark" disabled={busy === order.id} onClick={() => void updateOrder(order, "paid")}><CheckCircle2 size={14}/> Verify & mark paid</button>}
        {order.status === "paid" && !order.event_id && <button className="button button-dark" disabled={busy === order.id} onClick={() => void updateOrder(order, "active")}>Activate event</button>}
        {order.event_id && <span className="small-muted">Event activated · {order.event_id}</span>}
        {!(["active", "cancelled"].includes(order.status)) && <button className="text-link" disabled={busy === order.id} onClick={() => void updateOrder(order, "cancelled")}>Cancel order</button>}
      </div>
    </article>)}</div>}
  </section>;
}

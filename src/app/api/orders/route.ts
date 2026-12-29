import { NextResponse } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";

const schema = z.object({
  packageKey: z.enum(["bronze", "silver", "gold"]),
  coupleNames: z.string().trim().min(2).max(100),
  eventDate: z.string().optional().nullable(),
  customerEmail: z.string().trim().email().max(254),
  addOns: z.object({
    custom_frame: z.number().int().min(0).max(10),
    extra_qr_100: z.number().int().min(0).max(10),
    qr_x_banner: z.number().int().min(0).max(10),
  }),
  website: z.string().max(0).optional(),
});

export async function POST(request: Request) {
  try {
    const body = schema.parse(await request.json());
    const supabase = createAdminClient();
    if (!supabase) return NextResponse.json({ error: "Order service is not configured." }, { status: 503 });

    const { data: pack, error: packageError } = await supabase
      .from("event_packages").select("package_key,name,price_idr")
      .eq("package_key", body.packageKey).eq("is_active", true).single();
    if (packageError || !pack) return NextResponse.json({ error: "Selected package is unavailable." }, { status: 400 });

    const addonSelection: Record<string, number> = body.addOns;
    const keys = Object.keys(addonSelection).filter(key => addonSelection[key] > 0);
    const { data: addOnRows, error: addOnError } = keys.length
      ? await supabase.from("event_addons").select("addon_key,name,price_idr,unit_label").in("addon_key", keys).eq("is_active", true)
      : { data: [], error: null };
    if (addOnError) return NextResponse.json({ error: "Could not load add-ons." }, { status: 500 });

    const addonItems = (addOnRows || []).map(item => {
      const quantity = addonSelection[item.addon_key] || 0;
      return { addon_key: item.addon_key, name: item.name, quantity, unit_label: item.unit_label, unit_price_idr: item.price_idr, line_total_idr: item.price_idr * quantity };
    });
    const addonTotal = addonItems.reduce((sum, item) => sum + item.line_total_idr, 0);
    const { data: order, error } = await supabase.from("event_orders").insert({
      couple_names: body.coupleNames,
      customer_email: body.customerEmail,
      event_date: body.eventDate || null,
      package_key: pack.package_key,
      package_price_idr: pack.price_idr,
      addon_items: addonItems,
      addon_total_idr: addonTotal,
      total_price_idr: pack.price_idr + addonTotal,
      status: "pending_whatsapp",
    }).select("id,order_number,total_price_idr").single();

    if (error || !order) return NextResponse.json({ error: "Could not save your order. Please contact us on WhatsApp." }, { status: 500 });
    return NextResponse.json({ orderId: order.id, orderNumber: order.order_number, total: order.total_price_idr });
  } catch (error) {
    if (error instanceof z.ZodError) return NextResponse.json({ error: "Please check the order details." }, { status: 400 });
    return NextResponse.json({ error: "Unexpected order error." }, { status: 500 });
  }
}

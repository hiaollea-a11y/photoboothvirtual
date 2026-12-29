import { NextResponse } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { readBoundedBody } from "@/lib/http/read-bounded-body";

const validEventDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((value) => {
    const date = new Date(`${value}T00:00:00.000Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  });

const schema = z.object({
  packageKey: z.enum(["bronze", "silver", "gold"]),
  coupleNames: z.string().trim().min(2).max(100),
  eventDate: validEventDate.optional().nullable(),
  customerEmail: z.string().trim().email().max(254),
  addOns: z.object({
    custom_frame: z.number().int().min(0).max(10),
    extra_qr_100: z.number().int().min(0).max(10),
    qr_x_banner: z.number().int().min(0).max(10),
  }).strict(),
  website: z.string().max(0).optional(),
}).strict();

function getIpHash(request: Request) {
  const ip =
    request.headers.get("x-real-ip") ||
    request.headers.get("x-forwarded-for")?.split(",")[0].trim();

  const salt =
    process.env.UPLOAD_RATE_LIMIT_SALT ||
    process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!ip || !salt) return null;

  return createHash("sha256")
    .update(`${salt}:order:${ip}`)
    .digest("hex");
}

export async function POST(request: Request) {
  try {
    const supabase = createAdminClient();
    if (!supabase) {
      return NextResponse.json(
        { error: "Order service is not configured." },
        { status: 503 }
      );
    }

    const ipHash = getIpHash(request);
    if (!ipHash) {
      return NextResponse.json(
        { error: "Konfigurasi keamanan pesanan belum lengkap." },
        { status: 503 }
      );
    }

    const { data: allowed, error: limitError } = await supabase.rpc(
      "consume_order_creation_attempt",
      {
        p_ip_hash: ipHash,
        p_max_attempts: 5,
        p_window_seconds: 600,
      }
    );

    if (limitError) {
      return NextResponse.json(
        { error: "Layanan pesanan sedang bermasalah. Silakan coba lagi." },
        { status: 503 }
      );
    }

    if (allowed !== true) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan membuat pesanan. Silakan tunggu 10 menit." },
        { status: 429, headers: { "Retry-After": "600" } }
      );
    }

    const bounded = await readBoundedBody(request, 16 * 1024);
    if (bounded.tooLarge || !bounded.body) {
      return NextResponse.json(
        { error: "Data pesanan terlalu besar." },
        { status: 413 }
      );
    }

    const bodyRequest = new Request(request.url, {
      method: "POST",
      headers: request.headers,
      body: bounded.body,
    });
    const body = schema.parse(await bodyRequest.json());

    const { data: pack, error: packageError } = await supabase
      .from("event_packages")
      .select("package_key,name,price_idr")
      .eq("package_key", body.packageKey)
      .eq("is_active", true)
      .single();

    if (packageError || !pack) {
      return NextResponse.json(
        { error: "Selected package is unavailable." },
        { status: 400 }
      );
    }

    const addonSelection: Record<string, number> = body.addOns;
    const keys = Object.keys(addonSelection).filter(
      (key) => addonSelection[key] > 0
    );

    const { data: addOnRows, error: addOnError } = keys.length
      ? await supabase
          .from("event_addons")
          .select("addon_key,name,price_idr,unit_label")
          .in("addon_key", keys)
          .eq("is_active", true)
      : { data: [], error: null };

    if (addOnError) {
      return NextResponse.json(
        { error: "Could not load add-ons." },
        { status: 500 }
      );
    }

    // Never silently omit a selected add-on: it may have been deactivated
    // or removed since the customer loaded the order form.
    if ((addOnRows || []).length !== keys.length) {
      return NextResponse.json(
        { error: "One or more selected add-ons are unavailable. Please refresh and try again." },
        { status: 400 }
      );
    }

    const addonItems = (addOnRows || []).map((item) => {
      const quantity = addonSelection[item.addon_key] || 0;
      return {
        addon_key: item.addon_key,
        name: item.name,
        quantity,
        unit_label: item.unit_label,
        unit_price_idr: item.price_idr,
        line_total_idr: item.price_idr * quantity,
      };
    });

    const addonTotal = addonItems.reduce(
      (sum, item) => sum + item.line_total_idr,
      0
    );

    const { data: order, error } = await supabase
      .from("event_orders")
      .insert({
        couple_names: body.coupleNames,
        customer_email: body.customerEmail,
        event_date: body.eventDate || null,
        package_key: pack.package_key,
        package_price_idr: pack.price_idr,
        addon_items: addonItems,
        addon_total_idr: addonTotal,
        total_price_idr: pack.price_idr + addonTotal,
        status: "pending_whatsapp",
      })
      .select("id,order_number,total_price_idr")
      .single();

    if (error || !order) {
      return NextResponse.json(
        { error: "Could not save your order. Please contact us on WhatsApp." },
        { status: 500 }
      );
    }

    return NextResponse.json({
      orderId: order.id,
      orderNumber: order.order_number,
      total: order.total_price_idr,
    });
  } catch (error) {
    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: "Please send valid JSON." },
        { status: 400 }
      );
    }

    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Please check the order details." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Unexpected order error." },
      { status: 500 }
    );
  }
}

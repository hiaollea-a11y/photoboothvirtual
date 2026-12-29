
import { NextResponse } from "next/server";
import { z } from "zod";
import { readBoundedBody } from "@/lib/http/read-bounded-body";
import { createClient as createSessionClient } from "@/lib/supabase/server";
import {
  createAdminClient,
  isConfiguredAdmin,
} from "@/lib/supabase/admin";

async function requireAdmin() {
  const session = await createSessionClient();

  if (!session) {
    return {
      error: NextResponse.json(
        { error: "Authentication is not configured." },
        { status: 503 }
      ),
    };
  }

  const {
    data: { user },
  } = await session.auth.getUser();

  if (!user || !isConfiguredAdmin(user.email)) {
    return {
      error: NextResponse.json(
        { error: "Forbidden" },
        { status: 403 }
      ),
    };
  }

  const admin = createAdminClient();

  if (!admin) {
    return {
      error: NextResponse.json(
        { error: "Admin database is not configured." },
        { status: 503 }
      ),
    };
  }

  return { admin };
}

export async function GET() {
  const access = await requireAdmin();

  if ("error" in access) return access.error;

  const { data, error } = await access.admin
    .from("event_orders")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(100);

  if (error) {
    return NextResponse.json(
      { error: "Could not load orders." },
      { status: 500 }
    );
  }

  return NextResponse.json({ orders: data || [] });
}

const updateSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum([
    "waiting_payment",
    "payment_review",
    "paid",
    "cancelled",
    "active",
  ]),
});

const allowedTransitions: Record<string, string[]> = {
  pending_whatsapp: ["waiting_payment", "cancelled"],
  waiting_payment: ["payment_review", "cancelled"],
  payment_review: ["paid", "cancelled"],
  paid: ["active", "cancelled"],
};

export async function PATCH(request: Request) {
  const access = await requireAdmin();

  if ("error" in access) return access.error;

  try {
    const bounded = await readBoundedBody(request, 8 * 1024);
    if (bounded.tooLarge || !bounded.body) {
      return NextResponse.json({ error: "Invalid order update." }, { status: 413 });
    }
    const bodyRequest = new Request(request.url, {
      method: "PATCH",
      headers: request.headers,
      body: bounded.body,
    });
    const body = updateSchema.parse(await bodyRequest.json());
    const { orderId, status } = body;

    const { data: order, error: orderError } = await access.admin
      .from("event_orders")
      .select("id, customer_email, status, event_id")
      .eq("id", orderId)
      .single();

    if (orderError || !order) {
      return NextResponse.json(
        { error: "Order not found." },
        { status: 404 }
      );
    }

    if (order.event_id || order.status === "active") {
      return NextResponse.json(
        { error: "This event has already been activated." },
        { status: 409 }
      );
    }

    const allowed = allowedTransitions[order.status] || [];

    if (!allowed.includes(status)) {
      return NextResponse.json(
        {
          error: `Invalid status transition: ${order.status} → ${status}.`,
        },
        { status: 409 }
      );
    }

    if (status === "active") {
      if (order.status !== "paid") {
        return NextResponse.json(
          { error: "Verify payment before activating this order." },
          { status: 400 }
        );
      }

      if (!order.customer_email) {
        return NextResponse.json(
          { error: "Customer email is required." },
          { status: 400 }
        );
      }

      let matchedUser: {
        id: string;
        email_confirmed_at?: string | null;
      } | null = null;

      for (let page = 1; page <= 10 && !matchedUser; page++) {
        const { data, error } =
          await access.admin.auth.admin.listUsers({
            page,
            perPage: 1000,
          });

        if (error || !data.users.length) break;

        matchedUser =
          data.users.find(
            (user) =>
              user.email?.toLowerCase() ===
              order.customer_email!.toLowerCase()
          ) || null;

        if (data.users.length < 1000) break;
      }

      if (!matchedUser) {
        return NextResponse.json(
          {
            error:
              "Customer must register with this email before activation.",
          },
          { status: 409 }
        );
      }

      if (!matchedUser.email_confirmed_at) {
        return NextResponse.json(
          {
            error:
              "Customer must verify their email before activation.",
          },
          { status: 409 }
        );
      }

      const { data: membership, error: membershipError } =
        await access.admin
          .from("memberships")
          .select("organization_id")
          .eq("user_id", matchedUser.id)
          .eq("role", "owner")
          .limit(1)
          .maybeSingle();

      if (membershipError || !membership) {
        return NextResponse.json(
          {
            error:
              "Customer workspace was not found. Ask the customer to sign in once, then retry.",
          },
          { status: 409 }
        );
      }

      const { data: eventId, error: activationError } =
        await access.admin.rpc("activate_manual_event_order", {
          p_order_id: orderId,
          p_organization_id: membership.organization_id,
        });

      if (activationError) {
        return NextResponse.json(
          { error: activationError.message },
          { status: 400 }
        );
      }

      return NextResponse.json({
        success: true,
        eventId,
      });
    }

    const update: Record<string, unknown> = {
      status,
      updated_at: new Date().toISOString(),
    };

    if (status === "paid") {
      update.payment_verified_at = new Date().toISOString();
    }

    const { error } = await access.admin
      .from("event_orders")
      .update(update)
      .eq("id", orderId)
      .eq("status", order.status)
      .is("event_id", null);

    if (error) {
      return NextResponse.json(
        { error: "Could not update order." },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Invalid order update." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: "Unexpected server error." },
      { status: 500 }
    );
  }
}

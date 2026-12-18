import "server-only";

import { FieldValue } from "firebase-admin/firestore";

import { ConflictError } from "@/lib/errors";
import { adminDb } from "@/lib/firebase/admin";
import { assertOrgCtx, type OrgCtx } from "@/lib/org-context";
import { AGENTS, agentRepo } from "@/repositories/agents";
import { conversationRepo, findConversationByContact } from "@/repositories/conversations";
import { addConversationMessage } from "@/repositories/inbox-messages";
import { agentInputSchema } from "@/schemas/agent";
import { customerInputSchema } from "@/schemas/customer";
import { productInputSchema } from "@/schemas/product";
import { createAgent } from "@/services/agents/agents";
import { AGENT_TEMPLATES } from "@/services/agents/templates";
import { createCustomer, listCustomers } from "@/services/crm/customers";
import { adjustStock } from "@/services/inventory/stock";
import { createDraftOrder } from "@/services/orders/drafts";
import { confirmOrder } from "@/services/orders/lifecycle";
import { createProduct, listProducts } from "@/services/products/products";

const DEFAULT_VARIANT_ID = "default";

export interface LoadDemoDataResult {
  alreadyLoaded: boolean;
  productsCreated: number;
  customersCreated: number;
  conversationsCreated: number;
  ordersCreated: number;
  agentCreated: boolean;
}

const DEMO_PRODUCTS = [
  {
    name: "Cotton Kurta Set (Blue)",
    sku: "DEMO-KURTA-BLU",
    description: "Breathable handloom cotton kurta set in sky blue, ideal for everyday wear.",
    retailPriceMinor: 145_000,
    initialStock: 18,
  },
  {
    name: "Handloom Jamdani Saree",
    sku: "DEMO-JAMDANI-01",
    description: "Traditional Dhakai Jamdani weave with fine floral motifs.",
    retailPriceMinor: 480_000,
    initialStock: 6,
  },
  {
    name: "Leather Crossbody Bag",
    sku: "DEMO-BAG-TAN",
    description: "Compact vegetable-tanned leather crossbody bag with brass hardware.",
    retailPriceMinor: 220_000,
    initialStock: 3,
  },
] as const;

const DEMO_CUSTOMERS = [
  {
    fullName: "Nadia Begum",
    phone: "+8801711000101",
    whatsappNumber: "+8801711000101",
    address: "House 14, Road 7, Dhanmondi, Dhaka",
    segment: "repeat" as const,
    leadSource: "whatsapp",
    tags: ["demo", "vip"],
  },
  {
    fullName: "Rafiqul Islam",
    phone: "+8801811000202",
    address: "Sector 11, Uttara, Dhaka",
    segment: "lead" as const,
    leadSource: "facebook",
    tags: ["demo"],
  },
] as const;

async function ensureDemoProduct(
  ctx: OrgCtx,
  spec: (typeof DEMO_PRODUCTS)[number],
): Promise<{ id: string; created: boolean }> {
  try {
    const input = productInputSchema.parse({
      name: spec.name,
      sku: spec.sku,
      description: spec.description,
      retailPriceMinor: spec.retailPriceMinor,
      availability: "in_stock",
    });
    const product = await createProduct(ctx, input);
    await adjustStock(ctx, product.id, DEFAULT_VARIANT_ID, {
      delta: spec.initialStock,
      reason: "Demo workspace seed",
    });
    return { id: product.id, created: true };
  } catch (err) {
    if (err instanceof ConflictError) {
      const existing = await listProducts(ctx, {
        sku: spec.sku,
        sort: "createdAt",
        dir: "desc",
        limit: 10,
      });
      const match = existing.items.find((p) => p.sku === spec.sku);
      if (match) return { id: match.id, created: false };
    }
    throw err;
  }
}

async function ensureDemoCustomer(
  ctx: OrgCtx,
  spec: (typeof DEMO_CUSTOMERS)[number],
): Promise<{ id: string; fullName: string; phoneE164: string; address: string; created: boolean }> {
  try {
    const input = customerInputSchema.parse(spec);
    const customer = await createCustomer(ctx, input);
    return {
      id: customer.id,
      fullName: customer.fullName,
      phoneE164: customer.phoneE164,
      address: customer.address ?? spec.address,
      created: true,
    };
  } catch (err) {
    if (err instanceof ConflictError) {
      const existing = await listCustomers(ctx, {
        search: spec.fullName,
        sort: "createdAt",
        dir: "desc",
        limit: 10,
      });
      const match = existing.items.find((c) => c.phoneE164 === spec.phone);
      if (match) {
        return {
          id: match.id,
          fullName: match.fullName,
          phoneE164: match.phoneE164,
          address: match.address ?? spec.address,
          created: false,
        };
      }
    }
    throw err;
  }
}

/**
 * Seeds realistic sample products, customers, an AI agent, inbox threads, and orders
 * so a new workspace can explore SalesPilot AI before connecting a real WhatsApp or Page.
 * Safe to invoke more than once: existing demo records are reused, not duplicated.
 */
export async function loadDemoData(ctx: OrgCtx): Promise<LoadDemoDataResult> {
  assertOrgCtx(ctx, "DemoData");
  const orgId = ctx.organizationId;

  // 1. Products
  const productResults = [];
  for (const spec of DEMO_PRODUCTS) {
    productResults.push(await ensureDemoProduct(ctx, spec));
  }
  const productsCreated = productResults.filter((r) => r.created).length;

  // 2. Customers
  const customerResults = [];
  for (const spec of DEMO_CUSTOMERS) {
    customerResults.push(await ensureDemoCustomer(ctx, spec));
  }
  const customersCreated = customerResults.filter((r) => r.created).length;

  // 3. Default Retail Sales AI agent (only if none exists yet)
  let agentId: string | null = null;
  let agentCreated = false;
  const existingAgents = await adminDb()
    .collection(AGENTS)
    .where("organizationId", "==", orgId)
    .limit(1)
    .get();
  if (existingAgents.empty) {
    const template = AGENT_TEMPLATES.retail_sales;
    const agentInput = agentInputSchema.parse({
      name: "SalesPilot Demo Assistant",
      role: "retail_sales",
      status: "active",
      description: template.description,
      personality: template.personality,
      instructions: template.instructions,
      objectives: [...template.objectives],
      tools: [...template.tools],
      languages: [...template.languages],
      channels: ["whatsapp", "messenger", "web_test"],
      responseStyle: template.responseStyle,
    });
    const created = await createAgent(ctx, agentInput);
    agentId = created.id;
    agentCreated = true;
  } else {
    const first = existingAgents.docs[0];
    if (first) agentId = agentRepo.fromSnapshot(first, orgId)?.id ?? null;
  }

  // 4. Inbox conversations
  let conversationsCreated = 0;
  const nadia = customerResults[0]!;
  const rafiqul = customerResults[1]!;

  const existingWa = await findConversationByContact(orgId, nadia.phoneE164, "whatsapp");
  let waConversationId = existingWa?.id;
  if (!existingWa) {
    const lastText = "Can you include a handwritten birthday note inside?";
    const conv = await conversationRepo.create(orgId, {
      channel: "whatsapp",
      contactPhoneE164: nadia.phoneE164,
      contactExternalId: null,
      messengerPageId: null,
      contactName: nadia.fullName,
      customerId: nadia.id,
      assignedAgentId: agentId,
      agentSessionId: null,
      whatsappPhoneNumberId: null,
      assignedUserId: null,
      status: "needs_reply",
      unreadCount: 1,
      lastMessage: {
        text: lastText,
        sender: "customer",
        senderName: nadia.fullName,
        at: new Date().toISOString(),
      },
      lastActivityAt: FieldValue.serverTimestamp() as unknown as string,
      searchLower: `${nadia.fullName.toLowerCase()} ${nadia.phoneE164}`,
    });
    waConversationId = conv.id;
    await addConversationMessage(orgId, conv.id, {
      direction: "inbound",
      sender: "customer",
      senderName: nadia.fullName,
      type: "text",
      text: "Assalamu alaikum! Is the Cotton Kurta Set (Blue) in stock?",
      status: "received",
    });
    await addConversationMessage(orgId, conv.id, {
      direction: "outbound",
      sender: "agent",
      senderName: "SalesPilot Demo Assistant",
      type: "text",
      text: "Wa alaikum assalam! Yes, Cotton Kurta Set (Blue) is in stock at ৳1,450. I have reserved 1 for your Dhanmondi address.",
      status: "delivered",
    });
    await addConversationMessage(orgId, conv.id, {
      direction: "inbound",
      sender: "customer",
      senderName: nadia.fullName,
      type: "text",
      text: lastText,
      status: "received",
    });
    conversationsCreated += 1;
  }

  const existingMsgr = await findConversationByContact(orgId, rafiqul.phoneE164, "messenger");
  if (!existingMsgr) {
    const lastText = "Yes, Jamdani Saree is ৳4,800 with Cash on Delivery across Dhaka.";
    const conv = await conversationRepo.create(orgId, {
      channel: "messenger",
      contactPhoneE164: rafiqul.phoneE164,
      contactExternalId: "demo-psid-rafiqul",
      messengerPageId: null,
      contactName: rafiqul.fullName,
      customerId: rafiqul.id,
      assignedAgentId: agentId,
      agentSessionId: null,
      whatsappPhoneNumberId: null,
      assignedUserId: null,
      status: "ai_handling",
      unreadCount: 0,
      lastMessage: {
        text: lastText,
        sender: "agent",
        senderName: "SalesPilot Demo Assistant",
        at: new Date().toISOString(),
      },
      lastActivityAt: FieldValue.serverTimestamp() as unknown as string,
      searchLower: `${rafiqul.fullName.toLowerCase()} ${rafiqul.phoneE164}`,
    });
    await addConversationMessage(orgId, conv.id, {
      direction: "inbound",
      sender: "customer",
      senderName: rafiqul.fullName,
      type: "text",
      text: "Hi, what is the price of the Handloom Jamdani Saree?",
      status: "received",
    });
    await addConversationMessage(orgId, conv.id, {
      direction: "outbound",
      sender: "agent",
      senderName: "SalesPilot Demo Assistant",
      type: "text",
      text: lastText,
      status: "delivered",
    });
    conversationsCreated += 1;
  }

  // 5. Orders (idempotent via deterministic idempotency keys)
  let ordersCreated = 0;
  const kurtaId = productResults[0]!.id;
  const bagId = productResults[2]!.id;

  const order1 = await createDraftOrder(ctx, {
    customerId: nadia.id,
    idempotencyKey: `demo_seed_${orgId}_1`,
    source: "ai",
    paymentMethod: "cod",
    discountMinor: 0,
    conversationId: waConversationId,
    shippingAddress: {
      recipientName: nadia.fullName,
      phone: nadia.phoneE164,
      phoneE164: nadia.phoneE164,
      line1: nadia.address,
      zone: "inside_dhaka",
    },
    notes: "Demo order: birthday note requested",
    lines: [{ productId: kurtaId, variantId: DEFAULT_VARIANT_ID, quantity: 1 }],
  });
  if (order1.status === "draft") {
    await confirmOrder(ctx, order1.id);
    ordersCreated += 1;
  }

  const order2 = await createDraftOrder(ctx, {
    customerId: rafiqul.id,
    idempotencyKey: `demo_seed_${orgId}_2`,
    source: "staff",
    paymentMethod: "cod",
    discountMinor: 0,
    shippingAddress: {
      recipientName: rafiqul.fullName,
      phone: rafiqul.phoneE164,
      phoneE164: rafiqul.phoneE164,
      line1: rafiqul.address,
      zone: "inside_dhaka",
    },
    notes: "Demo draft order",
    lines: [{ productId: bagId, variantId: DEFAULT_VARIANT_ID, quantity: 1 }],
  });
  if (order2.status === "draft") {
    ordersCreated += 1;
  }

  const alreadyLoaded =
    productsCreated === 0 &&
    customersCreated === 0 &&
    conversationsCreated === 0 &&
    ordersCreated === 0 &&
    !agentCreated;

  return {
    alreadyLoaded,
    productsCreated,
    customersCreated,
    conversationsCreated,
    ordersCreated,
    agentCreated,
  };
}

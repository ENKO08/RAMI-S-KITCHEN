/**
 * Wording for the Help, Delivery & returns, Refund and Terms pages.
 * This is a starting draft written for Rami's: read it through and change anything
 * that doesn't match how you actually work, then redeploy.
 */
import { DELIVERY_ZONES } from "@/lib/seed";
import { SITE, prettyPhone } from "@/lib/site";

export const POLICY_UPDATED = "21 December 2026";
const PHONES = SITE.phones.map(prettyPhone).join(" or ");

export const DELIVERY = {
  title: "Delivery & returns",
  intro: "We deliver across Tamale Metropolis every day we're open, or you can pick up your order free from our store.",
  sections: [
    {
      h: "Where we deliver and what it costs",
      body: [
        DELIVERY_ZONES.map((z) => `${z.label}: ${z.fee === 0 ? "free" : `GH₵ ${z.fee}`}`),
        "Weekly and monthly plans include free delivery on the whole order.",
        "We don't deliver outside Tamale yet. If you're just outside these areas, call us and we'll tell you if a rider can reach you.",
      ],
    },
    {
      h: "How long it takes",
      body: [
        "Most orders arrive in 30 to 45 minutes. Busy lunch and evening hours, rain and distance to UDS Dungu can add time.",
        "Our rider calls the number on your order before arriving, so please keep your phone close.",
        "Plans (weekly or monthly) are delivered on the days we agree with you when we call to confirm your schedule.",
      ],
    },
    {
      h: "If something is wrong with your order",
      body: [
        `Food and juice are perishable, so we can't take items back once they're delivered. If something is missing, damaged, or not what you ordered, call or WhatsApp us on ${PHONES} within 2 hours of delivery, with a photo if you can.`,
        "We'll replace the item on your next delivery or give you a refund (see our refund policy).",
      ],
    },
  ],
};

export const REFUNDS = {
  title: "Refund policy",
  intro: "We want every order to be right. This is how refunds work at Rami's.",
  sections: [
    {
      h: "When we refund",
      body: [
        [
          "An item you paid for was missing or we couldn't make it.",
          "Your order arrived spoiled, spilled or damaged.",
          "You received the wrong item and don't want the replacement.",
          "We cancel your order (for example, if we sell out after you've paid).",
        ],
      ],
    },
    {
      h: "Online payments that didn't go through",
      body: [
        "If you start paying online and don't finish, your order is cancelled automatically after 30 minutes and nothing is charged.",
        "If money left your MoMo wallet or card but your order shows as unpaid, call us with the Paystack reference from your SMS or receipt and we'll confirm it.",
      ],
    },
    {
      h: "Weekly and monthly plans",
      body: [
        "You can cancel a plan before the first delivery for a full refund.",
        "After deliveries start, we refund the deliveries that haven't happened yet. Deliveries already made aren't refundable.",
        "You can pause a plan (for example, when you travel) by calling us at least a day before.",
      ],
    },
    {
      h: "How you get your money back",
      body: [
        "Online payments are refunded to the same MoMo wallet or card through Paystack. Mobile money refunds usually arrive within 1 to 3 working days, card refunds within 5 to 10 working days.",
        "Cash payments are refunded by MoMo to the phone number on your order.",
        `To ask for a refund, call or WhatsApp ${PHONES} with your order number.`,
      ],
    },
  ],
};

export const TERMS = {
  title: "Terms & conditions",
  intro: "These terms apply when you order from Rami's on our website or app. By placing an order you agree to them.",
  sections: [
    {
      h: "Orders",
      body: [
        "All prices are in Ghana Cedis (GH₵). Delivery fees are shown at checkout before you pay.",
        "Stock is limited and updates live. If an item sells out while you're checking out, we'll tell you before the order is placed.",
        "An order is confirmed when it's placed with pay on delivery, or when your online payment is confirmed by Paystack.",
      ],
    },
    {
      h: "Payment",
      body: [
        "You can pay online with MTN MoMo, Telecel Cash, AT Money, Visa or Mastercard through Paystack, or pay cash or MoMo on delivery or pickup.",
        "We never ask for your MoMo PIN or card details by phone or SMS.",
      ],
    },
    {
      h: "Coupons and promotions",
      body: [
        "One coupon can be used per order. Coupons can have a minimum order, an end date or a limited number of uses, and can't be exchanged for cash.",
        "We may end a promotion at any time. Orders already placed keep their discount.",
      ],
    },
    {
      h: "Weekly and monthly plans",
      body: [
        "A plan is paid in full up front and covers the number of deliveries shown on the package. We call you to agree your delivery days and flavours before the first delivery.",
        "If we can't deliver on an agreed day, we'll move that delivery to the next working day.",
      ],
    },
    {
      h: "Allergies and food safety",
      body: [
        "Some of our dishes contain fish, egg, pepper and seeds such as egusi. Tell us about any allergy in your order note or by phone before ordering.",
        "Fresh juices contain no preservatives. Keep them chilled and drink them within 24 hours.",
      ],
    },
    {
      h: "Contact",
      body: [`Questions about these terms: call or WhatsApp ${PHONES}.`],
    },
  ],
};

export const FAQ: { q: string; a: string }[] = [
  { q: "How do I place an order?", a: "Pick your items on the menu, choose a quantity and tap Add to order. Then open your order, tap Checkout, enter your name, phone and delivery zone, and choose how to pay." },
  { q: "How do I track my order?", a: "Go to Track order in the menu. Orders you placed on this phone or computer show up automatically. You can also look one up with the 6-character order number on your receipt and the phone you ordered with." },
  { q: "How do weekly and monthly plans work?", a: "Choose a plan under Packages & plans and pay once. Add your flavours and preferred days in the order note. We call to confirm your schedule, then deliver every weekday for the week or month, with free delivery." },
  { q: "Can I use a coupon code?", a: "Yes. In your order, tap Add coupon code, type the code and tap Apply. The discount shows before you pay. One coupon per order." },
  { q: "Which payment methods do you accept?", a: "MTN MoMo, Telecel Cash, AT Money, Visa and Mastercard online through Paystack, or cash or MoMo when your order arrives or when you pick it up." },
  { q: "Do you cater for events?", a: "Yes: weddings, naming ceremonies, funerals, office lunches and parties. WhatsApp or call us with the date, number of guests and location for a quote." },
  { q: "What if something is wrong with my order?", a: "Call or WhatsApp us within 2 hours of delivery. We'll replace it or refund you. See Delivery & returns and our Refund policy for details." },
];

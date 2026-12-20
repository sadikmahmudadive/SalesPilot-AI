import type { Metadata } from "next";
import Link from "next/link";

import { LEGAL_LAST_UPDATED, legalContactEmail } from "@/config/legal";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How SalesPilot AI collects, uses and protects personal data.",
};

export default function PrivacyPage() {
  const email = legalContactEmail();
  return (
    <>
      <header className="space-y-2">
        <h1>Privacy Policy</h1>
        <p>Last updated: {LEGAL_LAST_UPDATED}</p>
      </header>

      <p>
        SalesPilot AI is a sales and customer-messaging platform used by businesses (&quot;the
        business&quot;) to answer customers on WhatsApp and Facebook Messenger, take orders and
        arrange delivery. This policy explains what personal data the platform handles, why, and
        what choices you have.
      </p>

      <h2>Who is responsible</h2>
      <p>
        When you message a business that uses SalesPilot AI, that business decides how your data is
        used and is responsible for it. SalesPilot AI processes the data on the business&apos;s
        behalf to provide the service. Each business&apos;s data is kept in its own workspace and is
        not shared with other businesses on the platform.
      </p>

      <h2>Data we handle</h2>
      <ul>
        <li>
          <strong>Messages:</strong> the text of messages you send to and receive from the business
          on WhatsApp or Messenger. Photos and other attachments are not stored; at most a note that
          an attachment was sent is kept.
        </li>
        <li>
          <strong>Contact details:</strong> your name, phone number and delivery address when you
          share them, and the identifier WhatsApp or Messenger assigns to you for that business.
          Your Facebook profile name may be shown to the business&apos;s staff.
        </li>
        <li>
          <strong>Orders:</strong> products ordered, prices, payment status and delivery status.
          Card and bank details are entered on the payment provider&apos;s own page and are never
          received or stored by SalesPilot AI.
        </li>
        <li>
          <strong>Calls:</strong> if the business uses voice calls, call status and, where the voice
          provider supplies them, transcripts or summaries.
        </li>
        <li>
          <strong>Business users:</strong> for staff who sign in, their name, email address, role
          and a log of actions taken in the workspace.
        </li>
      </ul>

      <h2>How the data is used</h2>
      <ul>
        <li>To reply to your messages, including automatic replies written by an AI assistant.</li>
        <li>To create and confirm orders, take payment and arrange delivery.</li>
        <li>
          To send follow-up messages about your orders. Promotional follow-ups are only sent where
          you have agreed to receive them.
        </li>
        <li>To keep the service secure, prevent abuse and fix problems.</li>
      </ul>
      <p>
        We do not sell personal data and do not use it for advertising. Data received from Meta
        platforms (WhatsApp and Messenger) is used only to provide this messaging service to the
        business you contacted.
      </p>

      <h2>Service providers</h2>
      <p>The platform relies on these providers, each only for the purpose listed:</p>
      <ul>
        <li>Google Cloud / Firebase: database, sign-in and storage.</li>
        <li>Vercel: hosting.</li>
        <li>Meta (WhatsApp and Messenger): delivering messages.</li>
        <li>OpenAI: generating AI replies from the conversation.</li>
        <li>Cloudinary: product and business images.</li>
        <li>
          Payment gateways (such as SSLCommerz, aamarPay, UddoktaPay) and couriers (such as
          Steadfast, Pathao, RedX), when the business uses them for your order.
        </li>
        <li>Voice providers (such as Vapi or Twilio), when the business places calls.</li>
      </ul>

      <h2>Security and retention</h2>
      <p>
        Data is sent over encrypted connections. Access tokens and integration secrets are stored
        encrypted. Data is kept while the business uses the service and is needed for its orders,
        accounting or legal obligations, and is deleted on request as described below.
      </p>

      <h2>Your choices and rights</h2>
      <ul>
        <li>Ask the business what data it holds about you, or to correct it.</li>
        <li>
          Ask for your data to be deleted. See the{" "}
          <Link href="/data-deletion">data deletion instructions</Link>.
        </li>
        <li>Stop messages at any time by telling the business or blocking it in the app.</li>
      </ul>

      <h2>Contact</h2>
      <p>
        {email ? (
          <>
            Questions about this policy: <a href={`mailto:${email}`}>{email}</a>.
          </>
        ) : (
          <>Questions about this policy: contact the business you messaged.</>
        )}
      </p>
    </>
  );
}

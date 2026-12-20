import type { Metadata } from "next";
import Link from "next/link";

import { LEGAL_LAST_UPDATED, legalContactEmail } from "@/config/legal";

export const metadata: Metadata = {
  title: "Data Deletion",
  description: "How to ask SalesPilot AI to delete your personal data.",
};

export default function DataDeletionPage() {
  const email = legalContactEmail();
  return (
    <>
      <header className="space-y-2">
        <h1>Data Deletion Instructions</h1>
        <p>Last updated: {LEGAL_LAST_UPDATED}</p>
      </header>

      <p>
        If you messaged a business that uses SalesPilot AI on WhatsApp or Facebook Messenger, you
        can ask for the personal data held about you to be deleted. This includes your contact
        details, conversation history and the identifier WhatsApp or Messenger assigned to you.
      </p>

      <h2>How to request deletion</h2>
      <ul>
        <li>
          <strong>Message the business:</strong> send &quot;delete my data&quot; in the same
          WhatsApp or Messenger chat. Staff will see the request in their inbox.
        </li>
        {email ? (
          <li>
            <strong>Email us:</strong> write to <a href={`mailto:${email}`}>{email}</a> with the
            name of the business you contacted and the phone number or Facebook name you used.
          </li>
        ) : null}
      </ul>

      <h2>What happens next</h2>
      <ul>
        <li>We confirm the request comes from you, using the chat or phone number you used.</li>
        <li>
          Your customer record and conversations are deleted from the business&apos;s workspace
          within 30 days.
        </li>
        <li>
          Order and payment records the business must keep for accounting or legal reasons may be
          kept for the period the law requires, with no more personal detail than needed.
        </li>
        <li>You get a confirmation when the deletion is done.</li>
      </ul>

      <h2>Removing the app from Facebook</h2>
      <p>
        You can also stop the business from messaging you by blocking it in Messenger or WhatsApp.
        Business users who connected a Facebook Page can remove the app under Facebook{" "}
        <strong>Settings &amp; privacy → Settings → Business integrations</strong>, then remove
        SalesPilot AI.
      </p>

      <p>
        See the <Link href="/privacy">Privacy Policy</Link> for what data is collected and why.
      </p>
    </>
  );
}

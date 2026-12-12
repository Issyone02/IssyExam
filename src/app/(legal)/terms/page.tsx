import { Metadata } from "next";
import { BackButton } from "@/components/ui/back-button";

export const metadata: Metadata = {
  title: "Terms of Service | IssyExam",
  description: "Terms and conditions for using IssyExam.",
};

export default function TermsPage() {
  return (
    <>
      <BackButton />
      
      <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
        Terms of Service
      </h1>
      <p className="mt-4 text-sm font-medium text-brand-indigo">Last updated: 11 December 2026</p>

      <div className="prose prose-invert prose-lg mt-10 max-w-none text-slate-300 
                      [&>h2]:text-2xl [&>h2]:font-bold [&>h2]:text-white [&>h2]:mt-12 [&>h2]:mb-4
                      [&>ul]:list-disc [&>ul]:space-y-3 [&>ul]:pl-6 [&>li]:leading-relaxed
                      [&>p]:leading-relaxed [&>a]:text-lime [&>a]:no-underline hover:[&>a]:underline">
        
        <p className="text-xl text-slate-200 leading-relaxed">
          By using IssyExam, you agree to these terms. Please read them carefully before creating an account or uploading materials.
        </p>

        <h2>1. Acceptable Use</h2>
        <ul>
          <li><strong className="text-white">Copyright:</strong> Only upload materials you own or have the right to use (e.g., your own lecture notes, open-access textbooks). Do not upload copyrighted textbooks or exam papers you do not have permission to share.</li>
          <li><strong className="text-white">No Abuse:</strong> Do not attempt to bypass our generation limits, scrape our AI outputs at scale, or use the service to generate content for others commercially.</li>
        </ul>

        <h2>2. AI Accuracy & Liability</h2>
        <p>
          IssyExam uses AI to generate and mark questions. While we strive for high accuracy:
        </p>
        <ul>
          <li><strong className="text-white">Hallucinations:</strong> AI can occasionally invent facts. Always verify answers against your original material.</li>
          <li><strong className="text-white">No Guarantees:</strong> IssyExam is a study aid, not a guarantee of exam success. We are not liable for your academic results.</li>
        </ul>

        <h2>3. Access & Payments</h2>
        <ul>
          <li><strong className="text-white">Free Trial:</strong> New users receive a limited number of free exam generations.</li>
          <li><strong className="text-white">Paid Passes:</strong> Access codes (Daily, Weekly, Monthly) grant a specific number of generations within a time window. Codes are non-refundable and non-transferable.</li>
        </ul>

        <h2>4. Account Termination</h2>
        <p>
          We reserve the right to suspend or terminate accounts that violate these terms,
          particularly regarding copyright infringement or API abuse. You may delete your account
          at any time via the Account page.
        </p>

        <h2>5. Changes to Terms</h2>
        <p>
          We may update these terms occasionally. Continued use of IssyExam after changes are
          posted constitutes acceptance of the new terms.
        </p>
      </div>
    </>
  );
}
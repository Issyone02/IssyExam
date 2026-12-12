import { Metadata } from "next";
import { BackButton } from "@/components/ui/back-button";

export const metadata: Metadata = {
  title: "Privacy Policy | IssyExam",
  description: "How IssyExam handles your data, materials, and AI processing.",
};

export default function PrivacyPage() {
  return (
    <>
      <BackButton />
      
      <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
        Privacy Policy
      </h1>
      <p className="mt-4 text-sm font-medium text-brand-indigo">Last updated: 11 December 2026</p>

      <div className="prose prose-invert prose-lg mt-10 max-w-none text-slate-300 
                      [&>h2]:text-2xl [&>h2]:font-bold [&>h2]:text-white [&>h2]:mt-12 [&>h2]:mb-4
                      [&>ul]:list-disc [&>ul]:space-y-3 [&>ul]:pl-6 [&>li]:leading-relaxed
                      [&>p]:leading-relaxed [&>a]:text-lime [&>a]:no-underline hover:[&>a]:underline">
        
        <p className="text-xl text-slate-200 leading-relaxed">
          IssyExam ("we", "us", "our") is committed to protecting your privacy. This policy explains
          how we collect, use, and safeguard your information when you use our AI-powered exam
          preparation platform, in compliance with the Nigeria Data Protection Act (NDPA) 2023.
        </p>

        <h2>1. Information We Collect</h2>
        <ul>
          <li><strong className="text-white">Account Data:</strong> Your name, email address, institution, and field of study when you register.</li>
          <li><strong className="text-white">Study Materials:</strong> The PDF, Word, or PowerPoint files you upload. These are stored privately and are only used to generate questions for your account.</li>
          <li><strong className="text-white">Usage Data:</strong> Your exam attempts, scores, streaks, and the specific questions you answer. This powers your progress dashboard and weak-topic engine.</li>
        </ul>

        <h2>2. How We Use Your Information</h2>
        <ul>
          <li>To generate personalized practice exams from your uploaded materials.</li>
          <li>To mark your objective and written answers using our AI engine.</li>
          <li>To track your study streak and progress over time.</li>
          <li>To enforce access limits (e.g., free trial vs. paid pass).</li>
        </ul>

        <h2>3. AI Processing & Third Parties</h2>
        <p>
          IssyExam uses Google's Gemini AI models to write and mark questions. When you generate an
          exam, excerpts of your material are sent to Google's API.
        </p>
        <ul>
          <li><strong className="text-white">Free Tier:</strong> During development and free trials, Google may process prompts to improve their models. Do not upload highly sensitive or confidential documents during this phase.</li>
          <li><strong className="text-white">Paid Tier:</strong> Once you redeem a paid access code, we switch to a zero-retention API tier where Google does not use your data for training.</li>
        </ul>

        <h2>4. Your Rights (NDPA Compliance)</h2>
        <p>You have the right to access, correct, or delete your data at any time.</p>
        <ul>
          <li><strong className="text-white">Edit Profile:</strong> Go to your Account page to update your name or institution.</li>
          <li><strong className="text-white">Right to Erasure:</strong> You can permanently delete your account and all associated data (materials, questions, results) from the Account page. This action is immediate and irreversible.</li>
        </ul>

        <h2>5. Data Retention</h2>
        <p>
          We retain your data for as long as your account is active. If you delete your account, or
          if your account is inactive for 24 months, we will securely erase all your personal data
          and uploaded files from our servers.
        </p>

        <h2>6. Contact Us</h2>
        <p>
          If you have questions about this policy or your data, please contact us at{" "}
          <a href="mailto:support@issyexam.com">support@issyexam.com, olalereisaiah68@gmail.com</a>.
        </p>
      </div>
    </>
  );
}
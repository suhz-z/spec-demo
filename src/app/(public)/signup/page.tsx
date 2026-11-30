import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { AuthForm } from "@/components/auth/auth-form";
import { FlowHeader } from "@/components/flow/flow-chrome";
import { FlowFooter } from "@/components/site-footer";
import { safeNextPath } from "@/modules/auth/redirect";
import { getCurrentCustomerSession } from "@/modules/auth/session.server";

import "@/components/flow/flow.css";
import "@/components/wireframe/wireframe.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Create an account",
  description: "Create a Spectra Gardens account to reserve a villa.",
};

type SignUpPageProps = {
  searchParams: Promise<{ next?: string }>;
};

export default async function SignUpPage({ searchParams }: SignUpPageProps) {
  const { next: requestedNext } = await searchParams;
  const next = safeNextPath(requestedNext);
  if (await getCurrentCustomerSession()) redirect(next);

  return (
    <div id="wireframe-app" className="flow-root">
      <div className="flow-page">
        <div className="flow-width">
          <FlowHeader />
          <main className="flow-page-body" id="main-content">
            <div className="sg-auth-layout">
              <div className="sg-auth-card">
                <p className="sg-eyebrow">Spectra Gardens</p>
                <h1 id="auth-title">Create your account</h1>
                <AuthForm mode="signup" next={next} />
              </div>
            </div>
          </main>
          <FlowFooter />
        </div>
      </div>
    </div>
  );
}

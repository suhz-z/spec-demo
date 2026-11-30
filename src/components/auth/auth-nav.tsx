"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type CurrentUser = { email: string };

export function AuthNav({ onNavigate }: { onNavigate?: () => void }) {
  const [user, setUser] = useState<CurrentUser | null>(null);

  useEffect(() => {
    let active = true;
    void (async () => {
      try {
        const response = await fetch("/api/auth/me", { cache: "no-store" });
        if (!active || !response.ok) return;
        const body: unknown = await response.json();
        if (body && typeof body === "object" && "user" in body) {
          const candidate = body.user;
          if (candidate && typeof candidate === "object" && "email" in candidate) {
            const email = candidate.email;
            if (typeof email === "string") setUser({ email });
          }
        }
      } catch {
        // A signed-out visitor simply sees the sign-in link.
      }
    })();
    return () => {
      active = false;
    };
  }, []);

  if (!user) {
    return (
      <Link href="/login" onClick={onNavigate}>
        Sign in
      </Link>
    );
  }

  return (
    <div className="sg-auth-nav">
      <span className="sg-auth-nav__email" title={user.email}>
        {user.email}
      </span>
      <form action="/api/auth/signout" method="post" onSubmit={onNavigate}>
        <button className="sg-auth-nav__signout" type="submit">
          <svg className="sg-auth-nav__signout-icon" viewBox="0 0 24 24" aria-hidden="true">
            <path
              d="M14 5h4a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2h-4M9 16l4-4-4-4M13 12H4"
              fill="none"
              stroke="currentColor"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth="1.8"
            />
          </svg>
          Sign out
        </button>
      </form>
    </div>
  );
}

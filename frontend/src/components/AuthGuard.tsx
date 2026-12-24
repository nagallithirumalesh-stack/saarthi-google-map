"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { onAuthStateChanged } from "firebase/auth";
import { getStoredUser, setAuth } from "@/lib/auth";
import { getFirebaseAuth, isFirebaseConfigured } from "@/lib/firebase";
import { AppSplashScreen } from "@/components/AppSplashScreen";

function AuthGuardInner({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [status, setStatus] = useState<"checking" | "authed" | "redirecting">("checking");

  useEffect(() => {
    let active = true;
    const query = searchParams?.toString();
    const target = query ? `${pathname}?${query}` : pathname;

    const redirectToLogin = () => {
      if (!active) return;
      setStatus("redirecting");
      router.replace(`/login?next=${encodeURIComponent(target || "/planner")}`);
    };

    // Instant pass if user session already exists locally
    if (getStoredUser()) {
      setStatus("authed");
      return;
    }

    if (!isFirebaseConfigured) {
      redirectToLogin();
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      redirectToLogin();
      return;
    }

    // Safety fallback timer so auth check never hangs indefinitely
    const timer = setTimeout(() => {
      if (active && !getStoredUser()) redirectToLogin();
    }, 1500);

    const unsubscribe = onAuthStateChanged(auth, (fbUser) => {
      clearTimeout(timer);
      if (!active) return;
      if (fbUser) {
        setAuth("", {
          id: 0,
          email: fbUser.email || "traveler@saarthi.app",
          full_name: fbUser.displayName || fbUser.email?.split("@")[0] || "Saarthi Traveler",
          created_at: new Date().toISOString(),
        });
        setStatus("authed");
      } else {
        redirectToLogin();
      }
    });

    return () => {
      active = false;
      clearTimeout(timer);
      unsubscribe();
    };
  }, [pathname, router, searchParams]);

  if (status === "checking") {
    return (
      <AppSplashScreen
        title="Checking your traveler pass..."
        subtitle="Verifying secure session before opening your trip"
        badge="Protected Route"
      />
    );
  }

  if (status === "redirecting") {
    return (
      <AppSplashScreen
        title="Sign in to start your trip"
        subtitle="Taking you to Saarthi Sign In — your route is saved"
        badge="Login Required"
      />
    );
  }

  return <>{children}</>;
}

export function AuthGuard({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <AppSplashScreen
          title="Checking your traveler pass..."
          subtitle="Verifying secure session before opening your trip"
          badge="Protected Route"
        />
      }
    >
      <AuthGuardInner>{children}</AuthGuardInner>
    </Suspense>
  );
}

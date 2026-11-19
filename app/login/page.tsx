// app/login/page.tsx
import AuthTabs from "@/components/auth/AuthTabs";
import { Metadata } from "next";
import Image from "next/image";

export const metadata: Metadata = {
  title: "Atal Clinic",
  description: "Login to access the Atal Clinic management system",
};

export default function LoginPage() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-linear-to-br from-background to-muted  p-4">
      <div className="w-full max-w-md">
        {/* Logo/Header */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-28 h-28 rounded-lg border p-2">
            <Image
              src="/atal-clinic.png"
              alt="Atal Clinic Logo"
              width={64}
              height={64}
              className="rounded-2xl object-contain"
              priority
              unoptimized
            />
          </div>
          <h1 className="text-2xl font-bold text-foreground">
            Atal Clinic Management System
          </h1>
          <p className="text-muted-foreground mt-2">
            Manage your hospital business efficiently
          </p>
        </div>
        {/* Auth Tabs */}
        <div className="bg-card rounded-lg shadow-lg border border-border p-6 md:p-8">
          <AuthTabs />
        </div>
        {/* Footer */}
        <div className="text-center mt-6 text-sm text-muted-foreground">
          <p>
            © {new Date().getFullYear()} Atal Clinic Management System. All
            rights reserved.
          </p>
        </div>
      </div>
    </div>
  );
}

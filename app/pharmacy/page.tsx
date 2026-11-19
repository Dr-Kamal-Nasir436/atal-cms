// app/pharmacy/page.tsx
import { redirect } from "next/navigation";

export default function PharmacyIndexPage() {
  redirect("/pharmacy/dashboard");
}
import { ForgotForm } from "@/features/auth/forms";

export default function ForgotPage() {
  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold">Recuperar senha</h1>
      <ForgotForm />
    </div>
  );
}

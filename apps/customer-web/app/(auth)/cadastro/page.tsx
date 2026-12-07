import { RegisterForm } from "@/features/auth/forms";

export default function RegisterPage() {
  return (
    <div className="grid gap-4">
      <h1 className="text-2xl font-semibold">Criar conta</h1>
      <RegisterForm />
    </div>
  );
}

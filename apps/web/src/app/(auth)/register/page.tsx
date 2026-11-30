//Страница регистрации использует общую форму в режиме register
import { AuthForm } from "@/features/auth/components/auth-form";

export default function RegisterPage() {
  return (
    <AuthForm mode="register" />
  );
}
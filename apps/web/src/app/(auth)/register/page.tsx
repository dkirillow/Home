//Страница регистрации использует общую форму в режиме register
import { AuthForm } from "@/features/auth/components/auth-form";

//Страница ждёт проверки сессии, поэтому исключаем её из instant-проверки
export const instant = false;

export default function RegisterPage() {
  return (
    <AuthForm mode="register" />
  );
}
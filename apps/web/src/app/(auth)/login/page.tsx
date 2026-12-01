//Страница входа использует общую форму в режиме login
import { AuthForm } from "@/features/auth/components/auth-form";

//Страница ждёт проверки сессии, поэтому исключаем её из instant-проверки
export const instant = false;

export default function LoginPage() {
  return (
    <AuthForm mode="login" />
  );
}
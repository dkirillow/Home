//Заглушка карточки предмета. loading.tsx — соглашение Next: он сам оборачивает page.tsx
//этого сегмента в <Suspense> с этим компонентом в роли fallback.
//Нужно потому, что page.tsx читает useParams() — данные из URL; Next 16 требует для них
//границу <Suspense>, иначе сборка падает. Тот же скелетон, что показывает сама страница
import { Skeleton } from "@/components/ui/skeleton";

export default function AssetLoading() {
  return <Skeleton className="h-48 w-full" />;
}

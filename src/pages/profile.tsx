import { type NextPage } from "next";
import { useSession } from "next-auth/react";
import { useRouter } from "next/router";
import Link from "next/link";
import { useState, useEffect } from "react";
import { api } from "~/utils/api";

const ProfilePage: NextPage = () => {
  const { data: session, status, update } = useSession();
  const router = useRouter();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [success, setSuccess] = useState(false);

  const { data: profile, refetch } = api.profile.get.useQuery(
    undefined,
    { enabled: !!session }
  );

  useEffect(() => {
    if (profile) {
      setName(profile.name ?? "");
      setEmail(profile.email);
    }
  }, [profile]);

  const updateProfile = api.profile.update.useMutation({
    onSuccess: async () => {
      setSuccess(true);
      void refetch();
      // Обновляем сессию чтобы имя в шапке тоже обновилось
      await update({ name, email });
      setTimeout(() => setSuccess(false), 3000);
    },
    onError: (e) => alert(e.message),
  });

  if (status === "loading") return null;
  if (!session) { void router.push("/auth/signin"); return null; }

  return (
    <div className="min-h-screen bg-gray-900 text-white">
      <header className="border-b border-gray-700 bg-gray-800 px-6 py-4">
        <div className="mx-auto flex max-w-4xl items-center gap-4">
          <Link href="/" className="text-gray-400 hover:text-white">← Назад</Link>
          <h1 className="text-xl font-bold">Профиль</h1>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-6 py-8 space-y-6">
        <section className="rounded-lg border border-gray-700 bg-gray-800 p-6">
          <h2 className="mb-4 text-lg font-semibold">Информация об аккаунте</h2>
          <div className="grid grid-cols-3 gap-4 text-sm">
            <div className="rounded bg-gray-700 p-3 text-center">
              <p className="text-gray-400">Роль</p>
              <p className={`mt-1 font-bold ${session.user.role === "ADMIN" ? "text-red-400" : "text-blue-400"}`}>
                {session.user.role}
              </p>
            </div>
            <div className="rounded bg-gray-700 p-3 text-center">
              <p className="text-gray-400">Рейтинг эло</p>
              <p className="mt-1 text-xl font-bold text-yellow-400">
                {profile?.rating ?? 1000}
              </p>
            </div>
            <div className="rounded bg-gray-700 p-3 text-center">
              <p className="text-gray-400">Дата регистрации</p>
              <p className="mt-1 font-medium text-xs">
                {profile?.createdAt
                  ? new Date(profile.createdAt).toLocaleDateString("ru-RU")
                  : "—"}
              </p>
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-gray-700 bg-gray-800 p-6">
          <h2 className="mb-4 text-lg font-semibold">Редактировать профиль</h2>
          <div className="space-y-4">
            <div>
              <label className="mb-1 block text-sm text-gray-300">Имя</label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full rounded bg-gray-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm text-gray-300">Email</label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full rounded bg-gray-700 px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            {success && (
              <p className="text-sm text-green-400">✓ Профиль успешно обновлён</p>
            )}

            <button
              onClick={() => updateProfile.mutate({ name, email })}
              disabled={updateProfile.isPending}
              className="rounded bg-blue-600 px-4 py-2 font-semibold hover:bg-blue-700 disabled:opacity-50"
            >
              {updateProfile.isPending ? "Сохранение..." : "Сохранить"}
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};

export default ProfilePage;
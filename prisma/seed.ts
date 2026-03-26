import bcrypt from "bcryptjs";
import { PrismaClient } from "../generated/prisma/index.js";

const db = new PrismaClient();

async function main() {
  console.log("Заполнение базы данных...");

  const users = [
    { name: "Иван Иванов", email: "ivanov@mail.ru", rating: 1800, role: "ADMIN" },
    { name: "Пётр Петров", email: "petrov@mail.ru", rating: 1650, role: "USER" },
    { name: "Сергей Сергеев", email: "sergeev@mail.ru", rating: 1720, role: "USER" },
    { name: "Алексей Алексеев", email: "alexeev@mail.ru", rating: 1580, role: "USER" },
    { name: "Дмитрий Дмитриев", email: "dmitriev@mail.ru", rating: 1900, role: "USER" },
    { name: "Андрей Андреев", email: "andreev@mail.ru", rating: 1450, role: "USER" },
    { name: "Михаил Михайлов", email: "mikhailov@mail.ru", rating: 1600, role: "USER" },
    { name: "Николай Николаев", email: "nikolaev@mail.ru", rating: 1750, role: "USER" },
  ];

  for (const user of users) {
    const hashedPassword = await bcrypt.hash("password123", 10);
    await db.user.upsert({
      where: { email: user.email },
      update: {},
      create: {
        name: user.name,
        email: user.email,
        password: hashedPassword,
        role: user.role,
      },
    });
    console.log(`Создан: ${user.name}`);
  }

  console.log("Готово!");
}

main()
  .catch(console.error)
  .finally(() => void db.$disconnect());
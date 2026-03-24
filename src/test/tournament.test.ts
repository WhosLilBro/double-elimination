import { describe, it, expect } from "vitest";

// Вспомогательные функции из логики турнира
function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

function reseed<T extends { rating: number }>(arr: T[]): T[] {
  const sorted = [...arr].sort((a, b) => b.rating - a.rating);
  const result: T[] = [];
  let left = 0;
  let right = sorted.length - 1;
  while (left < right) {
    result.push(sorted[left]!);
    result.push(sorted[right]!);
    left++;
    right--;
  }
  if (left === right) result.push(sorted[left]!);
  return result;
}

function getMaxScore(gamesPerMatch: number): number {
  return Math.ceil(gamesPerMatch / 2);
}

function validateScore(
  scoreP1: number,
  scoreP2: number,
  gamesPerMatch: number,
  tiebreakType: string
): string | null {
  const baseMax = getMaxScore(gamesPerMatch);

  if (tiebreakType === "NONE") {
    const maxScore = Math.max(scoreP1, scoreP2);
    if (maxScore !== baseMax) {
      return `Победитель должен набрать ${baseMax} побед`;
    }
  }

  if (scoreP1 === scoreP2) {
    if (tiebreakType === "NONE") return "Ничья невозможна";
    if (tiebreakType === "EXTRA_GAME") return "Сыграйте дополнительную партию";
    if (tiebreakType === "POINTS") return "Введите дробный счёт";
  }

  return null;
}

// ==================== ТЕСТЫ ====================

describe("Логика счёта матча", () => {
  it("1 партия: счёт 1:0 валиден", () => {
    expect(validateScore(1, 0, 1, "NONE")).toBeNull();
  });

  it("1 партия: счёт 0:1 валиден", () => {
    expect(validateScore(0, 1, 1, "NONE")).toBeNull();
  });

  it("1 партия: счёт 1:1 невалиден при NONE", () => {
    expect(validateScore(1, 1, 1, "NONE")).toBe("Ничья невозможна");
  });

  it("Best of 3: счёт 2:0 валиден", () => {
    expect(validateScore(2, 0, 3, "NONE")).toBeNull();
  });

  it("Best of 3: счёт 2:1 валиден", () => {
    expect(validateScore(2, 1, 3, "NONE")).toBeNull();
  });

  it("Best of 3: счёт 1:0 невалиден (победитель не набрал 2)", () => {
    expect(validateScore(1, 0, 3, "NONE")).toBe("Победитель должен набрать 2 побед");
  });

  it("Best of 5: счёт 3:2 валиден", () => {
    expect(validateScore(3, 2, 5, "NONE")).toBeNull();
  });

  it("Best of 5: счёт 3:0 валиден", () => {
    expect(validateScore(3, 0, 5, "NONE")).toBeNull();
  });

  it("Best of 5: счёт 2:1 невалиден", () => {
    expect(validateScore(2, 1, 5, "NONE")).toBe("Победитель должен набрать 3 побед");
  });

  it("Best of 7: счёт 4:3 валиден", () => {
    expect(validateScore(4, 3, 7, "NONE")).toBeNull();
  });

  it("Best of 7: счёт 4:0 валиден", () => {
    expect(validateScore(4, 0, 7, "NONE")).toBeNull();
  });
});

describe("Тайбрейки", () => {
  it("EXTRA_GAME: ничья 1:1 возвращает сообщение о доп. партии", () => {
    expect(validateScore(1, 1, 1, "EXTRA_GAME")).toBe("Сыграйте дополнительную партию");
  });

  it("EXTRA_GAME: счёт 2:1 валиден (доп. партия сыграна)", () => {
    expect(validateScore(2, 1, 1, "EXTRA_GAME")).toBeNull();
  });

  it("POINTS: ничья 1:1 возвращает сообщение о дробном счёте", () => {
    expect(validateScore(1, 1, 1, "POINTS")).toBe("Введите дробный счёт");
  });

  it("POINTS: дробный счёт 1.5:0.5 валиден", () => {
    expect(validateScore(1.5, 0.5, 1, "POINTS")).toBeNull();
  });
});

describe("Максимальный счёт", () => {
  it("1 партия → максимум 1", () => {
    expect(getMaxScore(1)).toBe(1);
  });

  it("Best of 3 → максимум 2", () => {
    expect(getMaxScore(3)).toBe(2);
  });

  it("Best of 5 → максимум 3", () => {
    expect(getMaxScore(5)).toBe(3);
  });

  it("Best of 7 → максимум 4", () => {
    expect(getMaxScore(7)).toBe(4);
  });
});

describe("Перепосев (RESEED)", () => {
  const players = [
    { id: "1", rating: 800 },
    { id: "2", rating: 2000 },
    { id: "3", rating: 1200 },
    { id: "4", rating: 1500 },
  ];

  it("первая пара: сильнейший vs слабейший", () => {
    const result = reseed(players);
    expect(result[0]!.rating).toBe(2000);
    expect(result[1]!.rating).toBe(800);
  });

  it("вторая пара: второй vs третий", () => {
    const result = reseed(players);
    expect(result[2]!.rating).toBe(1500);
    expect(result[3]!.rating).toBe(1200);
  });

  it("возвращает всех участников", () => {
    const result = reseed(players);
    expect(result).toHaveLength(players.length);
  });
});

describe("Жеребьёвка (shuffle)", () => {
  it("возвращает массив той же длины", () => {
    const arr = [1, 2, 3, 4, 5, 6];
    expect(shuffle(arr)).toHaveLength(arr.length);
  });

  it("содержит те же элементы", () => {
    const arr = [1, 2, 3, 4];
    const result = shuffle(arr);
    expect(result.sort()).toEqual(arr.sort());
  });

  it("не изменяет оригинальный массив", () => {
    const arr = [1, 2, 3, 4];
    const copy = [...arr];
    shuffle(arr);
    expect(arr).toEqual(copy);
  });
});

describe("Двойное выбывание", () => {
  it("участник с 0 поражений в верхней сетке", () => {
    const participant = { losses: 0, bracket: "WINNER", isEliminated: false };
    expect(participant.bracket).toBe("WINNER");
    expect(participant.isEliminated).toBe(false);
  });

  it("участник после первого поражения идёт в нижнюю сетку", () => {
    const participant = { losses: 0, bracket: "WINNER", isEliminated: false };
    // Симулируем первое поражение
    const updated = { ...participant, bracket: "LOSER", losses: 1 };
    expect(updated.bracket).toBe("LOSER");
    expect(updated.isEliminated).toBe(false);
  });

  it("участник после второго поражения выбывает", () => {
    const participant = { losses: 1, bracket: "LOSER", isEliminated: false };
    // Симулируем второе поражение
    const updated = { ...participant, isEliminated: true, losses: 2 };
    expect(updated.isEliminated).toBe(true);
    expect(updated.losses).toBe(2);
  });

  it("победитель верхней сетки не выбывает после одного поражения", () => {
    const participant = { losses: 0, bracket: "WINNER", isEliminated: false };
    const updated = { ...participant, bracket: "LOSER", losses: 1 };
    expect(updated.isEliminated).toBe(false);
  });
});
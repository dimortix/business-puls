"""Тестовые выписки для страницы «Импорт данных».

python3 data/test-uploads/gen.py — пересоздаёт файлы рядом; даты кончаются сегодняшним днём,
поэтому прогноз и кассовый разрыв всегда считаются от свежих данных.
"""
import random
from datetime import date, timedelta
from pathlib import Path

OUT = Path(__file__).parent
END = date.today()
CHECKS_PER_WEEKDAY = [30, 32, 33, 35, 45, 50, 40]  # пн..вс: пятница и выходные сильнее


def days(n, end=END):
    return [end - timedelta(days=n - 1 - i) for i in range(n)]


def operations(dates, scale=lambda i: 1.0, seed=1):
    """Чеки кофейни: 180–620 ₽, примерно один возврат в два дня."""
    rnd = random.Random(seed)
    for i, d in enumerate(dates):
        for _ in range(round(CHECKS_PER_WEEKDAY[d.weekday()] * scale(i) * rnd.uniform(0.85, 1.15))):
            yield d, rnd.randrange(360, 1240) / 2, "income"
        if rnd.random() < 0.5:
            yield d, rnd.randrange(400, 1000) / 2, "return"


def write(name, rows, head="date,amount,type", sep=",", bom=False, fmt=lambda d, a, t: (d.isoformat(), f"{a:.2f}", t)):
    text = "\n".join([head] + [sep.join(fmt(*r)) for r in rows]) + "\n"
    (OUT / name).write_text(("﻿" if bom else "") + text, encoding="utf-8")


# правильные файлы
history = days(60)
write("01_ok_coffee_60d.csv", operations(history))
ru = lambda d, a, t: (d.strftime("%d.%m.%Y"), f"{a:,.2f}".replace(",", " ").replace(".", ","), "приход" if t == "income" else "возврат")
week_before = days(7, end=history[0] - timedelta(days=1))
write("02_ok_russian_semicolon.csv", list(operations(week_before, seed=2)) + [(week_before[3], 1250.50, "income")],
      head="Дата;Сумма;Тип", sep=";", bom=True, fmt=ru)
write("03_ok_decline_60d.csv", operations(history, scale=lambda i: 1.0 if i < 39 else 1.0 - 0.45 * (i - 38) / 21, seed=3))

# файлы с ошибками: номер строки считается с заголовком
y = END.isoformat()
(OUT / "e1_bad_date.csv").write_text(f"date,amount,type\n{y},350.00,income\n{y},420.00,income\n31.11.2026,300.00,income\n", encoding="utf-8")
(OUT / "e2_negative_amount.csv").write_text(f"date,amount,type\n{y},350.00,income\n{y},-450.00,income\n", encoding="utf-8")
(OUT / "e3_unknown_type.csv").write_text(f"date,amount,type\n{y},350.00,income\n{y},420.00,income\n{y},280.00,return\n{y},15000.00,expense\n", encoding="utf-8")
(OUT / "e4_no_type_column.csv").write_text(f"date,amount\n{y},350.00\n{y},420.00\n", encoding="utf-8")
(OUT / "e5_header_only.csv").write_text("date,amount,type\n", encoding="utf-8")
print("готово:", ", ".join(sorted(p.name for p in OUT.glob("*.csv"))))

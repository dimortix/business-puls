-- Остаток на конец последнего дня выписки. Без записи действует расчётная оценка.
CREATE TABLE statement_balances (
    participant_id UUID PRIMARY KEY REFERENCES participants(id) ON DELETE CASCADE,
    account_id VARCHAR(50) NOT NULL,
    as_of DATE NOT NULL,
    amount NUMERIC(14,2) NOT NULL
);

SELECT
    *,
    ABS(amount) >= ? AS is_material,
    (tx_ref_no IS NOT NULL AND COUNT(*) OVER (PARTITION BY tx_ref_no) > 1)
        OR (
            counterparty IS NOT NULL
            AND COUNT(*) OVER (
                PARTITION BY LOWER(counterparty), ABS(amount), posting_date
            ) > 1
        ) AS is_duplicate,
    COALESCE(DAYOFWEEK(posting_date) IN (0, 6), FALSE) AS is_weekend,
    COALESCE(
        ABS(amount) >= 10000000
        AND MOD(CAST(ABS(amount) AS BIGINT), 1000000) = 0,
        FALSE
    ) AS is_round_number,
    COALESCE(
        counterparty IS NOT NULL
        AND SUM(ABS(amount)) OVER (
            PARTITION BY LOWER(counterparty)
            ORDER BY posting_date
            RANGE BETWEEN INTERVAL 2 DAY PRECEDING AND CURRENT ROW
        ) >= ?
        AND ABS(amount) < ?,
        FALSE
    ) AS is_split_suspect
FROM {norm_table}
ORDER BY source_row;

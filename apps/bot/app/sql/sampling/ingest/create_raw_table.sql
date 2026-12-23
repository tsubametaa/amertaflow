CREATE TEMP TABLE {raw_table} AS
SELECT *
FROM {loader}(?);

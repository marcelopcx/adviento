-- Regalos físicos como tipo propio (separado de los cupones)
alter type gift_kind add value if not exists 'physical';
-- Dónde encontrar el regalo físico o cómo se entrega
alter table gifts add column if not exists hint text;

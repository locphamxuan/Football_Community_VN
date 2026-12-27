-- CreateEnum
CREATE TYPE "PitchStatus" AS ENUM ('ACTIVE', 'MAINTENANCE');

-- CreateEnum
CREATE TYPE "DayType" AS ENUM ('MONDAY', 'TUESDAY', 'WEDNESDAY', 'THURSDAY', 'FRIDAY', 'SATURDAY', 'SUNDAY', 'HOLIDAY');

-- CreateTable
CREATE TABLE "wards" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "code" INTEGER NOT NULL,
    "area_id" UUID NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "wards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venues" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "owner_id" UUID NOT NULL,
    "business_name" TEXT,
    "contact_phone" TEXT,
    "name" TEXT NOT NULL,
    "address" TEXT NOT NULL,
    "ward_id" UUID,
    "lat" DOUBLE PRECISION,
    "lng" DOUBLE PRECISION,
    "google_place_id" TEXT NOT NULL,
    "amenities" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "allowed_durations" INTEGER[] DEFAULT ARRAY[]::INTEGER[],
    "is_visible" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "venues_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venue_images" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "venue_id" UUID NOT NULL,
    "storage_key" TEXT NOT NULL,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "venue_images_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "venue_hours" (
    "venue_id" UUID NOT NULL,
    "weekday" "DayType" NOT NULL,
    "open_minute" INTEGER NOT NULL,
    "close_minute" INTEGER NOT NULL,

    CONSTRAINT "venue_hours_pkey" PRIMARY KEY ("venue_id","weekday")
);

-- CreateTable
CREATE TABLE "venue_deposit_settings" (
    "venue_id" UUID NOT NULL,
    "deposit_percent" INTEGER NOT NULL,
    "cancel_before_hours" INTEGER NOT NULL,
    "bank_bin" TEXT NOT NULL,
    "bank_account_number" TEXT NOT NULL,
    "bank_account_name" TEXT NOT NULL,
    "updated_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "venue_deposit_settings_pkey" PRIMARY KEY ("venue_id")
);

-- CreateTable
CREATE TABLE "pitches" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "venue_id" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "type" INTEGER NOT NULL,
    "status" "PitchStatus" NOT NULL DEFAULT 'ACTIVE',
    "is_combined" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "pitches_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "pitch_components" (
    "combined_pitch_id" UUID NOT NULL,
    "component_pitch_id" UUID NOT NULL,

    CONSTRAINT "pitch_components_pkey" PRIMARY KEY ("combined_pitch_id","component_pitch_id")
);

-- CreateTable
CREATE TABLE "price_rules" (
    "id" UUID NOT NULL DEFAULT gen_random_uuid(),
    "venue_id" UUID NOT NULL,
    "pitch_type" INTEGER NOT NULL,
    "day" "DayType" NOT NULL,
    "start_minute" INTEGER NOT NULL,
    "end_minute" INTEGER NOT NULL,
    "price_per_hour" INTEGER NOT NULL,

    CONSTRAINT "price_rules_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "holidays" (
    "date" DATE NOT NULL,
    "name" TEXT NOT NULL,

    CONSTRAINT "holidays_pkey" PRIMARY KEY ("date")
);

-- CreateIndex
CREATE UNIQUE INDEX "wards_code_key" ON "wards"("code");

-- CreateIndex
CREATE INDEX "wards_area_id_idx" ON "wards"("area_id");

-- CreateIndex
CREATE UNIQUE INDEX "venues_owner_id_key" ON "venues"("owner_id");

-- CreateIndex
CREATE INDEX "venues_ward_id_idx" ON "venues"("ward_id");

-- CreateIndex
CREATE INDEX "venue_images_venue_id_idx" ON "venue_images"("venue_id");

-- CreateIndex
CREATE UNIQUE INDEX "pitches_venue_id_name_key" ON "pitches"("venue_id", "name");

-- CreateIndex
CREATE INDEX "pitch_components_component_pitch_id_idx" ON "pitch_components"("component_pitch_id");

-- CreateIndex
CREATE INDEX "price_rules_venue_id_idx" ON "price_rules"("venue_id");

-- AddForeignKey
ALTER TABLE "wards" ADD CONSTRAINT "wards_area_id_fkey" FOREIGN KEY ("area_id") REFERENCES "areas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venues" ADD CONSTRAINT "venues_owner_id_fkey" FOREIGN KEY ("owner_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venues" ADD CONSTRAINT "venues_ward_id_fkey" FOREIGN KEY ("ward_id") REFERENCES "wards"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_images" ADD CONSTRAINT "venue_images_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_hours" ADD CONSTRAINT "venue_hours_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "venue_deposit_settings" ADD CONSTRAINT "venue_deposit_settings_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitches" ADD CONSTRAINT "pitches_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitch_components" ADD CONSTRAINT "pitch_components_combined_pitch_id_fkey" FOREIGN KEY ("combined_pitch_id") REFERENCES "pitches"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pitch_components" ADD CONSTRAINT "pitch_components_component_pitch_id_fkey" FOREIGN KEY ("component_pitch_id") REFERENCES "pitches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "price_rules" ADD CONSTRAINT "price_rules_venue_id_fkey" FOREIGN KEY ("venue_id") REFERENCES "venues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Rules Prisma cannot express.
ALTER TABLE "venues"
  ADD CONSTRAINT "venues_location_complete" CHECK (("lat" IS NULL) = ("lng" IS NULL)),
  ADD CONSTRAINT "venues_allowed_durations" CHECK ("allowed_durations" <@ ARRAY[60, 90, 120]);
ALTER TABLE "venue_hours"
  ADD CONSTRAINT "venue_hours_weekday" CHECK ("weekday" <> 'HOLIDAY'),
  ADD CONSTRAINT "venue_hours_range" CHECK (
    "open_minute" >= 0 AND "open_minute" < 1440
    AND "close_minute" > "open_minute" AND "close_minute" <= "open_minute" + 1440
  );
ALTER TABLE "pitches" ADD CONSTRAINT "pitches_type" CHECK ("type" IN (5, 7, 11));
ALTER TABLE "price_rules"
  ADD CONSTRAINT "price_rules_pitch_type" CHECK ("pitch_type" IN (5, 7, 11)),
  ADD CONSTRAINT "price_rules_range" CHECK (
    "start_minute" >= 0 AND "start_minute" < "end_minute" AND "end_minute" <= 1440
  ),
  ADD CONSTRAINT "price_rules_price" CHECK ("price_per_hour" > 0);

-- Areas of the former Bình Dương and Bà Rịa - Vũng Tàu provinces.
INSERT INTO "areas" ("province_id", "name", "sort_order")
SELECT province."id", area."name", 22 + area."position"
FROM "provinces" province, unnest(ARRAY[
  'Thủ Dầu Một', 'Thuận An', 'Dĩ An', 'Tân Uyên', 'Bến Cát', 'Bàu Bàng', 'Bắc Tân Uyên', 'Dầu Tiếng',
  'Phú Giáo', 'Vũng Tàu', 'Bà Rịa', 'Phú Mỹ', 'Châu Đức', 'Long Đất', 'Xuyên Mộc', 'Côn Đảo'
]) WITH ORDINALITY AS area("name", "position")
WHERE province."name" = 'TP. Hồ Chí Minh';

-- All 168 wards, communes and the special zone since 1 July 2025 (Resolution 1685/NQ-UBTVQH15).
INSERT INTO "wards" ("code", "name", "area_id")
SELECT ward."code", ward."name", area."id"
FROM (VALUES
  (25747, 'Phường Thủ Dầu Một', 'Thủ Dầu Một'),
  (25750, 'Phường Phú Lợi', 'Thủ Dầu Một'),
  (25760, 'Phường Bình Dương', 'Thủ Dầu Một'),
  (25768, 'Phường Phú An', 'Thủ Dầu Một'),
  (25771, 'Phường Chánh Hiệp', 'Thủ Dầu Một'),
  (25777, 'Xã Dầu Tiếng', 'Dầu Tiếng'),
  (25780, 'Xã Minh Thạnh', 'Dầu Tiếng'),
  (25792, 'Xã Long Hòa', 'Dầu Tiếng'),
  (25807, 'Xã Thanh An', 'Dầu Tiếng'),
  (25813, 'Phường Bến Cát', 'Bến Cát'),
  (25819, 'Xã Trừ Văn Thố', 'Bàu Bàng'),
  (25822, 'Xã Bàu Bàng', 'Bàu Bàng'),
  (25837, 'Phường Chánh Phú Hòa', 'Bến Cát'),
  (25840, 'Phường Long Nguyên', 'Bến Cát'),
  (25843, 'Phường Tây Nam', 'Bến Cát'),
  (25846, 'Phường Thới Hòa', 'Bến Cát'),
  (25849, 'Phường Hòa Lợi', 'Bến Cát'),
  (25858, 'Xã Phú Giáo', 'Phú Giáo'),
  (25864, 'Xã Phước Thành', 'Phú Giáo'),
  (25867, 'Xã An Long', 'Phú Giáo'),
  (25882, 'Xã Phước Hòa', 'Phú Giáo'),
  (25888, 'Phường Tân Uyên', 'Tân Uyên'),
  (25891, 'Phường Tân Khánh', 'Tân Uyên'),
  (25906, 'Xã Bắc Tân Uyên', 'Bắc Tân Uyên'),
  (25909, 'Xã Thường Tân', 'Bắc Tân Uyên'),
  (25912, 'Phường Vĩnh Tân', 'Tân Uyên'),
  (25915, 'Phường Bình Cơ', 'Tân Uyên'),
  (25920, 'Phường Tân Hiệp', 'Tân Uyên'),
  (25942, 'Phường Dĩ An', 'Dĩ An'),
  (25945, 'Phường Tân Đông Hiệp', 'Dĩ An'),
  (25951, 'Phường Đông Hòa', 'Dĩ An'),
  (25966, 'Phường Lái Thiêu', 'Thuận An'),
  (25969, 'Phường Thuận Giao', 'Thuận An'),
  (25975, 'Phường An Phú', 'Thuận An'),
  (25978, 'Phường Thuận An', 'Thuận An'),
  (25987, 'Phường Bình Hòa', 'Thuận An'),
  (26506, 'Phường Vũng Tàu', 'Vũng Tàu'),
  (26526, 'Phường Tam Thắng', 'Vũng Tàu'),
  (26536, 'Phường Rạch Dừa', 'Vũng Tàu'),
  (26542, 'Phường Phước Thắng', 'Vũng Tàu'),
  (26545, 'Xã Long Sơn', 'Vũng Tàu'),
  (26560, 'Phường Bà Rịa', 'Bà Rịa'),
  (26566, 'Phường Long Hương', 'Bà Rịa'),
  (26572, 'Phường Tam Long', 'Bà Rịa'),
  (26575, 'Xã Ngãi Giao', 'Châu Đức'),
  (26584, 'Xã Xuân Sơn', 'Châu Đức'),
  (26590, 'Xã Bình Giã', 'Châu Đức'),
  (26596, 'Xã Châu Đức', 'Châu Đức'),
  (26608, 'Xã Kim Long', 'Châu Đức'),
  (26617, 'Xã Nghĩa Thành', 'Châu Đức'),
  (26620, 'Xã Hồ Tràm', 'Xuyên Mộc'),
  (26632, 'Xã Xuyên Mộc', 'Xuyên Mộc'),
  (26638, 'Xã Bàu Lâm', 'Xuyên Mộc'),
  (26641, 'Xã Hòa Hội', 'Xuyên Mộc'),
  (26647, 'Xã Hòa Hiệp', 'Xuyên Mộc'),
  (26656, 'Xã Bình Châu', 'Xuyên Mộc'),
  (26659, 'Xã Long Điền', 'Long Đất'),
  (26662, 'Xã Long Hải', 'Long Đất'),
  (26680, 'Xã Đất Đỏ', 'Long Đất'),
  (26686, 'Xã Phước Hải', 'Long Đất'),
  (26704, 'Phường Phú Mỹ', 'Phú Mỹ'),
  (26710, 'Phường Tân Hải', 'Phú Mỹ'),
  (26713, 'Phường Tân Phước', 'Phú Mỹ'),
  (26725, 'Phường Tân Thành', 'Phú Mỹ'),
  (26728, 'Xã Châu Pha', 'Phú Mỹ'),
  (26732, 'Đặc khu Côn Đảo', 'Côn Đảo'),
  (26737, 'Phường Tân Định', 'Quận 1'),
  (26740, 'Phường Sài Gòn', 'Quận 1'),
  (26743, 'Phường Bến Thành', 'Quận 1'),
  (26758, 'Phường Cầu Ông Lãnh', 'Quận 1'),
  (26767, 'Phường An Phú Đông', 'Quận 12'),
  (26773, 'Phường Thới An', 'Quận 12'),
  (26782, 'Phường Tân Thới Hiệp', 'Quận 12'),
  (26785, 'Phường Trung Mỹ Tây', 'Quận 12'),
  (26791, 'Phường Đông Hưng Thuận', 'Quận 12'),
  (26800, 'Phường Linh Xuân', 'TP. Thủ Đức'),
  (26803, 'Phường Tam Bình', 'TP. Thủ Đức'),
  (26809, 'Phường Hiệp Bình', 'TP. Thủ Đức'),
  (26824, 'Phường Thủ Đức', 'TP. Thủ Đức'),
  (26833, 'Phường Long Bình', 'TP. Thủ Đức'),
  (26842, 'Phường Tăng Nhơn Phú', 'TP. Thủ Đức'),
  (26848, 'Phường Phước Long', 'TP. Thủ Đức'),
  (26857, 'Phường Long Phước', 'TP. Thủ Đức'),
  (26860, 'Phường Long Trường', 'TP. Thủ Đức'),
  (26876, 'Phường An Nhơn', 'Gò Vấp'),
  (26878, 'Phường An Hội Đông', 'Gò Vấp'),
  (26882, 'Phường An Hội Tây', 'Gò Vấp'),
  (26884, 'Phường Gò Vấp', 'Gò Vấp'),
  (26890, 'Phường Hạnh Thông', 'Gò Vấp'),
  (26898, 'Phường Thông Tây Hội', 'Gò Vấp'),
  (26905, 'Phường Bình Lợi Trung', 'Bình Thạnh'),
  (26911, 'Phường Bình Quới', 'Bình Thạnh'),
  (26929, 'Phường Bình Thạnh', 'Bình Thạnh'),
  (26944, 'Phường Gia Định', 'Bình Thạnh'),
  (26956, 'Phường Thạnh Mỹ Tây', 'Bình Thạnh'),
  (26968, 'Phường Tân Sơn Nhất', 'Tân Bình'),
  (26977, 'Phường Tân Sơn Hòa', 'Tân Bình'),
  (26983, 'Phường Bảy Hiền', 'Tân Bình'),
  (26995, 'Phường Tân Hòa', 'Tân Bình'),
  (27004, 'Phường Tân Bình', 'Tân Bình'),
  (27007, 'Phường Tân Sơn', 'Tân Bình'),
  (27013, 'Phường Tây Thạnh', 'Tân Phú'),
  (27019, 'Phường Tân Sơn Nhì', 'Tân Phú'),
  (27022, 'Phường Phú Thọ Hòa', 'Tân Phú'),
  (27028, 'Phường Phú Thạnh', 'Tân Phú'),
  (27031, 'Phường Tân Phú', 'Tân Phú'),
  (27043, 'Phường Đức Nhuận', 'Phú Nhuận'),
  (27058, 'Phường Cầu Kiệu', 'Phú Nhuận'),
  (27073, 'Phường Phú Nhuận', 'Phú Nhuận'),
  (27094, 'Phường An Khánh', 'TP. Thủ Đức'),
  (27097, 'Phường Bình Trưng', 'TP. Thủ Đức'),
  (27112, 'Phường Cát Lái', 'TP. Thủ Đức'),
  (27139, 'Phường Xuân Hòa', 'Quận 3'),
  (27142, 'Phường Nhiêu Lộc', 'Quận 3'),
  (27154, 'Phường Bàn Cờ', 'Quận 3'),
  (27163, 'Phường Hòa Hưng', 'Quận 10'),
  (27169, 'Phường Diên Hồng', 'Quận 10'),
  (27190, 'Phường Vườn Lài', 'Quận 10'),
  (27211, 'Phường Hòa Bình', 'Quận 11'),
  (27226, 'Phường Phú Thọ', 'Quận 11'),
  (27232, 'Phường Bình Thới', 'Quận 11'),
  (27238, 'Phường Minh Phụng', 'Quận 11'),
  (27259, 'Phường Xóm Chiếu', 'Quận 4'),
  (27265, 'Phường Khánh Hội', 'Quận 4'),
  (27286, 'Phường Vĩnh Hội', 'Quận 4'),
  (27301, 'Phường Chợ Quán', 'Quận 5'),
  (27316, 'Phường An Đông', 'Quận 5'),
  (27343, 'Phường Chợ Lớn', 'Quận 5'),
  (27349, 'Phường Phú Lâm', 'Quận 6'),
  (27364, 'Phường Bình Phú', 'Quận 6'),
  (27367, 'Phường Bình Tây', 'Quận 6'),
  (27373, 'Phường Bình Tiên', 'Quận 6'),
  (27418, 'Phường Chánh Hưng', 'Quận 8'),
  (27424, 'Phường Bình Đông', 'Quận 8'),
  (27427, 'Phường Phú Định', 'Quận 8'),
  (27439, 'Phường Bình Hưng Hòa', 'Bình Tân'),
  (27442, 'Phường Bình Tân', 'Bình Tân'),
  (27448, 'Phường Bình Trị Đông', 'Bình Tân'),
  (27457, 'Phường Tân Tạo', 'Bình Tân'),
  (27460, 'Phường An Lạc', 'Bình Tân'),
  (27475, 'Phường Tân Hưng', 'Quận 7'),
  (27478, 'Phường Tân Thuận', 'Quận 7'),
  (27484, 'Phường Phú Thuận', 'Quận 7'),
  (27487, 'Phường Tân Mỹ', 'Quận 7'),
  (27496, 'Xã Tân An Hội', 'Củ Chi'),
  (27508, 'Xã An Nhơn Tây', 'Củ Chi'),
  (27511, 'Xã Nhuận Đức', 'Củ Chi'),
  (27526, 'Xã Thái Mỹ', 'Củ Chi'),
  (27541, 'Xã Phú Hòa Đông', 'Củ Chi'),
  (27544, 'Xã Bình Mỹ', 'Củ Chi'),
  (27553, 'Xã Củ Chi', 'Củ Chi'),
  (27559, 'Xã Hóc Môn', 'Hóc Môn'),
  (27568, 'Xã Đông Thạnh', 'Hóc Môn'),
  (27577, 'Xã Xuân Thới Sơn', 'Hóc Môn'),
  (27592, 'Xã Bà Điểm', 'Hóc Môn'),
  (27595, 'Xã Tân Nhựt', 'Bình Chánh'),
  (27601, 'Xã Vĩnh Lộc', 'Bình Chánh'),
  (27604, 'Xã Tân Vĩnh Lộc', 'Bình Chánh'),
  (27610, 'Xã Bình Lợi', 'Bình Chánh'),
  (27619, 'Xã Bình Hưng', 'Bình Chánh'),
  (27628, 'Xã Hưng Long', 'Bình Chánh'),
  (27637, 'Xã Bình Chánh', 'Bình Chánh'),
  (27655, 'Xã Nhà Bè', 'Nhà Bè'),
  (27658, 'Xã Hiệp Phước', 'Nhà Bè'),
  (27664, 'Xã Cần Giờ', 'Cần Giờ'),
  (27667, 'Xã Bình Khánh', 'Cần Giờ'),
  (27673, 'Xã An Thới Đông', 'Cần Giờ'),
  (27676, 'Xã Thạnh An', 'Cần Giờ')
) AS ward("code", "name", "area_name")
JOIN "areas" area ON area."name" = ward."area_name";

-- Public holidays of 2027, including days off in lieu.
INSERT INTO "holidays" ("date", "name") VALUES
  ('2027-01-01', 'Tết Dương lịch'),
  ('2027-02-04', 'Tết Nguyên đán'),
  ('2027-02-05', 'Tết Nguyên đán'),
  ('2027-02-06', 'Tết Nguyên đán'),
  ('2027-02-07', 'Tết Nguyên đán'),
  ('2027-02-08', 'Tết Nguyên đán'),
  ('2027-02-09', 'Tết Nguyên đán'),
  ('2027-02-10', 'Tết Nguyên đán'),
  ('2027-04-16', 'Giỗ Tổ Hùng Vương'),
  ('2027-04-30', 'Ngày Chiến thắng'),
  ('2027-05-01', 'Quốc tế Lao động'),
  ('2027-05-03', 'Nghỉ bù Quốc tế Lao động'),
  ('2027-09-02', 'Quốc khánh'),
  ('2027-09-03', 'Quốc khánh'),
  ('2027-11-24', 'Ngày Văn hóa Việt Nam');

-- Business parameters.
INSERT INTO "system_configs" ("key", "value") VALUES
  ('deposit_percent_limits', '{"min": 10, "max": 50}'),
  ('cancel_before_hours_limits', '{"min": 2, "max": 48}'),
  ('venue_max_distance_from_maps_m', '500');

-- Owners approved before venues existed.
INSERT INTO "venues" ("owner_id", "name", "address", "google_place_id")
SELECT request."user_id", request."venue_name", request."address", request."google_place_id"
FROM "owner_requests" request
JOIN "users" ON "users"."id" = request."user_id" AND "users"."role" = 'OWNER' AND "users"."status" = 'ACTIVE'
WHERE request."status" = 'APPROVED';

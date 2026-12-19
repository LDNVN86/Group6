# ChayXanh — Business Rules (as implemented)

**Nguồn:** đọc trực tiếp mã nguồn ngày 19/12/2026 — không phải chép từ SRS.
**Cách dùng:** đây là bộ luật để trả lời vấn đáp ("vì sao hệ thống làm vậy?") và để kiểm tra demo có đúng hành vi không.
**Mã luật:** `BR-<nhóm>-<số>` dùng khi trích dẫn.

> Quy ước: câu ghi **⚠️** là chỗ code chưa khớp với kỳ vọng/SRS hoặc giữa các nhánh code có mâu thuẫn — xem thêm §10.

---

## 0. Bảng tra nhanh (dùng cho slide hoặc Q&A)

| Nhóm | Luật cốt lõi trong một câu |
|---|---|
| Vai trò | `role=1` Admin, `role=2` Member; khách không có tài khoản; mọi route `/admin` yêu cầu role 1. |
| Đăng ký / đăng nhập | Đăng ký luôn tạo Member + ACTIVE; chỉ tài khoản ACTIVE, chưa xóa mới đăng nhập/refresh được. |
| Khách dùng thử AI | **3 lượt/ngày/IP**, dùng chung cho chat và meal-planner preview, reset nửa đêm giờ Việt Nam; Member không giới hạn. |
| Bài viết | BLOG hoặc VIDEO; bài do Member tạo **PUBLISHED ngay** (không có hàng chờ duyệt); công khai chỉ thấy PUBLISHED; chủ bài hoặc Admin mới được sửa/xóa; xóa là xóa mềm. |
| Bình luận | Chỉ trên bài PUBLISHED; nội dung 1–2000 ký tự; chủ bình luận hoặc Admin mới được sửa/xóa; xóa mềm. |
| Vote | Mỗi user một phiếu/bài (khóa tổ hợp); bấm lại cùng loại = bỏ phiếu; bấm loại khác = đổi phiếu; score = up − down. |
| Báo cáo | Chọn đúng một trong hai: bài hoặc bình luận; lý do 5–1000 ký tự; không trùng báo cáo PENDING cùng đối tượng; chỉ rút được khi còn PENDING. |
| BMI | `cân nặng (kg) / chiều cao (m)²`, làm tròn 1 chữ số thập phân. ngưỡng phân loại khác nhau giữa 2 nhánh code ⚠️. |
| Mục tiêu calo | Mifflin–St Jeor × hệ số vận động + điều chỉnh mục tiêu (−400 / 0 / +300 kcal), sàn **1200 kcal/ngày**. |
| Dị ứng | Lọc cứng trong meal planner; đầu ra chat nếu nhắc tên chất gây dị ứng thì bị thay bằng câu trả lời fallback. |
| Nhật ký | Chỉ sửa được **hôm nay**; ngày cũ khóa; bữa từ thực đơn tự động chép vào nhật ký khi tới ngày, mỗi (user, ngày, bữa) một lần; không xóa tay được bữa thực đơn, chỉ xóa được món nhập tay. |
| Quán ăn | Công khai chỉ thấy `APPROVED`; tìm quanh theo Haversine bán kính 0.1–200 km; review 1–5 sao; rating = trung bình làm tròn 1 chữ số. Đề xuất quán của member **tự động APPROVED** ⚠️. |
| AI | Mọi câu trả lời kèm disclaimer y tế; lỗi nhà cung cấp → câu trả lời fallback xác định trước; mọi lần gọi ghi `ai_logs`; khách không được lưu lịch sử AI. |
| Admin | Tự bảo vệ tài khoản; xóa member = xóa mềm + ẩn bài/bình luận, khôi phục trả lại đúng trạng thái cũ; danh mục đang được dùng không xóa được; kiểm duyệt AI có 3 quyết định APPROVE / REMOVE / ESCALATE. |
| Upload | Ảnh JPG/PNG/WebP/GIF, video MP4/WebM; MIME + phần mở rộng + magic bytes phải khớp; tối đa 6 tệp/lần; tối đa **10 GiB/tệp**. |

---

## 1. Tài khoản, phiên & phân quyền

| Mã | Luật | Bằng chứng |
|---|---|---|
| **BR-AU-01** | Hai vai trò: `1 = Admin`, `2 = Member` (mặc định). Đăng ký công khai **luôn** tạo `role=2`, `status=ACTIVE`; client không chọn được role. | `server/src/middleware/rbac.middleware.js:3-8`, `auth.service.js:66-73` |
| **BR-AU-02** | Email được chuẩn hóa lowercase và là duy nhất; email trùng trả `409`. Mật khẩu đăng ký 6–128 ký tự. | `auth.validation.js:3-18`, `auth.service.js:57-64` |
| **BR-AU-03** | Chỉ tài khoản `ACTIVE` và chưa bị xóa mới đăng nhập được; tài khoản bị khóa trả `403`. Sai email/mật khẩu dùng cùng một thông báo `401` (không lộ email tồn tại). | `auth.service.js:111-120` |
| **BR-AU-04** | Access token sống **1 giờ**, refresh token **7 ngày**. Đăng xuất hoặc đổi mật khẩu tăng `tokenVersion` → mọi refresh token cũ bị thu hồi. | `auth.service.js:8-9`, `154-155`, `363-374` |
| **BR-AU-05** | Quên mật khẩu: OTP 6 chữ số, lưu dạng hash, sống **10 phút**, gửi lại sau **60 giây**, sai tối đa **5 lần**; xác minh OTP xong mới cấp token đặt lại (dùng một lần); đặt lại mật khẩu xong tăng `tokenVersion` → đăng xuất mọi thiết bị. Email không tồn tại vẫn trả thông báo giống hệt (chống enumeration). | `auth.service.js:379-498` |
| **BR-AU-06** | Cập nhật hồ sơ: chiều cao **50–300 cm**, cân nặng **20–500 kg**, ngày sinh không ở tương lai, `diet_type_id` phải tồn tại, danh sách dị ứng là các id nguyên dương (tự loại trùng). Cân nặng đổi → tự thêm một dòng `HealthHistory` với BMI. | `auth.service.js:223-300` |
| **BR-AU-07** | Toàn bộ `/api/admin/*` đi qua `requireAdminAccess` (role 1). Các thao tác thành viên đi qua `requireAuth`. Nhiều route đọc công khai (bài PUBLISHED, công thức, từ điển, quán APPROVED). | `admin.routes.js:67-70`, `rbac.middleware.js` |
| **BR-AU-08** | Avatar chỉ nhận data-URL ảnh JPEG hợp lệ, tối đa ~400 KB chuỗi base64. | `auth.service.js:224-231` |

---

## 2. Hạn mức dùng thử AI của khách

| Mã | Luật | Bằng chứng |
|---|---|---|
| **BR-GS-01** | Khách (chưa đăng nhập) được **3 lượt/ngày**, dùng chung cho `/ai/chat` và `/ai/meal-planner/generate`. Hết lượt trả `429` kèm `code: GUEST_QUOTA_EXCEEDED` và `registerRequired: true`. | `guestQuota.middleware.js:3`, `27-60`, `ai.routes.js:26,32` |
| **BR-GS-02** | Quota tính theo **ngày giờ Việt Nam (UTC+7)**, reset lúc 00:00 giờ VN. Khóa định danh là `ip:<ip>` (chỉ IP, không đọc header `X-Guest-Id` dù comment/schema nói tới). | `guestQuota.middleware.js:7-22` |
| **BR-GS-03** | Lượt được "giữ chỗ" nguyên tử bằng một câu SQL `INSERT … ON CONFLICT … WHERE used_count < 3`, nên hai request song song không thể vượt quota. | `guestQuota.middleware.js:35-42` |
| **BR-GS-04** | Member (đã đăng nhập) bỏ qua quota này. Khách không được lưu lịch sử `AiGeneration`; Member thì có. | `guestQuota.middleware.js:28-30`, `ai.service.js:210-228` |

---

## 3. Bài viết (blog / video)

| Mã | Luật | Bằng chứng |
|---|---|---|
| **BR-PS-01** | Hai loại bài dùng schema tách nhánh: **BLOG** bắt buộc `title` (1–255) + `content` (≥1); **VIDEO** bắt buộc `title` + `video_url` (URL hợp lệ ≤500); tuỳ chọn `categoryIds`, `attachments` (URL ≤500, `file_type` ∈ IMAGE/VIDEO/DOCUMENT). Mọi `categoryId` phải tồn tại; `attached_video_id` của BLOG phải là video có thật. | `posts.validation.js:49-76`, `posts.service.js:369-425` |
| **BR-PS-02** | **Công khai** chỉ gồm bài `status='PUBLISHED'` và `deleted_at IS NULL`. Bài ở trạng thái khác trả `404` khi xem chi tiết và không nhận bình luận/vote. | `posts.service.js:99-110`, `interactions.service.js:5-23` |
| **BR-PS-03** | ⚠️ Bài do Member tạo có **`status='PUBLISHED'` ngay lập tức** — không có trạng thái chờ duyệt tự động. Admin có thể đặt lại trạng thái thủ công: PUBLISHED / PENDING / HIDDEN / FLAGGED / REJECTED. | `posts.service.js:382`, `admin.validation.js:106,117-119` |
| **BR-PS-04** | Chỉ **chủ bài hoặc Admin** được sửa/xóa (`403` nếu người khác). Xóa là **xóa mềm**: `deleted_at = now()`, `status='DELETED'`; bài biến mất khỏi công khai và không sửa được nữa. | `posts.service.js:64-73`, `516-536` |
| **BR-PS-05** | Sửa bài yêu cầu ít nhất một trường; riêng VIDEO chỉ cập nhật được các trường video, BLOG cập nhật trường blog (đúng theo `post_type` hiện có). | `posts.validation.js:78-92`, `posts.service.js:430-488` |
| **BR-PS-06** | **Trending** = `upvotes*2 + comments − downvotes` trong `days` ngày gần nhất (mặc định 30, max 365), chỉ tính bài PUBLISHED. | `posts.service.js:185-247` |
| **BR-PS-07** | **Bài liên quan**: điểm = `5×số danh mục chung + 2 (cùng tác giả) + 1 (cùng loại) + 0.2×votes + 0.1×comments`, làm tròn 2 chữ số; mặc định lấy 6, max 20. | `posts.service.js:77-95`, `posts.validation.js:39-47` |
| **BR-PS-08** | `/posts/me` trả bài chưa xóa của chính mình theo trạng thái; `/posts/me/stats` đếm theo loại, trạng thái, bình luận/vote nhận được. Phân trang tối đa 50 mục/trang. | `posts.service.js:328-367`, `541-593` |
| **BR-PS-09** | Thêm/xóa tệp đính kèm phải là chủ bài/Admin; xóa attachment không tồn tại `404`. | `posts.service.js:596-646` |
| **BR-PS-10** | Tìm kiếm không phân biệt hoa/thường trên tiêu đề/nội dung/transcript/tên danh mục; lọc được theo loại, danh mục, tác giả, thời lượng video; `minDuration ≤ maxDuration`. | `posts.service.js:99-182`, `posts.validation.js:3-21` |

---

## 4. Bình luận, vote, báo cáo

| Mã | Luật | Bằng chứng |
|---|---|---|
| **BR-IN-01** | Bình luận chỉ tạo được trên bài PUBLISHED, nội dung (đã trim) 1–2000 ký tự, trạng thái ban đầu `ACTIVE`. | `interactions.service.js:143-162`, `interactions.validation.js:38-44` |
| **BR-IN-02** | **Chủ bình luận hoặc Admin** mới được sửa/xóa; xóa mềm (`DELETED` + `deleted_at`). Danh sách công khai chỉ gồm bình luận `ACTIVE` và chưa xóa. | `interactions.service.js:25-33`, `56-93`, `180-224` |
| **BR-IN-03** | Bình luận mới → thông báo cho tác giả bài **nếu người bình luận không phải tác giả**. Vote mới đầu tiên (UPVOTE) → thông báo cho tác giả **nếu không tự vote**. Không thông báo cho chính mình. | `interactions.service.js:164-171`, `332-339` |
| **BR-IN-04** | **Một user chỉ có một phiếu/bài** (khóa chính tổ hợp `user_id, post_id`): chưa vote → tạo (`CREATED`); bấm cùng loại → hủy (`REMOVED`); bấm loại khác → đổi (`UPDATED`). `score = upvotes − downvotes`. Chỉ vote được bài PUBLISHED. | `interactions.service.js:35-51`, `311-357`, `schema.prisma:326-335` |
| **BR-IN-05** | Report bắt buộc **đúng một** trong `post_id` hoặc `comment_id` (không gửi cả hai, không gửi rỗng); `reason` 5–1000 ký tự; đối tượng phải là bài PUBLISHED hoặc bình luận ACTIVE. | `interactions.validation.js:50-58`, `interactions.service.js:363-381` |
| **BR-IN-06** | Mỗi người báo cáo **không thể có hai report PENDING** cho cùng đối tượng (`409`). Report mới luôn `PENDING`. Người gửi (hoặc Admin) được **rút report khi còn PENDING**; đã xử lý thì `400`. | `interactions.service.js:383-405`, `442-471` |
| **BR-IN-07** | Admin xử lý report với `status` ∈ PENDING / REVIEWING / RESOLVED / DISMISSED và `actionOnTarget` ∈ NONE / HIDE_CONTENT / DELETE_CONTENT / SUSPEND_AUTHOR. ⚠️ Member lại được lọc theo `REJECTED` — hai bộ enum không khớp nhau. | `admin.validation.js` (reports), `interactions.validation.js:32-36` |

---

## 5. Hồ sơ sức khỏe, BMI & mục tiêu calo

| Mã | Luật | Bằng chứng |
|---|---|---|
| **BR-HT-01** | `BMI = cân nặng (kg) / chiều cao (m)²`, làm tròn 1 chữ số. | `nutrition.service.js:4-17` |
| **BR-HT-02** | ⚠️ **Hai bộ ngưỡng cùng tồn tại**: `calculateBmi()` (API trả về) dùng ngưỡng WHO: <18.5 thiếu cân, <25 bình thường, <30 thừa cân, ≥30 béo phì. `bmiCategoryOf()` trong AI meal planner dùng ngưỡng châu Á – Thái Bình Dương: <18.5, <23, <25, ≥25. Test `workspace-ai.test.js` khẳng định nhánh thứ hai. | `nutrition.service.js:6-16` vs `ai.mealPlanner.js:47-52` |
| **BR-HT-03** | **Mục tiêu kcal/ngày** = Mifflin–St Jeor (`10W + 6.25H − 5A + offset giới tính`: nam +5, nữ −161, khác −78) × hệ số vận động (1.2 / 1.375 / 1.55 / 1.725 / 1.9) + điều chỉnh mục tiêu (**−400** giảm cân, **0** duy trì, **+300** tăng cơ), làm tròn và **không bao giờ dưới 1200 kcal**. | `meal-plans.service.js:5-15,33-39`, `ai.mealPlanner.js:54-58` |
| **BR-HT-04** | Nếu Member chưa tự đặt mục tiêu, nhật ký gợi ý: giả định vận động **light**, tuổi 30 nếu thiếu ngày sinh; protein **15%**, carb **55%**, béo **30%** năng lượng; chất xơ **14 g/1000 kcal**. Mục tiêu suy từ chuỗi `health_goal` (giam/lose…). | `workspace.service.js:37-60` |
| **BR-HT-05** | Khi lưu hồ sơ có cân nặng mới, hệ thống ghi thêm `HealthHistory` (cân nặng + BMI) — không ghi đè lịch sử. | `auth.service.js:293-298`, `nutrition.service.js:182-188` |
| **BR-HT-06** | Kết quả BMI/meal plan luôn kèm **disclaimer** "tham khảo, không thay thế tư vấn bác sĩ". | `ai.mealPlanner.js:9`, `ai.service.js:14-16` |

---

## 6. AI Meal Planner & thực đơn tuần

| Mã | Luật | Bằng chứng |
|---|---|---|
| **BR-MP-01** | Input hợp lệ: chiều cao **51–259 cm**, cân nặng **21–299 kg**, tuổi 10–120, `days` 1–7; `goal` ∈ weight_loss/maintenance/muscle_gain; `activityLevel` ∈ sedentary/light/moderate/active/very_active; mỗi danh sách tags ≤20 mục, mỗi mục ≤60 ký tự. | `ai.validation.js:15-28` |
| **BR-MP-02** | **Dị ứng là bộ lọc cứng**: loại công thức nếu tên món hoặc bất kỳ nguyên liệu nào khớp tên chất gây dị ứng — so khớp **không dấu, không phân biệt hoa/thường, hai chiều substring**. Gộp dị ứng khai báo trong request + dị ứng lưu trong hồ sơ. Nếu không còn công thức nào → `422 NO_MATCHING_RECIPES`. | `ai.mealPlanner.js:41-45, 122-157` |
| **BR-MP-03** | **Tương thích chế độ ăn**: công thức thuần chay hợp với cả 4 chế độ; chay có sữa chỉ hợp lacto và lacto-ovo; chay có trứng hợp ovo và lacto-ovo; lacto-ovo chỉ hợp chính nó. Chế độ trong hồ sơ **ghi đè** `dietaryType` gửi lên. ⚠️ Map cứng chỉ có id 1–4 (workspace thêm 5); các chế độ seed id 6–10 không có map → bị loại khỏi planner. | `ai.mealPlanner.js:16-18, 122-150`, `workspace.service.js:14` |
| **BR-MP-04** | Ưu tiên công thức dùng được **nguyên liệu đang có** (điểm = số nguyên liệu khớp), rồi tới **nguyên liệu theo mùa**. | `ai.mealPlanner.js:140-152` |
| **BR-MP-05** | Chia năng lượng: sáng **25%**, trưa **35%**, tối **30%**, snack **10%**. Khẩu phần làm tròn bước 0.5, kẹp trong **0.5–3 phần** (snack 0.5–2); nhãn thêm "(1,5 phần)" khi khác 1. Dinh dưỡng tính từ `recipe_ingredients × quantity/100`. | `ai.mealPlanner.js:20,61-104` |
| **BR-MP-06** | Planner này là **thuật toán tất định trên DB** (`recipe-planner-v1`), không gọi Gemini. Kết quả ghi `AiGeneration` loại MEAL_PLAN cho Member; khách bị trừ quota nhưng không lưu lịch sử. | `ai.mealPlanner.js:5,121`, `ai.controller.js` (weeklyMealPlanHandler) |
| **BR-MP-07** | **Áp thực đơn AI vào lịch**: chỉ dùng `generationId` của chính mình, `type=MEAL_PLAN`, `status=COMPLETED`, có `weeklyPlan`. Ghi đè các bữa đã có trên những ngày được áp; **không áp cho ngày đã qua**; hôm nay chỉ áp nếu hôm nay chưa có thực đơn. Tên món cắt 255 ký tự. | `workspace.service.js:645-687` |
| **BR-MP-08** | Có một planner cũ `/meal-plans/generate` (7 ngày, 3 bữa/ngày, fallback món mẫu khi hết công thức, lưu `HealthProfile` + `HealthHistory`); nó chọn công thức vòng tròn theo thứ tự sau khi loại dị ứng. Dùng chung khái niệm nhưng khác thuật toán với `/ai/meal-planner/generate` ⚠️. | `meal-plans.service.js:71-194` |

---

## 7. Nhật ký & thực đơn tuần (workspace)

| Mã | Luật | Bằng chứng |
|---|---|---|
| **BR-JR-01** | "Hôm nay" luôn tính theo **giờ Việt Nam (UTC+7)**. Nhật ký **chỉ thêm được cho hôm nay**; ngày khác trả `409 "Chỉ được thay đổi nhật ký hôm nay."`. | `meal-plans/day.js:3-9`, `workspace.service.js:444-447` |
| **BR-JR-02** | Entry nhật ký: nhóm bữa ∈ BREAKFAST/LUNCH/DINNER/SNACK; `name` 1–255; `serving` ≤100 (mặc định "1 phần"); calories 0–10000; protein/carbs/fat/fiber 0–1000; `recipe_id` nếu gửi phải tồn tại. | `workspace.validation.js:30-41`, `workspace.service.js:439-470` |
| **BR-JR-03** | **Tự động chép thực đơn vào nhật ký** (`snapshotDue`): mọi bữa trong kế hoạch có ngày ≤ hôm nay sẽ thành entry nhật ký, mỗi `(user, ngày, bữa)` một lần nhờ khóa `plan_key = userId:yyyy-mm-dd:mealType`. Nếu đã có entry nhập tay trùng món thì tái sử dụng entry đó, không tạo trùng. Chạy khi đồng bộ/ghi nhật ký và cho mọi user đến hạn (`syncDueMembers`). | `workspace.service.js:579-643` |
| **BR-JR-04** | **Xóa entry**: chỉ xóa được entry của chính mình, **không có `plan_key`** (món nhập tay) và **chỉ của hôm nay**; entry sinh từ thực đơn không xóa qua API được. Tương tự, món nhập tay không giới hạn số phần (không có unique). | `workspace.service.js:473-478`, `578` |
| **BR-JR-05** | **Khóa thực đơn theo ngày**: không sửa ngày đã qua; hôm nay chỉ đặt được nếu ngày đó **chưa có bữa nào** (và có recipe); ngày tương lai được đặt/sửa. Đặt bữa cho ngày tương lai thì xóa bữa cũ cùng nhóm của ngày đó. | `workspace.service.js:516-540` |
| **BR-JR-06** | Tuần trong workspace là **Thứ Hai → Chủ Nhật**; mỗi user có tối đa một MealPlan theo `start_date` thứ Hai. Nhật ký hiển thị ưu tiên detail có `plan_detail_id` lớn nhất cho mỗi ô ngày+bữa. | `workspace.service.js:62-76`, `480-500`, `383-411` |
| **BR-JR-07** | API `/meal-plans` (CRUD thủ công): ngày bắt đầu phải **sau hôm nay** (`409 "Chỉ có thể thay đổi kế hoạch từ ngày mai."`); xóa được kế hoạch tương lai; mọi thao tác khóa theo user bằng `SELECT … FOR UPDATE`. | `meal-plans.service.js:195-283`, `day.js:11-18` |
| **BR-JR-08** | Mỗi user có `ProfilePreference` lưu calorie/macro goals; cập nhật hồ sơ workspace đồng thời upsert preference và ghi HealthHistory nếu cân nặng đổi. | `workspace.service.js:416-437` |

---

## 8. Nhà hàng / quán chay

| Mã | Luật | Bằng chứng |
|---|---|---|
| **BR-RS-01** | Mọi API công khai (danh sách, thành phố, gần đây, gợi ý món, chi tiết, review) chỉ trả địa điểm `status='APPROVED'`; id không APPROVED → `404`. | `restaurants.service.js:149-155, 288-292, 341, 443, 470, 500, 569` |
| **BR-RS-02** | `GET /nearby`: `lat` ∈ [−90,90], `lng` ∈ [−180,180], `radius` ∈ [0.1, 200] km (mặc định 10); khoảng cách **Haversine** bán kính Trái Đất **6371 km**, làm tròn 2 chữ số; lọc `distance ≤ radius`, sắp xếp gần → xa; `limit` max 50. | `restaurants.validation.js:22-29`, `restaurants.service.js:5,40-53,288-325` |
| **BR-RS-03** | `GET /suggest`: `food` (hoặc `q`) 1–150 ký tự; lọc theo city, diet, shop, bếp riêng, `maxPrice`; điểm khớp tên món: **trùng chính xác 100, bắt đầu bằng 60, chứa 40, chỉ mô tả chứa 15**; món best-seller +5. | `restaurants.validation.js:31-53`, `restaurants.service.js:109-129,333-427` |
| **BR-RS-04** | ⚠️ **"Best seller" là vị trí, không phải doanh số**: 2 món đầu tiên của menu sau khi sắp theo `recipe_id` tăng dần (cả service lẫn workspace mapper). Cùng quy tắc với quán. | `restaurants.service.js:10-17,67-78`, `workspace.service.js:171-184` |
| **BR-RS-05** | Review: `stars` nguyên 1–5, `content` 1–1000 ký tự, phải đăng nhập; chỉ review được quán APPROVED. Sort newest/highest/lowest; lọc theo số sao; có `rating_breakdown` 1..5. **Không có luật "mỗi người một review"** — một user được viết nhiều review. | `restaurants.validation.js:64-83`, `restaurants.service.js:494-600` |
| **BR-RS-06** | Sau mỗi lần tạo/sửa/xóa review, `rating` quán = **trung bình cộng `stars` làm tròn 1 chữ số**, trong cùng transaction. Không còn review nào → mặc định **4.5**. Chỉ chủ review hoặc Admin được sửa/xóa. | `restaurants.service.js:131-146,562-686` |
| **BR-RS-07** | ⚠️ **Đề xuất quán của Member được lưu `status='APPROVED'`, `source='proposal'`, `rating=null` ngay lập tức** — không có route duyệt quán cho Admin. Bắt buộc: tên, địa chỉ, thành phố; nếu `isIngredientShop=true` thì `diet_type_id` phải null, ngược lại phải là chế độ ăn hợp lệ; lat/lng cho phép null trong miền hợp lệ. | `workspace.service.js:689-719`, `workspace.validation.js:58-76` |
| **BR-RS-08** | Danh sách thành phố chỉ tính địa điểm APPROVED, kèm số quán, số shop, điểm trung bình. Giá món lấy từ `RestaurantMenuPrice` (nếu có), trả về dạng số. | `restaurants.service.js:230-286,67-76` |
| **BR-RS-09** | `diet_type_id=5` (Chay Phật giáo) → loại `buddhist`; `isIngredientShop` → `shop`; `diet_type_id=1` → `vegan`; còn lại → `separate`. | `workspace.service.js:165-169` |

---

## 9. AI: chatbot, quét ảnh, tóm tắt video, kiểm duyệt, giám sát

| Mã | Luật | Bằng chứng |
|---|---|---|
| **BR-AI-01** | Chat: `message` 1–2000 ký tự; lịch sử tối đa **10** tin nhắn (role user/assistant, mỗi nội dung 1–4000); `dietaryType` ≤30; `menuContext` ≤8000. | `ai.validation.js:3-11` |
| **BR-AI-02** | System prompt: luôn tiếng Việt, chỉ tư vấn dinh dưỡng/nấu ăn, **không chẩn đoán/kê đơn**, phải tôn trọng dị ứng đã khai báo; nạp BMI từ hồ sơ; gợi ý thay thế lấy từ bảng `IngredientAlternative` của hệ thống và đã lọc theo dị ứng. | `ai.service.js:144-192` |
| **BR-AI-03** | Nếu câu trả lời của Gemini **nhắc tên bất kỳ chất gây dị ứng nào** của người dùng → bỏ câu trả lời đó, dùng fallback. Fallback là câu trả lời xác định trước (`fallback-nutrition-v1`), có các ngành: BMI, thay thế nguyên liệu, đạm thực vật, khuyên chung. | `ai.service.js:122-142,193-201` |
| **BR-AI-04** | Mọi câu trả lời chat có `disclaimer` y tế, `respectedAllergies`, `suggestedAlternatives`. Lỗi/timeout nhà cung cấp → vẫn trả fallback, log trạng thái `WARNING` kèm latency; thành công `SUCCESS`; lỗi bất ngờ `ERROR` + rethrow; lỗi ghi log **không được làm hỏng request** (best effort). | `ai.service.js:15-16, 203-248` |
| **BR-AI-05** | Admin AI metrics: success/warning/error + latency + accuracy chỉ tính trên các dòng thực thi AI; **loại dòng audit của Admin** (`kind='ADMIN'`) và `RESOLVED_BY_ADMIN`; `FAILED` cũ được tính là `ERROR`; accuracy chỉ tính các dòng `accuracyScore` không null. Bất biến `success + warning + error = total`. | `ai.metrics.js:30-31,50-55,180-204`, `ai-metrics.test.js` |
| **BR-AI-06** | Phân tích ảnh tủ lạnh `/ai/fridge`: **bắt buộc đăng nhập**, 1 ảnh PNG/JPEG/WebP ≤10 MB (kiểm magic bytes), trả tối đa 60 mục `{name, freshnessStatus ∈ UNKNOWN/EXPIRING_SOON/SPOILED, spoilageSigns[]}`. Prompt cấm kết luận an toàn thực phẩm; chỉ mô tả dấu hiệu bề mặt. Thiếu `GEMINI_API_KEY` → `503`. | `ai.media.js:14-18,41-48` |
| **BR-AI-07** | `/ai/video-summary`: cần đăng nhập; bài phải chưa xóa và (PUBLISHED **hoặc** của chính mình); video phải tồn tại. Chỉ nhận **YouTube https công khai** hoặc **video đã upload trong app, ≤50 MB**; JSON bắt buộc `{title, transcript, ingredients[≥1], steps[≥1]}`; không có lời → lỗi `422`. Timeout 90 s. | `ai.media.js:19-22,50-71` |
| **BR-AI-08** | ⚠️ **AI model "management" chỉ đọc**: danh sách model được suy ra từ `ai_logs` (metrics); tạo/sửa/xóa model trả **501** "not persisted by this backend yet". Không có bảng cấu hình model. | `admin.service.js:1528-1572` |
| **BR-AI-09** | ⚠️ **Chưa có worker AI kiểm duyệt tự động**: `ContentModerationJob` chỉ được tạo qua API admin (`POST /admin/ai-moderation`); không có hook nào gọi khi post/comment được tạo; `worker.js` mới chỉ log "not enabled yet". | `admin.service.js:1284`, `worker.js`, grep `contentModerationJob.create` chỉ có 1 kết quả |
| **BR-AI-10** | Kiểm duyệt thủ công: `APPROVE` → bài `PUBLISHED` / bình luận `ACTIVE` + bỏ cờ AI; `REMOVE` → `HIDDEN`; `ESCALATE` → không đổi nội dung, `applied=false`. Ghi nhãn accuracy cho log AI liên quan: **REMOVE = 1**, **APPROVE = 0** (coi như nhãn đúng/sai của AI); ghi thêm audit `ADMIN_REVIEW_<decision>`. | `admin.service.js:1307-1397` |
| **BR-AI-11** | ⚠️ **Quét ảnh món/bao bì gọi route không tồn tại**: client gọi `POST /api/ai/food-scanner/analyze` nhưng server không có route này (chỉ có `/ai/fridge`, `/ai/video-summary`). Kiểm tra thành phần bằng **text** thì chạy thuần client (`analyzeIngredients`). | `client/src/services/foodScannerService.js:64`, `server/src/modules/ai/ai.media.js` |
| **BR-AI-12** | ⚠️ **Luồng chat "tóm tắt công thức từ video" gọi job API chưa tồn tại**: client dùng `/v1/video-recipe-summary-jobs` (không có route phía server). Riêng nút tóm tắt trên thẻ video cộng đồng gọi `/ai/video-summary` thì **có** route thật. | `client/src/services/videoRecipeSummaryApi.js`, `client/src/features/videoRecipeSummary/components/VideoSummaryCard.jsx:28` |

---

## 10. Quản trị (Admin) & upload

| Mã | Luật | Bằng chứng |
|---|---|---|
| **BR-AD-01** | Admin không được tự khóa/tạm dừng chính mình, không được tự xóa tài khoản admin của mình (`400`). Email trùng khi sửa member → `409`. Role chỉ nhận 1 hoặc 2. Trạng thái hợp lệ: ACTIVE / SUSPENDED / LOCKED / BANNED / INACTIVE (và DELETED khi xóa). | `admin.service.js:492-527,529-532`, `admin.validation.js:27-53` |
| **BR-AD-02** | **Xóa member là xóa mềm**: đặt `deleted_at`, `status='DELETED'`, đổi toàn bộ bài chưa xóa thành `HIDDEN` và bình luận chưa xóa thành `DELETED`, đồng thời lưu `statusBeforeAccountDeletion`. **Khôi phục** trả user về ACTIVE và trả từng bài/bình luận đúng trạng thái cũ. Xóa cứng (`hard=true`) là xóa thật khỏi DB (cascade). | `admin.service.js:529-630` |
| **BR-AD-03** | Admin CRUD bài viết & bình luận được đầy đủ; đặt trạng thái bài ∈ PUBLISHED/PENDING/HIDDEN/FLAGGED/REJECTED; bình luận ∈ ACTIVE/HIDDEN/FLAGGED/DELETED. | `admin.validation.js:106-163`, `admin.service.js` |
| **BR-AD-04** | **Không xóa được danh mục đang được dùng** (bởi bài viết hoặc công thức) và **không xóa được chế độ ăn đang được dùng** (bởi công thức / quán / hồ sơ sức khỏe) → `409` kèm số lượng. Tên danh mục/chế độ ăn là duy nhất. | `admin.service.js:1107-1124,1214-1237`, `1051-1095` |
| **BR-AD-05** | Admin có thể CRUD report và áp hành động lên đối tượng: `NONE | HIDE_CONTENT | DELETE_CONTENT | SUSPEND_AUTHOR`; status PENDING/REVIEWING/RESOLVED/DISMISSED. | `admin.validation.js` (updateReportSchema) |
| **BR-AD-06** | Upload media: video **MP4 / WebM**, ảnh **JPEG / PNG / WebP / GIF**; **MIME khai báo, đuôi tệp và magic bytes phải khớp nhau** (đổi đuôi file thực thi bị từ chối `415`); tối đa **10 GiB/tệp**, tối đa **6 tệp/lần**; tên file lưu do server sinh (không tin tên client); tệp bị từ chối bị xóa khỏi đĩa. | `upload.middleware.js:17-40,62-73,90-121,136-171` |
| **BR-AD-07** | Upload không có tệp → `400 NO_FILE`; quá cỡ → `413 FILE_TOO_LARGE`; quá 6 tệp → `400 TOO_MANY_FILES`; tệp không có chữ ký hợp lệ → `415 INVALID_FILE_SIGNATURE`. Video stream hỗ trợ HTTP Range (`206`). | `upload.middleware.js:123-171`, `upload.test.js` |
| **BR-AD-08** | Admin dashboard/metrics đọc dữ liệu thật từ DB (kể cả chế độ mock chỉ bật khi `NODE_ENV !== 'production'` và `ADMIN_MOCK_MODE=true`). | `admin.auth.middleware.js:8-35`, `admin.controller.js:49` |

---

## 11. Các tầng cưỡng chế luật

1. **Route-level**: `requireAuth`, `requireRole(1)`, `requireAdminAccess`, `checkGuestQuota`.
2. **Zod schema**: mọi biên request (độ dài, enum, khoảng số, URL) → trả `400` validation.
3. **Service-level assertions**: sở hữu bài/bình luận/review, trạng thái nội dung, trùng email/report, danh mục đang dùng…
4. **Database constraints**: khóa tổ hợp `(user_id, post_id)` cho vote, unique email, `plan_key` unique, composite PK cho danh mục bài, `onDelete: Cascade`.
5. **Transaction**: tạo post kèm blog/video/category/attachment; vote + notification; tạo review + tính lại rating; xóa member + ẩn nội dung; snapshot nhật ký; khóa theo user `FOR UPDATE`.
6. **Chuẩn phản hồi**: `{ success, message, data }`; lỗi `{ success:false, message, details }`; mã `400/401/403/404/409/422/429/501`.

---

## 12. Chỗ code chưa khớp / chưa làm (nên biết trước khi bị hỏi)

| # | Vấn đề | Bằng chứng | Nói thế nào khi bảo vệ |
|---|---|---|---|
| 1 | **Không có tiền kiểm duyệt**: bài Member đăng là `PUBLISHED` ngay; `ContentModerationJob` chỉ tạo tay bởi admin; không có worker. | `posts.service.js:382`, `admin.service.js:1284`, `worker.js` | "Hệ thống hiện có **công cụ** kiểm duyệt cho admin (đổi trạng thái, xử lý report, moderation queue), chưa có pipeline AI tự động chạy nền — đó là phase 2." **Đừng** nói "bài phải chờ duyệt". |
| 2 | **Đề xuất quán tự động APPROVED**, không có route duyệt quán của admin; `separate_kitchen` do member tự khai. | `workspace.service.js:689-719`, không có admin restaurant route | "Quán do cộng đồng đề xuất hiện vào thẳng danh sách; bước hậu kiểm là hạn chế đã biết." |
| 3 | **Best seller = 2 món đầu theo recipe_id**, không dựa trên doanh số/lượt gọi. | `restaurants.service.js:67-78` | "Nhãn best-seller hiện là thứ tự hiển thị được chọn thủ công, chưa dựa trên dữ liệu bán hàng." |
| 4 | **Quét ảnh món/bao bì gọi route không tồn tại** (`/ai/food-scanner/analyze`); kiểm tra text chạy client; `/ai/fridge` và `/ai/video-summary` mới có thật. | §9 BR-AI-11 | Demo bằng phần text hoặc tủ lạnh; không cam kết quét ảnh món live. |
| 5 | **Chat video-recipe job API không tồn tại** (client gọi `/v1/video-recipe-summary-jobs`); nút tóm tắt trên thẻ video cộng đồng gọi `/ai/video-summary` có thật. | §9 BR-AI-12 | Demo tóm tắt từ **thẻ video cộng đồng**, không mở chat để tóm tắt. |
| 6 | **AI model CRUD trả 501** — chỉ đọc từ log. | `admin.service.js:1556-1572` | "Quản lý model hiện là danh sách model suy ra từ log + metrics; chưa lưu cấu hình model." |
| 7 | **Hai bộ ngưỡng BMI** (WHO ở API, châu Á ở planner). | §5 BR-HT-02 | "Bọn em đang chuẩn hóa về một ngưỡng; planner dùng ngưỡng châu Á – Thái Bình Dương." |
| 8 | **Chế độ ăn id 6–10** (Keto, Eat Clean, Raw…) không có map tương thích trong planner → bị loại trừ. | `ai.mealPlanner.js:16-18,150` | "Planner hiện hỗ trợ 4 chế độ nền; các chế độ mở rộng cần cập nhật bảng tương thích." |
| 9 | **Report status enum không đồng nhất** giữa member (REJECTED) và admin (REVIEWING). | §4 BR-IN-07 | Sửa hoặc thống nhất trước khi bị hỏi. |
| 10 | **Hai planner song song** (`/meal-plans/generate` và `/ai/meal-planner/generate`) với thuật toán khác nhau. | §6 BR-MP-08 | "Planner mới là bản đang dùng; route cũ còn tồn tại." |
| 11 | **Không có luật mỗi người một review**; không có rate-limit đăng bài/bình luận (ngoài quota AI của khách). | `restaurants.service.js:562-600` | Nói "hiện chưa giới hạn, là việc cần bổ sung." |
| 12 | **Guest quota theo IP**, không theo `X-Guest-Id`; NAT nhiều người dùng chung IP sẽ chia nhau quota. | `guestQuota.middleware.js:19-21` | "Định danh khách hiện theo IP; giao diện trước đây mô tả header guest id chưa được backend dùng." |

---

## 13. Mười luật nên trích khi trình bày

1. **BR-GS-01** — Khách được 3 lượt AI/ngày (chat + thực đơn), reset 00:00 giờ VN; Member không giới hạn.
2. **BR-PS-04** — Chỉ chủ bài/Admin sửa, xóa mềm, mất khỏi công khai.
3. **BR-IN-04** — Một user một phiếu/bài; same = bỏ, khác = đổi.
4. **BR-IN-06** — Không trùng report PENDING; chỉ rút được khi còn PENDING.
5. **BR-HT-03** — Mifflin–St Jeor, điều chỉnh −400/0/+300, sàn 1200 kcal.
6. **BR-MP-02** — Dị ứng là lọc cứng, khớp không dấu hai chiều.
7. **BR-MP-05** — Tỷ lệ bữa 25/35/30/10, khẩu phần 0.5–3.
8. **BR-JR-01 + BR-JR-03** — Chỉ sửa hôm nay; thực đơn tự chép vào nhật ký một lần/ô.
9. **BR-RS-02** — Haversine 6371 km, bán kính 0.1–200 km, gần → xa.
10. **BR-AI-03 + BR-AI-04** — Dị ứng chặn cả câu trả lời AI; luôn có disclaimer và fallback.

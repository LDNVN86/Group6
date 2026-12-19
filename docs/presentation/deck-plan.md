# ChayXanh — Master Deck Plan (theo outline của nhóm)

**Nguồn outline:** `outline.txt` (5 phần: Introduction → Architecture → Actors & Features → Core Flows & Demo → Conclusion)
**Thời lượng mục tiêu:** 33 phút nội dung + 2 phút đệm = **35 phút**, tối đa 40 phút (5 phút Q&A).
**Tổng số slide:** 19 (+ slide dự phòng ở phần Phụ lục).

---

## Bảng ánh xạ outline → slide

| Phần | Slide | Nội dung | Thời lượng |
|---|---|---|---|
| **1. Project Introduction** | 1.1 | Title / ChayXanh | 0:25 |
|  | 1.2 | Context — vì sao ăn chay ở VN là nhu cầu thật | 1:20 |
|  | 1.3 | Problems — 4 khoảng trống | 1:45 |
|  | 1.4 | Proposed Solution — ChayXanh là gì / không là gì | 1:30 |
| **2. System Architecture** | 2.1 | Sơ đồ kiến trúc 4 lớp | 2:00 |
|  | 2.2 | Tech stack (FE / BE / DB) | 1:15 |
|  | 2.3 | Dịch vụ bên thứ ba & công cụ | 1:15 |
| **3. Actors & Highlight Features** | 3.1 | Bản đồ 3 actor + phân quyền | 0:45 |
|  | 3.2 | Admin — 5 nhóm quyền | 1:45 |
|  | 3.3 | Member — nội dung & cộng đồng | 2:15 |
|  | 3.4 | Member — dinh dưỡng & khám phá | 2:30 |
|  | 3.5 | Guest — dùng thử có giới hạn | 1:15 |
| **4. Core Flows & Demo** | 4.1 | Bản đồ kịch bản demo | 0:30 |
|  | 4.2 | Scenario 1 — Guest dùng thử | 2:00 |
|  | 4.3 | Scenario 2 — Hồ sơ → BMI → thực đơn tuần | 3:00 |
|  | 4.4 | Scenario 3 — Kiểm tra món → từ điển → quán chay | 3:00 |
|  | 4.5 | Scenario 4 — Đăng bài → báo cáo → admin xử lý | 2:30 |
| **5. Conclusion** | 5.1 | Achievements \| Limitations (2 cột) | 2:00 |
|  | 5.2 | Thank you + Q&A | 0:30 |

**Đệm:** 2 phút (chuyển slide, demo load). Nếu trễ, cắt 3.3 hoặc gộp 4.2 vào 4.3.

---

## Section 1 — Project Introduction

Đã viết đầy đủ slide + speaker notes tại [`01-project-introduction.md`](./01-project-introduction.md).

Điểm cần nhóm điền: số liệu khảo sát (nếu có), một câu chuyện thật để mở bài, tên 5 thành viên trên slide 1.1.

---

## Section 2 — System Architecture Overview

### 2.1 Sơ đồ kiến trúc (slide vẽ tay/PPT, không cần mermaid)

Vẽ **4 tầng ngang**, mũi tên một chiều từ trên xuống, nhánh phụ sang phải cho dịch vụ ngoài.

```
┌──────────────────────────────────────────────────────────────┐
│ 1. CLIENT — React 19 SPA (Vite)                              │
│    Pages: Home · Công thức · Từ điển · Quét món · Quán chay   │
│           Nhật ký · Cộng đồng · Hồ sơ · Auth · Admin Portal   │
│    React Router · Bootstrap 5 · Leaflet · Axios               │
└───────────────────────────┬──────────────────────────────────┘
                            │ REST JSON /api/v1 (JWT Bearer, refresh cookie)
┌───────────────────────────▼──────────────────────────────────┐
│ 2. API — Express 5                                           │
│    Routers theo domain: auth · users · posts · interactions   │
│    restaurants · nutrition · meal-plans · workspace · ai      │
│    upload · notifications · admin                            │
│    Middleware: auth → RBAC → Zod validate → guest quota →     │
│                upload (multer) → error handler                │
└───────────────┬──────────────────────────────┬───────────────┘
                │ Prisma ORM                   │ fetch
┌───────────────▼──────────────┐   ┌───────────▼───────────────┐
│ 3. DATA — PostgreSQL         │   │ 4. EXTERNAL SERVICES       │
│    (Supabase) · 41 models    │   │ Gemini API (chat, scan,    │
│    Blob ảnh nguyên liệu      │   │   meal plan) · YouTube ·   │
│    Job tables (async)        │   │ Google Health · OSM tiles  │
└──────────────────────────────┘   └───────────────────────────┘
```

**Điểm phải nói khi chỉ vào sơ đồ:**
- Client **không** gọi trực tiếp Gemini — mọi AI đi qua API để kiểm soát quota, log và fallback.
- Một API server phục vụ cả web member và admin portal; phân quyền ở middleware, không ở UI.
- Dữ liệu dinh dưỡng là **nguồn sự thật** (Postgres); AI chỉ diễn giải.

### 2.2 Tech stack (slide 2 cột)

| Frontend | Backend & Data |
|---|---|
| React 19, Vite 6 | Express 5 |
| Bootstrap 5 + Bootstrap Icons | Prisma 6 ORM |
| React Router 7 | PostgreSQL (Supabase) |
| Axios | JWT (access + refresh cookie) |
| Leaflet + OSM tiles | Zod validation, Helmet, CORS |
| React Hook Form + Zod | Multer uploads (10 GiB media) |

Ghi chú nói: "React 19 vì cần Suspense/lazy routes; Prisma vì schema 41 bảng cần migration rõ ràng; Supabase vì nhóm không có hạ tầng riêng."

### 2.3 Third-party services & tools

| Nhóm | Dịch vụ | Dùng để làm gì | Trạng thái |
|---|---|---|---|
| AI | Google Gemini (`GEMINI_API_KEY`) | Chat dinh dưỡng, quét ảnh món/bao bì, sinh thực đơn | Có fallback khi thiếu key |
| Maps | Leaflet + OpenStreetMap | Bản đồ quán chay, khoảng cách Haversine | Chạy hoàn toàn client |
| Video | YouTube | Nhúng video, lấy metadata/transcript cho tóm tắt công thức | Tóm tắt phía server chưa nối (xem Cảnh báo) |
| Health | Google Health API | Đồng bộ bước chân/calo đốt | Cần OAuth client ID riêng |
| Hạ tầng | Supabase (PostgreSQL) | DB + blob ảnh | Đang dùng |
| Công cụ | GitHub, DeepSeek, Postman, Prisma Studio, VS Code | Quản lý mã nguồn, hỗ trợ code, kiểm thử API, xem DB | — |

---

## Section 3 — Actors & Highlight Features

### 3.1 Actor map (1 slide)

| Actor | Danh tính | Quyền chính | Số màn hình |
|---|---|---|---|
| **Admin** (`role=1`) | Quản trị viên | Duyệt nội dung, quản lý thành viên/quán/danh mục, giám sát AI | Admin Portal |
| **Authorized User** (`role=2`) | Thành viên | Tạo nội dung, dinh dưỡng cá nhân, khám phá, AI không giới hạn | 8 trang member |
| **Unauthorized User** | Khách | Xem nội dung công khai, tìm kiếm, AI **3 lượt/ngày** | Public pages |

### 3.2 Admin — gộp 5 quyền trong outline thành 3 nhóm trên slide

| Nhóm | Việc làm được | Màn hình |
|---|---|---|
| **Con người** | Xem/tạo/sửa/khóa/xóa mềm/khôi phục thành viên | Members tab |
| **Nội dung** | Duyệt bài blog/video, bình luận, báo cáo; quản lý danh mục & chế độ ăn | Posts/Comments/Reports/Categories |
| **AI & vận hành** | Giám sát log AI, can thiệp, duyệt nội dung bị AI gắn cờ, dashboard KPI | AI Monitor / Moderation / Dashboard |

> Lưu ý: outline ghi "Manage AI model" — thực tế là CRUD trên bảng log/model catalog, **không** train model. Nói "quản lý danh mục model & log", đừng nói "huấn luyện model".

### 3.3 Member — nội dung & cộng đồng (gom 15 bullet của outline)

| Cụm | Tính năng (bullet gốc) |
|---|---|
| **Tạo & quản lý nội dung** | Create Post · Manage personal Posts · Blog + Video + đính kèm |
| **Tương tác** | Upvote/downvote · Comment · Report vi phạm · Notification |
| **Khám phá video** | Search cooking videos · Related videos/blogs khi tìm công thức |

### 3.4 Member — dinh dưỡng & khám phá

| Cụm | Tính năng |
|---|---|
| **Hồ sơ & dinh dưỡng** | Metrics (chiều cao, cân nặng, tuổi, mức vận động) → BMI · Mục tiêu calo/macro · Dị ứng |
| **Kế hoạch** | Weekly menu theo BMI + nguyên liệu sẵn có · AI Meal Planner · Nhật ký tuần (tự khóa ngày cũ) |
| **AI** | Chatbot dinh dưỡng, thay thế nguyên liệu, giải thích BMI/calo |
| **Khám phá** | Bản đồ quán chay · Tìm quán theo món · Seasonal & Regional Suitability · Video → recipe summary |

### 3.5 Guest — giới hạn có chủ đích

- Xem công khai: công thức, từ điển, bài cộng đồng, quán, tìm kiếm.
- AI chatbot + meal planner: **3 lượt/ngày**, nhận diện bằng `X-Guest-Id` hoặc IP, reset theo ngày giờ VN.
- Không có: đăng bài, vote, lưu nhật ký, hồ sơ.
- Thông điệp: "Guest quota là bài toán chi phí AI, không phải giới hạn kỹ thuật."

---

## Section 4 — Core Flows & Demonstration

### 4.1 Bản đồ kịch bản (1 slide, dùng đúng ký pháp outline)

```
👤 Guest → [Trang chủ] → 💬 AI chat (3 lượt) → 🚧 Quota wall → 🔐 Đăng ký
👤 Member → [Hồ sơ] → ⚖️ BMI → 🍱 AI thực đơn tuần → 📓 Nhật ký
👤 Member → [Kiểm tra món] → 📷 Ảnh món → 📖 Từ điển/Gelatin → 🔄 Đổi món
👤 Member → [Quán chay] → 🗺️ Bản đồ + lọc bếp riêng → ⭐ Review
👤 Member → [Cộng đồng] → ✍️ Đăng video → 🛡️ Admin duyệt → 🏆 Expert Clip
```

**Nguyên tắc demo:** mỗi kịch bản ≤ 3 phút, kết thúc bằng một màn hình "aha". Tài khoản đã seed sẵn, ảnh món để sẵn trên desktop, không đánh máy dài trên sân khấu.

### 4.2 Scenario 1 — Guest dùng thử (2:00)
Guest vào trang chủ → hỏi chatbot "Ăn chay có đủ đạm không?" → thấy câu trả lời + số lượt còn lại → hết lượt → mời đăng ký.
**Chốt:** AI dùng được mà không cần tài khoản, nhưng chi phí được kiểm soát.

### 4.3 Scenario 2 — Hồ sơ → BMI → thực đơn (3:00)
Đăng nhập member → cập nhật chiều cao/cân nặng/mục tiêu/dị ứng → BMI hiển thị → tạo thực đơn tuần → áp vào nhật ký → thấy calo/macro so với mục tiêu.
**Chốt:** cùng một bộ dữ liệu chạy xuyên suốt từ hồ sơ → thực đơn → nhật ký, không nhập lại.

### 4.4 Scenario 3 — Tin cậy & khám phá (3:00)
Nhập thành phần trên nhãn (kiểm tra chạy client) → kết quả nguyên liệu → mở từ điển xem nhãn "nguồn gốc động vật" → bảng đổi món gợi ý thay thế → sang bản đồ quán, lọc "bếp chay riêng", mở chi tiết quán + review. (Ảnh tủ lạnh → gợi ý món dùng `/ai/fridge`, cần đăng nhập.)
**Chốt:** từ "nghi ngờ" đến "quyết định" trong một luồng.

> ⚠️ Không demo "quét ảnh món/bao bì": client gọi `/ai/food-scanner/analyze` nhưng server không có route đó. Dùng phần kiểm tra thành phần bằng text.

### 4.5 Scenario 4 — Cộng đồng, báo cáo & admin (2:30)
Member đăng video → bài hiển thị **ngay** (`PUBLISHED`) → một member khác báo cáo vi phạm → admin vào Reports xử lý (HIDE_CONTENT / DELETE_CONTENT / SUSPEND_AUTHOR) → admin đổi trạng thái bài hoặc tuyển chọn thành "Expert Clip".
**Chốt:** nội dung do người dùng tạo, có công cụ để admin hậu kiểm và xử lý — **không phải** hàng chờ duyệt tự động. Đừng nói bài "chờ duyệt" nếu chưa có trong code.

> Nếu demo live không ổn: dùng ảnh chụp màn hình trong `docs/anh-nghiem-thu/` cho scenario 1 và 4.

---

## Section 5 — Conclusion (2 cột + Q&A)

### 5.1 Achievements | Limitations

| Achievements | Limitations |
|---|---|
| 3 vai trò, 9 nhóm tính năng, 41 bảng dữ liệu, ~165 endpoint | Tóm tắt công thức từ video: nút trên thẻ video cộng đồng đã gọi được `/ai/video-summary`; luồng chat dùng job API chưa có route; worker chưa chạy |
| AI có fallback — chatbot vẫn trả lời khi thiếu API key | Đồng bộ wearable phụ thuộc quyền Google Health, chưa kiểm thử với tài khoản thật |
| Toàn bộ UI tiếng Việt, có accessibility cơ bản (skip link, aria, focus) | Chưa có app mobile; bản đồ dùng OSM tile, dữ liệu quán là seed + cộng đồng đề xuất |
| Admin portal đầy đủ: duyệt nội dung, quản lý thành viên, giám sát AI | Kiểm duyệt AI hỗ trợ, không thay thế hoàn toàn người duyệt |
| 10 bộ test tự động (posts, interactions, restaurants, AI metrics, upload, diary…) | Chưa có thanh toán/đặt món; chưa kiểm thử tải |

### 5.2 Thank you + Q&A
Chỉ một dòng: **"Cảm ơn hội đồng — nhóm em sẵn sàng nhận câu hỏi."** Không nhồi thêm nội dung.

---

## Cảnh báo độ chính xác (đọc trước khi demo)

| # | Vấn đề | Bằng chứng trong repo | Cách xử lý khi trình bày |
|---|---|---|---|
| 1 | **Video → recipe summary**: hai luồng khác nhau | `VideoSummaryCard` gọi `/ai/video-summary` — **có** route thật (`ai.media.js`). Luồng chat gọi `/v1/video-recipe-summary-jobs` — **không có** route; `worker.js` mới là stub | Demo tóm tắt bằng nút trên **thẻ video cộng đồng**, không mở chat để tóm tắt. Ghi rõ giới hạn vào Limitations |
| 2 | **Google Health sync** | `googleHealth.js` gọi `health.googleapis.com/v4` với OAuth client ID riêng | Nói "thiết kế sẵn", không cam kết chạy live |
| 3 | **"Manage AI model"** | `admin.service.js:1528-1572` — `/ai-models` chỉ **đọc** từ metrics; create/update/delete trả **501** | Nói "xem danh sách model & log", không nói "quản lý/train model" |
| 4 | **"Activity" trong BMI** | `activityLevel` chỉ có ở form thực đơn/AI helpers, không lưu trong `HealthProfile` | Nói "mức vận động dùng để tính mục tiêu calo", BMI = chiều cao/cân nặng |
| 5 | **Quán do cộng đồng đề xuất — KHÔNG có admin duyệt** | `workspace.service.js:689-719`: tạo với `status='APPROVED'`, `source='proposal'` ngay; không có route admin cho quán | Nói "đề xuất của cộng đồng hiện vào thẳng danh sách — hậu kiểm là hạn chế". Đừng nói "admin duyệt quán" |
| 6 | **Không có tiền kiểm duyệt bài đăng** | `posts.service.js:382`: Member tạo bài → `status='PUBLISHED'` ngay; moderation job chỉ tạo tay qua `/admin/ai-moderation`; không có worker | Nói "có **công cụ** hậu kiểm cho admin" (đổi trạng thái, xử lý report, moderation queue), không nói "bài chờ duyệt" |
| 7 | **Quét ảnh món/bao bì chưa có route** | Client gọi `/ai/food-scanner/analyze` (không tồn tại server); `/ai/fridge` và `/ai/video-summary` có thật; kiểm tra thành phần text chạy client | Demo bằng text hoặc tủ lạnh; không cam kết quét ảnh món live |
| 8 | **Best seller là vị trí** | `restaurants.service.js:67-78`: 2 món đầu theo `recipe_id`, không phải doanh số | Nói "2 món đầu menu được gắn nhãn best-seller" |
| 9 | **BMI có 2 bộ ngưỡng** | `nutrition.service.js:6-16` (WHO) vs `ai.mealPlanner.js:47-52` (châu Á – TBD) | Nói planner dùng ngưỡng châu Á; đừng khẳng định một ngưỡng duy nhất cho toàn app |

→ Toàn bộ luật đã đối chiếu code: [`business-rules.md`](./business-rules.md)

---

## Lỗi cần sửa trong outline gốc

1. **"The owner creates horses profile"** — còn sót từ template khác. Đổi thành: *"Scenario 1: Khách dùng thử AI → đăng ký → member tạo hồ sơ dinh dưỡng."*
2. **Các dấu `?`** ở Context, Problems, Architecture — đã được điền trong tài liệu này.
3. **"3RD SERVICES" và "OTHER TOOLS" để trống** — đã điền ở mục 2.3.
4. Outline không có phần **dữ liệu/kiểm thử** — nếu hội đồng hỏi sâu, dùng 2 slide phụ lục (xem dưới), đừng nhét vào 35 phút chính.

---

## Phụ lục dự phòng (chỉ mở khi được hỏi)

- **A1 — Data model:** 41 bảng, 6 enum; nhóm chính: User/Health, Post/Interaction, Recipe/Nutrition, Restaurant, AI/Job, Admin.
- **A2 — API & bảo mật:** chuẩn response `{success, message, data}`; JWT access + refresh cookie; RBAC 1/2; Zod validate; rate/quota guest; soft-delete; audit log AI.
- **A3 — Testing:** 10 bộ test `node --test`; seed idempotent; OpenAPI 3.0.3 ở `docs/CLUSTER2_OPENAPI.json`.

---

## Việc cần chốt trước khi dựng slide

- [ ] Ngôn ngữ: slide tiếng Việt + notes tiếng Anh (hiện tại) hay toàn bộ một ngôn ngữ?
- [ ] Template: dùng template của trường hay để tôi dựng theme xanh lá?
- [ ] Có cần tôi xuất `.pptx` cho từng phần, hay chỉ nội dung để nhóm tự dàn?
- [ ] Tên + MSSV 5 thành viên để lên slide 1.1.

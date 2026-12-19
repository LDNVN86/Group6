# 01 — Project Introduction (Context · Problems · Solution)

**Thời lượng:** 5:00 · **Slide:** 1.1 – 1.4 · **Theo outline:** mục 1
**Mục tiêu:** hội đồng hiểu vấn đề trước khi thấy kiến trúc. Chưa đi vào tính năng chi tiết.

> **Quy ước:** chữ trên slide tiếng Việt; speaker notes tiếng Anh. Đổi ngôn ngữ chỉ cần nói.

---

## Slide 1.1 — Title (0:00–0:25)

**Trên slide**

> # ChayXanh
> ### Ăn chay ngon. Sống xanh mỗi ngày.
>
> *Nền tảng hỗ trợ người ăn chay Việt Nam: minh bạch nguyên liệu, cá nhân hoá dinh dưỡng, kết nối cộng đồng.*
>
> SWP391 · Nhóm 6 · 12/2026
> `[Tên 5 thành viên — MSSV]`

**Hình ảnh:** `client/src/assets/images/chayxanh-bowl.webp`, full-bleed bên phải; chữ bên trái trên nền trắng.

**Speaker notes (≈25s)**
> "Good morning. We are Group 6, and our project is ChayXanh — a web platform for people in Vietnam who eat vegetarian, or want to eat less meat. In the next 35 minutes we will cover the problem, the architecture, who uses it, a live demo, and what we did and did not manage to finish."

---

## Slide 1.2 — Context (0:25–1:45)

**Trên slide**

> ### Ăn chay ở Việt Nam đã thành nhiều nhóm — nhưng thông tin vẫn nằm rải rác
>
> **Ba lực đẩy**
> - **Sức khỏe** — giảm cân, mỡ máu, đường huyết; nhiều người ăn chay vài bữa mỗi tuần
> - **Tín ngưỡng & truyền thống** — ăn chay kỳ, ngày rằm, mùng một; người chay trường
> - **Môi trường & chi phí** — bữa thực vật rẻ hơn, ít phát thải hơn
>
> **Bốn chế độ ăn, một chữ "chay"**
> `Thuần chay` · `Chay có sữa` · `Chay có trứng` · `Chay có sữa & trứng`
>
> **Nơi người ta tìm thông tin hôm nay:** mạng xã hội · Google Maps · truyền miệng · bao bì sản phẩm
> → Không nơi nào xác minh được, và không nơi nào nói "món này có phù hợp với chế độ của bạn không".

**Hình ảnh:** 3 icon (tim, hoa sen, lá) + 4 chip chế độ ăn. Không cần ảnh stock.

**Speaker notes (≈80s)**
> "Three different groups are pushing the same behaviour. Health: people cutting meat for weight or cholesterol, often just a few meals a week. Faith and tradition: full-moon days, or a lifetime commitment. And cost and environment: plant meals are cheaper and lighter on the planet.
>
> But they do not mean the same thing by 'vegetarian'. Some eat eggs. Some drink milk. Some avoid honey and fish sauce entirely. Our data model had to separate four diet types, because one checkbox fails all of them.
>
> And where do people get answers today? Social media, Google Maps, word of mouth, the back of a package. None of it is verified, and none of it knows your diet."

**Chuyển ý:** "Vậy cụ thể, điều gì làm việc ăn chay trở nên khó?"

---

## Slide 1.3 — Problems (1:45–3:30) ⭐ slide quan trọng nhất phần này

**Trên slide** — bảng 4 dòng: câu hỏi → hệ quả → chỗ nhóm đã mã hoá.

> ### Bốn khoảng trống khiến ăn chay trở nên khó
>
> | Người dùng hỏi | Hệ quả | Chúng tôi mã hoá thành |
> |---|---|---|
> | **"Món này chay thật chưa?"** | Mất niềm tin, phạm giới, hoặc ăn nhầm | Từ điển gắn nhãn nguồn gốc (Gelatin = động vật); quán có cờ **bếp chay riêng** |
> | **"Ăn vậy có đủ chất không?"** | Sợ thiếu đạm/sắt → bỏ cuộc | Hồ sơ chiều cao, cân nặng, mục tiêu, **dị ứng** → BMI & mục tiêu calo/macro |
> | **"Hôm nay nấu gì?"** | Mệt mỏi quyết định, bỏ phí nguyên liệu | Quét ảnh tủ lạnh → gợi ý món; thực đơn tuần; nhật ký |
> | **"Quán nào gần đây?"** | Thông tin cũ, rải rác, không rõ bếp | Bản đồ + lọc; cờ **bếp chay riêng**; quán do cộng đồng đề xuất (hiện chưa có bước duyệt) |
>
> **Điểm chung:** người dùng phải tự nối 4 nguồn thông tin, bằng tiếng Việt, mỗi ngày.

**Ghi chú thiết kế:** cột 3 là "evidence chip" — chữ nhỏ hơn, màu xám. Không đọc hết bảng; nói 2 câu/dòng rồi để hội đồng đọc.

**Speaker notes (≈100s)**
> "Four questions, every day. Trust: fish sauce is in almost everything, gelatin hides in desserts, honey is not vegan, and a shared kitchen uses the same wok. Nutrition: new vegetarians genuinely worry about protein and iron, and no Vietnamese dish comes with a calorie label. Planning: you open the fridge and have no idea what to cook. Discovery: restaurant info is outdated and almost never says whether the kitchen is separate.
>
> The important part is the third column. These are not our assumptions — every one already exists as a field or a screen in the product. The dictionary marks animal origin and suggests agar instead of gelatin. The profile stores height, weight, goal and allergies. The scanner reads a fridge photo. Restaurants carry a separate-kitchen flag that the API filters on. We turned the complaints into data."

**Chuyển ý:** "Bốn khoảng trống đó, gộp lại, là lý do ChayXanh tồn tại."

---

## Slide 1.4 — Proposed Solution (3:30–5:00)

**Trên slide**

> ### ChayXanh — một nơi để ăn chay tự tin hơn
>
> **Một câu:** Nền tảng web giúp người Việt **chọn – nấu – ăn – tìm** món chay, với dữ liệu nguyên liệu minh bạch, cá nhân hoá theo cơ thể, và cộng đồng có công cụ kiểm duyệt.
>
> | Minh bạch | Cá nhân hoá | Cộng đồng |
> |---|---|---|
> | Từ điển nguyên liệu & phụ gia | Hồ sơ sức khỏe → BMI | Blog & video công thức |
> | Bảng đổi món chay | AI thực đơn tuần | Vote, bình luận, báo cáo |
> | Bản đồ quán + bếp riêng | Nhật ký calo/macro | Công cụ kiểm duyệt cho admin |
> | Ảnh tủ lạnh → gợi ý món | Chatbot dinh dưỡng | Expert Clips |
>
> **Không phải:** phòng khám · app giao đồ ăn · mạng xã hội thả nổi

**Hình ảnh:** 3 cột icon; hoặc 1 ảnh chụp trang chủ thu nhỏ bên phải.

**Speaker notes (≈85s)**
> "ChayXanh is one place to choose, cook, eat and find vegetarian food. Three pillars. Transparency: an ingredient and additive dictionary, a substitution table, a restaurant map with a separate-kitchen flag, and fridge-photo recognition. Personalization: your height, weight, goal and allergies become a BMI, a calorie target, and a weekly menu you can push straight into your diary. Community: blog and video recipes, votes, comments, reports — with admin moderation tools.
>
> And to be clear about scope: this is not a clinic, not a delivery app, and not another unmoderated social network. Nutrition targets are computed from your data and our ingredient table, and every AI answer carries a disclaimer and a deterministic fallback."

**Chuyển ý:** "Đằng sau ba trụ cột đó là kiến trúc hệ thống — phần tiếp theo."

---

## Q&A — chuẩn bị cho phần này

| Câu hỏi | Trả lời gợi ý |
|---|---|
| **"Sao không dùng ChatGPT / Google Maps / group Facebook?"** | "AI trả lời được nhưng không chịu trách nhiệm về nguồn. Bọn em tách nguồn sự thật khỏi AI: từ điển có cờ nguồn gốc, quán có trạng thái duyệt và cờ bếp riêng, calo tính từ dữ liệu nguyên liệu. AI chỉ là lớp giao diện." |
| **"Nhóm kiểm chứng vấn đề thế nào?"** | Trung thực: "Phân tích miền + kiểm chứng qua từng trường dữ liệu; [nếu có khảo sát: n=…, phát hiện chính …]. Bước tiếp theo là phỏng vấn người dùng." — **đừng** nhận đã phỏng vấn nếu chưa. |
| **"Người dùng chính là ai?"** | "18–30 tuổi, đô thị, mới ăn chay hoặc ăn chay bán thời gian. Phụ: người chay lâu năm cần độ tin cậy. Nội bộ: admin." |
| **"Vì sao làm riêng cho Việt Nam?"** | "Món Việt, nước mắm/tôm khô, phụ gia trong sản phẩm địa phương, quán địa phương, giá VND. Ứng dụng toàn cầu không có dữ liệu này." |
| **"Ngoài phạm vi?"** | "Tư vấn y tế, đặt món/giao hàng, thanh toán, app native." |

---

## Việc nhóm tự điền (không bịa)

- [ ] Tên + MSSV 5 thành viên trên slide 1.1.
- [ ] Số liệu khảo sát nếu có: `n = ___`, phát hiện chính `___`.
- [ ] Một câu chuyện thật khi mở bài (mạnh hơn mọi số liệu).
- [ ] Nguồn ngoài nếu muốn nói quy mô thị trường — chỉ dùng nguồn kiểm chứng được, ghi ngay trên slide.

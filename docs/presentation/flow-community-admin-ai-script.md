# Flow Cộng đồng → Quản trị, Kiểm duyệt & Giám sát AI

**Kịch bản thuyết trình · khoảng 8–10 phút · 8 slide**

**Đường dẫn demo:** `/cong-dong` → `/admin?tab=posts|reports|ai-moderation|ai-monitor|ai-management`
**Đối tượng:** Thành viên (đăng bài, tương tác) & Admin (Role 1)

> **Một câu chốt cho cả phần:** Cộng đồng tạo nội dung → Admin hậu kiểm và xử lý → AI ghi log, gắn cờ và đo lường. Quyết định kiểm duyệt của Admin còn quay lại làm nhãn accuracy cho AI.

---

## Slide 1 — Bức tranh tổng thể (0:00–0:40)

**Trên slide**

```
Thành viên /cong-dong
  ├─ Bài viết & Hình ảnh   → posts (BLOG)  + blogs + attachments
  └─ Video nấu ăn          → posts (VIDEO) + videos
        ↓ vote · comment · report
Admin /admin
  ├─ posts / reports       → hậu kiểm nội dung + Expert Clip
  ├─ ai-moderation         → duyệt nội dung AI gắn cờ
  ├─ ai-monitor            → KPI + nhật ký AI
  └─ ai-management         → hạn mức khách + can thiệp thủ công
```

**Lời thoại**

> "Mạch này nối hai phía của ChayXanh. Bên trái là cộng đồng: thành viên đăng bài viết, hình ảnh hoặc video nấu ăn, rồi vote, bình luận, báo cáo. Bên phải là Admin: có bốn nhóm cửa — quản lý bài viết và báo cáo, kiểm duyệt nội dung AI gắn cờ, giám sát KPI AI, và quản trị AI.
>
> Điểm quan trọng nhất cần nói ngay: bài của thành viên được đăng ở trạng thái **PUBLISHED ngay**, nên đây là **hậu kiểm**, không phải một hàng chờ duyệt trước. Admin có công cụ để ẩn, khôi phục, xử lý báo cáo và nâng cấp video."

**Chuyển ý:** "Mình đi từ đầu vào: cộng đồng."

---

## Slide 2 — Cộng đồng: hai form, một nền tương tác (0:40–1:40)

**Trên slide**

| | Bài viết & Hình ảnh | Video nấu ăn |
|---|---|---|
| Dữ liệu | `posts` (`post_type = BLOG`) + `blogs` + `post_attachments` | `posts` (`post_type = VIDEO`) + `videos` |
| Nội dung | Trải nghiệm, ảnh thực tế, chủ đề & câu hỏi gợi mở | Video + tiêu đề, mô tả, transcript, thumbnail |
| AI | — | Tóm tắt công thức từ video: `/ai/video-summary` → title, transcript, ingredients, steps |
| Tương tác chung | Vote, bình luận, báo cáo vi phạm | Vote, bình luận, báo cáo vi phạm |

**Lời thoại**

> "Cộng đồng tách thành hai form riêng vì hai loại nội dung có dữ liệu khác nhau. Bài viết & Hình ảnh là nơi chia sẻ trải nghiệm, ảnh thực tế, chủ đề và câu hỏi gợi mở để mọi người bình luận. Video nấu ăn là nơi đăng video; video còn có thể được AI tóm tắt thành công thức: tiêu đề, lời thoại, nguyên liệu và các bước.
>
> Sau khi đăng, cả hai dùng chung một lớp tương tác: vote, bình luận và báo cáo vi phạm. Báo cáo là đầu vào cho phía Admin xử lý."

**Ghi chú cho người nói:** không cần đọc tên bảng dữ liệu nếu hội đồng không hỏi kỹ; chỉ cần nói "hai form tách riêng nhưng dùng chung vote/comment/report".

**Chuyển ý:** "Nội dung vào rồi — Admin nhìn thấy gì và làm gì?"

---

## Slide 3 — Admin hậu kiểm nội dung & nâng cấp Video (1:40–2:40)

**Trên slide**

- **`/admin?tab=posts`:** xem bài viết/video, lượt vote, bình luận, báo cáo; đổi trạng thái (PUBLISHED / HIDDEN / …); nâng video lên **Expert Clip**.
- **`/admin?tab=reports`:** xử lý báo cáo vi phạm — trạng thái PENDING → REVIEWING → RESOLVED / DISMISSED; hành động với nội dung hoặc tác giả.
- Cùng trong Admin Portal: quản lý **thành viên**, **danh mục**.
- Expert Clip lưu trong metadata của video: `isExpertVerified`, `expertName`, `expertRole`.

**Lời thoại**

> "Ở tab posts, Admin nhìn thấy nội dung cộng đồng cùng số lượt thích, bình luận và báo cáo. Admin có thể đổi trạng thái bài — ví dụ ẩn nội dung — hoặc xem xét nâng một video cộng đồng lên mục **Clip từ Chuyên gia**: đánh dấu đã kiểm chứng, ghi tên và vai trò chuyên gia. Đây là điểm khác với mạng xã hội thả nổi: cộng đồng tự đăng, nhưng có công cụ hậu kiểm và tôn vinh nội dung tốt.
>
> Tab reports là nơi xử lý báo cáo vi phạm. Cùng trong Admin Portal còn có quản lý thành viên và danh mục."

**Chuyển ý:** "Vậy còn những nội dung AI gắn cờ thì sao?"

---

## Slide 4 — AI Moderation: hàng đợi gắn cờ & vòng phản hồi (2:40–3:55)

**Trên slide**

- Hàng đợi: `content_moderation_jobs` (bài viết hoặc bình luận bị AI gắn cờ).
- Admin quyết định:
  - **APPROVE — Khôi phục:** bài → `PUBLISHED`, bình luận → `ACTIVE`, bỏ cờ AI.
  - **REMOVE — Gỡ bỏ:** bài/bình luận → `HIDDEN`.
  - **ESCALATE:** giữ nguyên nội dung, chuyển xử lý tiếp.
- Ghi nhận **accuracy_score** cho log AI liên quan:
  - `REMOVE = 1` (AI gắn cờ đúng)
  - `APPROVE = 0` (AI gắn cờ sai — false positive)
- Ghi thêm audit `ADMIN_REVIEW_<decision>`.

**Lời thoại**

> "Khi AI gắn cờ một bài viết hoặc bình luận, nó nằm trong hàng đợi kiểm duyệt. Admin có ba quyết định. Khôi phục sẽ đưa nội dung trở lại trạng thái công khai và bỏ cờ AI. Gỡ bỏ sẽ chuyển nội dung sang HIDDEN. Escalate thì giữ nguyên nội dung để xử lý tiếp.
>
> Điểm thú vị là vòng phản hồi: nếu Admin gỡ bỏ, hệ thống ghi accuracy bằng 1 — AI đã gắn cờ đúng. Nếu Admin khôi phục, accuracy bằng 0 — đó là một false positive. Những nhãn này chảy ngược vào KPI **Độ chính xác** ở tab giám sát.
>
> Một điểm cần nói thật: hiện tại job kiểm duyệt được tạo thủ công qua API admin, chưa có worker tự động quét mọi bài mới. Đây là công cụ kiểm duyệt, chưa phải pipeline AI chạy nền hoàn toàn tự động."

**Chuyển ý:** "Nhưng làm sao biết AI đang chạy nhanh hay chậm, đúng hay sai? Đó là tab giám sát."

---

## Slide 5 — AI Monitoring: KPI được tính bằng SQL (3:55–5:05)

**Trên slide**

Nguồn: `ai_logs` (mỗi lần gọi AI ghi `model_name`, `action`, `status`, `latency_ms`, `accuracy_score`, `created_at`).

- **Tổng truy vấn:** đếm các log `kind = 'AI'`, status SUCCESS / WARNING / ERROR / FAILED; loại log audit của Admin.
- **Tỷ lệ thành công / lỗi:** `success / total`, `(ERROR + FAILED) / total`.
- **Độ trễ trung bình:** `AVG(latency_ms)` trên các log có latency.
- **p95:** `percentile_cont(0.95)` của `latency_ms`.
- **Độ chính xác:** `AVG(accuracy_score) × 100` trên các log có `accuracy_score` — kèm số mẫu đã đánh giá.
- Cùng bộ lọc (ngày, tính năng, model) cho **toàn hệ thống** và **theo từng model**.

**Lời thoại**

> "Mỗi lần AI trả lời — chat, thực đơn, kiểm duyệt, tóm tắt video — server ghi một dòng vào `ai_logs`. Tab giám sát không tính KPI bằng dữ liệu trang trí; nó chạy truy vấn SQL trên chính các dòng log đó.
>
> Tổng truy vấn đếm các lần AI thực thi. Tỷ lệ thành công và lỗi chia cho tổng. Độ trễ trung bình lấy AVG của `latency_ms`. Độ chính xác lấy trung bình `accuracy_score`, nhưng chỉ trên các dòng có điểm — nên trên giao diện luôn có dòng 'trên bao nhiêu lượt đã đánh giá'.
>
> Tất cả đều áp dụng cùng bộ lọc ngày, tính năng và model; đồng thời có breakdown theo từng model."

**Ghi chú cho người nói:** nhấn mạnh "log audit của Admin bị loại khỏi KPI" — vì thao tác người không phải là một lần gọi AI.

---

## Slide 6 — p95: hiểu đúng và đọc đúng (5:05–6:40)

**Trên slide**

- **p95 latency** = ngưỡng mà **95% request nhanh hơn hoặc bằng**, chỉ 5% chậm hơn.
- Không phải trung bình; không phải "95% thành công".
- Cách tính trong code: `percentile_cont(0.95) WITHIN GROUP (ORDER BY latency_ms)` — nội suy giữa hai mẫu lân cận.
- Ví dụ dữ liệu seed hiện tại (10 log):
  - `120, 210, 300, 390, 480, 570, 660, 750, 840, 930` ms
  - Trung bình = **525 ms**
  - Vị trí p95 = `0.95 × (10 − 1) = 8.55` → giữa 840 và 930 → **890 ms**
- Vì sao dùng p95: đo **đuôi chậm** — trung bình có thể che mất một nhóm người dùng phải chờ lâu.
- Lưu ý: mẫu càng nhỏ, p95 càng sát giá trị lớn nhất; luôn nhìn kèm số mẫu.

**Lời thoại**

> "p95 — percentile 95 — trả lời câu hỏi: '95% request nhanh hơn ngưỡng nào?' Nếu p95 là 890 ms, nghĩa là 95% lượt gọi AI xong trong khoảng 890 ms, chỉ 5% chậm hơn.
>
> Với 10 mẫu seed hiện tại, trung bình là 525 ms, nhưng p95 là 890 ms — gần gấp rưỡi trung bình. Nếu chỉ nhìn trung bình, ta sẽ bỏ qua nhóm request chậm nhất.
>
> Trong code, p95 dùng `percentile_cont(0.95)` của PostgreSQL, có nội suy giữa hai giá trị lân cận. Khi không có mẫu latency, p95 là null và giao diện hiện dấu '—', không hiện số 0 gây hiểu nhầm.
>
> Lưu ý khi trình bày: với 10 dòng log, p95 gần như là giá trị lớn nhất, nên chỉ mang tính minh họa. Hệ thống thật cần nhiều mẫu hơn, và nên xem thêm p50, p99 cùng số lượng mẫu."

**Chuyển ý:** "Ngoài đo lường, Admin còn có công cụ can thiệp vận hành."

---

## Slide 7 — AI Management: hạn mức khách & can thiệp thủ công (6:40–7:35)

**Trên slide**

- `/admin?tab=ai-management` có 3 tab con:
  - **Nhật ký AI:** tra cứu log theo ngày, trạng thái, tính năng, model.
  - **Thống kê:** tổng hợp theo thời gian.
  - **Can thiệp thủ công:** xem hạn mức của khách, đặt lại hạn mức hôm nay.
- Khách dùng thử AI có hạn mức dùng chung cho chat & tạo thực đơn; lưu trong `guest_quota` (theo guestId + ngày, reset theo ngày Việt Nam).
- Mọi can thiệp được ghi audit log với tên Admin (`kind = 'ADMIN'` / action `ADMIN_*`) → **không bị tính vào KPI hiệu năng AI**.

**Lời thoại**

> "Tab quản trị AI có ba chỗ: nhật ký, thống kê và can thiệp thủ công. Phần can thiệp cho phép Admin xem một khách đã dùng bao nhiêu lượt AI trong ngày và đặt lại hạn mức nếu cần hỗ trợ.
>
> Điều đáng chú ý: mọi can thiệp thủ công đều được ghi nhật ký với danh nghĩa Admin. Các dòng này bị loại khỏi KPI hiệu năng AI — vì chúng là hành động của con người, không phải một lần gọi AI."

**Chuyển ý:** "Ghép tất cả lại, chúng ta có một vòng khép kín."

---

## Slide 8 — Chốt flow (7:35–8:15)

**Trên slide**

```
Thành viên đăng nội dung
      ↓
Tương tác: vote · comment · report
      ↓
Admin hậu kiểm / xử lý báo cáo / Expert Clip
      ↓
AI gắn cờ → Admin quyết định → accuracy_score quay lại AI log
      ↓
KPI giám sát (tổng, thành công/lỗi, avg & p95, accuracy)
```

**Ba thông điệp chốt**

1. Cộng đồng là nguồn nội dung; Admin có công cụ **hậu kiểm**, không phải hàng chờ duyệt trước.
2. Kiểm duyệt AI là **vòng phản hồi**: quyết định của Admin tạo nhãn accuracy cho AI.
3. Giám sát dựa trên **dữ liệu thật** trong `ai_logs`; p95 đo đuôi chậm, không phải trung bình.

**Lời thoại**

> "Tóm lại: thành viên tạo nội dung, tương tác và báo cáo. Admin hậu kiểm, xử lý báo cáo và có thể nâng video lên Expert Clip. Khi AI gắn cờ, Admin quyết định khôi phục hay gỡ bỏ — và chính quyết định đó dạy lại cho hệ thống biết AI đúng hay sai. Tất cả được đo bằng KPI sinh từ log thật, trong đó p95 giúp nhìn thấy phần đuôi chậm mà giá trị trung bình che mất. Cảm ơn hội đồng."

---

## Bảng thời lượng nhanh

| Slide | Nội dung | Thời lượng |
|---|---|---|
| 1 | Tổng thể flow | 0:40 |
| 2 | Cộng đồng — hai form & tương tác | 1:00 |
| 3 | Admin hậu kiểm & Expert Clip | 1:00 |
| 4 | AI Moderation & vòng accuracy | 1:15 |
| 5 | AI Monitoring — KPI SQL | 1:10 |
| 6 | p95 giải thích + ví dụ | 1:35 |
| 7 | AI Management — quota & can thiệp | 0:55 |
| 8 | Chốt flow & cảm ơn | 0:40 |
| **Tổng** | | **≈ 8:15** |

---

## Q&A chuẩn bị trước

| Câu hỏi | Trả lời ngắn |
|---|---|
| "Bài mới có phải chờ duyệt không?" | **Không.** Member tạo bài → `PUBLISHED` ngay. Đây là hậu kiểm; admin có thể đổi trạng thái, xử lý report. |
| "AI có tự động kiểm duyệt mọi bài không?" | **Chưa.** `ContentModerationJob` hiện được tạo thủ công qua API admin; chưa có worker tự động. Nói thẳng đây là giới hạn hiện tại. |
| "p95 là gì? Sao không dùng trung bình?" | p95 là ngưỡng mà 95% request nằm dưới; nó đo đuôi chậm. Trung bình 525 ms có thể che mất nhóm request 890–930 ms. |
| "Vì sao p95 trong seed là 890 ms?" | 10 mẫu 120…930 ms; vị trí p95 = 0.95×9 = 8.55, nội suy giữa 840 và 930 → 889.5 → làm tròn 890 ms. |
| "Sao có lúc p95 hiện '—'?" | Khi không có mẫu `latency_ms` sau khi lọc; code trả `null`, giao diện hiện '—' thay vì 0. |
| "Accuracy tính sao?" | `AVG(accuracy_score) × 100` trên các log có điểm; giao diện hiện kèm số lượt đã đánh giá. Admin REMOVE ghi 1, APPROVE ghi 0. |
| "Tổng truy vấn gồm những trạng thái nào?" | SUCCESS, WARNING, ERROR, FAILED. Không tính log audit Admin và `RESOLVED_BY_ADMIN`. |
| "Guest quota để làm gì?" | Giới hạn dùng thử AI cho khách; lưu theo guestId + ngày; Admin xem và reset hạn mức hôm nay ở tab Can thiệp thủ công. |
| "Expert Clip lưu ở đâu?" | Trong metadata `transcript` của video: `isExpertVerified`, `expertName`, `expertRole`; Admin đặt qua tab posts. |
| "Ai được vào /admin?" | Chỉ tài khoản role 1 (Admin). |

---

## Checklist demo (nếu có live demo)

1. Đăng nhập member: `member01@chayxanh.local` / `123456`.
2. Vào `/cong-dong` → thử form **Bài viết & Hình ảnh** → đăng; thử form **Video nấu ăn**.
3. Mở một video → thử nút tóm tắt công thức AI.
4. Thực hiện vote, bình luận, báo cáo một nội dung.
5. Đăng xuất → đăng nhập `admin@chayxanh.local` / `123456`.
6. `/admin?tab=posts` → xem bài, mở nâng cấp **Expert Clip**.
7. `/admin?tab=reports` → xử lý báo cáo.
8. `/admin?tab=ai-moderation` → mở hàng đợi; thử Khôi phục / Gỡ bỏ.
9. `/admin?tab=ai-monitor` → chỉ vào thẻ **Độ trễ trung bình** và dòng **p95**; sau đó chỉ thẻ **Độ chính xác**.
10. `/admin?tab=ai-management` → tab Can thiệp thủ công → xem hạn mức khách.

**Số liệu seed hiện tại để đọc trên màn hình:** 10 AI log; tổng 10; thành công 50%; cảnh báo 30%; lỗi 20%; trung bình 525 ms; **p95 890 ms**; accuracy 86.5% trên 6 mẫu đã đánh giá.

---

## Những câu KHÔNG nên nói

- ❌ "Bài phải chờ Admin duyệt rồi mới hiện." → Thực tế: `PUBLISHED` ngay; đây là hậu kiểm.
- ❌ "AI tự động quét mọi bài viết mới." → Chưa có worker; job đang được tạo thủ công.
- ❌ "p95 là 95% thành công." → p95 là độ trễ percentile 95.
- ❌ "Admin huấn luyện / quản lý model." → Model list chỉ đọc từ log/metrics; không có model config lưu trong DB.
- ❌ "Mọi KPI đều lấy từ bảng model." → Không; KPI sinh từ `ai_logs` bằng SQL.

---

## Tham chiếu nhanh trong code

- Community forms & posts: `client/src/features/community/components/BlogPostComposer.jsx`, `VideoPostComposer.jsx`, `server/src/modules/posts/posts.service.js`
- Admin posts / Expert Clip: `client/src/features/admin/components/AdminPostsTab.jsx`
- AI moderation: `client/src/features/admin/components/AdminAiModerationTab.jsx`, `server/src/modules/admin/admin.service.js` (`reviewModerationJob`)
- AI metrics: `server/src/modules/ai/ai.metrics.js` (`queryAiMetrics`, `percentile_cont(0.95)`), `client/src/features/admin/components/AdminAiMetricsBar.jsx`
- AI management / quota: `client/src/pages/admin/AdminAi.jsx`, `server/src/modules/admin/admin.service.js`

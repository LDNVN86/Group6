# Cluster 2 API Specification & Business Rules (`posts`, `interactions`, `restaurants`)

Tài liệu đặc tả API và bảng tra cứu Business Rules cho **Cụm 2 (Backend)** — phục vụ team Frontend ghép giao diện và ôn vấn đáp SWP391.

- **Base URL:** `http://localhost:5000/api/v1` (alias `/api` cũng hoạt động tương đương)
- **Xác thực:** Các API yêu cầu đăng nhập gửi header:
  ```http
  Authorization: Bearer <accessToken>
  ```
- **Chuẩn JSON trả về (`server/src/utils/response.js`):**
  - Thành công (`200` / `201`):
    ```json
    {
      "success": true,
      "message": "...",
      "data": {}
    }
    ```
  - Lỗi (`400` Validation, `401` Unauthorized, `403` Forbidden, `404` Not Found):
    ```json
    {
      "success": false,
      "message": "...",
      "details": {}
    }
    ```

---

## 1. Module `posts` (`REQ-GST-01`, `REQ-USR-02`, `REQ-USR-03`)

**Thư mục:** `server/src/modules/posts/` (`posts.routes.js`, `posts.controller.js`, `posts.service.js`, `posts.validation.js`)

| Method & Endpoint | Quyền | Query / Params | Mô tả & Business Rules |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/posts` | Public | `?type=BLOG\|VIDEO&categoryId=1&authorId=2&search=...&sort=latest\|popular&minDuration=0&maxDuration=300&page=1&limit=10` | Lọc chỉ bài `status = 'PUBLISHED'` và `deleted_at = null`. Tìm không phân biệt hoa/thường trên `blog.title`, `blog.content`, `video.title`, `video.transcript`, và tên `category`. Hỗ trợ lọc thời lượng video và sắp xếp theo độ phổ biến (`listPosts()`). |
| `GET /api/v1/posts/trending` | Public | `?type=BLOG\|VIDEO&days=30&limit=10` | Xếp hạng bài nổi bật trong `days` ngày theo `engagement_score = upvotes * 2 + comments - downvotes` (`getTrendingPosts()`). |
| `GET /api/v1/posts/me` | `requireAuth` | `?type=BLOG\|VIDEO&status=PUBLISHED\|PENDING\|HIDDEN\|REJECTED&page=1&limit=10` | Lấy toàn bộ bài chưa xóa (`deleted_at = null`) của chính user đang đăng nhập (`author_id = req.user.userId`). Route `/me` đặt trước `/:id`. |
| `GET /api/v1/posts/me/stats` | `requireAuth` | - | Thống kê bài viết cá nhân: tổng số bài, phân theo `post_type`, `status`, tổng lượt bình luận, upvote và downvote nhận được (`getMyPostStats()`). |
| `GET /api/v1/posts/:id` | Public | `id` (số nguyên dương) | Lấy chi tiết 1 Blog hoặc Video kèm `author`, `post_categories`, `attachments`, `_count`. Không tồn tại hoặc đã ẩn/xóa trả `404`. |
| `GET /api/v1/posts/:id/related` | Public | `?limit=6` | Gợi ý các bài viết/video liên quan theo điểm `scoreRelatedPost()` (trùng danh mục +5, cùng tác giả +2, cùng loại +1, cộng tương tác). |
| `POST /api/v1/posts` | `requireAuth` | Body JSON (xem mẫu dưới) | Validate phân nhánh bằng `z.discriminatedUnion('post_type', ...)`. Kiểm tra `categoryIds` và `attached_video_id` có thật trong DB; lưu đồng bộ nhiều bảng trong `prisma.$transaction` (`createPost()`). |
| `PUT /api/v1/posts/:id` | `requireAuth` | `id` + Body JSON cần sửa | Kiểm tra **chính chủ hoặc Admin** qua `assertPostOwnership()` (sai trả `403`). Yêu cầu ít nhất 1 trường cần cập nhật. |
| `DELETE /api/v1/posts/:id` | `requireAuth` | `id` | Kiểm tra `assertPostOwnership()`, sau đó **soft-delete** (`deleted_at = now()`, `status = 'DELETED'`). |
| `POST /api/v1/posts/:id/attachments` | `requireAuth` | `{ "file_url": "...", "file_type": "IMAGE\|VIDEO\|DOCUMENT", "file_name"?: "..." }` | Thêm 1 tệp đính kèm (`PostAttachment`) vào bài viết sau khi kiểm tra quyền sở hữu (`addPostAttachment()`). |
| `DELETE /api/v1/posts/:id/attachments/:attachmentId` | `requireAuth` | `id`, `attachmentId` | Xóa tệp đính kèm thuộc bài viết sau khi kiểm tra quyền sở hữu (`deletePostAttachment()`). |

### Body mẫu `POST /api/v1/posts`
- **Tạo BLOG:**
  ```json
  {
    "post_type": "BLOG",
    "title": "5 Món Chay Thanh Đạm Dễ Làm",
    "content": "Hướng dẫn chi tiết...",
    "attached_video_id": null,
    "categoryIds": [1],
    "attachments": [
      { "file_url": "https://example.com/image.jpg", "file_type": "IMAGE", "file_name": "cover.jpg" }
    ]
  }
  ```
- **Tạo VIDEO:**
  ```json
  {
    "post_type": "VIDEO",
    "title": "Cách Nấu Phở Chay",
    "video_url": "https://www.youtube.com/watch?v=...",
    "thumbnail_url": "https://example.com/thumb.jpg",
    "duration": 480,
    "transcript": "Tùy chọn...",
    "categoryIds": [1, 3]
  }
  ```

---

## 2. Module `interactions` (`REQ-USR-01`, `REQ-USR-02`)

**Thư mục:** `server/src/modules/interactions/` (`interactions.routes.js`, `interactions.controller.js`, `interactions.service.js`, `interactions.validation.js`)

| Method & Endpoint | Quyền | Query / Body | Mô tả & Business Rules |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/posts/:postId/comments` | Public | `?sort=newest\|oldest&page=1&limit=20` | Kiểm tra bài viết `PUBLISHED` & `deleted_at = null` qua `ensurePublishedPost()`, trả các comment `ACTIVE` và chưa xóa mềm (`listPostComments()`). |
| `GET /api/v1/comments/me` | `requireAuth` | `?page=1&limit=20` | Lấy danh sách bình luận `ACTIVE` chưa xóa của chính người dùng kèm thông tin bài viết (`listMyComments()`). |
| `POST /api/v1/posts/:postId/comments` | `requireAuth` | `{ "content": "..." }` (1..2000 ký tự) | Dùng `prisma.$transaction`: tạo `Comment` và tự tạo `Notification` cho tác giả bài viết nếu người bình luận khác tác giả (`createComment()`). |
| `PUT /api/v1/comments/:id` | `requireAuth` | `{ "content": "..." }` | Kiểm tra **chính chủ hoặc Admin** qua `assertCommentOwnership()` (`403` nếu không phải chủ/Admin, `404` nếu không tồn tại/đã xóa). |
| `DELETE /api/v1/comments/:id` | `requireAuth` | `id` | Kiểm tra `assertCommentOwnership()`, sau đó **soft-delete** (`deleted_at = now()`, `status = 'DELETED'`). |
| `GET /api/v1/posts/:postId/votes` | Public | `postId` | Trả tổng kết `{ post_id, upvotes, downvotes, score }` (`getVoteSummary()`). |
| `GET /api/v1/posts/:postId/vote/me` | `requireAuth` | `postId` | Trả trạng thái vote hiện tại (`UPVOTE` \| `DOWNVOTE` \| `null`) của user đang đăng nhập kèm `summary` (`getMyPostVote()`). |
| `GET /api/v1/votes/me` | `requireAuth` | `?vote_type=UPVOTE\|DOWNVOTE&page=1&limit=20` | Liệt kê các bài viết đã xuất bản mà người dùng hiện tại đã upvote/downvote (`listMyVotes()`). |
| `POST /api/v1/posts/:postId/vote` | `requireAuth` | `{ "vote_type": "UPVOTE" \| "DOWNVOTE" }` | **1 user chỉ vote 1 lần/bài** nhờ khóa tổng hợp `(user_id, post_id)`: chưa có → `CREATED` (tạo `Notification` nếu là `UPVOTE` từ người khác); bấm lại cùng loại → `REMOVED`; bấm khác loại → `UPDATED` (`togglePostVote()`). |
| `GET /api/v1/reports/me` | `requireAuth` | `?status=PENDING\|REVIEWING\|RESOLVED\|DISMISSED&page=1&limit=20` | Liệt kê lịch sử báo cáo vi phạm do người dùng hiện tại gửi (`listMyReports()`). |
| `POST /api/v1/reports` | `requireAuth` | `{ "post_id"?: 1, "comment_id"?: 2, "reason": "..." }` | Validate `.refine()`: chỉ được gửi `post_id` **hoặc** `comment_id` (không gửi cả hai), `reason` 5..1000 ký tự. Chặn report trùng đang `PENDING` bằng mã `409 Conflict` (`createReport()`). |
| `DELETE /api/v1/reports/:id` | `requireAuth` | `id` | Cho phép chính người gửi (hoặc Admin) rút lại report đang `PENDING` (`400` nếu đã xử lý, `403` nếu không phải chủ/Admin) (`cancelMyReport()`). |

---

## 3. Module `restaurants` (`REQ-USR-05`, `REQ-USR-06`)

**Thư mục:** `server/src/modules/restaurants/` (`restaurants.routes.js`, `restaurants.controller.js`, `restaurants.service.js`, `restaurants.validation.js`)

| Method & Endpoint | Quyền | Query / Body | Mô tả & Business Rules |
| :--- | :--- | :--- | :--- |
| `GET /api/v1/restaurants` | Public | `?search=...&city=...&dietTypeId=1&isIngredientShop=true\|false&separateKitchen=true\|false&minRating=4&sort=rating_desc\|rating_asc\|newest\|name_asc&page=1&limit=10` | Lọc các quán `status = 'APPROVED'`, ép kiểu `Decimal` (`latitude`, `longitude`, `price`) sang số JSON qua `formatRestaurant()`, hỗ trợ lọc bếp chay riêng, điểm tối thiểu và 4 kiểu sắp xếp. |
| `GET /api/v1/restaurants/cities` | Public | - | Thống kê danh sách thành phố hiện có kèm `total`, `restaurant_count`, `shop_count`, `avg_rating` (`listRestaurantCities()`). |
| `GET /api/v1/restaurants/nearby` | Public | `?lat=10.7769&lng=106.6951&radius=10&dietTypeId=...&isIngredientShop=...&limit=20` | Tính khoảng cách thực tế theo **công thức Haversine** (`calculateHaversineKm()`, bán kính Trái Đất `6371 km`), lọc `distance_km <= radius` và sắp xếp từ gần đến xa (`findNearbyRestaurants()`). |
| `GET /api/v1/restaurants/suggest` | Public | `?food=Phở` (hoặc `?q=Phở`), tùy chọn `&city=...&dietTypeId=...&isIngredientShop=...&separateKitchen=...&maxPrice=100000&lat=...&lng=...&limit=10` | Tìm quán `APPROVED` có món khớp từ khóa qua `RestaurantRecipe` → `Recipe`, lọc giá tối đa `maxPrice` từ `RestaurantMenuPrice`, chấm điểm khớp `computeDishMatchScore()` và trả kèm `matched_dishes` (`suggestRestaurantsByFood()`). |
| `GET /api/v1/restaurants/:id` | Public | `id` | Trả thông tin chi tiết quán, `details`, `menu` (kèm cờ `is_best_seller` và giá), danh sách `best_sellers`, `related_restaurants` (gợi ý các quán khác cùng khu vực, loại trừ quán đang xem), và 20 `reviews` mới nhất. Các route tĩnh `/cities`, `/nearby`, `/suggest` đặt trước `/:id`. |
| `GET /api/v1/restaurants/:id/reviews` | Public | `?stars=5&sort=newest\|highest\|lowest&page=1&limit=20` | Phân trang đánh giá của quán kèm `rating_breakdown` (1–5 sao) từ `computeRatingBreakdown()` (`listRestaurantReviews()`). |
| `POST /api/v1/restaurants/:id/reviews` | `requireAuth` | `{ "stars": 1..5, "content": "..." }` | Dùng `prisma.$transaction`: tạo `RestaurantReview`, tính lại điểm trung bình `_avg.stars` qua `recalculateRestaurantRating()` và cập nhật `Restaurant.rating` (`createRestaurantReview()`). |
| `PUT /api/v1/restaurants/:id/reviews/:reviewId` | `requireAuth` | `{ "stars"?: 1..5, "content"?: "..." }` | Kiểm tra chính chủ review hoặc Admin (`403`/`404`), cập nhật nội dung/số sao và tính lại `Restaurant.rating` trong transaction (`updateRestaurantReview()`). |
| `DELETE /api/v1/restaurants/:id/reviews/:reviewId` | `requireAuth` | `id`, `reviewId` | Kiểm tra chính chủ review hoặc Admin (`403`/`404`), xóa review và tính lại `Restaurant.rating` trong transaction (`deleteRestaurantReview()`). |

---

## 4. Kiểm thử tự động & Seed riêng Cụm 2

Tài liệu đặc tả OpenAPI 3.0.3 tương ứng được lưu tại `docs/CLUSTER2_OPENAPI.json`.

Chạy toàn bộ 4 bộ test Cụm 2 từ thư mục `server/` (yêu cầu `server/.env` đã nối DB Supabase và đã chạy `npm run db:seed`):

```powershell
cd server
node --test --test-concurrency=1 tests/cluster2.api.test.js tests/cluster2.posts.test.js tests/cluster2.interactions.test.js tests/cluster2.restaurants.test.js
```

Nạp thêm dữ liệu mẫu phong phú cho Cụm 2 (bài blog, video, bình luận, vote, quán chay & cửa hàng nguyên liệu tại TP.HCM, Hà Nội, Đà Nẵng) một cách idempotent:

```powershell
cd server
node prisma/seed.cluster2.js
```

# Quy Tắc Làm Việc Với Git (Git Convention) - GDG on Campus HUST

Tài liệu này quy định các chuẩn mực và quy trình làm việc với Git dành cho toàn bộ thành viên tham gia phát triển dự án **GDG HUST Website**. Việc tuân thủ quy tắc giúp code base luôn sạch sẽ, dễ theo dõi lịch sử và tránh xung đột (conflict) mã nguồn.

---

## 1. Chiến Lược Phân Nhánh (Branching Strategy)

Dự án áp dụng mô hình phân nhánh dựa trên Feature Branch:

* **`main`**: Nhánh chính, đại diện cho phiên bản chạy ổn định (Production).
  * **Tuyệt đối không commit hoặc push trực tiếp lên `main`**.
  * Mọi thay đổi đều phải thông qua **Pull Request (PR)** và có ít nhất 1 thành viên review phê duyệt (Approved).
* **Feature / Task Branches**: Mỗi tính năng, sửa lỗi hoặc cải tiến đều được phát triển trên một branch riêng tách từ `main`.

---

## 2. Quy Tắc Đặt Tên Branch

Tên nhánh viết thường (lowercase), sử dụng dấu gạch ngang (`-`) để phân cách các từ (kebab-case):

```
<prefix>/<short-description>
```

### Các tiền tố (`prefix`) hợp lệ:
* `feat/`: Phát triển tính năng mới (vd: `feat/landing-hero`, `feat/auth-google`)
* `fix/`: Sửa lỗi (vd: `fix/navbar-mobile-overflow`, `fix/login-session-leak`)
* `refactor/`: Tái cấu trúc mã nguồn mà không đổi tính năng (vd: `refactor/api-client`)
* `style/`: Sửa UI, CSS, format code không đổi logic (vd: `style/footer-spacing`)
* `docs/`: Thêm hoặc cập nhật tài liệu (vd: `docs/git-convention`, `docs/readme-setup`)
* `chore/`: Cấu hình dự án, cập nhật dependencies (vd: `chore/bump-nextjs`, `chore/setup-eslint`)
* `perf/`: Tối ưu hiệu năng (vd: `perf/image-optimization`)

---

## 3. Quy Chuẩn Viết Commit Message (Conventional Commits)

Commit message cần tuân theo chuẩn **Conventional Commits**:

```
<type>(<scope>): <subject>

[optional body]

[optional footer]
```

### Cấu trúc:
* **`type`**: Loại thay đổi (bắt buộc).
  * `feat`: Thêm tính năng mới
  * `fix`: Sửa lỗi
  * `docs`: Cập nhật tài liệu
  * `style`: Căn chỉnh định dạng, CSS, giao diện (không ảnh hưởng logic)
  * `refactor`: Tái cấu trúc code (không thêm tính năng, không sửa bug)
  * `perf`: Cải thiện hiệu suất
  * `test`: Thêm hoặc sửa test
  * `chore`: Công việc phụ trợ (build tool, deps, config)
* **`scope`** *(tuỳ chọn)*: Phạm vi thay đổi (vd: `ui`, `navbar`, `auth`, `api`, `deps`).
* **`subject`**: Mô tả ngắn gọn thay đổi:
  * Sử dụng thể mệnh lệnh (vd: `add`, `update`, `fix`, `remove` thay vì `added`, `updates`).
  * Viết chữ thường ở đầu, **không** có dấu chấm `.` ở cuối câu.
  * Ngắn gọn, súc tích (dưới 72 ký tự).

### Ví dụ:
- ✅ `feat(navbar): add responsive navigation for mobile`
- ✅ `fix(events): resolve date formatting issue on Safari`
- ✅ `docs: add git convention guide`
- ✅ `refactor(components): extract button component variants`
- ❌ `fix bug` *(quá sơ sài, không rõ sửa bug gì)*
- ❌ `update code` *(không có ý nghĩa theo dõi)*
- ❌ `feat: Added some new things.` *(dùng thì quá khứ, viết hoa, có dấu chấm)*

---

## 4. Quy Trình Làm Việc Chuẩn (Workflow)

### Bước 1: Đồng bộ mã nguồn mới nhất từ remote
Trước khi bắt đầu bất kỳ công việc nào:
```bash
git checkout main
git pull origin main
```

### Bước 2: Tạo branch mới cho công việc
```bash
git checkout -b feat/<ten-tinh-nang>
```

### Bước 3: Phát triển & Commit theo từng phần nhỏ
* Không dồn toàn bộ công việc cả ngày vào 1 commit khổng lồ.
* Hãy chia nhỏ thành các commit logic có ý nghĩa.
* Kiểm tra lint/build cục bộ trước khi commit:
  ```bash
  npm run lint
  npm run build
  ```
* Thực hiện commit:
  ```bash
  git add <cac-file-thay-doi>
  git commit -m "feat(<scope>): <mo-ta-ngan-gon>"
  ```

### Bước 4: Đồng bộ lại với nhánh `main` trước khi đẩy lên remote
Để hạn chế xung đột code:
```bash
git fetch origin
git rebase origin/main
# Hoặc nếu xảy ra conflict, giải quyết conflict rồi:
# git rebase --continue
```

### Bước 5: Đẩy branch lên GitHub
```bash
git push -u origin feat/<ten-tinh-nang>
```

### Bước 6: Tạo Pull Request (PR)
1. Truy cập repo trên GitHub và bấm **Compare & pull request**.
2. **Tiêu đề PR**: Rõ ràng, mô tả mục đích (vd: `[Feat] Implement Member Showcase Section`).
3. **Mô tả PR**:
   - Tóm tắt các thay đổi đã thực hiện.
   - Ảnh chụp màn hình / video demo (nếu thay đổi UI).
   - Checklist kiểm tra (đã chạy lint, test).
4. Gán **Reviewers** (Tech Lead / Core Member phụ trách).

### Bước 7: Xử lý sau khi Review
* Nếu có yêu cầu chỉnh sửa: Sửa trực tiếp trên branch hiện tại, commit và push lên lại.
* Khi PR đã được **Approved** và toàn bộ check CI đã xanh: Nhánh sẽ được merge vào `main` (thường dùng `Squash and merge` hoặc `Rebase and merge`).
* Sau khi merge: Xoá branch đã hoàn thành để giữ repository gọn gàng.

---

## 5. Những Điều Tuyệt Đối Tránh (Golden Rules)

1. 🚫 **KHÔNG commit file bí mật (Secrets, Credentials)**:
   - Các file như `.env`, `.env.local`, file token, private key...
   - Đảm bảo các file này đã được liệt kê trong `.gitignore`.
2. 🚫 **KHÔNG force push (`git push -f`) lên nhánh `main`**:
   - Force push làm ghi đè lịch sử của cả nhóm và có thể làm mất code của thành viên khác.
3. 🚫 **KHÔNG commit file rác / tự sinh**:
   - Thư mục `.next/`, `node_modules/`, log file, cache file...
4. 🚫 **KHÔNG gom quá nhiều tính năng không liên quan vào một PR**:
   - Giữ PR nhỏ và tập trung (dưới 400 dòng code thay đổi là lý tưởng) giúp quá trình review diễn ra nhanh và chính xác.

---

## 6. Git Cheat Sheet Thường Dùng

| Mục đích | Lệnh Git |
|---|---|
| Kiểm tra trạng thái hiện tại | `git status` |
| Xem lịch sử commit rút gọn | `git log --oneline -n 10` |
| Hủy bỏ thay đổi của một file chưa stage | `git restore <file>` |
| Bỏ stage một file | `git restore --staged <file>` |
| Tạm lưu thay đổi đang dở dang | `git stash` |
| Phục hồi lại thay đổi đã tạm lưu | `git stash pop` |
| Đổi tên branch hiện tại | `git branch -m <ten-moi>` |
| Xóa branch local đã merge | `git branch -d <ten-branch>` |

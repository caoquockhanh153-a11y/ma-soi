# HƯỚNG DẪN V13 – Ví vàng/kim cương bảo mật + giao diện mới

## A. Cập nhật code (như mọi lần, trên laptop)
1. Giải nén file zip V13.
2. Vào GitHub repo `ma-soi` → **Add file → Upload files**.
3. Mở thư mục đã giải nén, bấm **Ctrl+A**, kéo thả hết vào trang GitHub. Bấm **Commit changes**.
4. Vào Render → dịch vụ `ma-soi` → **Manual Deploy → Deploy latest commit**. Chờ "Live".
5. Mở web, bấm **Ctrl+Shift+R**.

> Lúc này game chạy bình thường nhưng ví hiện "Ví chưa bật". Làm tiếp phần B để bật ví.

## B. Bật ví (làm đúng thứ tự)
**B1. Lấy khoá máy chủ từ Firebase**
1. Vào console.firebase.google.com → chọn dự án `ma-soi-9eb1c`.
2. Bấm biểu tượng bánh răng ⚙️ → **Project settings** → tab **Service accounts**.
3. Bấm **Generate new private key** → **Generate key**. Một file `.json` được tải về.
4. **KHÔNG gửi file này cho ai, không đưa lên GitHub, không dán vào chat.**

**B2. Dán vào Render**
1. Render → `ma-soi` → **Environment** → **Add Environment Variable**.
2. Key: `FIREBASE_SERVICE_ACCOUNT`
3. Value: mở file .json bằng Notepad, **Ctrl+A, Ctrl+C**, dán vào ô Value (toàn bộ nội dung).
4. **Save Changes** → Render tự chạy lại. Chờ "Live".
5. Mở `https://ma-soi-ugtu.onrender.com/api/me` trên trình duyệt: thấy chữ `{"ok":false,"error":"chưa đăng nhập"}` (hoặc 405) là **ví đã bật**. Thấy `chưa bật ví` là chưa dán đúng.

**B3. Khoá luật Firebase (chỉ làm SAU khi B2 chạy)**
1. Firebase → **Realtime Database** → tab **Rules**.
2. Xoá hết, mở file `database.rules.json` trong thư mục zip bằng Notepad, copy toàn bộ dán vào.
3. Bấm **Publish**.
Từ giờ trình duyệt không thể tự ghi vàng, kim cương, hồ sơ hay bảng xếp hạng.

## C. Cách dùng
- Trang chủ có thanh trên cùng: hồ sơ/cấp, nút Nhiệm vụ, Thành tựu, BXH, Cửa hàng, Phòng hot, Sự kiện, và số vàng 🪙 kim cương 💎.
- Chơi xong ván từ 6 người mới có thưởng. Mỗi ván chỉ nhận 1 lần. Trần 600 vàng/ngày.
- Màn hình ngang: trên điện thoại, bấm **Cài app về máy** rồi mở app; hoặc bấm nút "Toàn màn hình" khi xoay ngang.

## D. Giọng quản trò thu sẵn (tuỳ chọn)
Xem `public/sounds/voice/DANH_SACH_CAU.md`. Câu nào chưa có file sẽ tự dùng giọng máy.

## E. Giới hạn cần biết
- Ví **rất khó gian lận nhưng không tuyệt đối**: kết quả ván do máy của chủ phòng chạy; máy chủ đã chặn nhận trùng, ván <6 người, trần ngày, nhưng một chủ phòng cố tình có thể dựng ván giả với bạn bè.
- Nhạc nền lấy từ YouTube: nếu công khai rộng rãi/kiếm tiền có thể vướng bản quyền.
- Chưa thử trên điện thoại thật. Mic: bạn nhớ báo lại kết quả.

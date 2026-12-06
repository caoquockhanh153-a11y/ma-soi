# Ma Sói Online (bản Firebase) – hướng dẫn từ A đến Z

Game chạy trên web, tối đa **18 người**, có **voice chat**, **quản trò tự động** (giọng đọc tiếng Việt),
âm thanh to và kịch tính, **khung chat nằm ngay dưới bảng người chơi**, bảng xếp hạng tháng.
Dữ liệu chạy trên **Firebase** (Google) – gói miễn phí **Spark** là đủ, không cần thẻ ngân hàng.

> Cách hoạt động: trình duyệt của **chủ phòng** làm "quản trò" (chạy luật chơi) và ghi trạng thái lên Firebase.
> Mọi người khác chỉ đọc trạng thái và gửi hành động. Chủ phòng thoát giữa chừng thì người khác **tự lên làm chủ phòng** và ván chơi tiếp tục.

---
## PHẦN 1 – Tạo dự án Firebase (làm trên console.firebase.google.com)

### Bước 1. Tạo project
1. Vào **https://console.firebase.google.com**, đăng nhập Gmail.
2. Bấm **Create a project** (Tạo dự án) → đặt tên `ma-soi` → **Continue**.
3. Tắt **Google Analytics** (không cần) → **Create project** → chờ xong bấm **Continue**.

### Bước 2. Bật đăng nhập ẩn danh (Anonymous)
1. Menu trái: **Build → Authentication** → bấm **Get started**.
2. Tab **Sign-in method** → chọn **Anonymous** → gạt **Enable** → **Save**.

### Bước 3. Tạo Realtime Database
1. Menu trái: **Build → Realtime Database** → **Create Database**.
2. Chọn vị trí **Singapore (asia-southeast1)** (gần Việt Nam nhất) → **Next**.
3. Chọn **Start in locked mode** → **Enable**.
4. Sang tab **Rules**: xoá hết nội dung cũ, **dán toàn bộ nội dung file `database.rules.json`** trong thư mục này → bấm **Publish**.

### Bước 4. Lấy cấu hình (firebaseConfig)
1. Bấm biểu tượng **bánh răng ⚙️ → Project settings**.
2. Kéo xuống mục **Your apps** → bấm biểu tượng **`</>`** (Web).
3. Đặt tên app `ma-soi` (không cần tick Hosting) → **Register app**.
4. Màn hình hiện đoạn `const firebaseConfig = { apiKey: "...", authDomain: "...", databaseURL: "...", ... }`. **Giữ nguyên trang này.**
   - Nếu **không thấy `databaseURL`**: bạn chưa làm Bước 3, hãy tạo Realtime Database rồi tải lại trang. Dạng đúng: `https://ma-soi-xxxx-default-rtdb.asia-southeast1.firebasedatabase.app`.

### Bước 5. Dán cấu hình vào game
Mở file **`public/firebase-config.js`** (Notepad cũng được), thay các chỗ `DÁN_...` bằng giá trị tương ứng:

```js
window.FIREBASE_CONFIG = {
  apiKey: 'AIza....',
  authDomain: 'ma-soi-xxxx.firebaseapp.com',
  databaseURL: 'https://ma-soi-xxxx-default-rtdb.asia-southeast1.firebasedatabase.app',
  projectId: 'ma-soi-xxxx',
  storageBucket: '',
  messagingSenderId: '',
  appId: '1:123456:web:abcdef',
};
```
Lưu file lại. (Khoá `apiKey` của Firebase không phải bí mật; bảo mật nằm ở **Rules** bạn đã dán ở Bước 3.)

---
## PHẦN 2 – Đưa web lên mạng (chọn 1 trong 2 cách)

### Cách A – Dùng GitHub + Render (bạn đã làm được rồi, dễ nhất)
Bạn đang có kho `ma-soi` trên GitHub và dịch vụ trên Render. Chỉ cần **thay file**:
1. Giải nén zip này. Vào kho GitHub `ma-soi` → **Add file → Upload files**.
2. Kéo thả **toàn bộ file và thư mục bên trong** thư mục vừa giải nén (`public`, `test`, `server.js`, `package.json`, `Dockerfile`, `database.rules.json`, `firebase.json`, `HUONG_DAN.md`...) → **Commit changes**. (Các file cũ như `game.js`, `board.js` không dùng nữa, để lại cũng không sao.)
3. Vào Render → dịch vụ `ma-soi` → bấm **Manual Deploy → Deploy latest commit**. Chờ **Live**.
4. Mở link `https://ma-soi-xxxx.onrender.com`.

> Render miễn phí "ngủ" sau 15 phút không ai vào, mở lần đầu chờ ~50 giây. Sau khi trang đã mở, game chạy hoàn toàn trên Firebase nên không bị chậm.

### Cách B – Firebase Hosting (luôn bật, không bị ngủ, nhanh hơn)
Cần Node.js (https://nodejs.org, bản LTS). Mở **Terminal/CMD** trong thư mục đã giải nén:
```
npm install -g firebase-tools
firebase login
firebase use --add          (chọn project ma-soi, đặt biệt danh default)
firebase deploy --only hosting
```
Firebase in ra link dạng `https://ma-soi-xxxx.web.app` – dùng link này để chơi.

Nếu muốn nạp luôn Rules bằng lệnh thay vì dán tay: `firebase deploy --only database`.

---
## PHẦN 3 – Chơi thử và mời bạn bè
1. Mở link game → nhập tên → bấm **Tạo phòng riêng** → cho phép micro. Màn hình hiện **ID phòng** 4 ký tự (ví dụ `K7QM`).
2. Bấm **Chép ID** hoặc **Chép link** gửi bạn bè. Bạn bè mở web → nhập tên → gõ ID → thấy "Tìm thấy phòng…" → **Vào phòng**. Hoặc dùng **Chơi nhanh** để ghép phòng công khai (đủ 6 người tự đếm ngược 30 giây rồi bắt đầu).
3. Chủ phòng bấm **⚙️ Luật ván** để chỉnh thời gian, bật/tắt vai → **Bắt đầu ván** (tối thiểu 4 người, nên chơi từ 8 người trở lên).
4. **Chủ phòng nên dùng máy tính hoặc để màn hình luôn sáng** (game tự xin giữ màn hình sáng). Nếu chủ phòng tắt trình duyệt, người khác tự tiếp quản sau ~6–15 giây.

### Luật nói chuyện (voice và chat chữ đều theo luật này)
| Giai đoạn | Ai nói/nghe được |
|---|---|
| Phòng chờ / kết thúc | Mọi người nghe nhau |
| Đêm | Chỉ Sói nghe và nói với nhau (đúng lượt Sói) |
| Thảo luận / bỏ phiếu | Tất cả người còn sống |
| Bào chữa | Chỉ người đang bào chữa |
| Người đã chết | Chỉ nói chuyện với người chết khác (và nghe được cả làng) |

---
## PHẦN 4 – Âm thanh to hơn, hay hơn
- Vào nút **🔊 Âm thanh** (thanh dưới cùng): kéo **âm lượng hiệu ứng** lên 100–150%, hoặc bấm **Âm lượng tối đa**. Âm thanh đã được tăng sẵn để nghe rõ **cả khi không đeo tai nghe**.
- Có nhạc nền riêng cho đêm, thảo luận, bỏ phiếu, cùng tiếng sói hú, gà gáy, tiếng giết, "DUN DUN" khi tố cáo, trống dồn khi đếm phiếu, nhịp tim…
- **Dùng âm thanh thật cho hay hơn**: bỏ file mp3/ogg vào `public/sounds/` và khai báo trong `public/sounds/manifest.json` (xem `HUONG_DAN.txt` trong thư mục đó). Tải âm thanh miễn phí bản quyền ở freesound.org hoặc pixabay.com/sound-effects.
- Bấm **Thử âm thanh** để nghe thử ngay.
- Lưu ý: loa ngoài quá to khiến mic của bạn thu lại tiếng game. Dùng tai nghe là tốt nhất; nếu ngồi chung phòng, hãy tắt **Giọng quản trò** ở các máy trừ một máy.
- Màn hình **không còn rung mạnh**: mặc định chỉ nháy đỏ nhẹ khi có người chết; muốn rung nhẹ thì bật trong mục Âm thanh.

---
## PHẦN 5 – Nếu mic không nghe được nhau
Voice nối thẳng giữa các máy (WebRTC), hầu hết mạng nhà chạy tốt. **4G, mạng công ty, trường học** có thể cần máy chủ TURN:
1. Đăng ký TURN miễn phí (ví dụ Metered Open Relay: https://www.metered.ca/tools/openrelay/ ) để lấy `urls`, `username`, `credential`.
2. Mở `public/firebase-config.js`, sửa dòng cuối:
```js
window.ICE_SERVERS = [
  { urls: 'stun:stun.l.google.com:19302' },
  { urls: 'turn:TÊN-MÁY-CHỦ:443', username: 'USER', credential: 'MẬT-KHẨU' }
];
```
3. Tải lại file lên (Cách A: upload lại GitHub rồi Manual Deploy).

---
## PHẦN 6 – Gỡ rối thường gặp
| Triệu chứng | Cách xử lý |
|---|---|
| Trang báo **Chưa cấu hình Firebase** | Chưa dán `firebaseConfig` vào `public/firebase-config.js` (Bước 5), hoặc chưa upload lại file. |
| Báo **Chưa bật Anonymous…** | Làm lại Bước 2. |
| Báo **unauthorized-domain** | Authentication → **Settings → Authorized domains** → Add domain (ví dụ `ma-soi-xxxx.onrender.com`). |
| "Không tạo được phòng… kiểm tra Rules" / "Lỗi quyền truy cập" | Rules chưa được dán/Publish (Bước 3.4). Thử tạm file `database.rules.open.json` để kiểm tra; chạy ổn rồi nhớ đổi lại `database.rules.json`. |
| Không thấy `databaseURL` trong config | Chưa tạo Realtime Database (Bước 3). |
| Mic không bật | Cần **HTTPS** (Render/Firebase đều có sẵn) và cho phép micro; bấm nút 🚫 ở dock để thử lại. |
| Không nghe giọng quản trò | Trình duyệt cần có giọng tiếng Việt (Chrome/Edge/Safari thường có sẵn). Không có thì game vẫn chạy bằng chữ + âm thanh. |
| Mất kết nối giữa ván | Mở lại link, bấm **Quay lại phòng …** trên trang chủ (dùng đúng trình duyệt cũ). |

## Giới hạn gói miễn phí (Spark) – tham khảo
Realtime Database: 100 kết nối đồng thời, 1 GB lưu trữ, 10 GB tải xuống/tháng. Đủ cho vài phòng 18 người cùng lúc (voice không đi qua Firebase). Hãy xem trang giá của Firebase vì Google có thể đổi giới hạn.

## Lưu ý bảo mật & công bằng
- Chủ phòng là "quản trò" nên về kỹ thuật trình duyệt của họ biết hết vai trò. Đây là game chơi với bạn bè; đừng dùng để thi đấu có tiền thưởng.
- Điểm xếp hạng do chính máy người chơi ghi nên có thể bị gian lận bởi người rành kỹ thuật. Nếu định **trao thưởng thật**, cần thêm đăng nhập thật và hỏi chuyên gia pháp lý.

## Cấu trúc thư mục
```
public/index.html, style.css      giao diện
public/app.js                     logic giao diện
public/engine.js                  luật Ma Sói + quản trò (chạy ở máy chủ phòng)
public/net.js, fb.js              kết nối Firebase, đổi chủ phòng
public/voice.js                   voice chat WebRTC
public/audio.js, sounds/          âm thanh tổng hợp + chỗ thả file âm thanh thật
public/firebase-config.js         ⬅ DÁN CẤU HÌNH FIREBASE VÀO ĐÂY
database.rules.json               luật bảo mật (dán vào Firebase)
firebase.json                     cấu hình Firebase Hosting
server.js, Dockerfile             để chạy trên Render
test/                             bot kiểm thử (node test/engine.test.js)
```
